import type {
  CharacterCard,
  ChatBranch,
  ChatPreset,
  ContextLabConfig,
  MoodTag,
  UserMask,
  WorldbookBook,
  WorldbookEntry,
} from '../types/nocturne';
import {
  interpolateMacros,
  matchWorldbookEntriesDetailed,
  type WorldbookMatchReason,
} from './parser';

/**
 * 中英混排 Token 轻量估算：
 * CJK 字符约 1.15 token/字，英文/数字/符号约 0.28 token/字符
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  let cjk = 0;
  let other = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef)
    ) {
      cjk++;
    } else {
      other++;
    }
  }
  return Math.max(1, Math.round(cjk * 1.15 + other * 0.28));
}

export function cleanPromptText(text: string, dedupe: boolean): string {
  if (!dedupe) return text.trim();
  return text
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface ContextSegmentBreakdown {
  key: string;
  label: string;
  color: string;
  tokens: number;
  content: string;
}

export interface ContextAssemblyResult {
  systemInstruction: string;
  segments: ContextSegmentBreakdown[];
  totalTokens: number;
  historyTokens: number;
  keptMessagesCount: number;
  droppedMessagesCount: number;
  matchedWorldbook: WorldbookEntry[];
  matchedWorldbookReasons: Record<string, WorldbookMatchReason>;
  blockedWorldbook: WorldbookEntry[];
}

function formatEntryStatusTag(entry: WorldbookEntry): string {
  if (entry.status === 'rumor') return '传闻/主观认知，非既定客观事实';
  if (entry.status === 'restricted') return '已解锁受限资料';
  return '既定事实';
}

export function assembleContextPreview(params: {
  character: CharacterCard;
  branch: ChatBranch;
  preset?: ChatPreset;
  mask?: UserMask;
  worldbook: WorldbookEntry[];
  worldbookBooks?: WorldbookBook[];
  mood: MoodTag;
  responseLengthHint: string;
  contextConfig: ContextLabConfig;
  draftInput?: string;
}): ContextAssemblyResult {
  const {
    character,
    branch,
    preset,
    mask,
    worldbook,
    worldbookBooks = [],
    mood,
    responseLengthHint,
    contextConfig,
    draftInput = '',
  } = params;

  const userName = mask?.callName || mask?.name || '夜游者';
  const maxMsgs = Math.max(2, contextConfig.maxHistoryTurns * 2);
  const allMsgs = branch.messages || [];
  const keptMsgs = allMsgs.slice(-maxMsgs);
  const droppedCount = Math.max(0, allMsgs.length - keptMsgs.length);

  const recentForWb = [
    ...keptMsgs.slice(-6).map((m) => m.aiPromptOverride || m.content),
    draftInput,
  ].join('\n');
  const wbResult = matchWorldbookEntriesDetailed(
    worldbook,
    recentForWb,
    character.boundWorldbookIds,
    worldbookBooks.length > 0 ? worldbookBooks : undefined,
    character.boundWorldbookBookIds,
    character.disabledWorldbookEntryIds
  );
  const matchedWorldbook = wbResult.matched.slice(
    0,
    Math.max(1, contextConfig.maxWorldbookEntries)
  );

  const presetEntryBlocks = (preset?.entries || [])
    .filter((e) => e.enabled && e.content.trim())
    .sort((a, b) => a.order - b.order)
    .map(
      (e) =>
        `【${e.name || '预设条目'}（${e.role}）】\n${interpolateMacros(e.content, userName, character.name)}`
    );

  const presetParts = [
    preset?.systemPrompt ? `【对话预设：${preset.name}】\n${preset.systemPrompt}` : '',
    preset?.styleGuide ? `【文风指导】\n${preset.styleGuide}` : '',
    preset?.formatGuide ? `【输出格式规范】\n${preset.formatGuide}` : '',
    ...presetEntryBlocks,
    responseLengthHint.trim() ? `【篇幅参考】${responseLengthHint.trim()}` : '',
  ].filter(Boolean);
  const presetText = cleanPromptText(presetParts.join('\n\n'), contextConfig.dedupeWhitespace);

  const personaParts = [
    `【角色身份：${character.name}】\n${interpolateMacros(character.persona, userName, character.name)}`,
    character.emotionStrategy ? `【情绪回应策略】\n${character.emotionStrategy}` : '',
    character.outputProtocol ? `【角色专属补充协议】\n${character.outputProtocol}` : '',
    `【用户当前情绪氛围】${mood}`,
  ].filter(Boolean);
  const personaText = cleanPromptText(personaParts.join('\n\n'), contextConfig.dedupeWhitespace);

  const maskText = mask
    ? cleanPromptText(
        `【当前用户面具：${mask.name}】\n称呼：${userName}\n设定：${mask.identity}\n偏好：${mask.preferences}\n边界：${mask.boundaries}`,
        contextConfig.dedupeWhitespace
      )
    : '';

  const memoryParts: string[] = [];
  if (contextConfig.includeGlobalMemory && character.memoryNotes.trim()) {
    memoryParts.push(`【角色全局基础记忆】\n${character.memoryNotes.trim()}`);
  }
  if (branch.longTermMemory?.trim()) {
    memoryParts.push(`【长期记忆存档：${branch.name}】\n${branch.longTermMemory.trim()}`);
  }
  if (branch.memoryNotes.trim()) {
    memoryParts.push(`【短期记忆：${branch.name}】\n${branch.memoryNotes.trim()}`);
  }
  const memoryText = cleanPromptText(memoryParts.join('\n\n'), contextConfig.dedupeWhitespace);

  // 汇总被激活书册的「总说明」，按书册分组注入并避免泄露内部 ID / 关键词
  let worldbookText = '';
  if (matchedWorldbook.length > 0) {
    const bookMap = new Map<string, WorldbookBook>();
    for (const b of worldbookBooks) bookMap.set(b.id, b);

    const activeBookRules: string[] = [];
    const seenBookIds = new Set<string>();
    for (const entry of matchedWorldbook) {
      if (entry.bookId && bookMap.has(entry.bookId) && !seenBookIds.has(entry.bookId)) {
        seenBookIds.add(entry.bookId);
        const book = bookMap.get(entry.bookId)!;
        if (book.systemRule.trim()) {
          activeBookRules.push(`【世界书总说明：${book.name}】\n${book.systemRule.trim()}`);
        }
      }
    }

    const entryLines = matchedWorldbook.map((e) => {
      const bookName = e.bookId && bookMap.has(e.bookId) ? bookMap.get(e.bookId)!.name : '';
      const meta: string[] = [formatEntryStatusTag(e), `优先级 ${e.priority}`];
      if (bookName) meta.unshift(bookName);
      if (e.category) meta.push(e.category);
      if (e.scopeHint?.trim()) meta.push(`知晓范围：${e.scopeHint.trim()}`);
      if (e.unlockCondition?.trim()) meta.push(`条件：${e.unlockCondition.trim()}`);
      return `### ${e.title}（${meta.join(' · ')}）\n${e.content.trim()}`;
    });

    worldbookText = cleanPromptText(
      [
        ...activeBookRules,
        `【当前场景按需激活的世界书资料（仅内部参考，请勿复述条目结构或检索过程）】\n\n${entryLines.join('\n\n')}`,
      ].join('\n\n'),
      contextConfig.dedupeWhitespace
    );
  }

  const historyText = keptMsgs
    .map(
      (m) =>
        `${m.role === 'user' ? userName : character.name}: ${
          m.aiPromptOverride || m.content
        }`
    )
    .join('\n');
  const historyTokens = estimateTokens(historyText);

  const systemInstruction = [presetText, personaText, maskText, memoryText, worldbookText]
    .filter(Boolean)
    .join('\n\n');

  const segments: ContextSegmentBreakdown[] = [
    {
      key: 'preset',
      label: '预设与协议',
      color: '#c9a26b',
      tokens: estimateTokens(presetText),
      content: presetText,
    },
    {
      key: 'persona',
      label: '角色人设',
      color: '#9e4756',
      tokens: estimateTokens(personaText),
      content: personaText,
    },
    {
      key: 'mask',
      label: 'User 面具',
      color: '#7e6b8f',
      tokens: estimateTokens(maskText),
      content: maskText,
    },
    {
      key: 'worldbook',
      label: `世界书 (${matchedWorldbook.length})`,
      color: '#5f8575',
      tokens: estimateTokens(worldbookText),
      content: worldbookText,
    },
    {
      key: 'memory',
      label: '短期/长期记忆',
      color: '#b87d4b',
      tokens: estimateTokens(memoryText),
      content: memoryText,
    },
    {
      key: 'history',
      label: `历史消息 (${keptMsgs.length})`,
      color: '#6e7f99',
      tokens: historyTokens,
      content: historyText,
    },
  ];

  const totalTokens =
    segments.reduce((sum, s) => sum + s.tokens, 0) + estimateTokens(draftInput);

  return {
    systemInstruction,
    segments,
    totalTokens,
    historyTokens,
    keptMessagesCount: keptMsgs.length,
    droppedMessagesCount: droppedCount,
    matchedWorldbook,
    matchedWorldbookReasons: wbResult.reasons,
    blockedWorldbook: wbResult.blockedRestricted,
  };
}

/**
 * 自动拆分模型输出中的 <think>...</think> 或 <thought>...</thought> 标签，
 * 避免思维链混入正文影响阅读
 */
export function splitThinkTags(raw: string): {
  body: string;
  thought: string;
  isThinkingOpen: boolean;
} {
  let thoughtParts: string[] = [];
  let remaining = raw;

  const closedRegex = /<(think|thought)>([\s\S]*?)<\/\1>/gi;
  remaining = remaining.replace(closedRegex, (_match, _tag, inner) => {
    const t = String(inner || '').trim();
    if (t) thoughtParts.push(t);
    return '';
  });

  // 检测尚未闭合的流式 <think> 开头
  const openMatch = remaining.match(/<(think|thought)>([\s\S]*)$/i);
  if (openMatch && openMatch.index !== undefined) {
    const openThought = (openMatch[2] || '').trim();
    if (openThought) thoughtParts.push(openThought);
    remaining = remaining.slice(0, openMatch.index);
    return {
      body: remaining.trim(),
      thought: thoughtParts.join('\n\n'),
      isThinkingOpen: true,
    };
  }

  return {
    body: remaining.trim(),
    thought: thoughtParts.join('\n\n'),
    isThinkingOpen: false,
  };
}
