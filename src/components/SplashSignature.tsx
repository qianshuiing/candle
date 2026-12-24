import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Feather, Fingerprint, Keyboard, PenTool, Volume2, VolumeX } from 'lucide-react';
import { ASSET_URLS } from '../data/defaults';
import type { GlobalStyleConfig, ThemeStyle } from '../types/nocturne';
import { scopeCustomCssToSplash } from '../utils/parser';
import {
  playAccessGrantedChime,
  playCyberKeystroke,
  playInkSettle,
  playWaxSealThud,
  startBrushStrokeSound,
  startFingerprintScanSound,
  startQuillScratchSound,
  type QuillAudioController,
} from '../utils/splashAudio';
import { WaxEmblemSeal } from './WaxEmblemSeal';

interface SplashSignatureProps {
  initialName: string;
  initialSignatureDataUrl?: string;
  styleConfig?: GlobalStyleConfig;
  onComplete: (name: string, signatureDataUrl: string) => void;
  onSkip: () => void;
}

type SignPhase =
  | 'idle'
  | 'signing'
  | 'signed'
  | 'sealing'
  | 'typing'
  | 'awaiting_print'
  | 'scanning'
  | 'verified';

const LEGACY_SPLASH_URL = '/src/assets/images/splash_parchment_desk_1798028019099.jpg';

const QUILL_STROKE_PATH =
  'M 14 48 C 22 22, 38 14, 42 29 C 46 44, 30 56, 38 52 C 50 45, 58 26, 68 32 C 74 36, 64 50, 74 48 C 85 45, 92 24, 102 30 C 110 35, 98 51, 112 46 C 126 40, 132 25, 142 33 C 149 38, 139 49, 154 45 C 168 41, 178 27, 194 31 C 174 49, 136 59, 64 60 C 98 58, 156 54, 206 49';

const BRUSH_STROKE_PATH =
  'M 24 28 C 46 22, 74 18, 92 26 C 72 34, 42 42, 30 48 C 52 46, 88 34, 122 28 C 112 40, 96 52, 88 58 C 116 49, 146 38, 174 30 C 164 42, 156 50, 178 48 C 194 46, 204 38, 210 34';

function hasChineseChars(text: string): boolean {
  return /[\u3400-\u9fff]/.test(text);
}

function renderSignatureToPng(displayName: string, style: ThemeStyle): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const zh = hasChineseChars(displayName);
    ctx.save();

    if (style === 'cyber') {
      ctx.fillStyle = '#e6eeff';
      ctx.font = '600 50px "JetBrains Mono", "Noto Serif SC", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(115, 194, 251, 0.72)';
      ctx.shadowBlur = 16;
      ctx.fillText(displayName, 240, 74);
      ctx.strokeStyle = 'rgba(139, 124, 246, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(96, 114);
      ctx.lineTo(384, 114);
      ctx.stroke();
      ctx.restore();
      return canvas.toDataURL('image/png');
    }

    const isChineseScene = style === 'chinese';
    ctx.fillStyle = isChineseScene ? '#142921' : '#2d1316';
    ctx.font = zh
      ? '400 66px "Zhi Mang Xing", "Ma Shan Zheng", "ZCOOL XiaoWei", "Noto Serif SC", serif'
      : 'italic 400 64px "Pinyon Script", "Lora", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(240, 74);
    ctx.rotate(isChineseScene ? -0.02 : -0.04);
    ctx.fillText(displayName, 0, 0);

    ctx.strokeStyle = isChineseScene ? 'rgba(29, 78, 63, 0.56)' : 'rgba(110, 34, 44, 0.72)';
    ctx.lineWidth = isChineseScene ? 2.6 : 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-124, 38);
    ctx.quadraticCurveTo(0, 28, 128, 39);
    ctx.stroke();
    ctx.restore();

    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

