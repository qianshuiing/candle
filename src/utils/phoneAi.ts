import type {
  ApiEndpointProfile,
  CastMember,
  CharacterCard,
  ChatMessage,
  ModelConfig,
  PhoneForumPost,
  PhoneGroup,
  PhoneMomentPost,
  WorldbookEntry,
} from '../types/nocturne';
import {
  buildApiUrl,
  readApiErrorMessage,
  sanitizeAuthToken,
  sanitizeRelayBaseUrl,
} from './apiClient';
import { resolvePurposeBinding } from './memorySummary';
import { formatPhoneActionSummary } from './phoneSync';
import { generateId } from './storage';

async function callAiNonStream(params: {
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  systemInstruction: string;
  userPrompt: string;
}): Promise<string> {
  const { apiEndpoints, modelConfig, systemInstruction, userPrompt } = params;
  const binding = resolvePurposeBinding(modelConfig, apiEndpoints, 'memory');
  const activeEp = binding.endpoint;
  const activeModel = binding.modelId;

  const isCustom = activeEp?.providerType === 'openai-compatible';
  const endpointPath = isCustom ? '/api/custom-proxy/chat' : '/api/chat';

  const res = await fetch(buildApiUrl(endpointPath), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      isCustom
        ? {
            baseUrl: sanitizeRelayBaseUrl(activeEp.baseUrl),
            authToken: sanitizeAuthToken(activeEp.authToken),
            apiFormat: activeEp.apiFormat || 'auto',
            antiBlankRetry: activeEp.antiBlankRetry !== false,
            enablePromptCache: activeEp.enablePromptCache !== false,
            modelId:
              activeModel.trim() ||
              activeEp.favoriteModels[0] ||
              activeEp.models[0] ||
              '',
            stream: false,
            systemInstruction,
            messages: [{ role: 'user', content: userPrompt }],
          }
        : {
            model:
              activeModel === 'gemini-3.5-flash-lite'
                ? 'gemini-3.5-flash-lite'
                : 'gemini-helium',
            thinkingLevel: 'low',
            stream: false,
            systemInstruction,
            messages: [{ role: 'user', content: userPrompt }],
          }
    ),
  });

  if (!res.ok) {
    const errMsg = await readApiErrorMessage(res, `AI 请求失败（${res.status}）`, endpointPath);
    throw new Error(errMsg);
  }
  const data = (await res.json()) as { text?: string };
  return (data.text || '').trim();
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * 让 AI 根据角色卡人设与关联世界书，自动识别「主要角色」与「可能存在的群聊」
 */
export async function recognizeCastAndGroups(params: {
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  cardName: string;
  persona: string;
  description: string;
  worldbookEntries: WorldbookEntry[];
  userName: string;
}): Promise<{ castMembers: CastMember[]; phoneGroups: PhoneGroup[] }> {
  const {
    apiEndpoints,
    modelConfig,
    cardName,
    persona,
    description,
    worldbookEntries,
    userName,
  } = params;

  const wbText = worldbookEntries
    .slice(0, 28)
    .map((e) => `【${e.title}】${e.content.slice(0, 320)}`)
    .join('\n');

  const raw = await callAiNonStream({
    apiEndpoints,
    modelConfig,
    systemInstruction:
      '你是角色设定整理助手。请只输出严格合法的 JSON 对象，不要包含额外解释或 markdown 代码块。',
    userPrompt: `请根据以下角色设定与世界书，识别除主角「${cardName}」与用户「${userName}」之外的其他主要可互动角色（最多 8 位，如果是纯单人设定可返回空数组），以及他们之间可能存在的线上群聊（最多 4 个，成员名需从主角「${cardName}」和识别出的角色中选取，每个群默认都会包含用户「${userName}」）。

【主角名称】${cardName}
【简介】${description}
【人设】${persona.slice(0, 1200)}
【世界书】
${wbText || '（无）'}

请严格按以下 JSON 格式返回：
{
  "castMembers": [
    { "name": "角色名", "roleTitle": "身份/头衔", "relationship": "与主角或用户的关系", "persona": "简短性格与说话口吻" }
  ],
  "groups": [
    { "name": "群聊名称", "memberNames": ["角色A", "角色B"], "description": "群聊氛围说明" }
  ]
}`,
  });

  const parsed = extractJsonObject(raw);
  if (!parsed) {
    throw new Error('未能从 AI 响应中解析出有效 JSON，请稍后重试。');
  }

  const rawCast = Array.isArray(parsed.castMembers) ? parsed.castMembers : [];
  const castMembers: CastMember[] = [];
  const nameToId = new Map<string, string>();
  nameToId.set(cardName, 'main');

  for (const item of rawCast) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const nm = String(obj.name || '').trim();
    if (!nm || nm === cardName || nm === userName || nameToId.has(nm)) continue;
    const id = generateId('cast');
    nameToId.set(nm, id);
    castMembers.push({
      id,
      name: nm.slice(0, 20),
      roleTitle: String(obj.roleTitle || '').trim().slice(0, 32),
      relationship: String(obj.relationship || '').trim().slice(0, 48),
      persona: String(obj.persona || '').trim().slice(0, 280),
    });
  }

  const rawGroups = Array.isArray(parsed.groups) ? parsed.groups : [];
  const phoneGroups: PhoneGroup[] = [];
  for (const item of rawGroups) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const gname = String(obj.name || '').trim();
    if (!gname) continue;
    const memberNames = Array.isArray(obj.memberNames)
      ? obj.memberNames.map((n) => String(n).trim()).filter(Boolean)
      : [];
    const memberIds = Array.from(
      new Set(
        memberNames
          .map((n) => (n === cardName ? 'main' : nameToId.get(n)))
          .filter((v): v is string => Boolean(v))
      )
    );
    if (memberIds.length === 0) memberIds.push('main');
    phoneGroups.push({
      id: generateId('grp'),
      name: gname.slice(0, 24),
      memberIds,
      description: String(obj.description || '').trim().slice(0, 120),
    });
  }

  return { castMembers, phoneGroups };
}

