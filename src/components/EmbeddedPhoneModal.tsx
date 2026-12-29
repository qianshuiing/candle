import {
  ArrowRightLeft,
  Battery,
  Code2,
  Eye,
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
import { DEFAULT_PHONE_THEME, resolvePhoneBackground } from '../utils/phoneSync';
import { SandboxedPanel } from './SandboxedPanel';

interface EmbeddedPhoneModalProps {
  open: boolean;
  onClose: () => void;
  characterName: string;
  panels: EmbeddedPhonePanel[];
  initialPanelId?: string | null;
  styleConfig: GlobalStyleConfig;
  onSwitchToBuiltin: () => void;
}

export function EmbeddedPhoneModal({
  open,
  onClose,
  characterName,
  panels,
  initialPanelId,
  styleConfig,
  onSwitchToBuiltin,
}: EmbeddedPhoneModalProps) {
  const [expanded, setExpanded] = useState(false);
  const [activeId, setActiveId] = useState<string>(initialPanelId || panels[0]?.id || '');
  const [showSource, setShowSource] = useState(false);
  const [interactiveMode, setInteractiveMode] = useState(true);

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

  const clockText = useMemo(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }, [open]);

  if (!open || panels.length === 0) return null;

  const activePanel = panels.find((p) => p.id === activeId) || panels[0];
  const phoneTheme = { ...DEFAULT_PHONE_THEME, ...(styleConfig.phoneTheme || {}) };
  const isDark = styleConfig.theme === 'dark';
  const isCyber = styleConfig.themeStyle === 'cyber';
  const phoneAccent = phoneTheme.accentColor || 'var(--accent)';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end p-2 sm:p-5 pointer-events-none">
      {/* 手机端点击空白收起遮罩 */}
      <div
        className="sm:hidden fixed inset-0 bg-black/45 pointer-events-auto"
        onClick={onClose}
      />

      {/* 与夜游内置小手机保持统一的拟真机身外壳，直接承载角色卡自带小手机界面 */}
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
        {/* 顶部状态栏与灵动岛 */}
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

        {/* 顶部标题与模式切换栏 */}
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

        {/* 当角色卡同时包含多个内嵌手机界面（如最新消息、朋友圈、开场白、插件模板）时提供快捷切换栏 */}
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

        {/* 主屏幕内容区：直接全高承载角色卡小手机，隔离安全运行 */}
        <div
          className="relative z-10 flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain px-2 py-2"
          style={{
            WebkitOverflowScrolling: 'touch',
          }}
        >
          <SandboxedPanel
            key={activePanel.id}
            content={activePanel.html}
            kind="html"
            theme={styleConfig.theme}
            fillParent
            hideBanner
            externalShowSource={showSource}
            externalInteractiveMode={interactiveMode}
          />
        </div>

        {/* 底部手势横条 */}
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
