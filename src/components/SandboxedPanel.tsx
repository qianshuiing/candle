import { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, Eye, ShieldCheck, Smartphone } from 'lucide-react';

interface SandboxedPanelProps {
  content: string;
  kind: 'html' | 'svg';
  theme: 'dark' | 'light';
  allowSourceToggle?: boolean;
  fillParent?: boolean;
  hideBanner?: boolean;
  externalShowSource?: boolean;
  externalInteractiveMode?: boolean;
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
  'TEXTAREA',
  'SELECT',
]);

const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction', 'poster']);

function sanitizeCssText(raw: string): string {
  return raw
    .replace(/@import[^;]*;/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/url\s*\(\s*['"]?\s*(?:javascript|vbscript):[^)]*\)/gi, 'none')
    .replace(/\bposition\s*:\s*fixed\b/gi, 'position: relative')
    .replace(/\b(min-height|height)\s*:\s*100d?vh\b/gi, '$1: auto')
    .replace(/\bwidth\s*:\s*100d?vw\b/gi, 'width: 100%');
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

    // 保留纯 CSS 交互所需的 radio / checkbox 输入框（用于酒馆内置小手机切换页签），禁用其他表单输入
    if (tagUpper === 'INPUT') {
      const inputType = (el.getAttribute('type') || 'text').toLowerCase();
      if (inputType !== 'radio' && inputType !== 'checkbox') {
        root.removeChild(el);
        continue;
      }
      el.removeAttribute('form');
      el.removeAttribute('formaction');
    }

    // 保留按钮外观与布局，但移除事件和表单提交能力
    if (tagUpper === 'BUTTON') {
      el.setAttribute('type', 'button');
      el.removeAttribute('form');
      el.removeAttribute('formaction');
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
 * 检测 HTML 片段是否包含酒馆内置小手机常用的内联交互脚本（不含外链脚本）
 */
function hasInlineInteractiveScript(content: string): boolean {
  return (
    /<script(?![^>]*\bsrc\s*=)[^>]*>[\s\S]+?<\/script>/i.test(content) ||
    /\son(?:click|change|input)\s*=/i.test(content)
  );
}

/**
 * 清理不允许在隔离交互沙盒中出现的外链脚本、META 劫持、嵌套 iframe 等
 */
function prepareInteractiveHtml(raw: string): string {
  return raw
    .replace(/<script[^>]*\bsrc\s*=[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<meta[^>]*>/gi, '')
    .replace(/<base[^>]*>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*>/gi, '')
    .replace(/<link[^>]*>/gi, '')
    .replace(/\bposition\s*:\s*fixed\b/gi, 'position: relative')
    .replace(/\bwidth\s*:\s*100d?vw\b/gi, 'width: 100%');
}

function buildInteractiveSrcDoc(
  content: string,
  theme: 'dark' | 'light',
  token: string,
  fillParent = false
): string {
  const safeBody = prepareInteractiveHtml(content);
  const fg = theme === 'dark' ? '#f2e8dc' : '#2a1c1e';
  const muted = theme === 'dark' ? '#ccb9a5' : '#6b5350';
  const accent = theme === 'dark' ? '#c9a26b' : '#9c2d38';
  const surface = theme === 'dark' ? '#21151b' : '#f8f2ea';
  const bg = theme === 'dark' ? '#140b10' : '#fcf8f2';
  const border = theme === 'dark' ? 'rgba(201,162,107,0.28)' : 'rgba(156,45,56,0.2)';

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https:; font-src data: https:; connect-src 'none'; form-action 'none';" />
<style>
  :root {
    color-scheme: ${theme};
    --n-bg: ${bg};
    --n-fg: ${fg};
    --n-muted: ${muted};
    --n-accent: ${accent};
    --n-brass: ${accent};
    --n-surface: ${surface};
    --n-border: ${border};
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: ${fillParent ? '0' : '4px'};
    background: transparent;
    color: var(--n-fg);
    font-family: "Noto Serif SC", "PingFang SC", "Microsoft YaHei", sans-serif;
    font-size: 14px;
    line-height: 1.6;
    overflow-x: hidden;
    ${fillParent ? 'min-height: 100%; overflow-y: auto; -webkit-overflow-scrolling: touch;' : ''}
    max-width: 100%;
  }
  body > * { max-width: 100%; }
  img, svg, video { max-width: 100%; height: auto; }
  table { max-width: 100%; display: block; overflow-x: auto; border-collapse: collapse; }
  button, summary, label { cursor: pointer; touch-action: manipulation; }
</style>
<script>
  (function () {
    // 为不透明 sandbox iframe 提供安全内存态 storage，避免酒馆小手机脚本因 SecurityError 报错中断
    function makeMemStorage() {
      var store = Object.create(null);
      return {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
        setItem: function (k, v) { store[String(k)] = String(v); },
        removeItem: function (k) { delete store[String(k)]; },
        clear: function () { store = Object.create(null); },
        key: function (i) { var keys = Object.keys(store); return keys[i] || null; },
        get length() { return Object.keys(store).length; }
      };
    }
    try {
      void window.localStorage;
    } catch (e) {
      try { Object.defineProperty(window, 'localStorage', { value: makeMemStorage(), configurable: true }); } catch (_) {}
    }
    try {
      void window.sessionStorage;
    } catch (e) {
      try { Object.defineProperty(window, 'sessionStorage', { value: makeMemStorage(), configurable: true }); } catch (_) {}
    }

    var TOKEN = ${JSON.stringify(token)};
    var lastH = 0;
    function reportHeight() {
      var body = document.body;
      var doc = document.documentElement;
      if (!body || !doc) return;
      var h = Math.max(body.scrollHeight, doc.scrollHeight, body.offsetHeight, 60);
      h = Math.min(Math.max(h, 60), 1200);
      if (Math.abs(h - lastH) > 4) {
        lastH = h;
        parent.postMessage({ type: 'nocturne-panel-height', token: TOKEN, height: h }, '*');
      }
    }
    window.addEventListener('DOMContentLoaded', function () {
      reportHeight();
      if (typeof ResizeObserver !== 'undefined') {
        try { new ResizeObserver(reportHeight).observe(document.body); } catch (_) {}
      }
      setTimeout(reportHeight, 120);
      setTimeout(reportHeight, 500);
    });
    window.addEventListener('click', function () { setTimeout(reportHeight, 60); }, true);
  })();
</script>
</head>
<body>${safeBody}</body>
</html>`;
}

/**
 * 隔离式 HTML / SVG / 酒馆内置小手机渲染器：
 * - 默认静态 HTML/CSS 走 Shadow DOM 隔离，保留纯 CSS radio/checkbox 页签与手机端自适应
 * - 若检测到酒馆卡内联交互脚本（<script> 或 onclick），支持在无同源权限、无联网权限的
 *   iframe sandbox="allow-scripts" 中安全运行，并自动同步真实高度，彻底避免小手机失灵或溢出。
 */
export function SandboxedPanel({
  content,
  kind,
  theme,
  allowSourceToggle = false,
  fillParent = false,
  hideBanner = false,
  externalShowSource,
  externalInteractiveMode,
}: SandboxedPanelProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [internalShowSource, setInternalShowSource] = useState(false);

  const isInteractive = useMemo(
    () => kind === 'html' && hasInlineInteractiveScript(content),
    [content, kind]
  );
  const [internalInteractiveMode, setInternalInteractiveMode] = useState<boolean>(isInteractive);
  const [iframeHeight, setIframeHeight] = useState<number>(380);
  const panelToken = useMemo(
    () => `np_${Math.random().toString(36).slice(2, 10)}`,
    [content]
  );

  const showSource = externalShowSource !== undefined ? externalShowSource : internalShowSource;
  const interactiveMode =
    externalInteractiveMode !== undefined
      ? externalInteractiveMode && isInteractive
      : internalInteractiveMode;

  useEffect(() => {
    setInternalInteractiveMode(isInteractive);
  }, [isInteractive]);

  const interactiveSrcDoc = useMemo(() => {
    if (!interactiveMode || !isInteractive) return '';
    return buildInteractiveSrcDoc(content, theme, panelToken, fillParent);
  }, [content, interactiveMode, isInteractive, panelToken, theme, fillParent]);

  useEffect(() => {
    if (!interactiveMode || !isInteractive || fillParent) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { type?: string; token?: string; height?: number } | null;
      if (!data || data.type !== 'nocturne-panel-height' || data.token !== panelToken) return;
      const nextH = Number(data.height);
      if (Number.isFinite(nextH) && nextH >= 60 && nextH <= 1200) {
        setIframeHeight(Math.ceil(nextH) + 8);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [interactiveMode, isInteractive, panelToken, fillParent]);

  useEffect(() => {
    if (showSource || (interactiveMode && isInteractive)) return;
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
        max-width: 100%;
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
      .panel-root {
        width: 100%;
        max-width: 100%;
        overflow-x: auto;
        overflow-wrap: anywhere;
        word-break: break-word;
        -webkit-overflow-scrolling: touch;
      }
      .panel-root > * { max-width: 100%; }
      .panel-root > :first-child { margin-top: 0; }
      .panel-root > :last-child { margin-bottom: 0; }
      .panel-root p { margin: 0.72em 0; }
      .panel-root p:first-child { margin-top: 0; }
      .panel-root p:last-child { margin-bottom: 0; }
      .panel-root details { border: 1px solid var(--n-border); border-radius: 10px; padding: 8px 12px; }
      .panel-root summary { cursor: pointer; font-weight: 600; }
      .panel-root label { cursor: pointer; touch-action: manipulation; }
      .panel-root button { cursor: pointer; font: inherit; touch-action: manipulation; }
      .svg-stage { display: flex; justify-content: center; align-items: center; padding: 4px 0; }
      .svg-stage svg { max-width: 100%; height: auto; display: block; }
      img { max-width: 100%; height: auto; border-radius: 8px; }
      table { width: 100%; max-width: 100%; border-collapse: collapse; display: block; overflow-x: auto; }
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
  }, [content, interactiveMode, isInteractive, kind, showSource, theme]);

  return (
    <div className={fillParent ? 'w-full max-w-full flex-1 min-h-0 flex flex-col' : 'w-full max-w-full'}>
      {!hideBanner && (allowSourceToggle || isInteractive) && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          {isInteractive ? (
            <span
              className="inline-flex items-center gap-1 text-[10px]"
              style={{ color: 'var(--fg-muted)' }}
            >
              <Smartphone size={11} style={{ color: 'var(--brass)' }} />
              <span>{interactiveMode ? '内置小手机 · 隔离安全交互中' : '内置小手机 · 静态兼容视图'}</span>
            </span>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5 ml-auto">
            {isInteractive && !showSource && externalInteractiveMode === undefined && (
              <button
                type="button"
                onClick={() => setInternalInteractiveMode((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-95 touch-manipulation"
                style={{
                  color: interactiveMode ? 'var(--accent)' : 'var(--fg-muted)',
                  borderColor: interactiveMode ? 'var(--accent)' : 'var(--border-brass)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                <ShieldCheck size={12} />
                <span>{interactiveMode ? '切换静态视图' : '启用安全交互'}</span>
              </button>
            )}

            {allowSourceToggle && externalShowSource === undefined && (
              <button
                type="button"
                onClick={() => setInternalShowSource((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-95 touch-manipulation"
                style={{
                  color: 'var(--fg-muted)',
                  borderColor: 'var(--border-brass)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                {showSource ? <Eye size={12} /> : <Code2 size={12} />}
                <span>{showSource ? '查看渲染' : `查看 ${kind.toUpperCase()}`}</span>
              </button>
            )}
          </div>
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
      ) : interactiveMode && isInteractive ? (
        <iframe
          ref={iframeRef}
          title="酒馆内置小手机沙盒预览"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={interactiveSrcDoc}
          className={
            fillParent
              ? 'w-full max-w-full flex-1 min-h-[260px] h-full border-0 rounded-xl bg-transparent block'
              : 'w-full max-w-full border-0 rounded-xl bg-transparent block'
          }
          style={fillParent ? undefined : { height: `${iframeHeight}px`, minHeight: '120px' }}
        />
      ) : (
        <div ref={hostRef} className="w-full min-h-[24px]" />
      )}
    </div>
  );
}
