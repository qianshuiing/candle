import { useEffect, useMemo, useRef, useState } from 'react';
import heartGreenVinesUrl from '../assets/images/heart_green_climbing_vines_1798804307839.jpg';
import type { ThemeStyle } from '../types/nocturne';
import { scopeCustomCssToSplash } from '../utils/parser';
import { ParticleFlower, type ParticleFlowerSpecies } from './ParticleFlower';

interface HeartBloomSplashProps {
  themeStyle?: ThemeStyle;
  splashCustomCss?: string;
  onComplete: () => void;
}

interface ClimbingBloomNode {
  id: string;
  species: ParticleFlowerSpecies;
  tint: 'crimson' | 'blush' | 'coral' | 'plum';
  /** Vine anchor coordinates (%) — flower calyx base sprouts directly from here */
  xPct: number;
  yPct: number;
  widthPct: number;
  rotDeg: number;
  flipX?: boolean;
  /** Staggered delay (seconds) driving the climbing wave upward toward the upper-right atrium */
  delaySec: number;
  enterDelaySec: number;
}

interface PollenSpark {
  id: string;
  xPct: number;
  yPct: number;
  size: number;
  color: string;
  dx: number;
  dy: number;
  delay: number;
}

interface VineDewDot {
  id: string;
  xPct: number;
  yPct: number;
  size: number;
  color: string;
  dur: number;
  delay: number;
}

interface ScatterParticle {
  id: number;
  originXPct: number;
  originYPct: number;
  dx: number;
  dy: number;
  scale: number;
  duration: number;
  delay: number;
  size: number;
  color: string;
  isWisp: boolean;
  rot0: number;
  rot1: number;
}

// Stage matches exact heart_green_climbing_vines aspect ratio (896 x 1200)
const STAGE_W = 448;
const STAGE_H = 600;

// Mid-lower focal point for gentle ambient heartbeat glow
const FOCUS_X_PCT = 55.6;
const FOCUS_Y_PCT = 62.2;

// Luminous SVG climbing vine paths tracing the heart's exact green coronary stems (心脉)
// upward into the upper-right atrium opening (viewer's upper-right, around x=306, y=294)
const VINE_PATHS = [
  {
    id: 'main-to-right-atrium',
    d: 'M 242 522 C 232 480, 212 456, 226 408 C 238 372, 258 352, 272 326 C 284 304, 294 298, 306 294',
    len: 360,
    drawDelay: 0.08,
    drawDur: 1.9,
    stroke: '#8be0b0',
  },
  {
    id: 'branch-upper-left',
    d: 'M 248 360 C 234 334, 218 308, 198 282 C 176 266, 152 288, 134 316 C 118 338, 102 350, 96 364',
    len: 310,
    drawDelay: 0.42,
    drawDur: 1.75,
    stroke: '#9be4bb',
  },
  {
    id: 'outer-left-wall',
    d: 'M 234 504 C 194 476, 156 446, 128 408 C 108 384, 100 370, 94 352',
    len: 290,
    drawDelay: 0.2,
    drawDur: 1.65,
    stroke: '#88d6a8',
  },
  {
    id: 'outer-right-climb',
    d: 'M 234 504 C 272 488, 300 444, 316 392 C 326 356, 324 328, 306 296',
    len: 320,
    drawDelay: 0.28,
    drawDur: 1.8,
    stroke: '#f0cbbd',
  },
];