export function SplashSignature({
  initialName,
  styleConfig,
  onComplete,
  onSkip,
}: SplashSignatureProps) {
  const pathRef = useRef<SVGPathElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const enterTimerRef = useRef<number | null>(null);
  const typingIntervalRef = useRef<number | null>(null);
  const audioRef = useRef<QuillAudioController | null>(null);
  const scanAudioRef = useRef<{ stop: () => void } | null>(null);
  const prevPtRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [localStyle, setLocalStyle] = useState<ThemeStyle>(() => {
    if (styleConfig?.themeStyle === 'chinese') return 'chinese';
    if (styleConfig?.themeStyle === 'cyber') return 'cyber';
    return 'gothic';
  });
  const [phase, setPhase] = useState<SignPhase>('idle');
  const [muted, setMuted] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [strokeLength, setStrokeLength] = useState(640);
  const [drawProgress, setDrawProgress] = useState(0);
  const [showSketchFade, setShowSketchFade] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [scanProgress, setScanProgress] = useState(0);
  const [toolState, setToolState] = useState<{
    x: number;
    y: number;
    angle: number;
    opacity: number;
  }>({ x: 14, y: 48, angle: 0, opacity: 0 });

  useEffect(() => {
    if (styleConfig?.themeStyle) {
      setLocalStyle(styleConfig.themeStyle);
    }
  }, [styleConfig?.themeStyle]);

  useEffect(() => {
    const update = () => setIsPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const isChinese = localStyle === 'chinese';
  const isCyber = localStyle === 'cyber';

  const rawCustomBg = styleConfig?.splashBgImageUrl;
  const usingDefaultArt =
    !rawCustomBg ||
    rawCustomBg === LEGACY_SPLASH_URL ||
    rawCustomBg === ASSET_URLS.splashDesk ||
    rawCustomBg === ASSET_URLS.chineseDesk ||
    rawCustomBg === ASSET_URLS.cyberScreen;

  const activeBgUrl = isCyber
    ? isPortrait
      ? ASSET_URLS.cyberScreenMobile
      : ASSET_URLS.cyberScreen
    : isChinese
    ? isPortrait
      ? ASSET_URLS.chineseDeskMobile
      : ASSET_URLS.chineseDesk
    : usingDefaultArt
    ? isPortrait
      ? ASSET_URLS.splashDeskMobile
      : ASSET_URLS.splashDesk
    : rawCustomBg;

  const splashOverlay = styleConfig?.splashOverlayOpacity ?? 0.24;
  const splashBlur = styleConfig?.splashBgBlur ?? 0;
  const splashBrightness = styleConfig?.splashBgBrightness ?? 98;
  const splashMood = styleConfig?.splashCardStyle ?? 'parchment';
  const moodFilter =
    localStyle === 'gothic' && splashMood === 'velvet'
      ? 'contrast(1.08) saturate(0.88) hue-rotate(-6deg)'
      : localStyle === 'gothic' && splashMood === 'glass'
      ? 'contrast(0.98) saturate(0.76) hue-rotate(8deg)'
      : '';

  const scopedSplashCss = useMemo(
    () => scopeCustomCssToSplash(styleConfig?.splashCustomCss || ''),
    [styleConfig?.splashCustomCss]
  );

  const displayName = (initialName?.trim() || '夜游者').slice(0, 14);
  const nameIsChinese = hasChineseChars(displayName);

  const clearAllTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (enterTimerRef.current !== null) {
      window.clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }
    if (typingIntervalRef.current !== null) {
      window.clearInterval(typingIntervalRef.current);
      typingIntervalRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
    }
    if (scanAudioRef.current) {
      scanAudioRef.current.stop();
      scanAudioRef.current = null;
    }
    prevPtRef.current = null;
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const finishPaperSequence = useCallback(
    (finalName: string) => {
      timerRef.current = window.setTimeout(() => {
        setPhase('sealing');
        playWaxSealThud(muted);

        enterTimerRef.current = window.setTimeout(() => {
          setExiting(true);
          window.setTimeout(() => {
            const dataUrl = renderSignatureToPng(finalName, localStyle);
            onComplete(finalName, dataUrl);
          }, 460);
        }, 1050);
      }, 460);
    },
    [localStyle, muted, onComplete]
  );

  // 赛博模式：点击透明屏开始逐字打字输入
  const startCyberTyping = useCallback(() => {
    if (phase !== 'idle') return;
    clearAllTimers();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setTypedText(displayName);
      setPhase('awaiting_print');
      return;
    }

    setTypedText('');
    setPhase('typing');

    let idx = 0;
    const chars = Array.from(displayName);
    typingIntervalRef.current = window.setInterval(() => {
      idx += 1;
      setTypedText(chars.slice(0, idx).join(''));
      playCyberKeystroke(muted);

      if (idx >= chars.length) {
        if (typingIntervalRef.current !== null) {
          window.clearInterval(typingIntervalRef.current);
          typingIntervalRef.current = null;
        }
        timerRef.current = window.setTimeout(() => {
          setPhase('awaiting_print');
        }, 280);
      }
    }, 190);
  }, [clearAllTimers, displayName, muted, phase]);

  // 赛博模式：点击指纹区域进行扫描验证（替代盖章）
  const startFingerprintScan = useCallback(() => {
    if (phase !== 'awaiting_print') return;
    clearAllTimers();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setScanProgress(1);
      setPhase('verified');
      playAccessGrantedChime(muted);
      enterTimerRef.current = window.setTimeout(() => {
        setExiting(true);
        window.setTimeout(() => {
          onComplete(displayName, renderSignatureToPng(displayName, 'cyber'));
        }, 420);
      }, 650);
      return;
    }

    setScanProgress(0);
    setPhase('scanning');
    scanAudioRef.current = startFingerprintScanSound(muted);

    const duration = 1080;
    const startTime = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      setScanProgress(t);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        scanAudioRef.current?.stop();
        scanAudioRef.current = null;
        playAccessGrantedChime(muted);
        setPhase('verified');

        enterTimerRef.current = window.setTimeout(() => {
          setExiting(true);
          window.setTimeout(() => {
            onComplete(displayName, renderSignatureToPng(displayName, 'cyber'));
          }, 480);
        }, 1050);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [clearAllTimers, displayName, muted, onComplete, phase]);

  // 哥特/古风模式：点击卷纸右下角落笔签字
  const handleSignOnParchment = useCallback(() => {
    if (phase !== 'idle') return;
    clearAllTimers();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('signed');
      playInkSettle(muted);
      finishPaperSequence(displayName);
      return;
    }

    setShowSketchFade(false);
    setDrawProgress(0);
    setPhase('signing');

    audioRef.current = isChinese
      ? startBrushStrokeSound(muted)
      : startQuillScratchSound(muted);

    window.requestAnimationFrame(() => {
      const pathEl = pathRef.current;
      if (!pathEl) {
        audioRef.current?.stop();
        audioRef.current = null;
        setPhase('signed');
        finishPaperSequence(displayName);
        return;
      }

      const totalLen = pathEl.getTotalLength();
      setStrokeLength(totalLen);

      const duration = isChinese ? 1680 : 1520;
      const startTime = performance.now();

      const tick = (now: number) => {
        const rawT = Math.min(1, (now - startTime) / duration);
        const easedT =
          rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

        const currentLen = easedT * totalLen;
        const pt = pathEl.getPointAtLength(currentLen);

        let instantSpeed = 0.65;
        if (prevPtRef.current) {
          const dx = pt.x - prevPtRef.current.x;
          const dy = pt.y - prevPtRef.current.y;
          const dt = Math.max(8, now - prevPtRef.current.t);
          instantSpeed = (Math.hypot(dx, dy) / dt) * 2.1;
        }
        prevPtRef.current = { x: pt.x, y: pt.y, t: now };
        audioRef.current?.update(instantSpeed, rawT);

        const fadeIn = Math.min(1, rawT / 0.12);
        const fadeOut = rawT > 0.86 ? 1 - (rawT - 0.86) / 0.14 : 1;
        const liftX = rawT > 0.86 ? ((rawT - 0.86) / 0.14) * (isChinese ? 14 : 20) : 0;
        const liftY = rawT > 0.86 ? -((rawT - 0.86) / 0.14) * 24 : 0;
        const wobble = Math.sin(rawT * Math.PI * (isChinese ? 5 : 7)) * (isChinese ? 3.2 : 4.5);

        setDrawProgress(easedT);
        setToolState({
          x: pt.x + liftX,
          y: pt.y + liftY,
          angle: wobble,
          opacity: Math.max(0, Math.min(1, fadeIn * fadeOut)),
        });

        if (rawT < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
          audioRef.current?.stop();
          audioRef.current = null;
          prevPtRef.current = null;
          playInkSettle(muted);
          setShowSketchFade(true);
          setToolState((prev) => ({ ...prev, opacity: 0 }));
          setPhase('signed');
          finishPaperSequence(displayName);
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    });
  }, [clearAllTimers, displayName, finishPaperSequence, isChinese, muted, phase]);

  // 哥特/古风卷纸热区坐标
  const anchorStyle: React.CSSProperties = isChinese
    ? isPortrait
      ? {
          left: '58%',
          top: '65%',
          width: '46%',
          maxWidth: '250px',
          height: '96px',
          transform: 'translate(-50%, -50%) rotate(0.5deg)',
        }
      : {
          left: '69%',
          top: '62%',
          width: '26%',
          minWidth: '210px',
          maxWidth: '340px',
          height: '112px',
          transform: 'translate(-50%, -50%) rotate(12deg) skewX(-5deg)',
        }
    : isPortrait
    ? {
        left: '58%',
        top: '65%',
        width: '44%',
        maxWidth: '250px',
        height: '92px',
        transform: 'translate(-50%, -50%) rotate(1.5deg)',
      }
    : {
        left: '63.5%',
        top: '66%',
        width: '26%',
        minWidth: '210px',
        maxWidth: '330px',
        height: '108px',
        transform: 'translate(-50%, -50%) rotate(10.5deg) skewX(-6deg)',
      };

  const candleGlowPos: React.CSSProperties = isChinese
    ? isPortrait
      ? { left: '14.5%', top: '14.5%' }
      : { left: '35%', top: '13%' }
    : isPortrait
    ? { left: '8%', top: '7%' }
    : { left: '11%', top: '7%' };

  const activeStrokePath = isChinese ? BRUSH_STROKE_PATH : QUILL_STROKE_PATH;
  const activeInkHex = isChinese ? '#142921' : '#261013';
  const activeGuideHex = isChinese ? '#1e4236' : '#4c261d';
  const ringCircumference = 2 * Math.PI * 36;

  return (
    <div
      id="nocturne_splash_root"
      className={`fixed inset-0 z-50 overflow-hidden select-none transition-opacity duration-500 ${
        exiting ? 'opacity-0' : 'opacity-100'
      }`}
      style={{
        backgroundColor: isCyber ? '#070918' : isChinese ? '#0b1411' : '#0c0507',
      }}
    >
      {scopedSplashCss && <style data-nocturne-splash-css="true">{scopedSplashCss}</style>}

      {/* 全屏第一视角背景实景图 */}
      <div id="nocturne_splash_bg" className="fixed inset-0 pointer-events-none overflow-hidden">
        {activeBgUrl && !imgFailed && (
          <img
            src={activeBgUrl}
            alt={
              isCyber
                ? '深蓝深紫透明电子屏终端'
                : isChinese
                ? '摊在书案上的中式宣纸长卷'
                : '摊在木桌上的复古牛皮卷纸'
            }
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center transition-opacity duration-500"
            style={{
              filter: `brightness(${splashBrightness}%) blur(${splashBlur}px) ${moodFilter}`.trim(),
              transform: splashBlur > 0 ? 'scale(1.06)' : undefined,
            }}
          />
        )}
      </div>

      {/* 氛围遮罩 */}
      <div
        id="nocturne_splash_overlay"
        className="fixed inset-0 pointer-events-none"
        style={{
          background: isCyber
            ? `radial-gradient(circle at 50% 48%, rgba(13, 16, 48, 0.08) 28%, rgba(6, 7, 22, ${Math.min(
                0.86,
                splashOverlay + 0.28
              ).toFixed(2)}) 100%)`
            : `radial-gradient(circle at 50% 54%, transparent 34%, ${
                isChinese ? 'rgba(8, 18, 14,' : 'rgba(10, 4, 6,'
              } ${Math.min(0.86, splashOverlay + 0.24).toFixed(2)}) 100%)`,
        }}
      />

      {/* 氛围光效层：纸卷烛火震颤 / 赛博全息深蓝紫呼吸辉光 */}
      {isCyber ? (
        <div
          aria-hidden="true"
          className="nocturne-splash-candle-glow fixed inset-0 pointer-events-none overflow-hidden"
        >
          <div
            className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-[520px] h-[360px] sm:w-[820px] sm:h-[460px] rounded-full blur-3xl animate-cyber-breathe mix-blend-screen"
            style={{
              background:
                'radial-gradient(ellipse, rgba(139, 124, 246, 0.22) 0%, rgba(79, 124, 255, 0.14) 42%, transparent 74%)',
            }}
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="nocturne-splash-candle-glow fixed inset-0 pointer-events-none overflow-hidden"
        >
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] sm:w-[680px] sm:h-[680px] rounded-full animate-candle-tremor mix-blend-screen"
            style={{
              ...candleGlowPos,
              background: isChinese
                ? 'radial-gradient(circle, rgba(255, 224, 158, 0.32) 0%, rgba(168, 202, 178, 0.12) 30%, rgba(28, 72, 56, 0.04) 58%, transparent 74%)'
                : 'radial-gradient(circle, rgba(255, 206, 122, 0.36) 0%, rgba(226, 134, 48, 0.16) 28%, rgba(120, 48, 18, 0.05) 56%, transparent 74%)',
            }}
          />
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-14 rounded-full blur-md animate-candle-core mix-blend-screen"
            style={{
              ...candleGlowPos,
              background:
                'radial-gradient(ellipse at 50% 60%, rgba(255, 248, 214, 0.65) 0%, rgba(255, 184, 78, 0.26) 55%, transparent 100%)',
            }}
          />
          {[
            { dx: '-8px', dy: '-14px', delay: '0s', size: 2.5 },
            { dx: '12px', dy: '-6px', delay: '1.9s', size: 2 },
            { dx: '2px', dy: '-22px', delay: '3.6s', size: 2 },
          ].map((m, idx) => (
            <span
              key={idx}
              className="absolute rounded-full animate-ember-float"
              style={{
                left: `calc(${candleGlowPos.left} + ${m.dx})`,
                top: `calc(${candleGlowPos.top} + ${m.dy})`,
                width: m.size,
                height: m.size,
                animationDelay: m.delay,
                backgroundColor: isChinese ? '#ffe5ad' : '#ffd48c',
                boxShadow: isChinese
                  ? '0 0 8px rgba(255, 224, 150, 0.8)'
                  : '0 0 8px rgba(255, 178, 76, 0.9)',
              }}
            />
          ))}
        </div>
      )}

      {/* 左上角：音效开关 */}
      <div className="fixed top-4 left-4 sm:top-6 sm:left-6 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setMuted((v) => !v)}
          aria-label={muted ? '开启开屏音效' : '关闭开屏音效'}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md transition-opacity hover:opacity-100 opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            color: isCyber ? '#e2e8ff' : isChinese ? '#edf4ef' : '#eddcc4',
            backgroundColor: isCyber
              ? 'rgba(12, 16, 44, 0.62)'
              : isChinese
              ? 'rgba(13, 30, 24, 0.56)'
              : 'rgba(18, 8, 10, 0.44)',
            border: isCyber
              ? '1px solid rgba(139, 124, 246, 0.34)'
              : isChinese
              ? '1px solid rgba(164, 206, 188, 0.28)'
              : '1px solid rgba(214, 176, 122, 0.24)',
          }}
        >
          {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          <span>{muted ? '静音' : '音效'}</span>
        </button>
      </div>

      {/* 右上角直接进入 */}
      <button
        type="button"
        onClick={onSkip}
        className="nocturne-splash-skip fixed top-4 right-4 sm:top-6 sm:right-6 z-30 px-3.5 py-2 text-xs rounded-md transition-opacity hover:opacity-100 opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
        style={{
          color: isCyber ? '#e2e8ff' : isChinese ? '#edf4ef' : '#eddcc4',
          backgroundColor: isCyber
            ? 'rgba(12, 16, 44, 0.62)'
            : isChinese
            ? 'rgba(13, 30, 24, 0.56)'
            : 'rgba(18, 8, 10, 0.44)',
          border: isCyber
            ? '1px solid rgba(139, 124, 246, 0.34)'
            : isChinese
            ? '1px solid rgba(164, 206, 188, 0.28)'
            : '1px solid rgba(214, 176, 122, 0.24)',
        }}
      >
        直接进入
      </button>

      {/* ============ 赛博科技风：透明电子屏上直接打字 + 指纹按压 ============ */}
      {isCyber ? (
        <div
          className="nocturne-splash-canvas-wrap fixed z-20 flex flex-col items-center justify-center gap-5 px-4"
          style={
            isPortrait
              ? {
                  left: '50%',
                  top: '46%',
                  width: '68%',
                  transform: 'translate(-50%, -50%)',
                }
              : {
                  left: '50%',
                  top: '44%',
                  width: '48%',
                  maxWidth: '640px',
                  transform: 'translate(-50%, -50%) rotate(0.8deg)',
                }
          }
        >
          {/* 打字输入展示区（无背景卡片，直接投影在透明玻璃上） */}
          <button
            type="button"
            onClick={phase === 'idle' ? startCyberTyping : undefined}
            disabled={phase !== 'idle'}
            aria-label={phase === 'idle' ? '点击透明电子屏输入署名' : '已输入署名'}
            className={`w-full flex flex-col items-center justify-center bg-transparent border-0 outline-none ${
              phase === 'idle' ? 'cursor-pointer group py-5' : 'cursor-default pointer-events-none py-2'
            }`}
          >
            {phase === 'idle' ? (
              <span className="inline-flex flex-col items-center gap-2.5 text-[#dce6ff] transition-opacity opacity-86 group-hover:opacity-100">
                <Keyboard
                  size={24}
                  strokeWidth={1.6}
                  className="text-[#8fb8ff] transition-transform duration-300 group-hover:scale-110"
                />
                <span className="font-mono-code text-xs sm:text-sm tracking-[0.26em] drop-shadow-[0_0_12px_rgba(139,124,246,0.75)]">
                  轻点屏幕 · 输入署名
                </span>
                <span
                  aria-hidden="true"
                  className="w-40 sm:w-52 h-px"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, #8b7cf6 30%, #73c2fb 70%, transparent 100%)',
                  }}
                />
              </span>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <span className="font-mono-code text-[11px] tracking-[0.3em] text-[#98a8e2]/80">
                  IDENTITY
                </span>
                <div className="flex items-center justify-center min-h-[52px]">
                  <span
                    className="font-mono-code text-3xl sm:text-5xl font-medium tracking-[0.14em] text-[#f2f6ff] whitespace-nowrap"
                    style={{
                      textShadow:
                        '0 0 18px rgba(115, 194, 251, 0.72), 0 0 36px rgba(139, 124, 246, 0.45)',
                    }}
                  >
                    {typedText}
                  </span>
                  {(phase === 'typing' || phase === 'awaiting_print') && (
                    <span
                      aria-hidden="true"
                      className="inline-block w-[3px] h-8 sm:h-11 ml-1.5 bg-[#73c2fb] animate-cyber-cursor"
                      style={{ boxShadow: '0 0 10px rgba(115, 194, 251, 0.9)' }}
                    />
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className="w-44 sm:w-64 h-px"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(139,124,246,0.85) 30%, rgba(115,194,251,0.85) 70%, transparent 100%)',
                  }}
                />
              </div>
            )}
          </button>

          {/* 打字完成后在透明屏下方显现的生物指纹按压区（替代盖章） */}
          {(phase === 'awaiting_print' || phase === 'scanning' || phase === 'verified') && (
            <div className="flex flex-col items-center gap-2.5 animate-fade-rise mt-1">
              {phase === 'verified' ? (
                <div className="flex items-center gap-3.5 animate-wax-press">
                  <WaxEmblemSeal variant="cyber" size={isPortrait ? 52 : 60} />
                  <div className="flex flex-col items-start">
                    <span className="font-mono-code text-xs sm:text-sm tracking-[0.22em] text-[#7ae7d3]">
                      验证通过
                    </span>
                    <span className="font-mono-code text-[11px] tracking-[0.14em] text-[#b4c4f0]">
                      正在接入夜游终端
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={startFingerprintScan}
                    disabled={phase === 'scanning'}
                    aria-label="按压指纹验证进入"
                    className="group relative w-[92px] h-[92px] flex items-center justify-center rounded-full bg-transparent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#73c2fb]"
                  >
                    {/* 四角准星 */}
                    <span className="absolute top-0 left-0 w-3 h-3 border-t border-l border-[#8b7cf6]/70" />
                    <span className="absolute top-0 right-0 w-3 h-3 border-t border-r border-[#8b7cf6]/70" />
                    <span className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-[#73c2fb]/70" />
                    <span className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-[#73c2fb]/70" />

                    {/* 外环扫描进度圈 */}
                    <svg
                      viewBox="0 0 84 84"
                      className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                    >
                      <circle
                        cx="42"
                        cy="42"
                        r="36"
                        fill="rgba(16, 20, 56, 0.36)"
                        stroke="rgba(139, 124, 246, 0.32)"
                        strokeWidth="1.5"
                      />
                      {phase === 'scanning' && (
                        <circle
                          cx="42"
                          cy="42"
                          r="36"
                          fill="none"
                          stroke="#73c2fb"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringCircumference * (1 - scanProgress)}
                          style={{
                            filter: 'drop-shadow(0 0 6px rgba(115, 194, 251, 0.9))',
                          }}
                        />
                      )}
                    </svg>

                    {/* 指纹图标 */}
                    <Fingerprint
                      size={42}
                      strokeWidth={1.5}
                      className={`relative z-10 transition-all duration-300 ${
                        phase === 'scanning'
                          ? 'text-[#73c2fb] scale-95'
                          : 'text-[#c2caff] group-hover:text-[#ffffff] group-hover:scale-105'
                      }`}
                      style={{
                        filter:
                          phase === 'scanning'
                            ? 'drop-shadow(0 0 12px rgba(115, 194, 251, 0.9))'
                            : 'drop-shadow(0 0 8px rgba(139, 124, 246, 0.55))',
                      }}
                    />

                    {/* 扫描激光横条 */}
                    {phase === 'scanning' && (
                      <span
                        aria-hidden="true"
                        className="absolute left-3 right-3 h-[2px] bg-[#73c2fb] z-20 animate-cyber-scan"
                        style={{
                          boxShadow:
                            '0 0 12px rgba(115, 194, 251, 1), 0 0 24px rgba(139, 124, 246, 0.85)',
                        }}
                      />
                    )}
                  </button>

                  <span className="font-mono-code text-xs tracking-[0.2em] text-[#cdd8ff]/88">
                    {phase === 'scanning'
                      ? `指纹识别中 ${Math.round(scanProgress * 100)}%`
                      : '轻点按压指纹'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        /* ============ 西方哥特 / 中式古风：纸面直接落笔 + 盖章 ============ */
        <button
          type="button"
          onClick={handleSignOnParchment}
          disabled={phase !== 'idle'}
          aria-label={
            phase === 'idle'
              ? isChinese
                ? '点击宣纸右下角执笔落墨'
                : '点击牛皮卷纸右下角签字'
              : '正在签署并盖章进入'
          }
          className={`nocturne-splash-canvas-wrap fixed z-20 flex items-center justify-center bg-transparent border-0 outline-none focus-visible:ring-2 focus-visible:ring-emerald-200/50 rounded-md ${
            phase === 'idle' ? 'cursor-pointer group' : 'cursor-default pointer-events-none'
          }`}
          style={anchorStyle}
        >
          {phase === 'idle' && (
            <span
              className="inline-flex flex-col items-center gap-1.5 transition-opacity duration-300 opacity-76 group-hover:opacity-100 mix-blend-multiply"
              style={{ color: activeGuideHex }}
            >
              {isChinese ? (
                <PenTool
                  size={20}
                  strokeWidth={1.6}
                  className="transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110"
                />
              ) : (
                <Feather
                  size={22}
                  strokeWidth={1.6}
                  className="transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110"
                />
              )}
              <span
                className={`${
                  isChinese ? 'font-xiaokai tracking-[0.28em]' : 'font-body tracking-[0.22em]'
                } text-xs sm:text-sm`}
              >
                {isChinese ? '轻点宣纸落墨' : '点击此处落笔签字'}
              </span>
              <span
                aria-hidden="true"
                className="w-28 sm:w-36 h-px opacity-45"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${activeGuideHex} 25%, ${activeGuideHex} 75%, transparent 100%)`,
                }}
              />
            </span>
          )}

          {(phase === 'signing' || showSketchFade) && (
            <svg
              viewBox="0 0 220 72"
              className={`absolute inset-0 w-full h-full overflow-visible pointer-events-none mix-blend-multiply ${
                showSketchFade ? 'animate-ink-fade-out' : ''
              }`}
              aria-hidden="true"
            >
              <path
                ref={pathRef}
                d={activeStrokePath}
                fill="none"
                stroke={activeInkHex}
                strokeWidth={isChinese ? '3.4' : '2.3'}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={strokeLength}
                strokeDashoffset={strokeLength * (1 - drawProgress)}
              />
            </svg>
          )}

          {phase === 'signing' && (
            <div
              aria-hidden="true"
              className="absolute pointer-events-none z-30 will-change-transform"
              style={{
                left: `${(toolState.x / 220) * 100}%`,
                top: `${(toolState.y / 72) * 100}%`,
                opacity: toolState.opacity,
                transform: isChinese
                  ? `translate(-4px, -74px) rotate(${toolState.angle}deg)`
                  : `translate(-3px, -68px) rotate(${toolState.angle}deg)`,
                transformOrigin: isChinese ? '4px 74px' : '3px 68px',
              }}
            >
              {isChinese ? (
                <svg
                  width="78"
                  height="82"
                  viewBox="0 0 64 70"
                  fill="none"
                  className="drop-shadow-[0_10px_10px_rgba(12,24,18,0.45)]"
                >
                  <circle cx="5" cy="64" r="2.6" fill="#0e1e18" opacity="0.65" />
                  <path
                    d="M 5 64 C 6 57, 9 50, 14 45 L 21 51 C 16 57, 10 61, 5 64 Z"
                    fill="#21342c"
                  />
                  <path
                    d="M 10 52 C 12 49, 14 46, 15 45 L 21 51 C 19 53, 16 55, 13 56 Z"
                    fill="#e4dac4"
                    opacity="0.72"
                  />
                  <path
                    d="M 13.5 45.5 L 18 40 L 25.5 46.5 L 21 52 Z"
                    fill="#1f4235"
                    stroke="#0e221b"
                    strokeWidth="0.9"
                  />
                  <path
                    d="M 18.5 40.5 L 49 6 L 56 12 L 25.5 46.5 Z"
                    fill="#c9ae7b"
                    stroke="#7b6136"
                    strokeWidth="1"
                  />
                  <path d="M 21 40 L 50 8" stroke="#f0dfb8" strokeWidth="1.2" opacity="0.65" />
                  <path d="M 30 28 L 37 34" stroke="#7b6136" strokeWidth="1.1" opacity="0.7" />
                  <path d="M 41 16 L 48 22" stroke="#7b6136" strokeWidth="1.1" opacity="0.7" />
                  <path d="M 49 6 L 53 2 L 60 8 L 56 12 Z" fill="#2b5a49" />
                </svg>
              ) : (
                <svg
                  width="74"
                  height="74"
                  viewBox="0 0 64 64"
                  fill="none"
                  className="drop-shadow-[0_10px_10px_rgba(20,8,4,0.48)]"
                >
                  <circle cx="4" cy="59" r="2.2" fill="#230d10" opacity="0.72" />
                  <path
                    d="M 5 58 C 12 43, 21 25, 36 11 C 46 3, 55 2, 58 5 C 57 12, 50 25, 38 35 C 29 43, 18 47, 11 52 Z"
                    fill="#f8efe0"
                    stroke="#6c4b2e"
                    strokeWidth="1.2"
                  />
                  <path
                    d="M 11 52 C 20 43, 33 28, 56 6 C 46 21, 35 33, 20 44 Z"
                    fill="rgba(128, 86, 46, 0.28)"
                  />
                  <path
                    d="M 27 21 L 31 25 M 37 12 L 39 17 M 42 29 L 36 27 M 32 38 L 26 36"
                    stroke="rgba(104, 68, 36, 0.45)"
                    strokeWidth="0.9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 4 59 C 16 46, 36 27, 57 5"
                    stroke="#6b222c"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path d="M 4 59 L 11 51 L 13 54 Z" fill="#8b5d32" />
                </svg>
              )}
            </div>
          )}

          {(phase === 'signed' || phase === 'sealing') && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none animate-signature-reveal mix-blend-multiply">
              <span
                className={`${
                  nameIsChinese
                    ? 'font-calligraphy-zh text-[48px] sm:text-[62px] tracking-[0.06em]'
                    : 'font-script text-[46px] sm:text-[58px]'
                } leading-none ${isChinese ? '-rotate-1' : '-rotate-2'} whitespace-nowrap`}
                style={{ color: activeInkHex }}
              >
                {displayName}
              </span>
              <svg
                viewBox="0 0 180 12"
                className="w-36 sm:w-44 h-3 -mt-0.5 overflow-visible"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M 10 6 Q 90 1 170 7"
                  stroke={isChinese ? '#1d4e3f' : '#5c1f27'}
                  strokeWidth={isChinese ? '1.6' : '1.45'}
                  strokeLinecap="round"
                  strokeOpacity={isChinese ? '0.62' : '0.82'}
                />
              </svg>
            </div>
          )}

          {phase === 'sealing' && (
            <div
              className="absolute -right-3 sm:-right-7 -bottom-3 sm:-bottom-5 z-30 animate-wax-press"
              aria-hidden="true"
            >
              <WaxEmblemSeal
                variant={isChinese ? 'chinese' : 'gothic'}
                size={isChinese ? (isPortrait ? 52 : 62) : isPortrait ? 64 : 78}
              />
            </div>
          )}
        </button>
      )}

      {/* 底部极轻提示 */}
      {phase === 'idle' && (
        <p
          className={`fixed bottom-4 inset-x-0 z-20 text-center text-xs pointer-events-none opacity-70 ${
            isCyber
              ? 'font-mono-code tracking-[0.26em]'
              : isChinese
              ? 'font-xiaokai tracking-[0.34em]'
              : 'tracking-[0.26em]'
          }`}
          style={{
            color: isCyber ? '#cdd8ff' : isChinese ? '#e8f1eb' : '#e6d3ba',
          }}
        >
          {isCyber
            ? 'NOCTURNE // 轻点透明屏幕，键入署名并按压指纹'
            : isChinese
            ? '夜游 · 轻点宣纸右下角，执笔入画'
            : 'NOCTURNE · 轻点卷纸右下角，落笔入夜'}
        </p>
      )}
    </div>
  );
}
