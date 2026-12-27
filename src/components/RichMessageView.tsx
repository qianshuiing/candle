import { useMemo } from 'react';
import {
  Activity,
  BookText,
  ExternalLink,
  Globe,
  Heart,
  MessageCircle,
  Smartphone,
} from 'lucide-react';
import type { RegexRule, ThemeMode } from '../types/nocturne';
import {
  applyRegexRules,
  interpolateMacros,
  looksLikeHtmlFragment,
  parseRichMessage,
} from '../utils/parser';
import { MarkdownBlock } from './MarkdownBlock';
import { SandboxedPanel } from './SandboxedPanel';

export type MiniPhoneJumpTarget =
  | 'contacts'
  | 'moments'
  | 'forum'
  | 'memo'
  | 'apps';

interface RichMessageViewProps {
  content: string;
  role: 'user' | 'assistant';
  userName: string;
  charName: string;
  regexRules: RegexRule[];
  theme: ThemeMode;
  allowSourceToggle?: boolean;
  onOpenMiniPhone?: (target: MiniPhoneJumpTarget) => void;
}

function getPhoneTagMeta(tag: string): {
  label: string;
  target: MiniPhoneJumpTarget;
  icon: typeof Smartphone;
} {
  switch (tag.toLowerCase()) {
    case 'wechat':
    case 'qq':
      return { label: '小手机 · 聊天消息', target: 'contacts', icon: MessageCircle };
    case 'sms':
      return { label: '小手机 · 短信', target: 'contacts', icon: MessageCircle };
    case 'moments':
    case 'moment':
      return { label: '小手机 · 朋友圈动态', target: 'moments', icon: Heart };
    case 'forum':
    case 'weibo':
      return { label: '小手机 · 论坛 / 微博', target: 'forum', icon: Globe };
    case 'diary':
    case 'memo':
      return { label: '小手机 · 备忘 / 日记', target: 'memo', icon: BookText };
    case 'status':
    case 'statusbox':
    case 'hud':
      return { label: '状态面板', target: 'apps', icon: Activity };
    case 'phone':
    default:
      return { label: '角色卡内置小手机', target: 'contacts', icon: Smartphone };
  }
}

/**
 * Mufy / SillyTavern 风格消息渲染管线：
 * 宏变量替换 -> 正则模板转换 -> 语义标签拆分（含酒馆小手机 XML 标签） ->
 * Markdown / 原生小手机卡片 / HTML/SVG/JS 安全沙盒渲染
 */
export function RichMessageView({
  content,
  role,
  userName,
  charName,
  regexRules,
  theme,
  allowSourceToggle = false,
  onOpenMiniPhone,
}: RichMessageViewProps) {
  const segments = useMemo(() => {
    const interpolated = interpolateMacros(content, userName, charName);
    const transformed =
      role === 'assistant'
        ? applyRegexRules(interpolated, regexRules, 'display').output
        : interpolated;
    return parseRichMessage(transformed);
  }, [content, role, userName, charName, regexRules]);

  if (role === 'user') {
    return (
      <div className="nocturne-bubble-user px-4 py-3 sm:px-5 sm:py-3.5">
        <MarkdownBlock text={content} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 w-full min-w-0">
      {segments.map((seg, idx) => {
        if (seg.type === 'scenario') {
          return (
            <div
              key={idx}
              className="nocturne-scene-card px-4 py-3 sm:px-5 sm:py-3.5 italic"
            >
              {looksLikeHtmlFragment(seg.content) ? (
                <SandboxedPanel
                  content={seg.content}
                  kind="html"
                  theme={theme}
                  allowSourceToggle={allowSourceToggle}
                />
              ) : (
                <MarkdownBlock text={seg.content} />
              )}
            </div>
          );
        }

        if (seg.type === 'system') {
          return (
            <div
              key={idx}
              className="nocturne-system-note py-2 px-4 my-0.5 border-y"
              style={{ borderColor: 'var(--border-brass)' }}
            >
              {looksLikeHtmlFragment(seg.content) ? (
                <SandboxedPanel
                  content={seg.content}
                  kind="html"
                  theme={theme}
                  allowSourceToggle={allowSourceToggle}
                />
              ) : (
                <MarkdownBlock text={seg.content} />
              )}
            </div>
          );
        }

        if (seg.type === 'phone') {
          const meta = getPhoneTagMeta(seg.tag);
          const IconComp = meta.icon;
          const isRich =
            looksLikeHtmlFragment(seg.content) ||
            /```(?:html|svg)\b|<svg[\s>]/i.test(seg.content);

          return (
            <details
              key={idx}
              open
              className="nocturne-panel-frame nocturne-phone-embed w-full max-w-full rounded-2xl border overflow-hidden my-0.5"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-elevated)',
              }}
            >
              <summary
                className="px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer select-none list-none border-b text-xs"
                style={{
                  borderColor: 'var(--border-brass)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--fg-primary)',
                }}
              >
                <span className="inline-flex items-center gap-1.5 font-medium min-w-0">
                  <IconComp size={14} style={{ color: 'var(--brass)' }} className="shrink-0" />
                  <span className="truncate">{meta.label}</span>
                </span>
                {onOpenMiniPhone && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenMiniPhone(meta.target);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer active:scale-95 touch-manipulation transition-transform"
                    style={{
                      borderColor: 'var(--border-brass)',
                      color: 'var(--accent)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <ExternalLink size={11} />
                    <span>打开小手机</span>
                  </button>
                )}
              </summary>
              <div className="p-3 sm:p-4 text-xs sm:text-sm min-w-0 overflow-x-auto">
                {isRich ? (
                  <SandboxedPanel
                    content={seg.content}
                    kind="html"
                    theme={theme}
                    allowSourceToggle={allowSourceToggle}
                  />
                ) : (
                  <MarkdownBlock text={seg.content} />
                )}
              </div>
            </details>
          );
        }

        if (seg.type === 'html' || seg.type === 'svg') {
          return (
            <div key={idx} className="nocturne-panel-frame w-full max-w-full my-0.5">
              <SandboxedPanel
                content={seg.content}
                kind={seg.type}
                theme={theme}
                allowSourceToggle={allowSourceToggle}
              />
            </div>
          );
        }

        // 普通文本 / <message> 片段：若内部仍嵌套了 HTML/SVG（例如 <message><div>...</div></message>），自动转入沙盒渲染
        const innerHasRichMarkup =
          seg.type === 'message' &&
          (looksLikeHtmlFragment(seg.content) || /```(?:html|svg)\b|<svg[\s>]/i.test(seg.content));

        if (innerHasRichMarkup) {
          const innerSegments = parseRichMessage(seg.content);
          return (
            <div key={idx} className="nocturne-bubble-ai px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col gap-2">
              {innerSegments.map((innerSeg, innerIdx) =>
                innerSeg.type === 'html' || innerSeg.type === 'svg' ? (
                  <SandboxedPanel
                    key={innerIdx}
                    content={innerSeg.content}
                    kind={innerSeg.type}
                    theme={theme}
                    allowSourceToggle={allowSourceToggle}
                  />
                ) : (
                  <MarkdownBlock key={innerIdx} text={innerSeg.content} />
                )
              )}
            </div>
          );
        }

        return (
          <div key={idx} className="nocturne-bubble-ai px-4 py-3.5 sm:px-5 sm:py-4">
            <MarkdownBlock text={seg.content} />
          </div>
        );
      })}
    </div>
  );
}