// 14 crisp, spaced-out front-facing (正面绽放) particle flowers climbing along the green coronary vines
// Coordinates mark the true CENTER of each radial blossom from lower apex (0.0s) to upper-right atrium crown (0.94s)
const CLIMBING_BLOOMS: ClimbingBloomNode[] = [
  { id: 'apex-bud', species: 'bud', tint: 'plum', xPct: 52.6, yPct: 83.4, widthPct: 8.4, rotDeg: 18, delaySec: 0.0, enterDelaySec: 0.22 },
  { id: 'left-curve', species: 'windmill', tint: 'coral', xPct: 38.4, yPct: 75.8, widthPct: 11.2, rotDeg: -24, delaySec: 0.14, enterDelaySec: 0.34 },
  { id: 'mid-lower', species: 'windmill', tint: 'blush', xPct: 47.6, yPct: 70.8, widthPct: 12.6, rotDeg: 14, flipX: true, delaySec: 0.22, enterDelaySec: 0.42 },
  { id: 'right-low', species: 'bud', tint: 'crimson', xPct: 64.4, yPct: 74.8, widthPct: 8.8, rotDeg: -16, flipX: true, delaySec: 0.28, enterDelaySec: 0.48 },
  { id: 'left-mid', species: 'bud', tint: 'plum', xPct: 29.6, yPct: 69.0, widthPct: 9.0, rotDeg: 28, delaySec: 0.32, enterDelaySec: 0.52 },
  { id: 'hero-center', species: 'peony', tint: 'crimson', xPct: 55.6, yPct: 62.6, widthPct: 17.4, rotDeg: 8, delaySec: 0.4, enterDelaySec: 0.6 },
  { id: 'left-outer', species: 'peony', tint: 'blush', xPct: 22.2, yPct: 60.6, widthPct: 13.4, rotDeg: -22, flipX: true, delaySec: 0.46, enterDelaySec: 0.66 },
  { id: 'right-hero', species: 'windmill', tint: 'coral', xPct: 66.2, yPct: 63.4, widthPct: 13.2, rotDeg: 20, flipX: true, delaySec: 0.52, enterDelaySec: 0.72 },
  { id: 'left-vine-node', species: 'windmill', tint: 'blush', xPct: 31.4, yPct: 54.6, widthPct: 11.2, rotDeg: -30, delaySec: 0.6, enterDelaySec: 0.8 },
  { id: 'right-outer', species: 'bud', tint: 'coral', xPct: 73.2, yPct: 63.8, widthPct: 8.6, rotDeg: 24, flipX: true, delaySec: 0.64, enterDelaySec: 0.84 },
  { id: 'left-climb', species: 'bud', tint: 'blush', xPct: 41.4, yPct: 46.4, widthPct: 8.6, rotDeg: 14, delaySec: 0.72, enterDelaySec: 0.92 },
  { id: 'climb-top', species: 'windmill', tint: 'coral', xPct: 54.4, yPct: 47.0, widthPct: 11.6, rotDeg: -14, flipX: true, delaySec: 0.78, enterDelaySec: 0.98 },
  // Front-facing sculpted particle blossoms climbing into & blooming over the upper-right atrium (右上心房)
  { id: 'right-atrium-core', species: 'peony', tint: 'crimson', xPct: 67.8, yPct: 50.0, widthPct: 15.2, rotDeg: -12, delaySec: 0.86, enterDelaySec: 1.06 },
  { id: 'right-atrium-crown', species: 'windmill', tint: 'blush', xPct: 73.0, yPct: 45.2, widthPct: 11.8, rotDeg: 26, flipX: true, delaySec: 0.94, enterDelaySec: 1.14 },
];

const VINE_DEW_DOTS: VineDewDot[] = [
  { id: 'd1', xPct: 53.0, yPct: 78.6, size: 2.3, color: '#c4ffe0', dur: 3.2, delay: 0.1 },
  { id: 'd2', xPct: 49.4, yPct: 66.2, size: 2.0, color: '#fff1f4', dur: 3.8, delay: 0.4 },
  { id: 'd3', xPct: 59.8, yPct: 56.6, size: 2.4, color: '#ffd8e2', dur: 3.5, delay: 0.65 },
  { id: 'd4', xPct: 63.4, yPct: 52.8, size: 2.2, color: '#d0ffe6', dur: 4.1, delay: 0.9 },
  { id: 'd5', xPct: 45.6, yPct: 50.4, size: 2.0, color: '#ffe8f0', dur: 3.6, delay: 0.55 },
  { id: 'd6', xPct: 35.8, yPct: 49.2, size: 2.2, color: '#c4ffe0', dur: 3.9, delay: 0.78 },
  { id: 'd7', xPct: 26.2, yPct: 63.8, size: 2.2, color: '#ffd6e2', dur: 3.4, delay: 0.32 },
  { id: 'd8', xPct: 33.8, yPct: 73.2, size: 2.0, color: '#c4ffe0', dur: 4.0, delay: 0.48 },
  { id: 'd9', xPct: 69.2, yPct: 68.4, size: 2.3, color: '#ffe4ea', dur: 3.3, delay: 0.6 },
  { id: 'd10', xPct: 71.2, yPct: 56.8, size: 2.2, color: '#d2ffe8', dur: 3.7, delay: 0.85 },
];

