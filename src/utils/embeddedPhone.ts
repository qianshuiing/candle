import type {
  CharacterCard,
  ChatMessage,
  RegexRule,
} from '../types/nocturne';
import {
  applyRegexRules,
  buildCharacterOpeningList,
  interpolateMacros,
  looksLikeHtmlFragment,
  parseRichMessage,
} from './parser';

export type EmbeddedPhoneSourceKind =
  | 'latest-message'
  | 'extension'
  | 'opening'
  | 'regex-template';

export interface EmbeddedPhonePanel {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  source: EmbeddedPhoneSourceKind;
  html: string;
  isInteractive: boolean;
  messageId?: string;
  ruleName?: string;
}

export interface EmbeddedPhoneExtractionResult {
  hasEmbeddedPhone: boolean;
  panels: EmbeddedPhonePanel[];
  primaryPanel: EmbeddedPhonePanel | null;
}

const STRONG_PHONE_KEYWORDS_RE =
  /(?:小手机|手机界面|手机系统|微信|短信|通讯录|联系人|朋友圈|动态|论坛|微博|树洞|备忘录|钱包|账单|余额|外卖|商城|日程|相册|电话|通话|私信|群聊|wechat|sms|phone|iphone|android|mini-?phone|mobile-?ui|tab-?bar|status-?bar|home-?screen|app-?grid|app-?icon|app-?dock|dock-?bar|moments?|forum|weibo|wallet|messenger|telegram|discord|line-?app|qq-?app|chat-?app|nav-?bar|bottom-?nav|switch-?tab|open-?app|show-?page|page-?container|screen-?container)/i;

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
  diary: '日记 / 备忘',
  memo: '备忘录',
  status: '状态面板',
  statusbox: '状态面板',
  hud: '状态面板',
};

const SOURCE_LABELS: Record<EmbeddedPhoneSourceKind, string> = {
  'latest-message': '来自最新对话',
  extension: '来自角色卡插件',
  opening: '来自开场白',
  'regex-template': '来自正则模板',
};

/** 仅允许包含真实 HTML/SVG/CSS/脚本片段的内容进入小手机沙盒 */
function hasSubstantialMarkup(html: string): boolean {
  const trimmed = html.trim();
  if (trimmed.length < 40) return false;
  return looksLikeHtmlFragment(trimmed) || /<svg[\s>]/i.test(trimmed);
}

/** 检测一段未显式包裹在 <phone> 标签中的 HTML 是否像是角色卡内置小手机 UI */
function looksLikePhoneHtmlPanel(html: string, contextName = ''): boolean {
  const trimmed = html.trim();
  if (!hasSubstantialMarkup(trimmed)) return false;

  const hasInteractive = INTERACTIVE_MARKUP_RE.test(trimmed);
  const hasStyleBlock = /<style\b[^>]*>[\s\S]*?<\/style>/i.test(trimmed);
  const combined = `${contextName}\n${trimmed}`;
  const hasPhoneKeyword = STRONG_PHONE_KEYWORDS_RE.test(combined);

  // 带内联脚本或 radio/checkbox 页签且含手机/应用关键词或样式块 -> 高度可信
  if (hasInteractive && (hasPhoneKeyword || (hasStyleBlock && trimmed.length >= 260))) {
    return true;
  }

  // 纯 HTML/CSS 手机面板：需要明显长度 + 样式/结构 + 明确手机关键词
  if (
    hasPhoneKeyword &&
    trimmed.length >= 220 &&
    (hasStyleBlock ||
      /<details\b/i.test(trimmed) ||
      /(?:border-radius|box-shadow|grid-template|display\s*:\s*flex)/i.test(trimmed))
  ) {
    // 排除只有一两行样式修饰的普通台词框
    const tagCount = (trimmed.match(/<(?:div|section|article|aside|nav|header|footer|button|label|input|details|table|li|tr)\b/gi) || []).length;
    if (tagCount >= 4) return true;
  }

  return false;
}

/** 从一段 HTML 中提取可读标题（优先取 <title>、<h1>-<h3> 或 data-title，否则回退标签名） */
function inferPanelTitle(tag: string, html: string, fallback?: string): string {
  if (fallback && fallback.trim()) return fallback.trim().slice(0, 24);
  const titleMatch = html.match(/<title\b[^>]*>([^<]{1,36})<\/title>/i);
  if (titleMatch?.[1]?.trim()) return titleMatch[1].trim().slice(0, 24);
  const mapped = PHONE_TAG_LABELS[tag.toLowerCase()];
  if (mapped) return mapped;
  return '角色卡小手机';
}

