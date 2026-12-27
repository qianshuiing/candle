import type { ParsedSegment, RegexRule, WorldbookEntry } from '../types/nocturne';

/** 安全替换用户占位符 {{user}} 与角色占位符 {{char}} */
export function interpolateMacros(text: string, userName: string, charName: string): string {
  return text
    .replaceAll('{{user}}', userName || '旅人')
    .replaceAll('{{char}}', charName || '角色');
}

export interface RegexApplyResult {
  output: string;
  errors: Array<{ ruleId: string; ruleName: string; message: string }>;
}

/**
 * 安全应用启用中的正则替换规则（局部捕获非法正则错误，不阻塞聊天渲染）
 */
export function applyRegexRules(
  rawText: string,
  rules: RegexRule[],
  scope: 'display' | 'prompt'
): RegexApplyResult {
  let output = rawText;
  const errors: RegexApplyResult['errors'] = [];

  for (const rule of rules) {
    if (!rule.enabled || rule.scope !== scope || !rule.pattern.trim()) continue;
    try {
      const safeFlags = sanitizeRegexFlags(rule.flags);
      const regex = new RegExp(rule.pattern, safeFlags);
      const trimStrings = Array.isArray(rule.trimStrings)
        ? rule.trimStrings.filter(Boolean)
        : [];
      const rawReplacement = rule.replacement;
      if (trimStrings.length === 0 && !rawReplacement.includes('{{match}}')) {
        output = output.replace(regex, rawReplacement);
      } else {
        output = output.replace(regex, (...args) => {
          const fullMatch = String(args[0] ?? '');
          const groups = args.slice(1, args.length - 2);
          const applyTrim = (val: string) => {
            let next = val;
            for (const ts of trimStrings) {
              next = next.replaceAll(ts, '');
            }
            return next;
          };
          const trimmedFull = applyTrim(fullMatch);
          return rawReplacement
            .replaceAll('{{match}}', () => trimmedFull)
            .replace(/\$(&|0|[1-9]\d?)/g, (tok, key: string) => {
              if (key === '&' || key === '0') return trimmedFull;
              const idx = Number(key) - 1;
              if (idx >= 0 && idx < groups.length && typeof groups[idx] === 'string') {
                return applyTrim(groups[idx]);
              }
              return tok;
            });
        });
      }
    } catch (err) {
      errors.push({
        ruleId: rule.id,
        ruleName: rule.name || '未命名规则',
        message: err instanceof Error ? err.message : '正则表达式语法错误',
      });
    }
  }

  return { output, errors };
}

function sanitizeRegexFlags(flags: string): string {
  const allowed = new Set(['g', 'i', 'm', 's', 'u']);
  const unique: string[] = [];
  for (const ch of flags || 'g') {
    if (allowed.has(ch) && !unique.includes(ch)) unique.push(ch);
  }
  if (!unique.includes('g')) unique.push('g');
  return unique.join('');
}

const BLOCK_HTML_TAGS = new Set([
  'div',
  'section',
  'article',
  'aside',
  'table',
  'details',
  'figure',
  'center',
  'blockquote',
  'header',
  'footer',
  'main',
  'nav',
  'ul',
  'ol',
  'style',
  'script',
]);

const KNOWN_HTML_INLINE_RE =
  /<\/?(?:div|section|article|aside|table|thead|tbody|tfoot|tr|th|td|details|summary|figure|figcaption|center|blockquote|nav|header|footer|main|style|p|span|font|strong|em|b|i|u|s|del|ins|mark|small|sub|sup|ruby|rt|rp|h[1-6]|ul|ol|li|hr|br|a|img|pre|code)(?:\s+[^<>]*)?\/?>/i;

/**
 * 从指定位置查找成对 HTML 块级标签的完整闭合范围（支持多层嵌套，如 <div> 内嵌多个 <div>）
 */
function findBalancedBlockEnd(input: string, startIdx: number, tagName: string): number {
  const lowerTag = tagName.toLowerCase();
  const tagRe = new RegExp(`<(\\/)?${lowerTag}(?=[\\s>/])[^>]*>`, 'gi');
  tagRe.lastIndex = startIdx;

  let depth = 0;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(input)) !== null) {
    const full = m[0];
    const isClosing = Boolean(m[1]);
    const isSelfClosing = /\/\s*>$/.test(full);
    if (isClosing) {
      depth -= 1;
      if (depth === 0) return tagRe.lastIndex;
    } else if (!isSelfClosing) {
      depth += 1;
    }
    if (depth < 0) return -1;
  }
  return -1;
}

