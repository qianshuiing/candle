import { DEFAULT_WORLDBOOK_SYSTEM_RULE } from '../data/defaults';
import type {
  CharacterCard,
  EmbeddedPhonePluginRecord,
  RegexRule,
  WorldbookBook,
  WorldbookEntry,
} from '../types/nocturne';
import { detectPhoneFeatures } from './phoneDetector';
import { generateId } from './storage';

export interface TavernImportResult {
  card: CharacterCard;
  alternateGreetings: string[];
  worldbookBook?: WorldbookBook;
  worldbookEntries: WorldbookEntry[];
  pendingPluginScripts?: Record<string, string>;
  formatLabel: string;
}

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const latin1Decoder = new TextDecoder('latin1');
const utf8Decoder = new TextDecoder('utf-8');

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function decodeLatin1(bytes: Uint8Array, start: number, end: number): string {
  return latin1Decoder.decode(bytes.subarray(start, end));
}

/** 尝试解压 PNG zTXt / 压缩 iTXt 的 zlib/deflate 数据块 */
async function inflatePngBytes(compressed: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  for (const format of ['deflate', 'deflate-raw'] as const) {
    try {
      const ds = new DecompressionStream(format);
      const stream = new Blob([copy]).stream().pipeThrough(ds);
      const buf = await withTimeout(
        new Response(stream).arrayBuffer(),
        5000,
        'PNG 压缩数据解压超时。'
      );
      return new Uint8Array(buf);
    } catch {
      // 尝试下一个 deflate 格式
    }
  }
  return null;
}

/** 将 Base64 字符串安全解码为 UTF-8 文本（避免中文/日文/Emoji 乱码及超长卡顿） */
function base64ToUtf8(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded =
    cleaned.length % 4 === 0 ? cleaned : cleaned + '='.repeat(4 - (cleaned.length % 4));
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return utf8Decoder.decode(bytes);
}

/**
 * 从酒馆 PNG 角色卡中提取 `ccv3` 或 `chara` 文本块（支持 tEXt、iTXt（含压缩）与 zTXt）
 */