/**
 * 生成「小手机」线上聊天记录摘要，方便一键同步回线下主剧情记忆
 */
export async function summarizeOnlineMessages(params: {
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  character: CharacterCard;
  userName: string;
  onlineMessages: ChatMessage[];
  recentOfflineMessages: ChatMessage[];
}): Promise<string> {
  const {
    apiEndpoints,
    modelConfig,
    character,
    userName,
    onlineMessages,
    recentOfflineMessages,
  } = params;

  const onlineLines = onlineMessages
    .slice(-24)
    .map((m) => {
      const who = m.role === 'user' ? userName : m.phoneThreadName || character.name;
      const body = m.phoneAction ? formatPhoneActionSummary(m.phoneAction) : m.content;
      return `[${m.phoneThreadName || '单聊'}] ${who}：${body.slice(0, 200)}`;
    })
    .join('\n');

  const offlineLines = recentOfflineMessages
    .slice(-6)
    .map((m) => {
      const who = m.role === 'user' ? userName : character.name;
      const text = m.content
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 140);
      return `${who}：${text}`;
    })
    .join('\n');

  const raw = await callAiNonStream({
    apiEndpoints,
    modelConfig,
    systemInstruction:
      '你是剧情备忘摘要助手。请用简洁清晰的中文要点总结线上聊天内容及其与线下主线的关联，100–220 字即可，不要使用 Markdown 标题。',
    userPrompt: `角色：${character.name}，用户：${userName}
【近期线下主线】
${offlineLines || '（暂无）'}

【线上小手机记录】
${onlineLines || '（暂无）'}

请总结：1) 线上发生的关键互动/送礼/转账/约定；2) 对线下主线剧情的影响。`,
  });

  return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

/**
 * 让主角或圈子好友发布一条新的朋友圈动态
 */
