import { DEFAULT_WORLDBOOK_SYSTEM_RULE } from '../data/defaults';
import type {
  CharacterCard,
  RegexRule,
  WorldbookBook,
  WorldbookEntry,
} from '../types/nocturne';
import { generateId } from './storage';

export interface TavernImportResult {
  card: CharacterCard;
  alternateGreetings: string[];
  worldbookBook?: WorldbookBook;
  worldbookEntries: WorldbookEntry[];
  formatLabel: string;
}

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function decodeAscii(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

/** 将 Base64 字符串安全解码为 UTF-8 文本（避免中文/日文/Emoji 乱码） */
function base64ToUtf8(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = cleaned.length % 4 === 0 ? cleaned : cleaned + '='.repeat(4 - (cleaned.length % 4));
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * 从酒馆 PNG 角色卡中提取 `ccv3` 或 `chara` 文本块（支持 tEXt 与未压缩 iTXt）
 */
function extractTavernJsonFromPng(buffer: ArrayBuffer): {
  rawJson: string;
  keyword: 'ccv3' | 'chara';
} {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 16) {
    throw new Error('PNG 文件体积过小或已损坏。');
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) {
      throw new Error('这不是有效的 PNG 图片文件。');
    }
  }

  let foundChara = '';
  let foundCcv3 = '';
  let offset = 8;

  while (offset + 12 <= bytes.length) {
    const length = readUint32BE(bytes, offset);
    const type = decodeAscii(bytes, offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd > bytes.length) break;

    if (type === 'tEXt') {
      let sep = dataStart;
      while (sep < dataEnd && bytes[sep] !== 0) sep++;
      const keyword = decodeAscii(bytes, dataStart, sep).toLowerCase();
      if (keyword === 'chara' || keyword === 'ccv3') {
        const value = decodeAscii(bytes, sep + 1, dataEnd);
        if (keyword === 'ccv3') foundCcv3 = value;
        else foundChara = value;
      }
    } else if (type === 'iTXt') {
      let sep = dataStart;
      while (sep < dataEnd && bytes[sep] !== 0) sep++;
      const keyword = decodeAscii(bytes, dataStart, sep).toLowerCase();
      if ((keyword === 'chara' || keyword === 'ccv3') && sep + 3 < dataEnd) {
        const compressionFlag = bytes[sep + 1];
        if (compressionFlag === 0) {
          let cursor = sep + 3; // 跳过 compressionMethod
          while (cursor < dataEnd && bytes[cursor] !== 0) cursor++; // language tag
          cursor++;
          while (cursor < dataEnd && bytes[cursor] !== 0) cursor++; // translated keyword
          cursor++;
          const value = new TextDecoder('utf-8').decode(bytes.subarray(cursor, dataEnd));
          if (keyword === 'ccv3') foundCcv3 = value;
          else foundChara = value;
        }
      }
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4; // 跳过 CRC
  }

  if (foundCcv3) {
    return { rawJson: base64ToUtf8(foundCcv3), keyword: 'ccv3' };
  }
  if (foundChara) {
    return { rawJson: base64ToUtf8(foundChara), keyword: 'chara' };
  }
  throw new Error('未在该 PNG 中检测到酒馆角色卡数据（chara / ccv3）。');
}

/** 压缩 PNG 封面以适配浏览器本地 localStorage 容量 */
async function fileToCompactDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const original = typeof reader.result === 'string' ? reader.result : '';
      if (!original) {
        resolve('');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxSide = 640;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(original);
          return;
        }
        if (w <= maxSide && h <= maxSide && file.size < 220 * 1024) {
          resolve(original);
          return;
        }
        const scale = Math.min(1, maxSide / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(original);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        } catch {
          resolve(original);
        }
      };
      img.onerror = () => resolve(original);
      img.src = original;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function parseRegexLiteral(raw: string): { pattern: string; flags: string } {
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) {
    const lastSlash = trimmed.lastIndexOf('/');
    if (lastSlash > 0) {
      const pattern = trimmed.slice(1, lastSlash);
      const flags = trimmed.slice(lastSlash + 1) || 'g';
      return { pattern, flags };
    }
  }
  return { pattern: trimmed, flags: 'g' };
}