const PALETTES: Record<
  ThemeStyle,
  {
    bgTop: string;
    bgMid: string;
    bgBot: string;
    bloomGlow: string;
    greenMist: string;
    textMuted: string;
  }
> = {
  gothic: {
    bgTop: '#130b0d',
    bgMid: '#070305',
    bgBot: '#020101',
    bloomGlow: 'rgba(232, 98, 126, 0.38)',
    greenMist: 'rgba(92, 168, 124, 0.22)',
    textMuted: 'rgba(238, 228, 222, 0.78)',
  },
  chinese: {
    bgTop: '#0a1612',
    bgMid: '#040a08',
    bgBot: '#020303',
    bloomGlow: 'rgba(224, 102, 114, 0.36)',
    greenMist: 'rgba(98, 180, 134, 0.26)',
    textMuted: 'rgba(230, 238, 230, 0.78)',
  },
  cyber: {
    bgTop: '#0c0c20',
    bgMid: '#050510',
    bgBot: '#020206',
    bloomGlow: 'rgba(244, 108, 148, 0.38)',
    greenMist: 'rgba(78, 174, 158, 0.22)',
    textMuted: 'rgba(224, 234, 255, 0.78)',
  },
};

const MOTE_COLORS = ['#fff5f7', '#ffc8d6', '#ffa0b8', '#f5e0d4', '#c8ffe2'];

const AMBIENT_MOTES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 9) % 94) + 3,
  top: ((i * 53 + 13) % 90) + 5,
  size: (i % 3) + 1.0,
  delay: (i * 0.42) % 6,
  duration: 6.2 + (i % 5) * 1.4,
}));

// Subtle sparse pollen sparks drifting gently outward from front-facing blossom rims
function buildPollenSparks(): PollenSpark[] {
  const list: PollenSpark[] = [];
  CLIMBING_BLOOMS.forEach((b, idx) => {
    const count = b.species === 'peony' ? 3 : b.species === 'windmill' ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const ang = (idx * 1.1 + (k / count) * Math.PI * 2) % (Math.PI * 2);
      list.push({
        id: `${b.id}-sp-${k}`,
        xPct: b.xPct + Math.cos(ang) * (b.widthPct * 0.44),
        yPct: b.yPct + Math.sin(ang) * (b.widthPct * 0.34),
        size: k === 0 ? 2.4 : 1.7,
        color: MOTE_COLORS[(idx + k) % MOTE_COLORS.length],
        dx: Math.round(Math.cos(ang) * 14),
        dy: Math.round(Math.sin(ang) * 12 - 6),
        delay: b.delaySec + k * 0.2,
      });
    }
  });
  return list;
}

