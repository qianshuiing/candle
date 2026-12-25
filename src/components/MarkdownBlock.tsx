import { Check, ChevronDown, ChevronUp, Copy, Palette } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface MarkdownBlockProps {
  text: string;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="my-3 rounded-lg border overflow-hidden not-italic shadow-sm"
      style={{
        borderColor: 'var(--border-brass)',
        backgroundColor: 'var(--bg-input)',
      }}
    >
      <div
        className="flex items-center justify-between px-3.5 py-2 border-b text-[11px] font-mono-code"
        style={{
          borderColor: 'var(--border-brass)',
          backgroundColor: 'var(--bg-elevated)',
          color: 'var(--fg-muted)',
        }}
      >
        <span className="tracking-wider uppercase text-[10px]">{language || 'code'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
          style={{ color: copied ? 'var(--success)' : 'var(--brass)' }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? '已复制' : '复制'}</span>
        </button>
      </div>
      <pre
        className="p-3.5 text-xs font-mono-code overflow-x-auto leading-relaxed whitespace-pre"
        style={{ color: 'var(--fg-primary)' }}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

function extractCssVarMap(css: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const re = /(--[a-zA-Z0-9-]+)\s*:\s*([^;}\n]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css)) !== null) {
    vars[m[1].trim()] = m[2].trim();
  }
  return vars;
}

