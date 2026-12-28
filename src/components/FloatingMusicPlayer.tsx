import {
  Disc3,
  Loader2,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ThemeMode, ThemeStyle } from '../types/nocturne';
import {
  formatAudioTime,
  getMusicFloatPalette,
  scopeCustomCssToMusicFloat,
} from '../utils/musicStore';
import { useMusicPlayer } from './MusicPlayerContext';

interface FloatingMusicPlayerProps {
  visible: boolean;
  appTheme: ThemeMode;
  themeStyle?: ThemeStyle;
}

const EDGE_MARGIN = 10;

function clampPos(x: number, y: number, w: number, h: number): { x: number; y: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
  const maxX = Math.max(EDGE_MARGIN, vw - w - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN + 44, vh - h - EDGE_MARGIN);
  return {
    x: Math.min(maxX, Math.max(EDGE_MARGIN, x)),
    y: Math.min(maxY, Math.max(EDGE_MARGIN + 44, y)),
  };
}

export function FloatingMusicPlayer({
  visible,
  appTheme,
  themeStyle,
}: FloatingMusicPlayerProps) {
  const {
    state,
    activeTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    togglePlay,
    playPrev,
    playNext,
    seek,
    setFloatEnabled,
    setFloatMinimized,
    setFloatPos,
  } = useMusicPlayer();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const [draggingPos, setDraggingPos] = useState<{ x: number; y: number } | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [activeTrack?.coverUrl]);

  const palette = useMemo(
    () => getMusicFloatPalette(state.floatTheme, appTheme, themeStyle),
    [state.floatTheme, appTheme, themeStyle]
  );

  const scopedCss = useMemo(
    () => scopeCustomCssToMusicFloat(state.floatTheme.customCss),
    [state.floatTheme.customCss]
  );

  // 视口尺寸变化时自动把悬浮窗收回安全范围
  useEffect(() => {
    if (!visible || !state.floatEnabled || !state.floatPos) return;
    const handleResize = () => {
      const el = rootRef.current;
      const w = el?.offsetWidth || (state.floatMinimized ? 54 : 268);
      const h = el?.offsetHeight || (state.floatMinimized ? 54 : 88);
      const clamped = clampPos(state.floatPos!.x, state.floatPos!.y, w, h);
      if (clamped.x !== state.floatPos!.x || clamped.y !== state.floatPos!.y) {
        setFloatPos(clamped);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [visible, state.floatEnabled, state.floatPos, state.floatMinimized, setFloatPos]);

  if (!visible || !state.floatEnabled) return null;

  const minimized = state.floatMinimized;
  const theme = state.floatTheme;
  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const progressPercent = (progressRatio * 100).toFixed(2);
  const scale = Math.min(1.2, Math.max(0.85, theme.scale));

  const resolvedPos = draggingPos ?? state.floatPos;
  const positionStyle: React.CSSProperties = resolvedPos
    ? {
        left: `${resolvedPos.x}px`,
        top: `${resolvedPos.y}px`,
        right: 'auto',
        bottom: 'auto',
      }
    : {
        right: '14px',
        top: 'calc(64px + env(safe-area-inset-top))',
      };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button, input')) return;
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    const el = rootRef.current;
    const w = el?.offsetWidth || (minimized ? 54 : 268);
    const h = el?.offsetHeight || (minimized ? 54 : 88);
    setDraggingPos(clampPos(drag.originX + dx, drag.originY + dy, w, h));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const moved = drag.moved;
    dragRef.current = null;
    if (draggingPos) {
      setFloatPos(draggingPos);
      setDraggingPos(null);
    }
    if (!moved && minimized) {
      setFloatMinimized(false);
    }
  };

  const hasCover = Boolean(activeTrack?.coverUrl && !coverFailed);
  const ringCircumference = 2 * Math.PI * 23;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  return (
    <div
      id="nocturne_music_float"
      ref={rootRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="fixed z-40 select-none touch-none"
      style={{
        ...positionStyle,
        transform: `scale(${scale})`,
        transformOrigin: resolvedPos ? 'top left' : 'top right',
        ['--music-accent' as string]: palette.accent,
      }}
    >
      {scopedCss && <style data-nocturne-music-css="true">{scopedCss}</style>}

      {minimized ? (
        <div
          role="button"
          tabIndex={0}
          aria-label="展开悬浮音乐播放器"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFloatMinimized(false);
            }
          }}
          className="relative w-[54px] h-[54px] rounded-full border flex items-center justify-center cursor-grab active:cursor-grabbing backdrop-blur-md transition-transform active:scale-95"
          style={{
            background: palette.background,
            borderColor: palette.borderColor,
            boxShadow: palette.boxShadow,
            backdropFilter: `blur(${theme.blurPx}px)`,
            WebkitBackdropFilter: `blur(${theme.blurPx}px)`,
          }}
        >
          {/* SVG 环形进度圈 */}
          <svg
            width="54"
            height="54"
            viewBox="0 0 54 54"
            className="absolute inset-0 -rotate-90 pointer-events-none"
            aria-hidden="true"
          >
            <circle
              cx="27"
              cy="27"
              r="23"
              fill="none"
              stroke={palette.borderColor}
              strokeWidth="2.5"
              opacity="0.45"
            />
            <circle
              cx="27"
              cy="27"
              r="23"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
            />
          </svg>

          <div
            className={`nocturne-music-disc w-9 h-9 rounded-full overflow-hidden flex items-center justify-center border ${
              isPlaying && theme.spinCover ? 'animate-music-spin' : ''
            }`}
            style={{
              borderColor: palette.borderColor,
              backgroundColor: 'rgba(12, 8, 12, 0.55)',
              color: palette.accent,
            }}
          >
            {hasCover ? (
              <img
                src={activeTrack!.coverUrl}
                alt={activeTrack!.title}
                referrerPolicy="no-referrer"
                onError={() => setCoverFailed(true)}
                className="w-full h-full object-cover pointer-events-none"
              />
            ) : (
              <Disc3 size={20} strokeWidth={1.7} />
            )}
          </div>
          <span
            className="sr-only"
            title="点击展开音乐悬浮窗"
          >
            <Maximize2 size={10} />
          </span>
        </div>
      ) : (
        <div
          className={`border backdrop-blur-md cursor-grab active:cursor-grabbing ${
            theme.preset === 'pill'
              ? 'px-3 py-2 w-[min(278px,calc(100vw-24px))]'
              : 'px-3 py-2.5 w-[min(272px,calc(100vw-24px))]'
          }`}
          style={{
            background: palette.background,
            borderColor: palette.borderColor,
            color: palette.textPrimary,
            boxShadow: palette.boxShadow,
            borderRadius: `${palette.radiusPx}px`,
            backdropFilter: `blur(${theme.blurPx}px)`,
            WebkitBackdropFilter: `blur(${theme.blurPx}px)`,
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {/* 旋转封面 / 黑胶唱片 */}
            <div
              className={`nocturne-music-disc w-10 h-10 rounded-full overflow-hidden border shrink-0 flex items-center justify-center ${
                isPlaying && theme.spinCover ? 'animate-music-spin' : ''
              }`}
              style={{
                borderColor: palette.borderColor,
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.14) 0%, rgba(16,10,14,0.85) 62%, rgba(0,0,0,0.95) 100%)',
                color: palette.accent,
              }}
            >
              {hasCover ? (
                <img
                  src={activeTrack!.coverUrl}
                  alt={activeTrack!.title}
                  referrerPolicy="no-referrer"
                  onError={() => setCoverFailed(true)}
                  className="w-full h-full object-cover pointer-events-none"
                />
              ) : theme.preset === 'vinyl' ? (
                <Disc3 size={22} strokeWidth={1.6} />
              ) : (
                <Music2 size={18} strokeWidth={1.8} />
              )}
            </div>

            {theme.showTitle && (
              <div className="min-w-0 flex-1">
                <p
                  className="nocturne-music-title text-xs font-medium truncate leading-tight"
                  style={{ color: palette.textPrimary }}
                >
                  {activeTrack ? activeTrack.title : '未选择曲目'}
                </p>
                <p
                  className="text-[10px] truncate mt-0.5 tabular-nums font-mono-code"
                  style={{ color: palette.textMuted }}
                >
                  {activeTrack
                    ? `${formatAudioTime(currentTime)} / ${formatAudioTime(duration)}`
                    : '请在聊天插件中添加音乐'}
                </p>
              </div>
            )}

            <div className="flex items-center gap-0.5 shrink-0 ml-auto">
              {state.tracks.length > 1 && (
                <button
                  type="button"
                  onClick={() => void playPrev()}
                  aria-label="上一首"
                  className="nocturne-music-btn w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer hover:opacity-80 active:scale-95 transition-transform"
                  style={{ color: palette.textPrimary }}
                >
                  <SkipBack size={13} />
                </button>
              )}

              <button
                type="button"
                onClick={() => void togglePlay()}
                aria-label={isPlaying ? '暂停播放' : '开始播放'}
                className="nocturne-music-play-btn w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform shrink-0"
                style={{
                  backgroundColor: palette.accent,
                  color: palette.accentFg,
                }}
              >
                {isLoading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={14} fill="currentColor" />
                ) : (
                  <Play size={14} fill="currentColor" className="translate-x-[1px]" />
                )}
              </button>

              {state.tracks.length > 1 && (
                <button
                  type="button"
                  onClick={() => void playNext()}
                  aria-label="下一首"
                  className="nocturne-music-btn w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer hover:opacity-80 active:scale-95 transition-transform"
                  style={{ color: palette.textPrimary }}
                >
                  <SkipForward size={13} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setFloatMinimized(true)}
                aria-label="收起为悬浮唱片"
                title="收起为悬浮唱片"
                className="nocturne-music-btn w-6 h-6 rounded-full inline-flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100"
                style={{ color: palette.textMuted }}
              >
                <Minimize2 size={12} />
              </button>

              <button
                type="button"
                onClick={() => setFloatEnabled(false)}
                aria-label="隐藏悬浮播放器"
                title="隐藏悬浮播放器"
                className="nocturne-music-btn w-6 h-6 rounded-full inline-flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100"
                style={{ color: palette.textMuted }}
              >
                <X size={13} />
              </button>
            </div>
          </div>

          {theme.showProgressBar && (
            <div className="nocturne-music-progress mt-2 flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 100}
                step={0.1}
                value={duration > 0 ? Math.min(currentTime, duration) : 0}
                disabled={duration <= 0}
                onChange={(e) => seek(Number(e.target.value))}
                aria-label="调节播放进度"
                className="nocturne-music-range flex-1 min-w-0 disabled:opacity-45"
                style={{
                  background: `linear-gradient(to right, ${palette.accent} 0%, ${palette.accent} ${progressPercent}%, rgba(160,150,150,0.28) ${progressPercent}%, rgba(160,150,150,0.28) 100%)`,
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