function createScatterParticles(): ScatterParticle[] {
  const list: ScatterParticle[] = [];
  CLIMBING_BLOOMS.forEach((node, nIdx) => {
    const dustCount = node.species === 'peony' ? 9 : node.species === 'windmill' ? 7 : 5;
    for (let k = 0; k < dustCount; k++) {
      const id = list.length;
      const angle = (nIdx * 1.17 + k * 1.9 + (id % 7) * 0.19) % (Math.PI * 2);
      const dist = 72 + ((id * 31) % 192);
      const isWisp = k === 0 && node.species !== 'bud';
      list.push({
        id,
        originXPct: node.xPct,
        originYPct: node.yPct,
        dx: Math.round(Math.cos(angle) * dist + (node.xPct - 50) * 1.4),
        dy: Math.round(Math.sin(angle) * dist - 68 - ((id * 23) % 110)),
        scale: isWisp ? 0.78 + ((id * 13) % 45) / 100 : 0.72 + ((id * 17) % 75) / 100,
        duration: 1.7 + ((id * 11) % 95) / 100,
        delay: k * 0.03 + nIdx * 0.016,
        size: isWisp ? 11 : id % 3 === 0 ? 3.5 : 2.1,
        color: MOTE_COLORS[id % MOTE_COLORS.length],
        isWisp,
        rot0: (node.rotDeg + k * 48) % 360,
        rot1: (id % 2 === 0 ? 1 : -1) * (150 + ((id * 43) % 210)),
      });
    }
  });
  return list;
}