async function extractTavernJsonFromPng(buffer: ArrayBuffer): Promise<{
  rawJson: string;
  keyword: 'ccv3' | 'chara';
}> {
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
  let foundCharaRaw = false;
  let foundCcv3Raw = false;
  let offset = 8;

  while (offset + 12 <= bytes.length) {
    const length = readUint32BE(bytes, offset);
    const type = decodeLatin1(bytes, offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (length > bytes.length || dataEnd > bytes.length) break;

    if (type === 'tEXt') {
      let sep = dataStart;
      while (sep < dataEnd && bytes[sep] !== 0) sep++;
      const keyword = decodeLatin1(bytes, dataStart, sep).toLowerCase();
      if (keyword === 'chara' || keyword === 'ccv3') {
        const value = decodeLatin1(bytes, sep + 1, dataEnd);
        if (keyword === 'ccv3') foundCcv3 = value;
        else foundChara = value;
      }
    } else if (type === 'zTXt') {
      let sep = dataStart;
      while (sep < dataEnd && bytes[sep] !== 0) sep++;
      const keyword = decodeLatin1(bytes, dataStart, sep).toLowerCase();
      if ((keyword === 'chara' || keyword === 'ccv3') && sep + 2 <= dataEnd) {
        const inflated = await inflatePngBytes(bytes.subarray(sep + 2, dataEnd));
        if (inflated) {
          const value = latin1Decoder.decode(inflated);
          if (keyword === 'ccv3') foundCcv3 = value;
          else foundChara = value;
        }
      }
    } else if (type === 'iTXt') {
      let sep = dataStart;
      while (sep < dataEnd && bytes[sep] !== 0) sep++;
      const keyword = decodeLatin1(bytes, dataStart, sep).toLowerCase();
      if ((keyword === 'chara' || keyword === 'ccv3') && sep + 3 < dataEnd) {
        const compressionFlag = bytes[sep + 1];
        let cursor = sep + 3; // 跳过 compressionMethod
        while (cursor < dataEnd && bytes[cursor] !== 0) cursor++; // language tag
        cursor++;
        while (cursor < dataEnd && bytes[cursor] !== 0) cursor++; // translated keyword
        cursor++;
        if (cursor <= dataEnd) {
          let payloadBytes: Uint8Array | null = bytes.subarray(cursor, dataEnd);
          if (compressionFlag === 1) {
            payloadBytes = await inflatePngBytes(payloadBytes);
          }
          if (payloadBytes) {
            const value = utf8Decoder.decode(payloadBytes);
            const trimmed = value.trim();
            const isDirectJson = trimmed.startsWith('{');
            if (keyword === 'ccv3') {
              foundCcv3 = value;
              foundCcv3Raw = isDirectJson;
            } else {
              foundChara = value;
              foundCharaRaw = isDirectJson;
            }
          }
        }
      }
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4; // 跳过 CRC
  }

  if (foundCcv3) {
    return {
      rawJson: foundCcv3Raw ? foundCcv3 : base64ToUtf8(foundCcv3),
      keyword: 'ccv3',
    };
  }
  if (foundChara) {
    return {
      rawJson: foundCharaRaw ? foundChara : base64ToUtf8(foundChara),
      keyword: 'chara',
    };
  }
  throw new Error('未在该 PNG 中检测到酒馆角色卡数据（chara / ccv3）。');
}

/** 压缩 PNG 封面以适配本地存储，并带超时保护避免大图卡死 */
async function fileToCompactDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    let settled = false;
    let objectUrl = '';

    const finish = (val: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // 忽略释放异常
        }
      }
      resolve(val);
    };

    const timer = window.setTimeout(() => {
      finish('');
    }, 4500);

    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      finish('');
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 640;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) {
          finish('');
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
          finish('');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        finish(canvas.toDataURL('image/jpeg', 0.84));
      } catch {
        finish('');
      }
    };
    img.onerror = () => finish('');
    img.src = objectUrl;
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
    const markdownOnly = Boolean(rec.markdownOnly);
    const promptOnly = Boolean(rec.promptOnly);
    const scope: 'display' | 'prompt' = promptOnly
      ? 'prompt'
      : markdownOnly
      ? 'display'
      : placement.length === 1 && placement[0] === 1
      ? 'prompt'
      : 'display';

    const trimStrings = Array.isArray(rec.trimStrings)
      ? rec.trimStrings.map((s) => String(s || '')).filter(Boolean)
      : undefined;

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
      ...(trimStrings && trimStrings.length > 0 ? { trimStrings } : {}),
    });
  }
  return rules;
}