/**
 * 清理正则 replacement 模板中未替换的捕获组占位符，便于在无消息时作为静态模板预览。
 * 若模板几乎完全依赖 $1/$2 且缺乏自身 UI 结构，则返回空字符串避免展示空壳。
 */
function sanitizeRegexTemplateForPreview(rawTemplate: string): string {
  const cleaned = rawTemplate
    .replaceAll('{{trim}}', '')
    .replace(/\{\{match\}\}/g, '（剧情内容将同步于此）')
    .replace(/\$(&|0|[1-9]\d?)/g, '');
  const strippedText = cleaned
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, '');
  // 若剥离占位符和标签后仍带有自身界面文案或交互脚本，则认为可独立打开预览
  if (strippedText.length >= 6 || INTERACTIVE_MARKUP_RE.test(cleaned)) {
    return cleaned.trim();
  }
  return '';
}

function makePanelSignature(tag: string, html: string): string {
  const normalized = html.replace(/\s+/g, ' ').trim();
  const sample = normalized.slice(0, 140) + ':' + normalized.length;
  return `${tag.toLowerCase()}::${sample}`;
}

/**
 * 按优先级检测并提取当前角色卡真正可渲染的「内嵌小手机插件 / HTML 面板」：
 * 1. 最新对话回复中的 <phone>/<wechat>/<sms>/<moments>/<forum>/<status> 富交互面板或内嵌小手机 HTML
 * 2. 导入角色卡时从酒馆 extensions / tavern_helper 提取保存的内嵌小手机插件
 * 3. 开场白（含备选开场白与全局美化）中的内嵌小手机 UI
 * 4. 角色卡绑定 display 正则规则中的独立小手机 HTML/CSS/JS 模板
 *
 * 仅当存在真正可渲染的内嵌小手机面板时，`hasEmbeddedPhone` 为 `true`，
 * 聊天页点击「小手机」会自动优先直接打开角色卡自带小手机；否则回退到夜游内置小手机。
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
    const html = panel.html.trim();
    if (!html) return;
    if (dedupeByTag && seenLiveTags.has(panel.tag.toLowerCase())) return;
    const sig = makePanelSignature(panel.tag, html);
    if (seenSignatures.has(sig)) return;
    seenSignatures.add(sig);
    if (dedupeByTag) seenLiveTags.add(panel.tag.toLowerCase());
    panels.push({ ...panel, html });
  };

  // 1. 扫描最新 AI 回复（倒序，优先拿到最新状态的小手机界面）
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
      if (seg.type === 'phone') {
        const isRich =
          hasSubstantialMarkup(seg.content) || INTERACTIVE_MARKUP_RE.test(seg.content);
        // 状态栏/非HTML纯文本短标签不强制替换内置小手机，除非它本身是富 UI 面板
        const isPhoneTag = seg.tag !== 'status' && seg.tag !== 'statusbox' && seg.tag !== 'hud';
        if (!isRich || (!isPhoneTag && !looksLikePhoneHtmlPanel(seg.content, seg.tag))) {
          continue;
        }
        pushPanel(
          {
            id: `msg_${msg.id}_${idx}`,
            title: inferPanelTitle(seg.tag, seg.content),
            subtitle: SOURCE_LABELS['latest-message'],
            tag: seg.tag,
            source: 'latest-message',
            html: seg.content,
            isInteractive: INTERACTIVE_MARKUP_RE.test(seg.content),
            messageId: msg.id,
          },
          true
        );
      } else if (seg.type === 'html' && looksLikePhoneHtmlPanel(seg.content)) {
        pushPanel(
          {
            id: `msg_html_${msg.id}_${idx}`,
            title: inferPanelTitle('phone', seg.content),
            subtitle: SOURCE_LABELS['latest-message'],
            tag: 'phone',
            source: 'latest-message',
            html: seg.content,
            isInteractive: INTERACTIVE_MARKUP_RE.test(seg.content),
            messageId: msg.id,
          },
          true
        );
      }
    }
  }

  // 2. 扫描角色卡导入时保存的扩展小手机插件（如 tavern_helper / extensions.phone）
  for (const extPlugin of character.embeddedPhonePlugins || []) {
    const interpolated = interpolateMacros(extPlugin.html, userName, character.name);
    if (!hasSubstantialMarkup(interpolated)) continue;
    pushPanel({
      id: `ext_${extPlugin.id}`,
      title: inferPanelTitle('phone', interpolated, extPlugin.title),
      subtitle: SOURCE_LABELS.extension,
      tag: 'phone',
      source: 'extension',
      html: interpolated,
      isInteractive: INTERACTIVE_MARKUP_RE.test(interpolated),
    });
  }

  // 3. 扫描角色卡开场白（含备选开场白）中内嵌的小手机插件
  const openings = buildCharacterOpeningList(character);
  for (let oIdx = 0; oIdx < openings.length; oIdx++) {
    const rawOpening = openings[oIdx];
    if (!rawOpening.trim()) continue;
    const interpolated = interpolateMacros(rawOpening, userName, character.name);
    const transformed = applyRegexRules(interpolated, combinedRules, 'display').output;
    const segments = parseRichMessage(transformed);

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      if (seg.type === 'phone' && hasSubstantialMarkup(seg.content)) {
        const isStatusOnly =
          seg.tag === 'status' || seg.tag === 'statusbox' || seg.tag === 'hud';
        if (isStatusOnly && !looksLikePhoneHtmlPanel(seg.content, seg.tag)) continue;
        pushPanel({
          id: `open_${oIdx}_${sIdx}`,
          title: inferPanelTitle(seg.tag, seg.content),
          subtitle:
            openings.length > 1
              ? `${SOURCE_LABELS.opening} #${oIdx + 1}`
              : SOURCE_LABELS.opening,
          tag: seg.tag,
          source: 'opening',
          html: seg.content,
          isInteractive: INTERACTIVE_MARKUP_RE.test(seg.content),
        });
      } else if (seg.type === 'html' && looksLikePhoneHtmlPanel(seg.content)) {
        pushPanel({
          id: `open_html_${oIdx}_${sIdx}`,
          title: inferPanelTitle('phone', seg.content),
          subtitle:
            openings.length > 1
              ? `${SOURCE_LABELS.opening} #${oIdx + 1}`
              : SOURCE_LABELS.opening,
          tag: 'phone',
          source: 'opening',
          html: seg.content,
          isInteractive: INTERACTIVE_MARKUP_RE.test(seg.content),
        });
      }
    }
  }

  // 4. 扫描角色卡绑定正则中的独立小手机模板（兜底：即使还没聊到触发消息，也能直接打开预览/操作）
  for (const rule of character.regexRules || []) {
    if (!rule.enabled || rule.scope !== 'display') continue;
    const rawReplacement = rule.replacement || '';
    if (!looksLikePhoneHtmlPanel(rawReplacement, `${rule.name} ${rule.pattern}`)) {
      continue;
    }
    const interpolated = interpolateMacros(rawReplacement, userName, character.name);
    const previewHtml = sanitizeRegexTemplateForPreview(interpolated);
    if (!previewHtml) continue;

    // 如果正则名字明确指向子界面，提取更贴切标签名
    const lowerMeta = `${rule.name} ${rule.pattern}`.toLowerCase();
    const inferredTag = /朋友圈|moment/.test(lowerMeta)
      ? 'moments'
      : /论坛|微博|forum|weibo/.test(lowerMeta)
      ? 'forum'
      : /微信|wechat/.test(lowerMeta)
      ? 'wechat'
      : /短信|sms/.test(lowerMeta)
      ? 'sms'
      : /备忘|日记|memo|diary/.test(lowerMeta)
      ? 'memo'
      : 'phone';

    // 若最新消息已有同类型实时渲染面板，则不再重复展示空模板以免混淆
    if (seenLiveTags.has(inferredTag)) continue;

    pushPanel({
      id: `regex_${rule.id}`,
      title: inferPanelTitle(inferredTag, previewHtml, rule.name),
      subtitle: SOURCE_LABELS['regex-template'],
      tag: inferredTag,
      source: 'regex-template',
      html: previewHtml,
      isInteractive: INTERACTIVE_MARKUP_RE.test(previewHtml),
      ruleName: rule.name,
    });
  }

  // 若某个最新消息已经包含完整交互式主手机面板，把它排在最前
  const sorted = [...panels].sort((a, b) => {
    const score = (p: EmbeddedPhonePanel) => {
      let s = 0;
      if (p.source === 'latest-message') s += 400;
      else if (p.source === 'extension') s += 300;
      else if (p.source === 'opening') s += 200;
      else s += 100;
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
