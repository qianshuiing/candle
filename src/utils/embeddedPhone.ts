import type {
  CharacterCard,
  ChatMessage,
  RegexRule,
} from '../types/nocturne';
import {
  applyRegexRules,
  interpolateMacros,
  looksLikeHtmlFragment,
  parseRichMessage,
} from './parser';

export type EmbeddedPhoneSourceKind = 'extension' | 'latest-message';

export interface EmbeddedPhonePanel {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  kind: 'html' | 'script';
  source: EmbeddedPhoneSourceKind;
  html: string;
  scriptKey?: string;
  sizeBytes?: number;
  buttonNames?: string[];
  isInteractive: boolean;
  messageId?: string;
}

export interface EmbeddedPhoneExtractionResult {
  hasEmbeddedPhone: boolean;
  panels: EmbeddedPhonePanel[];
  primaryPanel: EmbeddedPhonePanel | null;
}

const EXPLICIT_PHONE_TAGS = new Set([
  'phone',
  'wechat',
  'qq',
  'sms',
  'moments',
  'moment',
  'forum',
  'weibo',
]);

const INTERACTIVE_MARKUP_RE =
  /<script(?![^>]*\bsrc\s*=)[^>]*>[\s\S]+?<\/script>|\son(?:click|change|input)\s*=|<input\b[^>]*type\s*=\s*['"]?(?:radio|checkbox)['"]?/i;

const PHONE_TAG_LABELS: Record<string, string> = {
  phone: '角色卡小手机',
  wechat: '微信界面',
  qq: 'QQ 界面',
  sms: '短信界面',
  moments: '朋友圈',
  moment: '朋友圈',
  forum: '论坛 / 社区',
  weibo: '微博 / 热搜',
};

const SOURCE_LABELS: Record<EmbeddedPhoneSourceKind, string> = {
  extension: '角色卡自带独立小手机',
  'latest-message': '来自对话中的手机消息界面',
};

/** 仅允许包含真实 HTML/SVG/CSS/脚本片段的内容进入 HTML 小手机沙盒 */
function hasSubstantialMarkup(html: string): boolean {
  const trimmed = html.trim();
  if (trimmed.length < 40) return false;
  return looksLikeHtmlFragment(trimmed) || /<svg[\s>]/i.test(trimmed);
}

/** 从一段 HTML 中提取可读标题（优先取 fallback / <title>，否则回退标签名） */
function inferPanelTitle(tag: string, html: string, fallback?: string): string {
  if (fallback && fallback.trim()) return fallback.trim().slice(0, 28);
  const titleMatch = html.match(/<title\b[^>]*>([^<]{1,36})<\/title>/i);
  if (titleMatch?.[1]?.trim()) return titleMatch[1].trim().slice(0, 28);
  const mapped = PHONE_TAG_LABELS[tag.toLowerCase()];
  if (mapped) return mapped;
  return '角色卡小手机';
}

function makePanelSignature(kind: 'html' | 'script', tag: string, keyText: string): string {
  const normalized = keyText.replace(/\s+/g, ' ').trim();
  const sample = normalized.slice(0, 140) + ':' + normalized.length;
  return `${kind}::${tag.toLowerCase()}::${sample}`;
}

/**
 * 提取当前角色卡真正自带的独立小手机：
 * 1. 角色卡导入时从酒馆 `extensions` / `tavern_helper.scripts` 提取的独立小手机应用
 *    （例如《龙族remake》自带的「龙族小手机」，或其他角色卡的独立 JS/HTML 小手机插件）
 * 2. 最新对话回复中显式包裹的 `<phone>/<wechat>/<qq>/<sms>/<moments>/<forum>/<weibo>` 富 UI 标签
 *
 * 注意：故意不再把角色卡的正文美化、欢迎页（如 `<longzu_welcome>`）、开场白（如 `<start>`）、
 * 状态栏或变量更新正则强行塞进小手机——那些属于角色卡自身的主剧情体验，不应被挪进小手机。
 * 若当前角色卡没有独立小手机插件，也没有显式手机消息标签，则返回 `hasEmbeddedPhone: false`，
 * 自动使用夜游内置小手机。
 */
export function extractEmbeddedPhonePanels(params: {
  character: CharacterCard;
  messages: ChatMessage[];
  globalRegexRules: RegexRule[];
  userName: string;
}): EmbeddedPhoneExtractionResult {
  const { character, messages, globalRegexRules, userName } = params;
  const combinedRules = [...globalRegexRules, ...(character.regexRules || [])];

  const panels: EmbeddedPhonePanel[] = [];
  const seenSignatures = new Set<string>();
  const seenLiveTags = new Set<string>();

  const pushPanel = (panel: EmbeddedPhonePanel, dedupeByTag = false) => {
    const keyText = panel.scriptKey ? `scriptKey:${panel.scriptKey}` : panel.html.trim();
    if (!keyText) return;
    if (dedupeByTag && seenLiveTags.has(panel.tag.toLowerCase())) return;
    const sig = makePanelSignature(panel.kind, panel.tag, keyText);
    if (seenSignatures.has(sig)) return;
    seenSignatures.add(sig);
    if (dedupeByTag) seenLiveTags.add(panel.tag.toLowerCase());
    panels.push(panel);
  };

  // 1. 优先加载角色卡自带的独立小手机插件（tavern_helper.scripts / extensions.phone 等）
  for (const extPlugin of character.embeddedPhonePlugins || []) {
    const kind: 'html' | 'script' = extPlugin.kind === 'script' ? 'script' : 'html';
    if (kind === 'script') {
      if (!extPlugin.scriptKey && extPlugin.html.trim().length < 120) continue;
      pushPanel({
        id: `ext_${extPlugin.id}`,
        title: (extPlugin.title || '角色卡小手机').slice(0, 28),
        subtitle: SOURCE_LABELS.extension,
        tag: 'phone',
        kind: 'script',
        source: 'extension',
        html: extPlugin.scriptKey ? '' : extPlugin.html,
        scriptKey: extPlugin.scriptKey,
        sizeBytes: extPlugin.sizeBytes ?? extPlugin.html.length,
        buttonNames: extPlugin.buttonNames,
        isInteractive: true,
      });
    } else {
      const htmlContent = extPlugin.scriptKey
        ? ''
        : interpolateMacros(extPlugin.html, userName, character.name);
      if (!extPlugin.scriptKey && !hasSubstantialMarkup(htmlContent)) continue;
      pushPanel({
        id: `ext_${extPlugin.id}`,
        title: inferPanelTitle('phone', htmlContent, extPlugin.title),
        subtitle: '角色卡自带小手机界面',
        tag: 'phone',
        kind: 'html',
        source: 'extension',
        html: htmlContent,
        scriptKey: extPlugin.scriptKey,
        sizeBytes: extPlugin.sizeBytes ?? htmlContent.length,
        buttonNames: extPlugin.buttonNames,
        isInteractive: Boolean(extPlugin.scriptKey) || INTERACTIVE_MARKUP_RE.test(htmlContent),
      });
    }
  }

  // 2. 扫描最新 AI 回复中显式包裹的真实小手机标签（不含正文美化、开场白、欢迎页和变量更新）
  const assistantMessages = [...messages]
    .filter((m) => m.role === 'assistant' && m.content?.trim())
    .reverse()
    .slice(0, 12);

  for (const msg of assistantMessages) {
    const interpolated = interpolateMacros(msg.content, userName, character.name);
    const transformed = applyRegexRules(interpolated, combinedRules, 'display').output;
    const segments = parseRichMessage(transformed);

    for (let idx = 0; idx < segments.length; idx++) {
      const seg = segments[idx];
      if (seg.type !== 'phone') continue;
      const lowerTag = seg.tag.toLowerCase();
      if (!EXPLICIT_PHONE_TAGS.has(lowerTag)) continue;
      const isRich =
        hasSubstantialMarkup(seg.content) || INTERACTIVE_MARKUP_RE.test(seg.content);
      if (!isRich) continue;

      pushPanel(
        {
          id: `msg_${msg.id}_${idx}`,
          title: inferPanelTitle(lowerTag, seg.content),
          subtitle: SOURCE_LABELS['latest-message'],
          tag: lowerTag,
          kind: 'html',
          source: 'latest-message',
          html: seg.content,
          isInteractive: INTERACTIVE_MARKUP_RE.test(seg.content),
          messageId: msg.id,
        },
        true
      );
    }
  }

  // 独立插件小手机永远排在首位，其次为最新消息里的显式手机标签面板
  const sorted = [...panels].sort((a, b) => {
    const score = (p: EmbeddedPhonePanel) => {
      let s = 0;
      if (p.source === 'extension') s += 500;
      else s += 200;
      if (p.kind === 'script') s += 120;
      if (p.tag === 'phone') s += 40;
      else if (p.tag === 'wechat' || p.tag === 'sms') s += 30;
      if (p.isInteractive) s += 20;
      return s;
    };
    return score(b) - score(a);
  });

  return {
    hasEmbeddedPhone: sorted.length > 0,
    panels: sorted,
    primaryPanel: sorted[0] ?? null,
  };
}