const PHONE_EXT_KEY_RE = /(?:phone|mobile|wechat|sms|tavern_helper|js_slash_runner|mini_?app|widget|ui)/i;
const PHONE_SCRIPT_NAME_RE = /(?:小手机|手机|phone|wechat|微信|通讯录?|终端|terminal|桌面|mini-?app|eva|诺玛)/i;
const NON_PHONE_SCRIPT_NAME_RE = /^(?:mvu|zod|schema|var|variable|magvarupdate|regex|beautify)$/i;
const EXT_HTML_MARKUP_RE = /<(?:div|section|style|script|table|svg|details|article|main|header|nav)\b/i;
const STANDALONE_JS_UI_RE = /(?:attachShadow|createElement\s*\(|innerHTML|insertAdjacentHTML|appendChild|shadowRoot)/;
const STANDALONE_JS_PHONE_RE =
  /(?:phone|小手机|手机|dp-orb|dp-phone|contacts|messages|forum|dock|app-registry|LongzuWhitePhone|EVA|诺玛|tabbar|homescreen|wechat|sms)/i;
const INLINE_PLUGIN_SIZE_LIMIT = 120_000;

/** 判断一段酒馆 tavern_helper 纯 JS 脚本是否是自带独立小手机应用（而非 mvu/ZOD 变量同步或外链加载器） */
function isStandalonePhoneScript(name: string, code: string): boolean {
  const trimmed = code.trim();
  if (trimmed.length < 240) return false;
  // 排除纯 ES import 外链加载器（例如 mvu）和纯 Zod schema 注册脚本
  if (/^\s*import\s+['"]https?:\/\//i.test(trimmed) && !STANDALONE_JS_UI_RE.test(trimmed)) {
    return false;
  }
  if (/registerMvuSchema\s*\(/.test(trimmed) && !STANDALONE_JS_UI_RE.test(trimmed)) {
    return false;
  }
  // 排除纯顶级 ES 模块且无 DOM 构建的脚本
  if (/(?:^|\n|;)\s*export\s+(?:default|const|function|class)\b/.test(trimmed) && !STANDALONE_JS_UI_RE.test(trimmed)) {
    return false;
  }

  const trimmedName = name.trim();
  const hasUi = STANDALONE_JS_UI_RE.test(trimmed);
  if (!hasUi) return false;

  if (PHONE_SCRIPT_NAME_RE.test(trimmedName)) {
    return true;
  }
  if (NON_PHONE_SCRIPT_NAME_RE.test(trimmedName)) {
    return false;
  }
  // 若脚本名字未明确写“小手机”，仅在体积较大且包含明确手机/应用界面特征时识别
  if (trimmed.length >= 2000 && STANDALONE_JS_PHONE_RE.test(trimmed)) {
    return true;
  }
  return false;
}

function extractButtonNames(itemRec: Record<string, unknown>): string[] {
  const btnObj = itemRec.button;
  if (!btnObj || typeof btnObj !== 'object' || Array.isArray(btnObj)) return [];
  const rawButtons = (btnObj as Record<string, unknown>).buttons;
  if (!Array.isArray(rawButtons)) return [];
  return rawButtons
    .map((b) => (b && typeof b === 'object' ? asText((b as Record<string, unknown>).name) : ''))
    .filter(Boolean)
    .slice(0, 8);
}

/**
 * 从酒馆角色卡 data.extensions（如 tavern_helper、phone、mini_phone、js_slash_runner 等）
 * 提取可独立运行的角色卡自带小手机插件（同时支持纯 JS 独立小手机脚本与 HTML/CSS/JS 小手机面板）。
 */
function extractTavernEmbeddedPhones(data: Record<string, unknown>): {
  plugins: EmbeddedPhonePluginRecord[];
  pendingScripts: Record<string, string>;
} {
  const ext = data.extensions;
  if (!ext || typeof ext !== 'object' || Array.isArray(ext)) {
    return { plugins: [], pendingScripts: {} };
  }

  const extRec = ext as Record<string, unknown>;
  const results: EmbeddedPhonePluginRecord[] = [];
  const pendingScripts: Record<string, string> = {};
  const seen = new Set<string>();

  const pushHtmlCandidate = (
    title: string,
    rawHtml: string,
    source: EmbeddedPhonePluginRecord['source'],
    buttonNames?: string[]
  ) => {
    const html = rawHtml.trim();
    if (html.length < 120 || !EXT_HTML_MARKUP_RE.test(html)) return;
    const key = `html:${html.length}:${html.slice(0, 120)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const id = generateId('ephone');
    const sizeBytes = html.length;
    if (sizeBytes >= INLINE_PLUGIN_SIZE_LIMIT) {
      const scriptKey = `${id}_html`;
      pendingScripts[scriptKey] = html;
      results.push({
        id,
        title: (title || '角色卡小手机').slice(0, 32),
        html: '',
        source,
        kind: 'html',
        scriptKey,
        sizeBytes,
        ...(buttonNames && buttonNames.length > 0 ? { buttonNames } : {}),
      });
    } else {
      results.push({
        id,
        title: (title || '角色卡小手机').slice(0, 32),
        html,
        source,
        kind: 'html',
        sizeBytes,
        ...(buttonNames && buttonNames.length > 0 ? { buttonNames } : {}),
      });
    }
  };

  const pushScriptCandidate = (
    title: string,
    rawCode: string,
    source: EmbeddedPhonePluginRecord['source'],
    buttonNames?: string[]
  ) => {
    const code = rawCode.trim();
    if (!isStandalonePhoneScript(title, code)) return;
    const key = `script:${code.length}:${code.slice(0, 120)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const id = generateId('ephone');
    const sizeBytes = code.length;
    if (sizeBytes >= INLINE_PLUGIN_SIZE_LIMIT) {
      const scriptKey = `${id}_js`;
      pendingScripts[scriptKey] = code;
      results.push({
        id,
        title: (title || '角色卡小手机').slice(0, 32),
        html: '',
        source,
        kind: 'script',
        scriptKey,
        sizeBytes,
        ...(buttonNames && buttonNames.length > 0 ? { buttonNames } : {}),
      });
    } else {
      results.push({
        id,
        title: (title || '角色卡小手机').slice(0, 32),
        html: code,
        source,
        kind: 'script',
        sizeBytes,
        ...(buttonNames && buttonNames.length > 0 ? { buttonNames } : {}),
      });
    }
  };

  const inspectValue = (
    val: unknown,
    hintTitle: string,
    source: EmbeddedPhonePluginRecord['source'],
    depth = 0
  ) => {
    if (depth > 4 || val == null) return;
    if (typeof val === 'string') {
      if (EXT_HTML_MARKUP_RE.test(val) && !val.trimStart().startsWith("'use strict'")) {
        pushHtmlCandidate(hintTitle, val, source);
      } else {
        pushScriptCandidate(hintTitle, val, source);
      }
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const itemRec = item as Record<string, unknown>;
          // 跳过被作者明确禁用的脚本
          if (itemRec.enabled === false || itemRec.disabled === true) continue;
          const itemTitle =
            asText(itemRec.name) ||
            asText(itemRec.title) ||
            asText(itemRec.scriptName) ||
            hintTitle;
          const itemType = asText(itemRec.type).toLowerCase();
          const buttonNames = extractButtonNames(itemRec);

          const rawContent =
            asText(itemRec.content) ||
            asText(itemRec.code) ||
            asText(itemRec.script);
          const rawHtml =
            asText(itemRec.html) ||
            asText(itemRec.template) ||
            asText(itemRec.ui) ||
            asText(itemRec.markup);

          if (rawHtml && EXT_HTML_MARKUP_RE.test(rawHtml)) {
            pushHtmlCandidate(itemTitle, rawHtml, source, buttonNames);
          } else if (rawContent) {
            if (itemType === 'script' || isStandalonePhoneScript(itemTitle, rawContent)) {
              pushScriptCandidate(itemTitle, rawContent, source, buttonNames);
            } else if (EXT_HTML_MARKUP_RE.test(rawContent)) {
              pushHtmlCandidate(itemTitle, rawContent, source, buttonNames);
            }
          } else {
            inspectValue(itemRec, itemTitle, source, depth + 1);
          }
        } else if (typeof item === 'string') {
          inspectValue(item, hintTitle, source, depth + 1);
        }
      }
      return;
    }
    if (typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      for (const [k, v] of Object.entries(obj)) {
        if (
          typeof v === 'string' &&
          (PHONE_EXT_KEY_RE.test(k) || /^(?:html|content|template|ui|markup|code)$/i.test(k))
        ) {
          const title = asText(obj.name) || asText(obj.title) || k;
          if (EXT_HTML_MARKUP_RE.test(v) && !v.trimStart().startsWith("'use strict'")) {
            pushHtmlCandidate(title, v, source);
          } else {
            pushScriptCandidate(title, v, source);
          }
        } else if (v && typeof v === 'object') {
          const nextTitle =
            asText((v as Record<string, unknown>).name) ||
            asText((v as Record<string, unknown>).title) ||
            hintTitle ||
            k;
          inspectValue(v, nextTitle, source, depth + 1);
        }
      }
    }
  };

  for (const [key, value] of Object.entries(extRec)) {
    if (key === 'regex_scripts') continue;
    if (!PHONE_EXT_KEY_RE.test(key)) continue;
    const source: EmbeddedPhonePluginRecord['source'] =
      /tavern_helper|js_slash_runner/i.test(key) ? 'tavern-helper' : 'extension';
    inspectValue(value, key === 'tavern_helper' ? '角色卡扩展小手机' : key, source, 0);
  }

  return { plugins: results, pendingScripts };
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
      embeddedPhonePlugins: Array.isArray(parsed.embeddedPhonePlugins)
        ? (parsed.embeddedPhonePlugins as EmbeddedPhonePluginRecord[])
        : undefined,
      memoryNotes: asText(parsed.memoryNotes),
      createdAt: now,
      updatedAt: now,
    };
    card.phoneDetection = detectPhoneFeatures(card, []);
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
  if (subtitleParts.length === 0) {
    subtitleParts.push(spec === 'chara_card_v3' ? '酒馆 V3 角色卡' : '酒馆角色卡');
  }

  const rawDesc = asText(data.description);
  const cardSummary = creatorNotes
    ? creatorNotes.slice(0, 260)
    : rawDesc.slice(0, 200);

  const { book, entries } = extractCharacterBook(data, name, now);
  const regexRules = extractTavernRegexRules(data);
  const { plugins: embeddedPhonePlugins, pendingScripts: pendingPluginScripts } =
    extractTavernEmbeddedPhones(data);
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
    ...(embeddedPhonePlugins.length > 0 ? { embeddedPhonePlugins } : {}),
    memoryNotes: creatorNotes ? `【作者说明】\n${creatorNotes}` : '',
    createdAt: now,
    updatedAt: now,
  };

  card.phoneDetection = detectPhoneFeatures(card, entries);

  return {
    card,
    alternateGreetings: allGreetings.length > 1 ? allGreetings : [],
    worldbookBook: book,
    worldbookEntries: entries,
    ...(Object.keys(pendingPluginScripts).length > 0 ? { pendingPluginScripts } : {}),
    formatLabel,
  };
}