/**
 * 判断纯文本片段是否本身就是酒馆常用的 HTML 富文本片段（避免误伤普通中文尖括号）
 */
export function looksLikeHtmlFragment(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.includes('<') || !trimmed.includes('>')) return false;
  // 若出现成对常见排版/语义标签则视为 HTML
  const pairedRe =
    /<(p|span|font|strong|em|b|i|u|s|del|ins|mark|small|sub|sup|ruby|h[1-6]|center|details|table|div|section|article|blockquote|nav|ul|ol|li)\b[^>]*>[\s\S]*?<\/\1>/i;
  if (pairedRe.test(trimmed)) return true;
  if (/<style\b[^>]*>[\s\S]*?<\/style>/i.test(trimmed)) return true;
  if (/<script\b[^>]*>[\s\S]*?<\/script>/i.test(trimmed)) return true;
  if (/<img\b[^>]*src\s*=/i.test(trimmed)) return true;
  if (/<hr\b[^>]*\/?>/i.test(trimmed)) return true;
  return KNOWN_HTML_INLINE_RE.test(trimmed) && /\b(?:style|class|color|align|data-[\w-]+)\s*=/i.test(trimmed);
}

/**
 * 预处理被转义的酒馆 HTML 标记、完整网页外壳（<!DOCTYPE>/<html>/<head>/<body>）及 HTML 注释
 */
function decodeEscapedHtmlIfNeeded(input: string): string {
  let text = input;

  if (text.includes('&lt;') && text.includes('&gt;') && !KNOWN_HTML_INLINE_RE.test(text)) {
    if (
      /&lt;\/?(?:div|section|article|aside|table|details|center|blockquote|style|p|span|font|strong|em|b|i|u|s|mark|br|hr|img)\b/i.test(
        text
      )
    ) {
      text = text
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&amp;/g, '&');
    }
  }

  // 若导入的酒馆卡自带完整 <!DOCTYPE>/<html>/<body> 外壳，剥离外壳但保留 <head> 中的 <style>
  if (/<!doctype\s+html|<html[\s>]|<body[\s>]/i.test(text)) {
    const headStyles: string[] = [];
    text = text.replace(/<head\b[^>]*>([\s\S]*?)<\/head>/gi, (_m, headInner: string) => {
      const styleMatches = headInner.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi);
      if (styleMatches) headStyles.push(...styleMatches);
      return '';
    });
    text = text
      .replace(/<!doctype[^>]*>/gi, '')
      .replace(/<body\b([^>]*)>/gi, (_m, attrs: string) =>
        attrs && attrs.trim() ? `<div ${attrs.trim()}>` : ''
      )
      .replace(/<\/body>/gi, (m, offset: number, full: string) =>
        /<div\b[^>]*>/i.test(full.slice(0, offset)) ? '</div>' : ''
      )
      .replace(/<\/?(?:html|head)\b[^>]*>/gi, '');
    if (headStyles.length > 0) {
      text = `${headStyles.join('\n')}\n${text}`;
    }
  }

  // 移除酒馆常见宏残余 {{trim}}
  if (text.includes('{{trim}}')) {
    text = text.replaceAll('{{trim}}', '');
  }

  // 移除 HTML 注释，防止 <!-- ... --> 直接作为原始文本漏出
  if (text.includes('<!--')) {
    text = text.replace(/<!--[\s\S]*?-->/g, '');
  }

  return text;
}

/**
 * 组合「全局美化」与单页「开场白」：
 * - 若全局美化包含 {{content}} 占位符，则把开场白嵌入其中；
 * - 否则两者同时存在时上下拼接，任一为空时直接返回另一项。
 */
export function composeOpeningContent(globalBeautify?: string, greeting?: string): string {
  const deco = (globalBeautify || '').trim();
  const body = (greeting || '').trim();
  if (!deco) return body;
  if (!body) return deco;
  if (deco.includes('{{content}}')) {
    return deco.replaceAll('{{content}}', body);
  }
  return `${deco}\n\n${body}`;
}

/**
 * 生成角色卡可供翻页选择的完整开场白列表（均已联动全局美化）
 */