function extractTavernRegexRules(data: Record<string, unknown>): RegexRule[] {
  const ext = data.extensions as Record<string, unknown> | undefined;
  const scripts = ext?.regex_scripts;
  if (!Array.isArray(scripts)) return [];

  const rules: RegexRule[] = [];
  for (const item of scripts) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const findRegex = typeof rec.findRegex === 'string' ? rec.findRegex : '';
    if (!findRegex.trim()) continue;
    const { pattern, flags } = parseRegexLiteral(findRegex);
    const placement = Array.isArray(rec.placement) ? rec.placement.map(Number) : [];
    const scope: 'display' | 'prompt' =
      placement.length === 1 && placement[0] === 1 ? 'prompt' : 'display';

    rules.push({
      id: generateId('cregex'),
      name:
        typeof rec.scriptName === 'string' && rec.scriptName.trim()
          ? rec.scriptName.trim()
          : '酒馆导入正则',
      pattern,
      flags,
      replacement: typeof rec.replaceString === 'string' ? rec.replaceString : '',
      scope,
      enabled: !rec.disabled,
      description: '由酒馆角色卡内嵌正则脚本自动转换',
    });
  }
  return rules;
}

function extractCharacterBook(
  data: Record<string, unknown>,
  cardName: string,
  now: string
): { book?: WorldbookBook; entries: WorldbookEntry[] } {
  const rawBook = data.character_book as Record<string, unknown> | undefined;
  if (!rawBook || typeof rawBook !== 'object') {
    return { entries: [] };
  }

  const rawEntriesList: unknown[] = Array.isArray(rawBook.entries)
    ? rawBook.entries
    : rawBook.entries && typeof rawBook.entries === 'object'
    ? Object.values(rawBook.entries as Record<string, unknown>)
    : [];

  if (rawEntriesList.length === 0) {
    return { entries: [] };
  }

  const bookId = generateId('wb-book');
  const bookName =
    typeof rawBook.name === 'string' && rawBook.name.trim()
      ? rawBook.name.trim()
      : `${cardName} · 内嵌世界书`;

  const entries: WorldbookEntry[] = [];
  for (const raw of rawEntriesList) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    const content = typeof rec.content === 'string' ? rec.content.trim() : '';
    if (!content) continue;

    const rawKeys = Array.isArray(rec.keys)
      ? rec.keys
      : Array.isArray(rec.key)
      ? rec.key
      : [];
    const rawSecondaryKeys = Array.isArray(rec.secondary_keys)
      ? rec.secondary_keys
      : Array.isArray(rec.keysecondary)
      ? rec.keysecondary
      : [];
    const keywords = Array.from(
      new Set(
        [...rawKeys, ...rawSecondaryKeys]
          .map((k) => String(k || '').trim())
          .filter(Boolean)
      )
    );

    const title =
      (typeof rec.name === 'string' && rec.name.trim()) ||
      (typeof rec.comment === 'string' && rec.comment.trim()) ||
      keywords[0] ||
      `世界书条目 ${entries.length + 1}`;

    const rawPriority = Number(rec.priority ?? rec.insertion_order ?? rec.order ?? 50);
    const priority = Number.isFinite(rawPriority)
      ? Math.max(0, Math.min(100, Math.round(rawPriority > 100 ? rawPriority / 10 : rawPriority)))
      : 50;

    entries.push({
      id: generateId('wb'),
      bookId,
      title,
      category: '酒馆导入',
      keywords,
      constant: Boolean(rec.constant),
      priority,
      status: 'fact',
      unlocked: true,
      scopeHint: '',
      unlockCondition: '',
      referencedIds: [],
      content,
      enabled: rec.enabled !== false && rec.disable !== true,
      updatedAt: now,
    });
  }

  if (entries.length === 0) {
    return { entries: [] };
  }

  const book: WorldbookBook = {
    id: bookId,
    name: bookName,
    description:
      typeof rawBook.description === 'string' && rawBook.description.trim()
        ? rawBook.description.trim()
        : `随角色卡「${cardName}」自动导入的世界书（共 ${entries.length} 条）。`,
    systemRule: DEFAULT_WORLDBOOK_SYSTEM_RULE,
    enabled: true,
    updatedAt: now,
  };

  return { book, entries };
}