export function HeartBloomSplash({
  themeStyle = 'gothic',
  splashCustomCss = '',
  onComplete,
}: HeartBloomSplashProps) {
  const palette = PALETTES[themeStyle] || PALETTES.gothic;

  const [scattering, setScattering] = useState(false);
  const [pressBoost, setPressBoost] = useState(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const pollenSparks = useMemo(() => buildPollenSparks(), []);
  const scatterParticles = useMemo(() => createScatterParticles(), []);

  const scopedUserCss = useMemo(() => {
    if (!splashCustomCss.trim()) return '';
    return scopeCustomCssToSplash(splashCustomCss);
  }, [splashCustomCss]);

  const handleTrigger = () => {
    if (scattering || completedRef.current) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) {
      completedRef.current = true;
      onCompleteRef.current();
      return;
    }
    try {
      navigator.vibrate?.([12, 22, 16]);
    } catch {
      // Ignore vibration errors silently
    }
    setScattering(true);
    timerRef.current = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
      }
    }, 2300);
  };

  const beatDuration = pressBoost ? '2.4s' : '4.0s';

  return (
    <div
      id="nocturne_splash_root"
      role="dialog"
      aria-modal="true"
      aria-label="夜游开屏动画 — 心花绽放"
      onPointerDown={() => {
        if (!scattering) setPressBoost(true);
      }}
      onPointerUp={() => setPressBoost(false)}
      onPointerLeave={() => setPressBoost(false)}
      onClick={handleTrigger}
      className={`fixed inset-0 z-[100] overflow-hidden select-none flex items-center justify-center${
        scattering ? ' hb-root-exit' : ''
      }`}
      style={
        {
          ['--hb-dur' as string]: beatDuration,
          background: `radial-gradient(ellipse at 54% 58%, ${palette.bgTop} 0%, ${palette.bgMid} 56%, ${palette.bgBot} 100%)`,
          cursor: scattering ? 'default' : 'pointer',
          touchAction: 'manipulation',
        } as React.CSSProperties
      }
    >
      {scopedUserCss && <style>{scopedUserCss}</style>}

      <div
        className="pointer-events-none absolute inset-0 nocturne-splash-grain opacity-60"
        aria-hidden="true"
      />

      {/* Soft mossy-jade ambient mist behind the climbing green vines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
        style={{
          width: 'min(94vw, 580px)',
          height: 'min(94vw, 580px)',
          background: `radial-gradient(circle, ${palette.greenMist} 0%, transparent 70%)`,
          transform: 'translate(-50%, -42%)',
          filter: 'blur(44px)',
        }}
      />

      {/* Pure CSS breathing lantern halo rising softly behind the particle flowers */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-1/2 rounded-full hb-ambient-glow${
          scattering ? ' hb-scatter-fade' : ''
        }`}
        style={{
          width: 'min(90vw, 540px)',
          height: 'min(90vw, 540px)',
          background: `radial-gradient(circle, ${palette.bloomGlow} 0%, rgba(182, 48, 76, 0.12) 44%, transparent 72%)`,
          filter: 'blur(42px)',
        }}
      />

      {/* Quiet drifting starlight dust across the midnight canvas */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {AMBIENT_MOTES.map((m) => (
          <span
            key={m.id}
            className="absolute rounded-full animate-splash-dust"
            style={{
              left: `${m.left}%`,
              top: `${m.top}%`,
              width: `${m.size}px`,
              height: `${m.size}px`,
              backgroundColor:
                m.id % 4 === 0 ? '#a8f0c8' : m.id % 2 === 0 ? '#ffd8e0' : '#fff6f8',
              boxShadow:
                m.id % 3 === 0 ? '0 0 6px rgba(255, 224, 232, 0.85)' : '0 0 4px rgba(255,255,255,0.65)',
              opacity: 0.26,
              animationDelay: `${m.delay}s`,
              animationDuration: `${m.duration}s`,
            }}
          />
        ))}
      </div>

      {/* Unified proportional stage matching heart_green_climbing_vines (896 x 1200) */}
      <div
        className="relative pointer-events-none overflow-visible"
        style={{
          height: 'min(82dvh, 720px)',
          maxWidth: 'min(92vw, 540px)',
          aspectRatio: `${STAGE_W} / ${STAGE_H}`,
        }}
      >
        <div className="relative w-full h-full overflow-visible">
          {/* Minimalist realistic anatomical heart outline with living green climbing coronary vines */}
          <img
            src={heartGreenVinesUrl}
            alt="攀爬着翠绿心脉藤蔓的简易写实风心脏"
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className={`absolute inset-0 w-full h-full object-contain select-none hb-vessel-pulse${
              scattering ? ' hb-scatter-fade' : ''
            }`}
            style={{
              mixBlendMode: 'screen',
            }}
          />

          {/* Pure CSS SVG luminous climbing vine traces drawing upward along the green stems into the upper-right atrium */}
          <svg
            viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
            className={`absolute inset-0 w-full h-full overflow-visible pointer-events-none${
              scattering ? ' hb-scatter-fade' : ''
            }`}
            aria-hidden="true"
          >
            <defs>
              <filter id="hb-vine-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="2.2" result="vb" />
                <feMerge>
                  <feMergeNode in="vb" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <g filter="url(#hb-vine-glow)">
              {VINE_PATHS.map((vp) => (
                <g key={vp.id}>
                  <path
                    d={vp.d}
                    fill="none"
                    stroke={vp.stroke}
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    className="hb-vine-trace"
                    style={
                      {
                        ['--hb-len' as string]: `${vp.len}`,
                        ['--hb-draw-delay' as string]: `${vp.drawDelay}s`,
                        ['--hb-draw-dur' as string]: `${vp.drawDur}s`,
                        opacity: 0.62,
                      } as React.CSSProperties
                    }
                  />
                  <path
                    d={vp.d}
                    fill="none"
                    stroke="#fff5f7"
                    strokeWidth="1.05"
                    strokeLinecap="round"
                    className="hb-vine-sap"
                    style={
                      {
                        ['--hb-draw-delay' as string]: `${vp.drawDelay}s`,
                      } as React.CSSProperties
                    }
                  />
                </g>
              ))}
            </g>
          </svg>

          {/* Subtle warm pearlescent inner glow behind the climbing heart vines */}
          <div
            aria-hidden="true"
            className={`absolute rounded-full pointer-events-none hb-inner-glow${
              scattering ? ' hb-scatter-fade' : ''
            }`}
            style={{
              left: `${FOCUS_X_PCT}%`,
              top: `${FOCUS_Y_PCT}%`,
              width: '40%',
              aspectRatio: '1 / 1',
              background:
                'radial-gradient(circle, rgba(255, 198, 212, 0.36) 0%, rgba(214, 72, 102, 0.14) 46%, transparent 74%)',
              filter: 'blur(22px)',
            }}
          />

          {/* Secondary soft glow cradling the hollowed upper-right atrium crown */}
          <div
            aria-hidden="true"
            className={`absolute rounded-full pointer-events-none hb-inner-glow${
              scattering ? ' hb-scatter-fade' : ''
            }`}
            style={
              {
                left: '67.6%',
                top: '51.4%',
                width: '26%',
                aspectRatio: '1 / 1',
                background:
                  'radial-gradient(circle, rgba(255, 214, 224, 0.36) 0%, rgba(214, 88, 114, 0.12) 48%, transparent 74%)',
                filter: 'blur(18px)',
                animationDelay: '0.6s',
              } as React.CSSProperties
            }
          />

          {/* Pure CSS expanding delicate cardiac ripple ring */}
          <div
            aria-hidden="true"
            className={`absolute rounded-full pointer-events-none hb-ring-pulse${
              scattering ? ' hb-scatter-fade' : ''
            }`}
            style={{
              left: `${FOCUS_X_PCT}%`,
              top: `${FOCUS_Y_PCT}%`,
              width: '30%',
              aspectRatio: '1 / 1',
              border: '1px solid rgba(255, 214, 222, 0.42)',
            }}
          />

          {/* Tiny luminous dew/pollen particles twinkling directly along the green climbing stems */}
          {VINE_DEW_DOTS.map((dew) => (
            <span
              key={dew.id}
              aria-hidden="true"
              className={`absolute rounded-full pointer-events-none hb-vine-dew${
                scattering ? ' hb-scatter-fade' : ''
              }`}
              style={
                {
                  left: `${dew.xPct}%`,
                  top: `${dew.yPct}%`,
                  width: `${dew.size}px`,
                  height: `${dew.size}px`,
                  backgroundColor: dew.color,
                  boxShadow: `0 0 6px ${dew.color}, 0 0 11px rgba(255, 224, 232, 0.5)`,
                  ['--hb-dew-dur' as string]: `${dew.dur}s`,
                  ['--hb-dew-delay' as string]: `${dew.delay}s`,
                } as React.CSSProperties
              }
            />
          ))}

          {/* Sparse floating pollen sparks rising gently from the blossom tips */}
          {pollenSparks.map((sp) => (
            <span
              key={sp.id}
              aria-hidden="true"
              className={`absolute rounded-full pointer-events-none pf-pollen-spark${
                scattering ? ' hb-scatter-fade' : ''
              }`}
              style={
                {
                  left: `${sp.xPct}%`,
                  top: `${sp.yPct}%`,
                  width: `${sp.size}px`,
                  height: `${sp.size}px`,
                  backgroundColor: sp.color,
                  boxShadow: `0 0 6px ${sp.color}`,
                  ['--pf-dx' as string]: `${sp.dx}px`,
                  ['--pf-dy' as string]: `${sp.dy}px`,
                  ['--hb-delay' as string]: `${sp.delay.toFixed(2)}s`,
                } as React.CSSProperties
              }
            />
          ))}

          {/* Crisp light-particle reconstructed flowers — individually pivoting petals retain sharp bud & bloom silhouettes */}
          {CLIMBING_BLOOMS.map((b) => {
            const flipVal = b.flipX ? -1 : 1;
            return (
              <div
                key={b.id}
                aria-hidden="true"
                className={`absolute pointer-events-none hb-node-sprout${
                  scattering ? ' hb-scatter-fade' : ''
                }`}
                style={
                  {
                    left: `${b.xPct}%`,
                    top: `${b.yPct}%`,
                    width: `${b.widthPct}%`,
                    aspectRatio: '1 / 1',
                    transformOrigin: '50% 50%',
                    ['--hb-rot' as string]: `${b.rotDeg}deg`,
                    ['--hb-flip' as string]: `${flipVal}`,
                    ['--hb-delay' as string]: `${b.delaySec.toFixed(2)}s`,
                    ['--hb-enter-delay' as string]: `${b.enterDelaySec.toFixed(2)}s`,
                  } as React.CSSProperties
                }
              >
                <span className="block w-full h-full pf-flower-sway">
                  <ParticleFlower
                    id={b.id}
                    species={b.species}
                    tint={b.tint}
                    delaySec={b.delaySec}
                  />
                </span>
              </div>
            );
          })}

          {/* Pure CSS burst flash & weightless light-dust/wisp scatter from every blossom node */}
          {scattering && (
            <>
              <div
                aria-hidden="true"
                className="absolute rounded-full pointer-events-none hb-burst-flash"
                style={{
                  left: `${FOCUS_X_PCT}%`,
                  top: `${FOCUS_Y_PCT}%`,
                  width: '60%',
                  aspectRatio: '1 / 1',
                  background:
                    'radial-gradient(circle, rgba(255, 248, 250, 0.85) 0%, rgba(255, 168, 192, 0.42) 38%, transparent 72%)',
                  filter: 'blur(14px)',
                }}
              />
              {scatterParticles.map((p) =>
                p.isWisp ? (
                  <span
                    key={p.id}
                    aria-hidden="true"
                    className="absolute pointer-events-none hb-wisp-scatter"
                    style={
                      {
                        left: `${p.originXPct}%`,
                        top: `${p.originYPct}%`,
                        width: `${p.size}px`,
                        height: `${Math.round(p.size * 1.25)}px`,
                        borderRadius: '68% 32% 64% 36% / 60% 42% 58% 40%',
                        background:
                          'radial-gradient(circle at 35% 30%, rgba(255, 248, 250, 0.92), rgba(244, 152, 178, 0.42) 64%, transparent 100%)',
                        boxShadow: '0 0 10px rgba(255, 200, 218, 0.68)',
                        ['--hb-dx' as string]: `${p.dx}px`,
                        ['--hb-dy' as string]: `${p.dy}px`,
                        ['--hb-rot0' as string]: `${p.rot0}deg`,
                        ['--hb-rot1' as string]: `${p.rot1}deg`,
                        ['--hb-sc' as string]: `${p.scale.toFixed(2)}`,
                        ['--hb-pdur' as string]: `${p.duration.toFixed(2)}s`,
                        ['--hb-pdelay' as string]: `${p.delay.toFixed(2)}s`,
                      } as React.CSSProperties
                    }
                  />
                ) : (
                  <span
                    key={p.id}
                    aria-hidden="true"
                    className="absolute rounded-full pointer-events-none hb-dust-scatter"
                    style={
                      {
                        left: `${p.originXPct}%`,
                        top: `${p.originYPct}%`,
                        width: `${p.size}px`,
                        height: `${p.size}px`,
                        backgroundColor: p.color,
                        boxShadow: `0 0 ${p.size * 3}px ${p.color}, 0 0 ${p.size * 5.2}px rgba(255, 200, 218, 0.56)`,
                        ['--hb-dx' as string]: `${p.dx}px`,
                        ['--hb-dy' as string]: `${p.dy}px`,
                        ['--hb-sc' as string]: `${p.scale.toFixed(2)}`,
                        ['--hb-pdur' as string]: `${p.duration.toFixed(2)}s`,
                        ['--hb-pdelay' as string]: `${p.delay.toFixed(2)}s`,
                      } as React.CSSProperties
                    }
                  />
                ),
              )}
            </>
          )}
        </div>
      </div>

      {/* Quiet poetic bottom hint */}
      {!scattering && (
        <div className="pointer-events-none absolute inset-x-0 bottom-8 sm:bottom-11 z-20 flex flex-col items-center gap-2 hb-hint-pulse safe-bottom">
          <p
            className="text-xs sm:text-[13px] tracking-[0.28em]"
            style={{
              color: palette.textMuted,
              fontFamily: 'var(--font-body)',
            }}
          >
            轻触以散作满天光尘
          </p>
        </div>
      )}
    </div>
  );
}