export function buildCharacterOpeningList(char: {
  globalBeautify?: string;
  openingMessage?: string;
  openingGreetings?: string[];
}): string[] {
  const greetings = Array.isArray(char.openingGreetings)
    ? char.openingGreetings.map((g) => g.trim()).filter(Boolean)
    : [];
  const hasExplicitGlobal = typeof char.globalBeautify === 'string';
  const deco = hasExplicitGlobal ? char.globalBeautify!.trim() : '';

  if (greetings.length > 0) {
    return greetings.map((g) => composeOpeningContent(deco, g));
  }

  const fallbackSingle =
    composeOpeningContent(deco, '') || (char.openingMessage || '').trim();
  return fallbackSingle ? [fallbackSingle] : [];
}

function pushPlainSegment(segments: ParsedSegment[], raw: string): void {
  const trimmed = raw.trim();
  if (!trimmed) return;
  if (looksLikeHtmlFragment(trimmed)) {
    segments.push({ type: 'html', content: trimmed });
  } else {
    segments.push({ type: 'text', content: trimmed });
  }
}

/**
 * 解析 Mufy / SillyTavern 风格内容：
 * - ```html ... ``` -> 沙盒 HTML 面板
 * - ```svg ... ``` -> 沙盒 SVG 装饰组件
 * - <message>...</message> -> 对话气泡
 * - <scenario>...</scenario> -> 场景卡片
 * - <system>...</system> -> 系统旁白
 * - 裸露的 <svg ...>...</svg> -> 沙盒 SVG 渲染
 * - 裸露的嵌套 HTML 卡片（如 <div style='...'><p>...</p></div>、<details>、<table> 等）-> 沙盒 HTML 渲染
 */
const PHONE_XML_TAGS = new Set([
  'phone',
  'wechat',
  'sms',
  'qq',
  'moments',
  'moment',
  'forum',
  'weibo',
  'status',
  'statusbox',
  'hud',
  'diary',
  'memo',
]);

export function parseRichMessage(rawInput: string): ParsedSegment[] {
  const input = decodeEscapedHtmlIfNeeded(rawInput);
  const segments: ParsedSegment[] = [];
  const nextTokenRe =
    /```(html|svg|phone|wechat|sms|status|hud)\s*\n?([\s\S]*?)```|<(message|scenario|system|phone|wechat|sms|qq|moments|moment|forum|weibo|status|statusbox|hud|diary|memo)(?:\s[^>]*)?>([\s\S]*?)<\/\3>|(<svg[\s\S]*?<\/svg>)|<(div|section|article|aside|table|details|figure|center|blockquote|header|footer|main|nav|ul|ol|style|script)(?=[\s>/])[^>]*>/gi;

  let cursor = 0;

  while (cursor < input.length) {
    nextTokenRe.lastIndex = cursor;
    const match = nextTokenRe.exec(input);
    if (!match) {
      pushPlainSegment(segments, input.slice(cursor));
      break;
    }

    if (match.index > cursor) {
      pushPlainSegment(segments, input.slice(cursor, match.index));
    }

    if (match[1] && match[2] !== undefined) {
      const fenceLang = match[1].toLowerCase();
      const code = match[2].trim();
      if (code) {
        if (fenceLang === 'svg') {
          segments.push({ type: 'svg', content: code });
        } else if (fenceLang === 'html') {
          segments.push({ type: 'html', content: code });
        } else {
          segments.push({ type: 'phone', tag: fenceLang, content: code });
        }
      }
      cursor = nextTokenRe.lastIndex;
    } else if (match[3] && match[4] !== undefined) {
      const tag = match[3].toLowerCase();
      const inner = match[4].trim();
      if (inner) {
        if (PHONE_XML_TAGS.has(tag)) {
          segments.push({ type: 'phone', tag, content: inner });
        } else {
          segments.push({
            type: tag as 'message' | 'scenario' | 'system',
            content: inner,
          });
        }
      }
      cursor = nextTokenRe.lastIndex;
    } else if (match[5]) {
      segments.push({ type: 'svg', content: match[5].trim() });
      cursor = nextTokenRe.lastIndex;
    } else if (match[6] && BLOCK_HTML_TAGS.has(match[6].toLowerCase())) {
      const tagName = match[6].toLowerCase();
      const endIdx = findBalancedBlockEnd(input, match.index, tagName);
      if (endIdx !== -1) {
        const blockHtml = input.slice(match.index, endIdx).trim();
        // style 标签若紧跟着 HTML 块，合并到同一沙盒容器以便样式生效
        if (tagName === 'style') {
          const rest = input.slice(endIdx);
          const leadingWs = rest.match(/^\s*/)?.[0].length || 0;
          const nextBlockMatch = rest
            .slice(leadingWs)
            .match(
              /^<(div|section|article|aside|table|details|figure|center|blockquote|header|footer|main|nav|ul|ol)(?=[\s>/])[^>]*>/i
            );
          if (nextBlockMatch) {
            const targetStart = endIdx + leadingWs;
            const targetEnd = findBalancedBlockEnd(input, targetStart, nextBlockMatch[1]);
            if (targetEnd !== -1) {
              segments.push({ type: 'html', content: input.slice(match.index, targetEnd).trim() });
              cursor = targetEnd;
              continue;
            }
          }
        }
        segments.push({ type: 'html', content: blockHtml });
        cursor = endIdx;
      } else {
        // 没有找到闭合标签时，若后续内容仍包含 HTML 结构，则整体交给沙盒 DOMParser 自动补全闭合，避免泄漏原始标签
        const remaining = input.slice(match.index).trim();
        if (remaining && KNOWN_HTML_INLINE_RE.test(remaining.slice(match[0].length))) {
          segments.push({ type: 'html', content: remaining });
          break;
        }
        pushPlainSegment(segments, match[0]);
        cursor = match.index + match[0].length;
      }
    } else {
      pushPlainSegment(segments, match[0]);
      cursor = nextTokenRe.lastIndex;
    }
  }

  return mergeHtmlAndStyleSegments(segments);
}