function asText(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function buildPersonaFromTavern(data: Record<string, unknown>): string {
  const parts: string[] = [];
  const description = asText(data.description);
  const personality = asText(data.personality);
  const scenario = asText(data.scenario);
  const mesExample = asText(data.mes_example);
  const systemPrompt = asText(data.system_prompt);

  if (description) parts.push(`【角色设定】\n${description}`);
  if (personality) parts.push(`【性格特征】\n${personality}`);
  if (scenario) parts.push(`【故事场景】\n${scenario}`);
  if (mesExample) parts.push(`【对话示例】\n${mesExample}`);
  if (systemPrompt) parts.push(`【角色系统指令】\n${systemPrompt}`);

  return parts.join('\n\n').trim();
}

function parseCardObject(
  parsed: Record<string, unknown>,
  avatarFallback: string,
  sourceTag: 'png' | 'json'
): TavernImportResult {
  const now = new Date().toISOString();

  // 1. 识别夜游 NOCTURNE 原生角色卡
  const isNocturneNative =
    !parsed.spec &&
    !parsed.data &&
    typeof parsed.persona === 'string' &&
    typeof parsed.openingMessage === 'string';

  if (isNocturneNative) {
    const name = asText(parsed.name);
    if (!name) throw new Error('未找到有效的角色卡名称。');
    const card: CharacterCard = {
      id: generateId('char'),
      name: name.slice(0, 60),
      subtitle: asText(parsed.subtitle),
      avatarUrl: asText(parsed.avatarUrl) || avatarFallback,
      description: asText(parsed.description),
      persona: asText(parsed.persona),
      emotionStrategy: asText(parsed.emotionStrategy),
      openingMessage: asText(parsed.openingMessage),
      outputProtocol: asText(parsed.outputProtocol),
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.filter((t): t is string => typeof t === 'string')
        : [],
      boundWorldbookIds: Array.isArray(parsed.boundWorldbookIds)
        ? parsed.boundWorldbookIds.filter((id): id is string => typeof id === 'string')
        : [],
      boundWorldbookBookIds: Array.isArray(parsed.boundWorldbookBookIds)
        ? parsed.boundWorldbookBookIds.filter((id): id is string => typeof id === 'string')
        : undefined,
      disabledWorldbookEntryIds: Array.isArray(parsed.disabledWorldbookEntryIds)
        ? parsed.disabledWorldbookEntryIds.filter((id): id is string => typeof id === 'string')
        : undefined,
      regexRules: Array.isArray(parsed.regexRules)
        ? (parsed.regexRules as RegexRule[])
        : [],
      memoryNotes: asText(parsed.memoryNotes),
      createdAt: now,
      updatedAt: now,
    };
    return {
      card,
      alternateGreetings: [],
      worldbookEntries: [],
      formatLabel: '夜游原生角色卡',
    };
  }

  // 2. 识别酒馆 V3 / V2 / V1
  const spec = asText(parsed.spec).toLowerCase();
  const hasDataObj =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data);
  const data = (hasDataObj ? parsed.data : parsed) as Record<string, unknown>;

  const name = asText(data.name) || asText(parsed.name);
  if (!name) {
    throw new Error('未在角色卡中找到有效的名称字段（name）。');
  }

  const creator = asText(data.creator);
  const version = asText(data.character_version);
  const creatorNotes = asText(data.creator_notes) || asText(parsed.creatorcomment);
  const firstMes = asText(data.first_mes);
  const altGreetingsRaw = Array.isArray(data.alternate_greetings)
    ? data.alternate_greetings
        .map((g) => (typeof g === 'string' ? g.trim() : ''))
        .filter(Boolean)
    : [];

  const subtitleParts: string[] = [];
  if (creator) subtitleParts.push(`作者：${creator}`);
  if (version) subtitleParts.push(`v${version}`);
  if (subtitleParts.length === 0) subtitleParts.push(spec === 'chara_card_v3' ? '酒馆 V3 角色卡' : '酒馆角色卡');

  const rawDesc = asText(data.description);
  const cardSummary = creatorNotes
    ? creatorNotes.slice(0, 260)
    : rawDesc.slice(0, 200);

  const { book, entries } = extractCharacterBook(data, name, now);
  const regexRules = extractTavernRegexRules(data);
  const postHistory = asText(data.post_history_instructions);

  const tags = Array.isArray(data.tags)
    ? data.tags
        .map((t) => String(t || '').trim())
        .filter(Boolean)
    : [];

  const formatLabel =
    spec === 'chara_card_v3'
      ? `酒馆 V3 (${sourceTag.toUpperCase()})`
      : spec === 'chara_card_v2' || hasDataObj
      ? `酒馆 V2 (${sourceTag.toUpperCase()})`
      : `酒馆 V1 (${sourceTag.toUpperCase()})`;

  const rawAvatar = asText(data.avatar) || asText(parsed.avatarUrl);
  const isUsableAvatarUrl =
    rawAvatar !== '' &&
    rawAvatar.toLowerCase() !== 'none' &&
    (/^(https?:|data:image\/|\/)/i.test(rawAvatar) || sourceTag === 'json');
  const resolvedAvatarUrl =
    sourceTag === 'png' && avatarFallback
      ? /^https?:\/\//i.test(rawAvatar) || /^data:image\//i.test(rawAvatar)
        ? rawAvatar
        : avatarFallback
      : isUsableAvatarUrl
      ? rawAvatar
      : avatarFallback;

  // 去重构建完整开场白序列（主开场白在首位）
  const primaryGreeting = firstMes || altGreetingsRaw[0] || '';
  const allGreetings: string[] = [];
  if (primaryGreeting) allGreetings.push(primaryGreeting);
  for (const g of altGreetingsRaw) {
    if (g && !allGreetings.includes(g)) allGreetings.push(g);
  }

  const card: CharacterCard = {
    id: generateId('char'),
    name: name.slice(0, 60),
    subtitle: subtitleParts.join(' · '),
    avatarUrl: resolvedAvatarUrl,
    description: cardSummary,
    persona: buildPersonaFromTavern(data) || rawDesc || `你是${name}。`,
    emotionStrategy: '',
    openingMessage: primaryGreeting,
    globalBeautify: '',
    openingGreetings: allGreetings,
    outputProtocol: postHistory,
    tags,
    boundWorldbookIds: entries.map((e) => e.id),
    boundWorldbookBookIds: book ? [book.id] : [],
    disabledWorldbookEntryIds: [],
    regexRules,
    memoryNotes: creatorNotes ? `【作者说明】\n${creatorNotes}` : '',
    createdAt: now,
    updatedAt: now,
  };

  return {
    card,
    alternateGreetings: allGreetings.length > 1 ? allGreetings : [],
    worldbookBook: book,
    worldbookEntries: entries,
    formatLabel,
  };
}

/**
 * 统一导入入口：支持酒馆 PNG（V2/V3）、酒馆 JSON（V1/V2/V3）及夜游原生角色卡 JSON
 */
export async function importCharacterCardFile(file: File): Promise<TavernImportResult> {
  const lowerName = file.name.toLowerCase();
  const isPng = file.type === 'image/png' || lowerName.endsWith('.png');

  if (isPng) {
    const buffer = await file.arrayBuffer();
    const { rawJson } = extractTavernJsonFromPng(buffer);
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const compactAvatar = await fileToCompactDataUrl(file);
    return parseCardObject(parsed, compactAvatar, 'png');
  }

  const text = await file.text();
  const parsed = JSON.parse(text) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON 根节点必须为对象。');
  }
  return parseCardObject(parsed, '', 'json');
}
