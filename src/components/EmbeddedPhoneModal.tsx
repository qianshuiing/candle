import {
  ArrowRightLeft,
  Battery,
  Code2,
  Eye,
  Loader2,
  Maximize2,
  Minimize2,
  ShieldCheck,
  Signal,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { GlobalStyleConfig } from '../types/nocturne';
import type { EmbeddedPhonePanel } from '../utils/embeddedPhone';
import { idbGetPluginScript, idbGetPluginVars } from '../utils/idb';
import { DEFAULT_PHONE_THEME, resolvePhoneBackground } from '../utils/phoneSync';
import type {
  TavernHelperBridgeButton,
  TavernHelperBridgeVariables,
} from '../utils/tavernHelperShim';
import { SandboxedPanel, type SandboxedBridgeContext } from './SandboxedPanel';

interface EmbeddedPhoneModalProps {
  open: boolean;
  onClose: () => void;
  characterId?: string;
  characterName: string;
  panels: EmbeddedPhonePanel[];
  initialPanelId?: string | null;
  styleConfig: GlobalStyleConfig;
  bridgeContext?: SandboxedBridgeContext;
  onSwitchToBuiltin: () => void;
}

export function EmbeddedPhoneModal({
  open,
  onClose,
  characterId,
  characterName,
  panels,
  initialPanelId,
  styleConfig,
  bridgeContext,
  onSwitchToBuiltin,
}: EmbeddedPhoneModalProps) {
  const [expanded, setExpanded] = useState(false);
  const [activeId, setActiveId] = useState<string>(initialPanelId || panels[0]?.id || '');
  const [showSource, setShowSource] = useState(false);
  const [interactiveMode, setInteractiveMode] = useState(true);
  const [loadedCode, setLoadedCode] = useState<string>('');
  const [loadedVars, setLoadedVars] = useState<TavernHelperBridgeVariables>({});
  const [loadingCode, setLoadingCode] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [pluginButtons, setPluginButtons] = useState<TavernHelperBridgeButton[]>([]);
  const [buttonClickSignal, setButtonClickSignal] = useState<{ name: string; seq: number } | null>(null);

  useEffect(() => {
    if (initialPanelId && panels.some((p) => p.id === initialPanelId)) {
      setActiveId(initialPanelId);
      setShowSource(false);
      setInteractiveMode(true);
      return;
    }
    if (!panels.some((p) => p.id === activeId)) {
      setActiveId(panels[0]?.id || '');
      setShowSource(false);
      setInteractiveMode(true);
    }
  }, [initialPanelId, panels, activeId]);

  const activePanel = panels.find((p) => p.id === activeId) || panels[0];
  const pluginVarsKey =
    characterId && activePanel
      ? `${characterId}:${activePanel.id.replace(/^ext_/, '')}`
      : '';

  useEffect(() => {
    if (!open || !activePanel) return;
    setPluginButtons(
      (activePanel.buttonNames || []).map((name) => ({ name, visible: true }))
    );
    setButtonClickSignal(null);

    let cancelled = false;
    const isScript = activePanel.kind === 'script';
    const needsScriptLoad = Boolean(activePanel.scriptKey);
    const needsVarsLoad = isScript && Boolean(pluginVarsKey);

    if (!needsScriptLoad && !needsVarsLoad) {
      setLoadedCode(activePanel.html);
      setLoadedVars({});
      setLoadingCode(false);
      setLoadError('');
      return;
    }

    setLoadingCode(true);
    setLoadError('');
    setLoadedCode('');

    Promise.all([
      needsScriptLoad
        ? idbGetPluginScript(activePanel.scriptKey!)
        : Promise.resolve(activePanel.html),
      needsVarsLoad
        ? idbGetPluginVars<TavernHelperBridgeVariables>(pluginVarsKey)
        : Promise.resolve(null),
    ])
      .then(([code, savedVars]) => {
        if (cancelled) return;
        if (!code) {
          setLoadError('未在本地存储中找到该角色卡的小手机脚本，请重新导入该角色卡 PNG/JSON。');
        } else {
          setLoadedCode(code);
          setLoadedVars(savedVars || {});
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('读取角色卡小手机脚本失败，请重试或重新导入角色卡。');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCode(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, activePanel?.id, activePanel?.scriptKey, activePanel?.html, pluginVarsKey]);

  const clockText = useMemo(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }, [open]);

  if (!open || !activePanel) return null;

  const isStandaloneScript = activePanel.kind === 'script';
  const phoneTheme = { ...DEFAULT_PHONE_THEME, ...(styleConfig.phoneTheme || {}) };
  const isDark = styleConfig.theme === 'dark';
  const isCyber = styleConfig.themeStyle === 'cyber';
  const phoneAccent = phoneTheme.accentColor || 'var(--accent)';

  const enrichedBridgeContext: SandboxedBridgeContext | undefined = bridgeContext
    ? {
        ...bridgeContext,
        scriptId: activePanel.id,
        scriptName: activePanel.title,
        buttons: pluginButtons,
        initialVariables: loadedVars,
        varsStorageKey: pluginVarsKey || undefined,
      }
    : undefined;

  const visibleButtons = pluginButtons.filter((b) => b.visible);

  const renderBodyContent = () => {
    if (loadingCode) {
      return (
        <div
          className="flex-1 flex flex-col items-center justify-center gap-2.5 px-6 text-center"
          style={{ color: 'var(--fg-secondary)' }}
        >
          <Loader2 size={22} className="animate-spin" style={{ color: phoneAccent }} />
          <p className="text-xs">正在启动「{activePanel.title}」…</p>
        </div>
      );
    }
    if (loadError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
            {loadError}
          </p>
          <button
            type="button"
            onClick={onSwitchToBuiltin}
            className="px-3 py-1.5 rounded-full border text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-brass)',
              backgroundColor: 'var(--bg-surface)',
              color: phoneAccent,
            }}
          >
            先用内置小手机
          </button>
        </div>
      );
    }
    return (
      <SandboxedPanel
        key={`${activePanel.id}_${activePanel.scriptKey || 'inline'}`}
        content={loadedCode}
        kind={isStandaloneScript ? 'script' : 'html'}
        theme={styleConfig.theme}
        fillParent
        hideBanner
        autoOpenPhone
        bridgeContext={enrichedBridgeContext}
        onPluginButtonsChange={setPluginButtons}
        buttonClickSignal={buttonClickSignal}
        externalShowSource={showSource}
        externalInteractiveMode={interactiveMode}
      />
    );
  };

  // 角色卡自带独立 JS 小手机（如「龙族小手机」白瓷版）本身就带完整机身外壳与状态栏：
  // 直接提供干净无双层边框的宽敞舞台，让角色卡原生小手机完整呈现。
  if (isStandaloneScript) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col pointer-events-auto">
        {/* 轻微暗化背景，点击空白处关闭 */}
        <div
          className="fixed inset-0 bg-black/42 backdrop-blur-[2px]"
          onClick={onClose}
        />

        {/* 顶部极简控制条（不遮挡角色卡自带小手机的状态栏） */}
        <div
          className="relative z-10 shrink-0 h-11 px-3 sm:px-5 border-b flex items-center justify-between gap-2 backdrop-blur-md"
          style={{
            backgroundColor: isDark ? 'rgba(18, 13, 20, 0.88)' : 'rgba(252, 248, 242, 0.92)',
            borderColor: 'var(--border-brass)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Smartphone size={14} style={{ color: phoneAccent }} className="shrink-0" />
            <span className="text-xs font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
              {activePanel.title}
            </span>
            <span className="hidden sm:inline text-[11px] truncate" style={{ color: 'var(--fg-muted)' }}>
              · {characterName} 自带小手机
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {panels.length > 1 && (
              <div className="hidden md:flex items-center gap-1 mr-1">
                {panels.map((panel) => {
                  const active = panel.id === activePanel.id;
                  return (
                    <button
                      key={panel.id}
                      type="button"
                      onClick={() => {
                        setActiveId(panel.id);
                        setShowSource(false);
                      }}
                      className="px-2 py-0.5 rounded-full border text-[10px] whitespace-nowrap cursor-pointer"
                      style={{
                        borderColor: active ? phoneAccent : 'var(--border-brass)',
                        backgroundColor: active ? 'var(--brass-glow)' : 'transparent',
                        color: active ? phoneAccent : 'var(--fg-secondary)',
                      }}
                    >
                      {panel.title}
                    </button>
                  );
                })}
              </div>
            )}

            {visibleButtons.slice(0, 2).map((btn) => (
              <button
                key={btn.name}
                type="button"
                onClick={() => setButtonClickSignal({ name: btn.name, seq: Date.now() })}
                title={`触发插件按钮：${btn.name}`}
                className="hidden sm:inline-flex items-center px-2 py-1 rounded-full border text-[10px] font-medium cursor-pointer whitespace-nowrap active:scale-95 touch-manipulation transition-transform"
                style={{
                  borderColor: 'var(--border-brass)',
                  backgroundColor: 'transparent',
                  color: 'var(--fg-secondary)',
                }}
              >
                {btn.name}
              </button>
            ))}

            <button
              type="button"
              onClick={onSwitchToBuiltin}
              title="切换回夜游内置小手机（保留聊天同步、商城与钱包）"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-medium cursor-pointer whitespace-nowrap active:scale-95 touch-manipulation transition-transform"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-surface)',
                color: phoneAccent,
              }}
            >
              <ArrowRightLeft size={10} />
              <span>内置手机</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSource((v) => !v)}
              title={showSource ? '返回小手机' : '查看源码'}
              aria-label={showSource ? '返回小手机' : '查看源码'}
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation"
              style={{ color: showSource ? phoneAccent : 'var(--fg-muted)' }}
            >
              {showSource ? <Eye size={14} /> : <Code2 size={14} />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="收起小手机"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation"
              style={{ color: 'var(--fg-muted)' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 独立小手机原生舞台：手机端全屏沉浸，桌面端留出足够拖拽与光影空间 */}
        <div className="relative z-10 flex-1 min-h-0 w-full flex flex-col">
          {showSource ? (
            <div className="flex-1 min-h-0 w-full max-w-4xl mx-auto p-3 sm:p-5 flex flex-col">
              {renderBodyContent()}
            </div>
          ) : (
            renderBodyContent()
          )}
        </div>
      </div>
    );
  }

  // HTML 标签型内嵌小手机面板（如对话里的 <wechat> / <sms> / <forum>）仍使用统一机身外壳
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end p-2 sm:p-5 pointer-events-none">
      <div
        className="sm:hidden fixed inset-0 bg-black/45 pointer-events-auto"
        onClick={onClose}
      />

      <div
        id="nocturne_mini_phone"
        role="dialog"
        aria-label={`${characterName} · 角色卡小手机`}
        className={`nocturne-phone-shell nocturne-embedded-phone pointer-events-auto relative flex flex-col overflow-hidden border-[2.5px] sm:border-[3px] rounded-[30px] sm:rounded-[34px] shadow-2xl animate-fade-rise transition-all duration-200 ${
          expanded
            ? 'w-full max-w-[460px] h-[90dvh] sm:h-[780px]'
            : 'w-full max-w-[400px] sm:max-w-[392px] h-[86dvh] sm:h-[680px]'
        } max-h-[92dvh]`}
        style={{
          background: resolvePhoneBackground(phoneTheme, isDark),
          borderColor: isCyber && isDark ? 'rgba(139, 124, 246, 0.72)' : 'var(--border-strong)',
          boxShadow:
            isCyber && isDark
              ? '0 24px 60px rgba(0,0,0,0.68), 0 0 28px rgba(115, 194, 251, 0.28)'
              : '0 24px 60px rgba(0,0,0,0.42)',
        }}
      >
        <div
          className="relative z-10 px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-mono-code tabular-nums shrink-0 backdrop-blur-md"
          style={{
            backgroundColor: isDark ? 'rgba(12, 9, 16, 0.44)' : 'rgba(255, 252, 247, 0.68)',
            color: 'var(--fg-secondary)',
          }}
        >
          <span>{clockText}</span>
          <span
            className="absolute left-1/2 -translate-x-1/2 top-2 w-16 h-4 rounded-full"
            style={{ backgroundColor: isDark ? 'rgba(4,4,8,0.88)' : 'rgba(26,20,22,0.82)' }}
          />
          <div className="flex items-center gap-1">
            <Signal size={11} />
            <Wifi size={11} />
            <Battery size={12} />
          </div>
        </div>

        <div
          className="nocturne-phone-header relative z-10 px-2.5 sm:px-3 py-1.5 sm:py-2 border-b flex items-center justify-between gap-2 shrink-0 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-brass)',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Smartphone size={15} style={{ color: phoneAccent }} className="shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
                {activePanel.title}
              </p>
              <p className="text-[10px] truncate" style={{ color: 'var(--fg-muted)' }}>
                {activePanel.subtitle}
                {activePanel.isInteractive ? ' · 可交互' : ' · 卡片面板'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onSwitchToBuiltin}
              title="切换回夜游内置小手机（保留聊天同步、商城与钱包）"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-medium cursor-pointer whitespace-nowrap active:scale-95 touch-manipulation transition-transform"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-surface)',
                color: phoneAccent,
              }}
            >
              <ArrowRightLeft size={10} />
              <span>内置手机</span>
            </button>

            {activePanel.isInteractive && !showSource && (
              <button
                type="button"
                onClick={() => setInteractiveMode((v) => !v)}
                title={interactiveMode ? '切换为静态兼容视图' : '切换为安全交互视图'}
                aria-label={interactiveMode ? '切换静态视图' : '启用安全交互'}
                className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation transition-transform"
                style={{ color: interactiveMode ? phoneAccent : 'var(--fg-muted)' }}
              >
                <ShieldCheck size={14} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSource((v) => !v)}
              title={showSource ? '返回界面' : '查看源码'}
              aria-label={showSource ? '返回界面' : '查看源码'}
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation transition-transform"
              style={{ color: showSource ? phoneAccent : 'var(--fg-muted)' }}
            >
              {showSource ? <Eye size={14} /> : <Code2 size={14} />}
            </button>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? '收窄悬浮窗' : '放大悬浮窗'}
              aria-label={expanded ? '收窄悬浮窗' : '放大悬浮窗'}
              className="hidden sm:inline-flex min-w-[30px] min-h-[30px] items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 transition-transform"
              style={{ color: 'var(--fg-muted)' }}
            >
              {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="收起小手机"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation transition-transform"
              style={{ color: 'var(--fg-muted)' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {panels.length > 1 && (
          <div
            className="relative z-10 px-2.5 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-brass)',
            }}
          >
            {panels.map((panel) => {
              const active = panel.id === activePanel.id;
              return (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => {
                    setActiveId(panel.id);
                    setShowSource(false);
                    setInteractiveMode(true);
                  }}
                  className="px-2.5 py-1 rounded-full border text-[10px] font-medium whitespace-nowrap shrink-0 cursor-pointer active:scale-95 touch-manipulation transition-colors"
                  style={{
                    borderColor: active ? phoneAccent : 'var(--border-brass)',
                    backgroundColor: active ? 'var(--brass-glow)' : 'transparent',
                    color: active ? phoneAccent : 'var(--fg-secondary)',
                  }}
                >
                  {panel.title}
                </button>
              );
            })}
          </div>
        )}

        <div
          className="relative z-10 flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain px-2 py-2"
          style={{
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {renderBodyContent()}
        </div>

        <div
          className="relative z-10 py-1.5 flex justify-center shrink-0"
          style={{
            backgroundColor: isDark ? 'rgba(12, 9, 16, 0.36)' : 'rgba(255, 252, 247, 0.56)',
          }}
        >
          <span
            className="w-28 h-1 rounded-full"
            style={{ backgroundColor: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(26,20,22,0.24)' }}
          />
        </div>
      </div>
    </div>
  );
}