/**
 * 合并相邻 HTML 片段，并将同一条消息内独立的 <style> 块汇入 HTML 片段，
 * 避免 <div class="card">...</div><style>.card{...}</style> 被拆到不同 Shadow DOM 导致样式失效。
 */
function mergeHtmlAndStyleSegments(segments: ParsedSegment[]): ParsedSegment[] {
  const isPureStyleOrScript = (content: string) =>
    /^\s*(?:<(?:style|script)\b[^>]*>[\s\S]*?<\/(?:style|script)>\s*)+$/i.test(content);

  const collectedStyles: string[] = [];
  const collectedScripts: string[] = [];
  const withoutStandaloneAssets: ParsedSegment[] = [];
  for (const seg of segments) {
    if (seg.type === 'html' && isPureStyleOrScript(seg.content)) {
      if (/<script\b/i.test(seg.content)) {
        collectedScripts.push(seg.content.trim());
      } else {
        collectedStyles.push(seg.content.trim());
      }
    } else {
      withoutStandaloneAssets.push(seg);
    }
  }

  const merged: ParsedSegment[] = [];
  for (const seg of withoutStandaloneAssets) {
    const prev = merged[merged.length - 1];
    if (seg.type === 'html' && prev && prev.type === 'html') {
      prev.content = `${prev.content}\n${seg.content}`;
    } else {
      merged.push({ ...seg });
    }
  }

  if (collectedStyles.length > 0) {
    const stylePrefix = collectedStyles.join('\n');
    const firstHtml = merged.find((s) => s.type === 'html');
    if (firstHtml) {
      firstHtml.content = `${stylePrefix}\n${firstHtml.content}`;
    } else {
      merged.push({ type: 'html', content: stylePrefix });
    }
  }

  if (collectedScripts.length > 0) {
    const scriptSuffix = collectedScripts.join('\n');
    const firstHtml = merged.find((s) => s.type === 'html');
    if (firstHtml) {
      firstHtml.content = `${firstHtml.content}\n${scriptSuffix}`;
    }
    // 没有任何 HTML 载体时的孤立脚本直接安全丢弃，避免空白气泡
  }

  return merged;
}

/**
 * 清理沙盒 HTML/SVG 中可能存在的危险脚本与事件属性（双重防御，配合 sandbox="" iframe）
 */
export function sanitizeSandboxedMarkup(markup: string): string {
  return markup
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|xlink:href)\s*=\s*(?:"\s*(?:javascript|vbscript):[^"]*"|'\s*(?:javascript|vbscript):[^']*')/gi, '$1="#"');
}

/**
 * 为沙盒渲染生成自带主题变量的完整 srcDoc（禁止脚本执行，支持纯 CSS 排版与 SVG 动画）
 */