function isColorLike(val: string | undefined): boolean {
  if (!val) return false;
  return /^(#|rgb\(|rgba\(|hsl\(|hsla\(|linear-gradient\(|radial-gradient\()/i.test(val.trim());
}

function ThemeCssPreviewBlock({ name, code }: { name: string; code: string }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const vars = extractCssVarMap(code);

  const canvasBg = vars['--bg-canvas'] || '#0e1124';
  const surfaceBg = vars['--bg-surface'] || 'rgba(22, 26, 52, 0.92)';
  const elevatedBg = vars['--bg-elevated'] || 'rgba(32, 38, 72, 0.95)';
  const fgPrimary = vars['--fg-primary'] || '#e8efff';
  const fgSecondary = vars['--fg-secondary'] || '#bac9e8';
  const accent = vars['--accent'] || '#7ea8ff';
  const accentFg = vars['--accent-fg'] || '#090d1f';
  const brass = vars['--brass'] || '#a8c6ff';
  const borderColor = vars['--border-brass'] || 'rgba(138, 174, 255, 0.34)';

  const swatches = [
    { label: '底色', value: vars['--bg-canvas'] },
    { label: '卡片', value: vars['--bg-surface'] },
    { label: '强调', value: vars['--accent'] },
    { label: '高光', value: vars['--brass'] },
    { label: '文字', value: vars['--fg-primary'] },
  ].filter((s) => isColorLike(s.value));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="my-3 rounded-xl border overflow-hidden not-italic shadow-sm"
      style={{
        borderColor,
        background: canvasBg,
      }}
    >
      <div
        className="flex items-center justify-between gap-2 px-3.5 py-2 border-b text-[11px]"
        style={{
          borderColor,
          background: elevatedBg,
          color: fgSecondary,
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Palette size={13} style={{ color: brass }} className="shrink-0" />
          <span className="font-medium truncate" style={{ color: fgPrimary }}>
            美化效果预览 · {name}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
            style={{ color: copied ? '#6ee7b7' : brass }}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            <span>{copied ? '已复制' : '复制'}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-0.5 hover:opacity-80 cursor-pointer"
            style={{ color: fgSecondary }}
          >
            <span>{expanded ? '收起代码' : '查看 CSS'}</span>
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </div>

      {/* 微缩效果预览画板 */}
      <div className="p-3.5 flex flex-col gap-3">
        <div
          className="rounded-lg border p-3 flex flex-col gap-2"
          style={{
            background: surfaceBg,
            borderColor,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ background: accent }}
              />
              <span className="text-xs font-medium" style={{ color: fgPrimary }}>
                界面质感示意
              </span>
            </div>
            <span
              className="px-2 py-0.5 rounded-md text-[10px] font-medium"
              style={{
                background: accent,
                color: accentFg,
              }}
            >
              主按钮
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div
              className="flex-1 rounded-md border px-2.5 py-1.5 text-[11px] truncate"
              style={{
                background: elevatedBg,
                borderColor,
                color: fgSecondary,
              }}
            >
              气泡与卡片将随方案即时换装
            </div>
          </div>
        </div>

        {swatches.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {swatches.map((sw) => (
              <div
                key={sw.label}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[10px]"
                style={{
                  borderColor,
                  background: elevatedBg,
                  color: fgSecondary,
                }}
              >
                <span
                  className="w-3 h-3 rounded-sm border shrink-0"
                  style={{ background: sw.value, borderColor: 'rgba(255,255,255,0.22)' }}
                />
                <span>{sw.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {expanded && (
        <pre
          className="p-3.5 border-t text-xs font-mono-code overflow-x-auto leading-relaxed whitespace-pre max-h-72 overflow-y-auto"
          style={{
            borderColor,
            backgroundColor: 'rgba(6, 8, 18, 0.92)',
            color: fgPrimary,
          }}
        >
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractSafeColor(attrs: string): string | undefined {
  const colorAttr = attrs.match(/\bcolor\s*=\s*["']?\s*(#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,20}|rgba?\([^)"']+\))/i);
  if (colorAttr) return colorAttr[1];
  const styleColor = attrs.match(/\bstyle\s*=\s*["'][^"']*?\bcolor\s*:\s*(#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,20}|rgba?\([^);"']+\))/i);
  return styleColor?.[1];
}

function extractSafeBgColor(attrs: string): string | undefined {
  const bg = attrs.match(
    /\bstyle\s*=\s*["'][^"']*?\bbackground(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,20}|rgba?\([^);"']+\))/i
  );
  return bg?.[1];
}

/**
 * 纯 React 安全行内 Markdown + 常用富文本标签渲染（零 dangerouslySetInnerHTML）
 */
function renderInline(line: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*)|(~~[^~\n]+~~)|(\[([^\]\n]+)\]\(([^)\s]+)\))|(<br\s*\/?>)|(<hr\s*\/?>)|(<(strong|b|em|i|u|s|del|ins|mark|small|sub|sup|span|font)(?:\s+([^>]*))?>([\s\S]*?)<\/\11>)/gi;

  let last = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > last) {
      nodes.push(line.slice(last, match.index));
    }

    const k = `${keyPrefix}-${idx++}`;
    if (match[1]) {
      nodes.push(
        <code
          key={k}
          className="px-1.5 py-0.5 rounded font-mono-code text-[0.88em] not-italic"
          style={{
            backgroundColor: 'var(--brass-glow)',
            color: 'var(--brass)',
          }}
        >
          {match[1].slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      nodes.push(
        <strong key={k} className="font-semibold" style={{ color: 'var(--fg-primary)' }}>
          {renderInline(match[2].slice(2, -2), `${k}-b`)}
        </strong>
      );
    } else if (match[3]) {
      nodes.push(
        <em key={k} className="italic opacity-90">
          {renderInline(match[3].slice(1, -1), `${k}-i`)}
        </em>
      );
    } else if (match[4]) {
      nodes.push(
        <del key={k} className="line-through opacity-75">
          {renderInline(match[4].slice(2, -2), `${k}-s`)}
        </del>
      );
    } else if (match[5] && match[6] && match[7]) {
      const label = match[6];
      const href = match[7];
      if (isSafeHttpUrl(href)) {
        nodes.push(
          <a
            key={k}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:opacity-80"
            style={{ color: 'var(--brass)' }}
          >
            {label}
          </a>
        );
      } else {
        nodes.push(match[0]);
      }
    } else if (match[8]) {
      nodes.push(<br key={k} />);
    } else if (match[9]) {
      nodes.push(<hr key={k} className="my-3 border-t" style={{ borderColor: 'var(--border-brass)' }} />);
    } else if (match[10] && match[11] && match[13] !== undefined) {
      const tag = match[11].toLowerCase();
      const attrs = match[12] || '';
      const inner = renderInline(match[13], `${k}-in`);
      const color = extractSafeColor(attrs);
      const backgroundColor = extractSafeBgColor(attrs);
      const isItalicStyle = /font-style\s*:\s*italic/i.test(attrs);
      const isBoldStyle = /font-weight\s*:\s*(?:bold|600|700|800)/i.test(attrs);
      const inlineStyle =
        color || backgroundColor
          ? { ...(color ? { color } : {}), ...(backgroundColor ? { backgroundColor } : {}) }
          : undefined;
      if (tag === 'strong' || tag === 'b') {
        nodes.push(
          <strong key={k} className="font-semibold" style={inlineStyle || { color: 'var(--fg-primary)' }}>
            {inner}
          </strong>
        );
      } else if (tag === 'em' || tag === 'i') {
        nodes.push(
          <em key={k} className="italic" style={inlineStyle}>
            {inner}
          </em>
        );
      } else if (tag === 'u' || tag === 'ins') {
        nodes.push(
          <u key={k} className="underline underline-offset-2" style={inlineStyle}>
            {inner}
          </u>
        );
      } else if (tag === 's' || tag === 'del') {
        nodes.push(
          <del key={k} className="line-through opacity-75" style={inlineStyle}>
            {inner}
          </del>
        );
      } else if (tag === 'mark') {
        nodes.push(
          <mark
            key={k}
            className="px-1 rounded"
            style={inlineStyle || { backgroundColor: 'var(--brass-glow)', color: 'var(--fg-primary)' }}
          >
            {inner}
          </mark>
        );
      } else if (tag === 'small') {
        nodes.push(
          <small key={k} className="text-[0.86em] opacity-85" style={inlineStyle}>
            {inner}
          </small>
        );
      } else if (tag === 'sub') {
        nodes.push(
          <sub key={k} style={inlineStyle}>
            {inner}
          </sub>
        );
      } else if (tag === 'sup') {
        nodes.push(
          <sup key={k} style={inlineStyle}>
            {inner}
          </sup>
        );
      } else {
        nodes.push(
          <span
            key={k}
            className={`${isItalicStyle ? 'italic ' : ''}${isBoldStyle ? 'font-semibold' : ''}`.trim() || undefined}
            style={inlineStyle}
          >
            {inner}
          </span>
        );
      }
    }

    last = pattern.lastIndex;
  }

  if (last < line.length) {
    nodes.push(line.slice(last));
  }

  return nodes;
}

function renderProseBlock(blockText: string, keyPrefix: string): ReactNode[] {
  const lines = blockText.split('\n');
  const elements: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 水平分割线（带细微菱形黄铜点缀）
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(
        <div
          key={`${keyPrefix}-hr-${i}`}
          className="my-4 flex items-center gap-3 opacity-80"
          aria-hidden="true"
        >
          <span className="h-px flex-1" style={{ backgroundColor: 'var(--border-brass)' }} />
          <span
            className="w-1.5 h-1.5 rotate-45 shrink-0"
            style={{ backgroundColor: 'var(--brass)' }}
          />
          <span className="h-px flex-1" style={{ backgroundColor: 'var(--border-brass)' }} />
        </div>
      );
      i++;
      continue;
    }

    // 标题 # ~ ####
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInline(headingMatch[2], `${keyPrefix}-h-${i}`);
      const sizeClass =
        level === 1
          ? 'text-lg font-semibold mt-2 mb-1'
          : level === 2
          ? 'text-base font-semibold mt-2 mb-1'
          : 'text-sm font-semibold mt-1.5 mb-0.5';
      elements.push(
        <div
          key={`${keyPrefix}-h-${i}`}
          className={`font-display ${sizeClass} not-italic`}
          style={{ color: 'var(--fg-primary)' }}
        >
          {content}
        </div>
      );
      i++;
      continue;
    }

    // 引用块 >
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      elements.push(
        <blockquote
          key={`${keyPrefix}-q-${i}`}
          className="my-2.5 pl-3.5 pr-3 py-2 rounded-r-lg border-l-2 text-[0.95em] opacity-95"
          style={{
            borderColor: 'var(--brass)',
            backgroundColor: 'var(--brass-glow)',
          }}
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx} className={idx > 0 ? 'mt-1' : ''}>
              {renderInline(ql, `${keyPrefix}-ql-${i}-${idx}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // 无序列表
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={`${keyPrefix}-ul-${i}`} className="my-1.5 pl-5 list-disc space-y-1">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `${keyPrefix}-uli-${i}-${idx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // 有序列表
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={`${keyPrefix}-ol-${i}`} className="my-1.5 pl-5 list-decimal space-y-1">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `${keyPrefix}-oli-${i}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // 普通段落（合并相邻非空普通行，保留单个换行）
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s+|>\s?|[-*+]\s+|\d+\.\s+|(-{3,}|\*{3,}|_{3,})$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    elements.push(
      <p key={`${keyPrefix}-p-${i}`} className="my-1.5 first:mt-0 last:mb-0">
        {paraLines.map((pl, idx) => (
          <span key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl, `${keyPrefix}-pl-${i}-${idx}`)}
          </span>
        ))}
      </p>
    );
  }

  return elements;
}

export function MarkdownBlock({ text }: MarkdownBlockProps) {
  const parts: ReactNode[] = [];
  const fenceRegex = /```([^\n`]*)\r?\n([\s\S]*?)```/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const prose = text.slice(lastIndex, match.index);
      parts.push(...renderProseBlock(prose, `prose-${idx++}`));
    }
    const rawInfo = (match[1] || '').trim();
    const code = (match[2] || '').replace(/\n$/, '');
    const themeMatch = rawInfo.match(/^(?:css:)?nocturne-theme(?::(.+))?$/i);
    if (themeMatch) {
      const schemeName = (themeMatch[1] || '').trim() || '星冕美化方案';
      parts.push(
        <ThemeCssPreviewBlock key={`theme-${idx++}`} name={schemeName} code={code} />
      );
    } else {
      parts.push(<CodeBlock key={`code-${idx++}`} language={rawInfo} code={code} />);
    }
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(...renderProseBlock(text.slice(lastIndex), `prose-tail-${idx++}`));
  }

  return <div className="break-words">{parts}</div>;
}
