import { useMemo } from 'react';
import type { RegexRule, ThemeMode } from '../types/nocturne';
import { applyRegexRules, interpolateMacros, looksLikeHtmlFragment, parseRichMessage } from '../utils/parser';
import { MarkdownBlock } from './MarkdownBlock';
import { SandboxedPanel } from './SandboxedPanel';

interface RichMessageViewProps {
  content: string;
  role: 'user' | 'assistant';
  userName: string;
  charName: string;
  regexRules: RegexRule[];
  theme: ThemeMode;
  allowSourceToggle?: boolean;
}

/**
 * Mufy / SillyTavern 风格消息渲染管线：
 * 宏变量替换 -> 正则模板转换 -> 语义标签拆分 -> Markdown/安全内联富文本 与 HTML/SVG 隔离渲染
 */
export function RichMessageView({
  content,
  role,
  userName,
  charName,
  regexRules,
  theme,
  allowSourceToggle = false,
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
    <div className="flex flex-col gap-2.5 w-full">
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

        if (seg.type === 'html' || seg.type === 'svg') {
          return (
            <div key={idx} className="nocturne-panel-frame w-full my-0.5">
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