export function buildSandboxedSrcDoc(
  content: string,
  kind: 'html' | 'svg',
  theme: 'dark' | 'light'
): string {
  const safeBody = sanitizeSandboxedMarkup(content);
  const fg = theme === 'dark' ? '#f2e8dc' : '#2a1218';
  const muted = theme === 'dark' ? '#ccb9a5' : '#5c3a40';
  const accent = theme === 'dark' ? '#c9a26b' : '#7b2432';
  const surface = theme === 'dark' ? '#211117' : '#f4eadd';
  const border = theme === 'dark' ? 'rgba(201,162,107,0.28)' : 'rgba(123,36,50,0.22)';

  const bodyHtml =
    kind === 'svg'
      ? `<div class="svg-stage">${safeBody}</div>`
      : safeBody;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: https:; style-src 'unsafe-inline';" />
<style>
  :root {
    color-scheme: ${theme};
    --n-fg: ${fg};
    --n-muted: ${muted};
    --n-accent: ${accent};
    --n-surface: ${surface};
    --n-border: ${border};
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 2px;
    background: transparent;
    color: var(--n-fg);
    font-family: "Noto Serif SC", "Lora", Georgia, serif;
    font-size: 14px;
    line-height: 1.65;
    overflow-x: hidden;
  }
  .svg-stage {
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 4px 0;
  }
  .svg-stage svg {
    max-width: 100%;
    height: auto;
    display: block;
  }
  img { max-width: 100%; height: auto; border-radius: 6px; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`;
}

/**
 * 简单安全的 CSS 选择器作用域包装器，避免用户自定义 CSS 破坏其他页面布局
 * 对 @keyframes / @media 保留原样，普通规则自动限定在指定根选择器内
 */
export function scopeCustomCssToContainer(rawCss: string, rootSelector: string): string {
  const cleaned = rawCss
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<style[^>]*>|<\/style>/gi, '')
    .replace(/@import[^;]+;/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/url\s*\(\s*['"]?\s*(?:javascript|vbscript):[^)]*\)/gi, 'none')
    .trim();

  if (!cleaned) return '';

  const result: string[] = [];
  let i = 0;
  while (i < cleaned.length) {
    const open = cleaned.indexOf('{', i);
    if (open === -1) break;
    const header = cleaned.slice(i, open).trim();

    let depth = 1;
    let cursor = open + 1;
    while (cursor < cleaned.length && depth > 0) {
      if (cleaned[cursor] === '{') depth++;
      else if (cleaned[cursor] === '}') depth--;
      cursor++;
    }
    const body = cleaned.slice(open + 1, cursor - 1).trim();

    if (/^@(keyframes|font-face)/i.test(header)) {
      result.push(`${header} { ${body} }`);
    } else if (/^@(media|supports)/i.test(header)) {
      result.push(`${header} { ${scopeCustomCssToContainer(body, rootSelector)} }`);
    } else if (header) {
      const scopedSelectors = header
        .split(',')
        .map((sel) => sel.trim())
        .filter(Boolean)
        .map((sel) => {
          if (sel.startsWith(rootSelector)) return sel;
          if (/^:root\b|^html\b|^body\b/.test(sel)) {
            return sel.replace(/^(?::root|html|body)\b/, rootSelector);
          }
          return `${rootSelector} ${sel}`;
        })
        .join(', ');
      result.push(`${scopedSelectors} { ${body} }`);
    }

    i = cursor;
  }

  return result.join('\n');
}

export function scopeCustomCssToChat(rawCss: string): string {
  return scopeCustomCssToContainer(rawCss, '#nocturne_chat_root');
}

export function scopeCustomCssToSplash(rawCss: string): string {
  return scopeCustomCssToContainer(rawCss, '#nocturne_splash_root');
}

export function scopeCustomCssToApp(rawCss: string): string {
  return scopeCustomCssToContainer(rawCss, '#nocturne_app_shell');
}

export interface WorldbookMatchReason {
  entry: WorldbookEntry;
  reason: 'constant' | 'keyword' | 'referenced';
  matchedKeywords?: string[];
  referencedByTitle?: string;
}

export interface WorldbookMatchResult {
  matched: WorldbookEntry[];
  reasons: Record<string, WorldbookMatchReason>;
  blockedRestricted: WorldbookEntry[];
}

/**
 * 世界书按需调用与递归引用匹配引擎：
 * - 尊重所属书册 enabled 状态与条目自身 enabled 状态
 * - 受限且未解锁（status === 'restricted' && !unlocked）的条目会被拦截，严防提前剧透
 * - 支持常驻注入与关键词触发
 * - 支持条目间的关联引用（referencedIds）：命中条目引用的其他有效条目会按需连带读取
 */
export function matchWorldbookEntriesDetailed(
  entries: WorldbookEntry[],
  contextText: string,
  allowedIds?: string[],
  books?: Array<{ id: string; enabled: boolean }>,
  boundBookIds?: string[],
  disabledEntryIds?: string[]
): WorldbookMatchResult {
  const normalized = contextText.toLowerCase();
  const hasBookFilter = Array.isArray(boundBookIds) && boundBookIds.length > 0;
  const boundBookSet = new Set(boundBookIds || []);
  const disabledSet = new Set(disabledEntryIds || []);
  const hasLegacyFilter = !hasBookFilter && Array.isArray(allowedIds) && allowedIds.length > 0;
  const legacyAllowedSet = new Set(allowedIds || []);
  const bookEnabledMap = new Map<string, boolean>();
  if (books) {
    for (const b of books) bookEnabledMap.set(b.id, b.enabled);
  }

  const isBookEnabled = (entry: WorldbookEntry) => {
    if (!books || !entry.bookId) return true;
    return bookEnabledMap.has(entry.bookId) ? Boolean(bookEnabledMap.get(entry.bookId)) : true;
  };

  const entryById = new Map<string, WorldbookEntry>();
  for (const e of entries) entryById.set(e.id, e);

  const reasons: Record<string, WorldbookMatchReason> = {};
  const blockedMap = new Map<string, WorldbookEntry>();
  const queue: WorldbookEntry[] = [];

  for (const entry of entries) {
    if (!entry.enabled || !isBookEnabled(entry)) continue;
    // 角色级显式关闭的条目（即便为常驻）也不注入
    if (disabledSet.has(entry.id)) continue;
    if (hasBookFilter) {
      if (!entry.bookId || !boundBookSet.has(entry.bookId)) continue;
    } else if (hasLegacyFilter) {
      if (!legacyAllowedSet.has(entry.id) && !entry.constant) continue;
    }

    const isLockedRestricted = entry.status === 'restricted' && !entry.unlocked;
    const matchedKws = entry.keywords
      .map((kw) => kw.trim())
      .filter((kw) => kw && normalized.includes(kw.toLowerCase()));

    if (entry.constant || matchedKws.length > 0) {
      if (isLockedRestricted) {
        blockedMap.set(entry.id, entry);
        continue;
      }
      reasons[entry.id] = entry.constant
        ? { entry, reason: 'constant' }
        : { entry, reason: 'keyword', matchedKeywords: matchedKws };
      queue.push(entry);
    }
  }

  // 递归展开引用关系（限制深度防止环路）
  let safety = 0;
  const maxExpansions = 64;
  let cursor = 0;
  while (cursor < queue.length && safety < maxExpansions) {
    const current = queue[cursor++];
    safety++;
    const refs = current.referencedIds || [];
    for (const refId of refs) {
      if (reasons[refId]) continue;
      const target = entryById.get(refId);
      if (!target || !target.enabled || !isBookEnabled(target)) continue;
      if (disabledSet.has(target.id)) continue;
      if (target.status === 'restricted' && !target.unlocked) {
        blockedMap.set(target.id, target);
        continue;
      }
      reasons[target.id] = {
        entry: target,
        reason: 'referenced',
        referencedByTitle: current.title,
      };
      queue.push(target);
    }
  }

  const matched = queue.sort((a, b) => b.priority - a.priority);
  return {
    matched,
    reasons,
    blockedRestricted: Array.from(blockedMap.values()),
  };
}

/**
 * 兼容旧签名：计算当前对话文本命中的世界书词条
 */
export function matchWorldbookEntries(
  entries: WorldbookEntry[],
  contextText: string,
  allowedIds?: string[],
  books?: Array<{ id: string; enabled: boolean }>,
  boundBookIds?: string[],
  disabledEntryIds?: string[]
): WorldbookEntry[] {
  return matchWorldbookEntriesDetailed(
    entries,
    contextText,
    allowedIds,
    books,
    boundBookIds,
    disabledEntryIds
  ).matched;
}
