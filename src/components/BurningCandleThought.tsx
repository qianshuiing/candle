import { useEffect, useState } from 'react';
import { BRAND_ICON_URL } from './BrandEmblem';

interface BurningCandleThoughtProps {
  isActiveThinking: boolean;
  startedAtMs?: number;
}

/**
 * 加载小图标：使用用户提供的流泪烛焰徽章
 */
export function MiniCandleIcon({ burning }: { burning: boolean }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded overflow-hidden shrink-0 ${
        burning ? 'animate-candle' : ''
      }`}
      style={{
        width: 18,
        height: 18,
        backgroundColor: '#050404',
        border: '1px solid rgba(201, 162, 107, 0.3)',
      }}
      aria-hidden="true"
    >
      <img
        src={BRAND_ICON_URL}
        alt=""
        className="w-full h-full object-cover scale-[1.2]"
        draggable={false}
      />
    </span>
  );
}

/**
 * 回复前加载指示器：仅在等待 AI 输出正文时出现，回复开始后立即消失
 */
export function BurningCandleThought({
  isActiveThinking,
  startedAtMs,
}: BurningCandleThoughtProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!isActiveThinking || !startedAtMs) return;
    const tick = () => setElapsedMs(Math.max(0, Date.now() - startedAtMs));
    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [isActiveThinking, startedAtMs]);

  if (!isActiveThinking) {
    return null;
  }

  const secondsLabel = elapsedMs > 0 ? `${(elapsedMs / 1000).toFixed(1)}s` : '0.0s';

  return (
    <div
      className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs"
      style={{
        borderColor: 'var(--border-brass)',
        backgroundColor: 'var(--bg-elevated)',
        color: 'var(--brass)',
      }}
    >
      <MiniCandleIcon burning />
      <span>正在点蜡烛…</span>
      <span className="font-mono-code opacity-85">· {secondsLabel}</span>
    </div>
  );
}
