import { useEffect, useRef, useState } from 'react';
import { Code2, Eye } from 'lucide-react';

interface SandboxedPanelProps {
  content: string;
  kind: 'html' | 'svg';
  theme: 'dark' | 'light';
  allowSourceToggle?: boolean;
}

const FORBIDDEN_TAGS = new Set([
  'SCRIPT',
  'IFRAME',
  'FRAME',
  'FRAMESET',
  'OBJECT',
  'EMBED',
  'APPLET',
  'BASE',
  'LINK',
  'META',
  'FORM',
  'INPUT',
  'BUTTON',
  'TEXTAREA',
  'SELECT',
]);

const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction', 'poster']);

function sanitizeCssText(raw: string): string {
  return raw
    .replace(/@import[^;]*;/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/url\s*\(\s*['"]?\s*(?:javascript|vbscript):[^)]*\)/gi, 'none')
    .replace(/\bposition\s*:\s*fixed\b/gi, 'position: relative');
}

function sanitizeDomTree(root: Element): void {
  const children = Array.from(root.childNodes);
  for (const node of children) {
    if (node.nodeType === Node.COMMENT_NODE) {
      root.removeChild(node);
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;

    const el = node as Element;
    const tagUpper = el.tagName.toUpperCase();

    if (FORBIDDEN_TAGS.has(tagUpper)) {
      root.removeChild(el);
      continue;
    }

    if (tagUpper === 'STYLE') {
      el.textContent = sanitizeCssText(el.textContent || '');
      continue;
    }

    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim();

      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }

      if (URL_ATTRS.has(name)) {
        const lowerVal = value.replace(/\s+/g, '').toLowerCase();
        if (lowerVal.startsWith('javascript:') || lowerVal.startsWith('vbscript:')) {
          el.removeAttribute(attr.name);
          continue;
        }
        if (lowerVal.startsWith('data:') && !lowerVal.startsWith('data:image/')) {
          el.removeAttribute(attr.name);
          continue;
        }
      }

      if (name === 'style') {
        el.setAttribute('style', sanitizeCssText(value));
      }
    }

    sanitizeDomTree(el);
  }
}

/**
 * 隔离式 HTML / SVG 渲染器：
 * - 通过 DOMParser 严格剥离脚本、事件处理器与危险协议
 * - 使用 Shadow DOM 完全隔离样式作用域，防止污染主界面
 * - 自适应真实内容高度，电脑端与手机端均无截断或双滚动条
 */
export function SandboxedPanel({
  content,
  kind,
  theme,
  allowSourceToggle = false,
}: SandboxedPanelProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [showSource, setShowSource] = useState(false);

  useEffect(() => {
    if (showSource) return;
    const host = hostRef.current;
    if (!host) return;

    const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '';

    const fg = theme === 'dark' ? '#f2e8dc' : '#2a1218';
    const muted = theme === 'dark' ? '#ccb9a5' : '#5c3a40';
    const accent = theme === 'dark' ? '#c9a26b' : '#7b2432';
    const surface = theme === 'dark' ? '#211117' : '#f4eadd';
    const bg = theme === 'dark' ? '#140a0e' : '#f2e6d3';
    const border = theme === 'dark' ? 'rgba(201,162,107,0.28)' : 'rgba(123,36,50,0.22)';

    const baseStyle = document.createElement('style');
    baseStyle.textContent = `
      :host {
        display: block;
        width: 100%;
        --n-bg: ${bg};
        --n-fg: ${fg};
        --n-muted: ${muted};
        --n-accent: ${accent};
        --n-brass: ${accent};
        --n-surface: ${surface};
        --n-border: ${border};
        --n-radius: 12px;
        --n-font-display: "Cinzel", "Noto Serif SC", Georgia, serif;
        color: var(--n-fg);
        font-family: "Noto Serif SC", "Lora", Georgia, serif;
        font-size: 14px;
        line-height: 1.7;
      }
      *, *::before, *::after { box-sizing: border-box; }
      .panel-root { width: 100%; overflow-x: auto; overflow-wrap: anywhere; word-break: break-word; }
      .panel-root > :first-child { margin-top: 0; }
      .panel-root > :last-child { margin-bottom: 0; }
      .panel-root p { margin: 0.72em 0; }
      .panel-root p:first-child { margin-top: 0; }
      .panel-root p:last-child { margin-bottom: 0; }
      .panel-root details { border: 1px solid var(--n-border); border-radius: 8px; padding: 8px 12px; }
      .panel-root summary { cursor: pointer; font-weight: 600; }
      .svg-stage { display: flex; justify-content: center; align-items: center; padding: 4px 0; }
      .svg-stage svg { max-width: 100%; height: auto; display: block; }
      img { max-width: 100%; height: auto; border-radius: 8px; }
      table { width: 100%; border-collapse: collapse; }
      th, td { border: 1px solid var(--n-border); padding: 6px 10px; }
      hr { border: none; border-top: 1px solid var(--n-border); margin: 14px 0; }
    `;
    shadow.appendChild(baseStyle);

    const wrapper = document.createElement('div');
    wrapper.className = kind === 'svg' ? 'panel-root svg-stage' : 'panel-root';

    const parser = new DOMParser();
    const parsed = parser.parseFromString(content, 'text/html');
    sanitizeDomTree(parsed.head);
    sanitizeDomTree(parsed.body);

    const headStyles = Array.from(parsed.head.querySelectorAll('style'));
    for (const s of headStyles) {
      wrapper.appendChild(document.importNode(s, true));
    }
    for (const child of Array.from(parsed.body.childNodes)) {
      wrapper.appendChild(document.importNode(child, true));
    }

    shadow.appendChild(wrapper);
  }, [content, kind, theme, showSource]);

  return (
    <div className="w-full">
      {allowSourceToggle && (
        <div className="flex justify-end mb-1.5">
          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded border transition-colors whitespace-nowrap shrink-0"
            style={{
              color: 'var(--fg-muted)',
              borderColor: 'var(--border-brass)',
              backgroundColor: 'var(--bg-elevated)',
            }}
          >
            {showSource ? <Eye size={12} /> : <Code2 size={12} />}
            <span>{showSource ? '查看渲染' : `查看 ${kind.toUpperCase()}`}</span>
          </button>
        </div>
      )}

      {showSource ? (
        <pre
          className="font-mono-code text-xs p-3 rounded-lg overflow-x-auto border whitespace-pre-wrap break-words"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-brass)',
            color: 'var(--fg-secondary)',
          }}
        >
          {content}
        </pre>
      ) : (
        <div ref={hostRef} className="w-full min-h-[24px]" />
      )}
    </div>
  );
}