export async function generateCharacterMoment(params: {
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  character: CharacterCard;
  userName: string;
  recentMessages: ChatMessage[];
  authorOverride?: CastMember;
}): Promise<PhoneMomentPost> {
  const { apiEndpoints, modelConfig, character, userName, recentMessages, authorOverride } =
    params;

  const authorName = authorOverride ? authorOverride.name : character.name;
  const authorAvatar = authorOverride ? authorOverride.avatarUrl : character.avatarUrl;
  const authorRole = authorOverride ? 'friend' : 'char';
  const castNames = (character.castMembers || []).map((c) => c.name);
  const recentContext = recentMessages
    .slice(-8)
    .map((m) => `${m.role === 'user' ? userName : character.name}：${m.content.replace(/<[^>]+>/g, ' ').slice(0, 120)}`)
    .join('\n');

  const raw = await callAiNonStream({
    apiEndpoints,
    modelConfig,
    systemInstruction:
      '你正在模拟朋友圈动态生成。请只返回合法 JSON 对象，不要包含额外说明。',
    userPrompt: `请以「${authorName}」的口吻发一条贴合人设与当前剧情的朋友圈动态，并顺便生成 0-2 条可能出现的点赞人或简短评论（可从以下圈子好友中选择：${[character.name, ...castNames].filter((n) => n !== authorName).join('、') || '暂无其他好友'}）。
【人设】${authorOverride ? authorOverride.persona : character.persona.slice(0, 700)}
【最近剧情】
${recentContext || '（日常时刻）'}

严格返回 JSON：
{
  "content": "朋友圈正文（20-90字，生活感强，不带引号）",
  "likes": ["点赞角色名"],
  "comments": [
    { "authorName": "评论角色名", "content": "评论内容" }
  ]
}`,
  });

  const parsed = extractJsonObject(raw);
  const now = new Date().toISOString();
  const content =
    parsed && typeof parsed.content === 'string' && parsed.content.trim()
      ? parsed.content.trim()
      : raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 120) || '今晚的风很轻。';

  const likes =
    parsed && Array.isArray(parsed.likes)
      ? parsed.likes.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
      : [];

  const comments =
    parsed && Array.isArray(parsed.comments)
      ? parsed.comments
          .filter((c) => c && typeof c === 'object')
          .map((c) => {
            const obj = c as Record<string, unknown>;
            const aName = String(obj.authorName || '').trim();
            const text = String(obj.content || '').trim();
            if (!aName || !text) return null;
            return {
              id: generateId('cmt'),
              authorName: aName,
              authorRole: aName === character.name ? ('char' as const) : ('friend' as const),
              content: text.slice(0, 120),
              timestamp: now,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
          .slice(0, 3)
      : [];

  return {
    id: generateId('mom'),
    authorName,
    authorAvatar,
    authorRole,
    content,
    likes,
    comments,
    timestamp: now,
  };
}

/**
 * 为某条朋友圈生成角色与好友的点赞和评论互动
 */
export async function generateMomentReactions(params: {
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  character: CharacterCard;
  userName: string;
  post: PhoneMomentPost;
}): Promise<{ likes: string[]; comments: Array<{ authorName: string; content: string }> }> {
  const { apiEndpoints, modelConfig, character, userName, post } = params;
  const candidates = [
    character.name,
    ...(character.castMembers || []).map((c) => c.name),
  ].filter((n) => n !== post.authorName);

  const raw = await callAiNonStream({
    apiEndpoints,
    modelConfig,
    systemInstruction:
      '你正在模拟朋友圈互动。请只返回严格合法的 JSON 对象，不要包含解释。',
    userPrompt: `朋友圈作者：${post.authorName}
正文：${post.content}
可参与点赞或评论的角色：${candidates.join('、') || character.name}
用户称呼：${userName}
主角人设参考：${character.persona.slice(0, 500)}

请生成自然的点赞名单与 1-3 条贴合人设的简短评论，返回 JSON：
{
  "likes": ["角色名"],
  "comments": [{ "authorName": "角色名", "content": "评论内容" }]
}`,
  });

  const parsed = extractJsonObject(raw);
  if (!parsed) {
    throw new Error('未能解析互动结果，请稍后重试。');
  }
  const likes = Array.isArray(parsed.likes)
    ? parsed.likes.map((x) => String(x).trim()).filter(Boolean)
    : [];
  const comments = Array.isArray(parsed.comments)
    ? parsed.comments
        .filter((c) => c && typeof c === 'object')
        .map((c) => {
          const obj = c as Record<string, unknown>;
          return {
            authorName: String(obj.authorName || character.name).trim(),
            content: String(obj.content || '').trim(),
          };
        })
        .filter((c) => c.content)
        .slice(0, 3)
    : [];
  return { likes, comments };
}

/**
 * 在小手机「论坛 / 微博」中生成一条贴合世界书与剧情的新帖子
 */
export async function generateForumPost(params: {
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  character: CharacterCard;
  userName: string;
  board: string;
  recentMessages: ChatMessage[];
  worldbookEntries: WorldbookEntry[];
}): Promise<PhoneForumPost> {
  const {
    apiEndpoints,
    modelConfig,
    character,
    userName,
    board,
    recentMessages,
    worldbookEntries,
  } = params;

  const recentContext = recentMessages
    .slice(-6)
    .map((m) => `${m.role === 'user' ? userName : character.name}：${m.content.replace(/<[^>]+>/g, ' ').slice(0, 120)}`)
    .join('\n');
  const wbBrief = worldbookEntries
    .slice(0, 6)
    .map((e) => `【${e.title}】${e.content.slice(0, 140)}`)
    .join('\n');
  const castNames = [character.name, ...(character.castMembers || []).map((c) => c.name)].join('、');

  const raw = await callAiNonStream({
    apiEndpoints,
    modelConfig,
    systemInstruction:
      '你正在模拟角色扮演世界里的手机论坛/微博热帖。请只输出严格合法的 JSON 对象，不要包含额外解释。',
    userPrompt: `板块：${board}
相关角色：${castNames}
用户称呼：${userName}
主角设定：${character.persona.slice(0, 500)}
世界书片段：
${wbBrief || '（无）'}
近期剧情：
${recentContext || '（日常时刻）'}

请生成一条像真实论坛/微博的热帖（可由主角、配角或匿名路人发布），带 1-3 条风格各异的评论回复。严格返回 JSON：
{
  "authorName": "发帖人昵称或角色名",
  "authorRole": "char 或 npc",
  "title": "帖子标题（6-20字）",
  "content": "帖子正文（30-110字）",
  "likes": 28,
  "comments": [
    { "authorName": "评论昵称", "content": "回复内容" }
  ]
}`,
  });

  const parsed = extractJsonObject(raw);
  const now = new Date().toISOString();
  const title =
    parsed && typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim().slice(0, 32)
      : '今晚的热门话题';
  const content =
    parsed && typeof parsed.content === 'string' && parsed.content.trim()
      ? parsed.content.trim()
      : raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 120) || '大家今晚都在聊什么？';
  const authorName =
    parsed && typeof parsed.authorName === 'string' && parsed.authorName.trim()
      ? parsed.authorName.trim().slice(0, 20)
      : '匿名楼主';
  const authorRole: 'char' | 'npc' =
    authorName === character.name || (parsed && parsed.authorRole === 'char') ? 'char' : 'npc';
  const likesRaw = Number(parsed?.likes ?? 18);
  const likes = Number.isFinite(likesRaw) ? Math.max(1, Math.min(9999, Math.round(likesRaw))) : 18;
  const comments =
    parsed && Array.isArray(parsed.comments)
      ? parsed.comments
          .filter((c) => c && typeof c === 'object')
          .map((c) => {
            const obj = c as Record<string, unknown>;
            const aName = String(obj.authorName || '热心路人').trim();
            const text = String(obj.content || '').trim();
            if (!text) return null;
            return {
              id: generateId('fcmt'),
              authorName: aName.slice(0, 18),
              content: text.slice(0, 140),
              timestamp: now,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
          .slice(0, 4)
      : [];

  return {
    id: generateId('fp'),
    board,
    title,
    content,
    authorName,
    authorRole,
    likes,
    likedByUser: false,
    comments,
    timestamp: now,
  };
}

/**
 * 为某条论坛/微博帖子生成角色与路人的点赞与跟帖评论
 */
export async function generateForumReplies(params: {
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  character: CharacterCard;
  userName: string;
  post: PhoneForumPost;
}): Promise<{ addedLikes: number; comments: Array<{ authorName: string; content: string }> }> {
  const { apiEndpoints, modelConfig, character, userName, post } = params;
  const castNames = [character.name, ...(character.castMembers || []).map((c) => c.name)].join('、');

  const raw = await callAiNonStream({
    apiEndpoints,
    modelConfig,
    systemInstruction:
      '你正在模拟论坛/微博跟帖互动。请只输出严格合法的 JSON 对象，不要包含额外说明。',
    userPrompt: `板块：${post.board}
标题：${post.title}
作者：${post.authorName}
正文：${post.content}
世界观角色：${castNames}
用户：${userName}

请生成新增点赞数与 1-3 条贴合氛围的跟帖评论（可有路人也可有相关角色）。严格返回 JSON：
{
  "addedLikes": 12,
  "comments": [{ "authorName": "昵称或角色名", "content": "评论内容" }]
}`,
  });

  const parsed = extractJsonObject(raw);
  if (!parsed) {
    throw new Error('未能解析跟帖结果，请稍后重试。');
  }
  const addedLikes = Math.max(0, Math.min(200, Math.round(Number(parsed.addedLikes ?? 5) || 5)));
  const comments = Array.isArray(parsed.comments)
    ? parsed.comments
        .filter((c) => c && typeof c === 'object')
        .map((c) => {
          const obj = c as Record<string, unknown>;
          return {
            authorName: String(obj.authorName || '匿名网友').trim().slice(0, 18),
            content: String(obj.content || '').trim().slice(0, 140),
          };
        })
        .filter((c) => c.content)
        .slice(0, 3)
    : [];
  return { addedLikes, comments };
}