/**
 * 直接从粘贴的 JSON 文本导入角色卡（在浏览器/内嵌窗口限制选文件时可直接应急使用）
 */
export function importCharacterCardJsonText(rawText: string): TavernImportResult {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    throw new Error('请先粘贴角色卡 JSON 内容。');
  }
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON 根节点必须为对象。');
  }
  return parseCardObject(parsed, '', 'json');
}

/**
 * 统一导入入口：支持酒馆 PNG（V2/V3，含 tEXt/iTXt/zTXt 压缩块）、酒馆 JSON（V1/V2/V3）及夜游原生角色卡 JSON
 */
export async function importCharacterCardFile(file: File): Promise<TavernImportResult> {
  const lowerName = file.name.toLowerCase();
  const isPng = file.type === 'image/png' || lowerName.endsWith('.png');

  if (isPng) {
    const buffer = await withTimeout(
      file.arrayBuffer(),
      15000,
      '读取 PNG 文件超时，请尝试将文件另存后重试或改用 JSON 导入。'
    );
    const { rawJson } = await extractTavernJsonFromPng(buffer);
    const parsed = JSON.parse(rawJson.replace(/^\uFEFF/, '')) as Record<string, unknown>;
    const compactAvatar = await fileToCompactDataUrl(file);
    return parseCardObject(parsed, compactAvatar, 'png');
  }

  const text = await withTimeout(
    file.text(),
    15000,
    '读取 JSON 文件超时，请改用「粘贴导入」功能。'
  );
  return importCharacterCardJsonText(text);
}
