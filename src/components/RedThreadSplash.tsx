import { useEffect, useMemo, useRef, useState } from 'react';
import silkHandBottomUrl from '../assets/images/silk_hand_bottom_1798729430792.jpg';
import silkHandTopUrl from '../assets/images/silk_hand_top_1798729429744.jpg';
import silkPinkyHookUrl from '../assets/images/silk_pinky_hook_1798729431915.jpg';
import type { ThemeStyle } from '../types/nocturne';
import { scopeCustomCssToSplash } from '../utils/parser';

interface RedThreadSplashProps {
  themeStyle?: ThemeStyle;
  splashCustomCss?: string;
  variant?: 'red-thread' | 'white-butterfly';
  onComplete: () => void;
}

type SplashPhase = 'intro' | 'tug' | 'pull' | 'butterflies' | 'done';

interface Pt {
  x: number;
  y: number;
}

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: 'crimson' | 'pink' | 'blush' | 'ivory';
}

// Unified 440 x 760 coordinate stage (scaled uniformly inside any phone or desktop screen)
const VIEW_W = 440;
const VIEW_H = 760;
const CENTER_X = 220;
const CENTER_Y = 380;

// Exact image aspect ratio: 896 x 1200 -> 316 x 423.2
const HAND_W = 316;
const HAND_H = Math.round((HAND_W * 1200) / 896); // 423

// Programmatically measured pinky tip & red-thread coordinates from the actual generated JPGs:
// silk_hand_top_1798729429744.jpg: pinky bright tip (0.695, 0.724), red coil (0.695, 0.698)
const TOP_PINKY_UV = { u: 0.694, v: 0.715 };
const TOP_PIVOT_UV = { u: 0.62, v: 0.08 };
const TOP_LEFT_X = 224 - TOP_PINKY_UV.u * HAND_W;
const TOP_BASE_Y = -28;
const TOP_PIVOT_STAGE: Pt = {
  x: TOP_LEFT_X + TOP_PIVOT_UV.u * HAND_W,
  y: TOP_BASE_Y + TOP_PIVOT_UV.v * HAND_H,
};
const TOP_TIP_STAGE0: Pt = {
  x: TOP_LEFT_X + TOP_PINKY_UV.u * HAND_W,
  y: TOP_BASE_Y + TOP_PINKY_UV.v * HAND_H,
};

// silk_hand_bottom_1798729430792.jpg: pinky bright tip (0.710, 0.235), red coil (0.705, 0.254)
// Inside the wrapper div, the <img> is mirrored with scaleX(-1) around its center (u=0.5),
// so the mirrored pinky anchor sits cleanly at u' = 1 - 0.706 = 0.294, v = 0.246!
const BOT_PINKY_MIRRORED_UV = { u: 1 - 0.706, v: 0.246 };
const BOT_PIVOT_UV = { u: 0.5, v: 0.92 };
const BOT_LEFT_X = 216 - BOT_PINKY_MIRRORED_UV.u * HAND_W;
const BOT_BASE_Y = VIEW_H - HAND_H + 28;
const BOT_PIVOT_STAGE: Pt = {
  x: BOT_LEFT_X + BOT_PIVOT_UV.u * HAND_W,
  y: BOT_BASE_Y + BOT_PIVOT_UV.v * HAND_H,
};
const BOT_TIP_STAGE0: Pt = {
  x: BOT_LEFT_X + BOT_PINKY_MIRRORED_UV.u * HAND_W,
  y: BOT_BASE_Y + BOT_PINKY_MIRRORED_UV.v * HAND_H,
};

// Irregular organic heart anchored around center (220, 376)
// Top cleft sits near (220, 326), bottom tip sits near (220, 434) — continuous lead threads connect both directly to pinkies!
const HEART_TOP_ANCHOR: Pt = { x: 219, y: 325 };
const HEART_BOT_ANCHOR: Pt = { x: 220, y: 438 };

const IRREGULAR_HEART_OUTER =
  'M 219,325 ' +
  'C 214,310 194,300 174,310 ' +
  'C 148,324 142,358 159,388 ' +
  'C 175,414 203,426 220,438 ' +
  'C 241,422 272,402 283,372 ' +
  'C 294,340 278,312 253,310 ' +
  'C 233,308 221,322 216,336';

const IRREGULAR_HEART_INNER =
  'M 222,334 ' +
  'C 210,313 182,311 166,328 ' +
  'C 149,346 158,380 178,401 ' +
  'C 196,420 214,430 225,436 ' +
  'C 244,418 267,395 276,368 ' +
  'C 284,339 267,318 245,320 ' +
  'C 230,321 223,335 220,344';

const IRREGULAR_HEART_WHISPER =
  'M 216,330 ' +
  'C 201,307 169,317 160,345 ' +
  'C 149,375 175,412 219,438 ' +
  'C 260,416 289,378 280,342 ' +
  'C 274,315 247,306 227,322';

const PALETTES: Record<
  ThemeStyle,
  {
    bgTop: string;
    bgMid: string;
    bgBot: string;
    halo: string;
    ivory: string;
    champagne: string;
    threadCore: string;
    threadBright: string;
    threadHot: string;
    threadGlow: string;
    textMuted: string;
    butterflyA1: string;
    butterflyA2: string;
    butterflyB1: string;
    butterflyB2: string;
  }
> = {
  gothic: {
    bgTop: '#16070c',
    bgMid: '#0a0306',
    bgBot: '#030103',
    halo: 'rgba(208, 38, 62, 0.36)',
    ivory: '#f7ece0',
    champagne: '#e8c79b',
    threadCore: '#dc213a',
    threadBright: '#ff7d92',
    threadHot: '#fff0f2',
    threadGlow: 'rgba(242, 46, 74, 0.85)',
    textMuted: 'rgba(238, 220, 204, 0.68)',
    butterflyA1: '#ffffff',
    butterflyA2: '#fff2f7',
    butterflyB1: '#fffafe',
    butterflyB2: '#ffe4ee',
  },
  chinese: {
    bgTop: '#0b1815',
    bgMid: '#050c0a',
    bgBot: '#020404',
    halo: 'rgba(212, 48, 44, 0.3)',
    ivory: '#f5f0e6',
    champagne: '#e6d8b8',
    threadCore: '#d42a27',
    threadBright: '#ff7c6e',
    threadHot: '#fff2ee',
    threadGlow: 'rgba(232, 54, 48, 0.82)',
    textMuted: 'rgba(228, 236, 228, 0.66)',
    butterflyA1: '#ffffff',
    butterflyA2: '#fff4f7',
    butterflyB1: '#fcfaf8',
    butterflyB2: '#ffe8ef',
  },
  cyber: {
    bgTop: '#0b0e28',
    bgMid: '#050714',
    bgBot: '#02030a',
    halo: 'rgba(236, 54, 102, 0.32)',
    ivory: '#edf2ff',
    champagne: '#d0c6ff',
    threadCore: '#e62454',
    threadBright: '#ff85a8',
    threadHot: '#fff0f6',
    threadGlow: 'rgba(252, 66, 114, 0.88)',
    textMuted: 'rgba(214, 226, 255, 0.66)',
    butterflyA1: '#ffffff',
    butterflyA2: '#fff2f8',
    butterflyB1: '#faf8ff',
    butterflyB2: '#ffe3f0',
  },
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c1 = 1.65;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Exact 2D clockwise screen rotation matching CSS `transform: translate3d(tx, ty, 0) rotate(deg)` */
function rotateStagePoint(p: Pt, pivot: Pt, deg: number): Pt {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - pivot.x;
  const dy = p.y - pivot.y;
  return {
    x: pivot.x + dx * cos - dy * sin,
    y: pivot.y + dx * sin + dy * cos,
  };
}

function getExactTopTip(offsetX: number, offsetY: number, rotDeg: number): Pt {
  const r = rotateStagePoint(TOP_TIP_STAGE0, TOP_PIVOT_STAGE, rotDeg);
  return { x: r.x + offsetX, y: r.y + offsetY };
}

function getExactBotTip(offsetX: number, offsetY: number, rotDeg: number): Pt {
  const r = rotateStagePoint(BOT_TIP_STAGE0, BOT_PIVOT_STAGE, rotDeg);
  return { x: r.x + offsetX, y: r.y + offsetY };
}

function buildSmoothPath(points: Pt[]): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const xc = (points[i].x + points[i + 1].x) / 2;
    const yc = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)},${points[i].y.toFixed(1)} ${xc.toFixed(1)},${yc.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)},${last.y.toFixed(1)}`;
  return d;
}

function ecgWaveform(u: number): number {
  if (Math.abs(u) > 1.25) return 0;
  const p = 0.22 * Math.exp(-Math.pow((u + 0.56) / 0.15, 2));
  const q = -0.28 * Math.exp(-Math.pow((u + 0.2) / 0.08, 2));
  const r = 1.12 * Math.exp(-Math.pow(u / 0.068, 2));
  const s = -0.52 * Math.exp(-Math.pow((u - 0.19) / 0.08, 2));
  const t = 0.32 * Math.exp(-Math.pow((u - 0.56) / 0.19, 2));
  return p + q + r + s + t;
}

function getHeartPoint(theta: number, scale = 9.0, cx = CENTER_X, cy = 348): Pt {
  const s = Math.sin(theta);
  const hx = 16 * s * s * s;
  const hy = -(
    13 * Math.cos(theta) -
    5 * Math.cos(2 * theta) -
    2 * Math.cos(3 * theta) -
    Math.cos(4 * theta)
  );
  return { x: cx + hx * scale, y: cy + hy * scale };
}

/** Graceful swirling crimson silk loops that coil into a luminous knot before the pinky hook */
function buildCoilKnotPaths(cx: number, cy: number, progress: number, timeSec: number): string[] {
  const p = clamp01(progress);
  const loops: string[] = [];
  const loopCount = 6;
  for (let l = 0; l < loopCount; l++) {
    const loopDelay = l * 0.085;
    const lp = easeOutCubic(clamp01((p - loopDelay) / (1 - loopDelay * 0.65)));
    if (lp <= 0.02) continue;
    const baseR = 46 - l * 5.2 - lp * (18 - l * 1.4);
    const tilt = (l * 0.56 + timeSec * (0.65 + (l % 2 === 0 ? 0.18 : -0.14))) % (Math.PI * 2);
    const eccX = 1.0 + Math.sin(l * 1.7) * 0.24;
    const eccY = 0.62 + Math.cos(l * 1.3) * 0.22;
    const span = lp * Math.PI * 1.85;
    const steps = 28;
    const pts: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = tilt + (i / steps) * span;
      const wobble = Math.sin(a * 3 + l * 1.1 + timeSec * 1.8) * (4.2 - l * 0.45);
      const lx = Math.cos(a) * (baseR + wobble) * eccX;
      const ly = Math.sin(a) * (baseR + wobble) * eccY;
      // Rotate tilted ellipse in 2D
      const cr = Math.cos(l * 0.48);
      const sr = Math.sin(l * 0.48);
      pts.push({
        x: cx + lx * cr - ly * sr,
        y: cy + lx * sr + ly * cr,
      });
    }
    loops.push(buildSmoothPath(pts));
  }
  return loops;
}

interface DynamicFrameState {
  topOffsetY: number;
  botOffsetY: number;
  topOffsetX: number;
  botOffsetX: number;
  topRot: number;
  botRot: number;
  topTip: Pt;
  botTip: Pt;
  handsOpacity: number;
  hookImageOpacity: number;
  hookImageScale: number;
  hookBlur: number;
  heartDraw: number;
  heartOpacity: number;
  heartScale: number;
  heartTopLeadPath: string;
  heartBotLeadPath: string;
  threadPath: string;
  threadTrailPath: string;
  threadOpacity: number;
  threadWidth: number;
  coilPaths: string[];
  coilOpacity: number;
  coilScale: number;
  coilRotate: number;
  pulseBead: Pt | null;
  pulseBeadOpacity: number;
  barrierOpacity: number;
  barrierScale: number;
  hookFlash: number;
  butterflyVisible: boolean;
  bA: { x: number; y: number; angle: number; scale: number; wing: number; opacity: number; blur: number };
  bB: { x: number; y: number; angle: number; scale: number; wing: number; opacity: number; blur: number };
  trailAOld: string;
  trailANear: string;
  trailBOld: string;
  trailBNear: string;
  trailOpacity: number;
  sparks: TrailSpark[];
  containerOpacity: number;
  hintOpacity: number;
  tugHighlight: number;
  globalTime: number;
}

const INITIAL_FRAME: DynamicFrameState = {
  topOffsetY: -165,
  botOffsetY: 165,
  topOffsetX: 0,
  botOffsetX: 0,
  topRot: 0,
  botRot: 0,
  topTip: getExactTopTip(0, -165, 0),
  botTip: getExactBotTip(0, 165, 0),
  handsOpacity: 0,
  hookImageOpacity: 0,
  hookImageScale: 0.9,
  hookBlur: 0,
  heartDraw: 0,
  heartOpacity: 0,
  heartScale: 0.88,
  heartTopLeadPath: '',
  heartBotLeadPath: '',
  threadPath: '',
  threadTrailPath: '',
  threadOpacity: 0,
  threadWidth: 2.1,
  coilPaths: [],
  coilOpacity: 0,
  coilScale: 1,
  coilRotate: 0,
  pulseBead: null,
  pulseBeadOpacity: 0,
  barrierOpacity: 0,
  barrierScale: 0.4,
  hookFlash: 0,
  butterflyVisible: false,
  bA: { x: CENTER_X, y: CENTER_Y, angle: -40, scale: 0.2, wing: 0.8, opacity: 0, blur: 0 },
  bB: { x: CENTER_X, y: CENTER_Y, angle: 40, scale: 0.2, wing: 0.8, opacity: 0, blur: 0 },
  trailAOld: '',
  trailANear: '',
  trailBOld: '',
  trailBNear: '',
  trailOpacity: 0,
  sparks: [],
  containerOpacity: 1,
  hintOpacity: 0,
  tugHighlight: 0,
  globalTime: 0,
};

function ButterflyShape({
  x,
  y,
  angle,
  scale,
  wing,
  opacity,
  blur,
  gradId,
  coreColor,
  edgeColor,
}: {
  x: number;
  y: number;
  angle: number;
  scale: number;
  wing: number;
  opacity: number;
  blur: number;
  gradId: string;
  coreColor: string;
  edgeColor: string;
}) {
  if (opacity <= 0.01) return null;
  const wx = Math.max(0.18, wing);
  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${scale.toFixed(3)})`}
      opacity={opacity}
      style={blur > 0.2 ? { filter: `blur(${blur.toFixed(1)}px)` } : undefined}
    >
      {/* Pure white self-luminous moonlight halo */}
      <circle r="48" fill="#ffffff" opacity="0.18" filter="url(#rt-butterfly-aura)" />
      <circle r="28" fill="#fff5f9" opacity="0.28" filter="url(#rt-butterfly-aura)" />
      <circle r="14" fill="#ffffff" opacity="0.48" />

      <g filter="url(#rt-butterfly-glow)">
        <g transform={`scale(${wx.toFixed(3)}, 1)`}>
          <path
            d="M 0,-2 C -8,-22 -31,-32 -34,-15 C -36,-2 -20,4 -2,2 Z"
            fill={`url(#${gradId})`}
            opacity="0.98"
          />
          <path
            d="M 0,1 C -13,4 -25,15 -19,26 C -13,33 -4,21 -1,7 Z"
            fill={`url(#${gradId})`}
            opacity="0.92"
          />
          <path
            d="M -2,-1 C -12,-12 -23,-16 -28,-13 M -2,3 C -10,10 -16,16 -14,22"
            fill="none"
            stroke="#ffffff"
            strokeWidth="0.78"
            opacity="0.9"
          />
        </g>

        <g transform={`scale(${(-wx).toFixed(3)}, 1)`}>
          <path
            d="M 0,-2 C -8,-22 -31,-32 -34,-15 C -36,-2 -20,4 -2,2 Z"
            fill={`url(#${gradId})`}
            opacity="0.98"
          />
          <path
            d="M 0,1 C -13,4 -25,15 -19,26 C -13,33 -4,21 -1,7 Z"
            fill={`url(#${gradId})`}
            opacity="0.92"
          />
          <path
            d="M -2,-1 C -12,-12 -23,-16 -28,-13 M -2,3 C -10,10 -16,16 -14,22"
            fill="none"
            stroke="#ffffff"
            strokeWidth="0.78"
            opacity="0.9"
          />
        </g>

        <ellipse cx="0" cy="2" rx="1.45" ry="8.4" fill="#ffffff" opacity="1" />
        <path
          d="M -0.6,-6 C -2.8,-12 -5,-15 -7,-16 M 0.6,-6 C 2.8,-12 5,-15 7,-16"
          fill="none"
          stroke="#ffffff"
          strokeWidth="0.72"
          strokeLinecap="round"
          opacity="0.92"
        />
      </g>
    </g>
  );
}

/** Delicate glowing crimson ring/knot wrapped seamlessly onto each exact pinky tip */
function PinkyKnot({
  pt,
  palette,
  pulse = 0,
  sway = 0,
  flip = false,
}: {
  pt: Pt;
  palette: (typeof PALETTES)[ThemeStyle];
  pulse?: number;
  sway?: number;
  flip?: boolean;
}) {
  const dir = flip ? -1 : 1;
  const wispX = pt.x + dir * (16 + Math.sin(sway * 1.9) * 5);
  const wispY = pt.y + dir * (10 + Math.cos(sway * 1.5) * 4);
  return (
    <g>
      {/* Subtle fluttering crimson silk wisp off the knot */}
      <path
        d={`M ${pt.x.toFixed(1)},${pt.y.toFixed(1)} Q ${(pt.x + dir * 9).toFixed(1)},${(pt.y - dir * 2).toFixed(1)} ${wispX.toFixed(1)},${wispY.toFixed(1)}`}
        fill="none"
        stroke={palette.threadBright}
        strokeWidth="0.9"
        strokeLinecap="round"
        opacity="0.62"
      />
      {/* Snug wrapped loop hugging the pinky */}
      <ellipse
        cx={pt.x.toFixed(1)}
        cy={pt.y.toFixed(1)}
        rx={5.6 + pulse * 1.4}
        ry={2.8 + pulse * 0.7}
        transform={`rotate(${flip ? -16 : 16}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`}
        fill="none"
        stroke={palette.threadCore}
        strokeWidth="1.65"
        opacity="0.92"
        filter="url(#rt-thread-glow)"
      />
      {/* Warm luminous center anchor bead */}
      <circle
        cx={pt.x.toFixed(1)}
        cy={pt.y.toFixed(1)}
        r={5.8 + pulse * 3.8}
        fill={palette.threadGlow}
        opacity={0.32 + pulse * 0.34}
      />
      <circle
        cx={pt.x.toFixed(1)}
        cy={pt.y.toFixed(1)}
        r={2.1 + pulse * 0.8}
        fill={palette.threadHot}
        opacity="0.95"
      />
    </g>
  );
}

const AMBIENT_MOTES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 13) % 92) + 4,
  top: ((i * 53 + 19) % 86) + 7,
  size: (i % 3) + 1.3,
  delay: (i * 0.45) % 6,
  duration: 6.2 + (i % 5) * 1.4,
}));

// Literary razor-sharp Mincho / Heavy Songti stack inspired by Bungo Stray Dogs title typography
const LITERARY_MINCHO_FONT =
  "'Shippori Mincho', 'Noto Serif SC', 'Songti SC', 'STSong', 'Source Han Serif SC', Georgia, serif";

interface BgGlyphSpec {
  id: string;
  char: '愛' | '恨';
  left: string;
  top: string;
  size: string;
  rotate: number;
  weight?: number;
  /** Slight tall condensed literary proportion for iconic anime-Mincho drama */
  condense?: boolean;
  /** 'love' breathes glowing crimson; 'hate' reveals extinguished cool gray in antiphase; 'static' stays quiet depth */
  mode: 'love' | 'hate' | 'static';
  delay?: string;
  staticOpacity?: number;
}

// Precision-mapped inside the unified 440 x 760 coordinate stage using exact ASCII-measured hand silhouettes:
//   Top hand silhouette   ≈ x: 20%..52%, y: 0%..41%  (wrist 25%..50% at y: 0%..19%)
//   Bottom hand (mirror)  ≈ x: 47%..78%, y: 56%..100% (wrist 54%..77% at y: 73%..100%)
//   Red thread channel    ≈ x: 44%..55%, y: 36%..60%
// Every single glyph sits strictly inside the generous open negative-space pockets so ZERO hand pixels are covered
// while completely eliminating empty black space on both phones and desktops!
const STAGE_GLYPHS: BgGlyphSpec[] = [
  // === Pocket 1: Top-Right beside upper hand (x: 56%..99%, y: -12%..53%) ===
  { id: 'tr-love-hero', char: '愛', left: '56%', top: '4%', size: '33cqw', rotate: 3, weight: 800, condense: true, mode: 'love', delay: '0s' },
  { id: 'tr-hate-hero', char: '恨', left: '63%', top: '28%', size: '27cqw', rotate: -4, weight: 800, condense: true, mode: 'hate', delay: '0s' },
  { id: 'tr-s1', char: '恨', left: '56%', top: '-3%', size: '11cqw', rotate: -7, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'tr-s2', char: '愛', left: '72%', top: '-6%', size: '14cqw', rotate: 8, weight: 700, mode: 'static', staticOpacity: 0.21 },
  { id: 'tr-s3', char: '恨', left: '88%', top: '2%', size: '11cqw', rotate: -10, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'tr-s4', char: '愛', left: '85%', top: '16%', size: '14cqw', rotate: -6, weight: 700, mode: 'static', staticOpacity: 0.20 },
  { id: 'tr-s5', char: '恨', left: '56%', top: '24%', size: '11cqw', rotate: 9, weight: 600, mode: 'static', staticOpacity: 0.19 },
  { id: 'tr-s6', char: '愛', left: '87%', top: '31%', size: '12cqw', rotate: 7, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'tr-s7', char: '愛', left: '57%', top: '42%', size: '12cqw', rotate: -8, weight: 700, mode: 'static', staticOpacity: 0.21 },
  { id: 'tr-s8', char: '恨', left: '76%', top: '45%', size: '13cqw', rotate: 6, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'tr-s9', char: '愛', left: '90%', top: '46%', size: '10cqw', rotate: -9, weight: 600, mode: 'static', staticOpacity: 0.20 },
  { id: 'tr-s10', char: '恨', left: '66%', top: '0%', size: '9cqw', rotate: 11, weight: 600, mode: 'static', staticOpacity: 0.18 },
  { id: 'tr-s11', char: '愛', left: '81%', top: '8%', size: '9cqw', rotate: -12, weight: 600, mode: 'static', staticOpacity: 0.17 },
  { id: 'tr-s12', char: '恨', left: '58%', top: '17%', size: '8.5cqw', rotate: -5, weight: 600, mode: 'static', staticOpacity: 0.17 },
  { id: 'tr-s13', char: '愛', left: '69%', top: '48%', size: '9.5cqw', rotate: 12, weight: 600, mode: 'static', staticOpacity: 0.18 },

  // === Pocket 2: Bottom-Left beside lower hand (x: -1%..43%, y: 42%..108%) ===
  { id: 'bl-hate-hero', char: '恨', left: '2%', top: '47%', size: '33cqw', rotate: -3, weight: 800, condense: true, mode: 'hate', delay: '-0.5s' },
  { id: 'bl-love-hero', char: '愛', left: '8%', top: '72%', size: '28cqw', rotate: 4, weight: 800, condense: true, mode: 'love', delay: '-0.65s' },
  { id: 'bl-s1', char: '愛', left: '1%', top: '42%', size: '11cqw', rotate: 8, weight: 700, mode: 'static', staticOpacity: 0.21 },
  { id: 'bl-s2', char: '恨', left: '17%', top: '42%', size: '10cqw', rotate: -9, weight: 600, mode: 'static', staticOpacity: 0.19 },
  { id: 'bl-s3', char: '愛', left: '31%', top: '45%', size: '11cqw', rotate: 7, weight: 700, mode: 'static', staticOpacity: 0.21 },
  { id: 'bl-s4', char: '恨', left: '32%', top: '56%', size: '11cqw', rotate: -10, weight: 700, mode: 'static', staticOpacity: 0.20 },
  { id: 'bl-s5', char: '愛', left: '1%', top: '64%', size: '13cqw', rotate: -7, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'bl-s6', char: '恨', left: '30%', top: '67%', size: '12cqw', rotate: 9, weight: 700, mode: 'static', staticOpacity: 0.21 },
  { id: 'bl-s7', char: '恨', left: '0%', top: '79%', size: '12cqw', rotate: 10, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'bl-s8', char: '愛', left: '32%', top: '81%', size: '10.5cqw', rotate: -8, weight: 700, mode: 'static', staticOpacity: 0.20 },
  { id: 'bl-s9', char: '恨', left: '1%', top: '91%', size: '12cqw', rotate: -6, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'bl-s10', char: '愛', left: '19%', top: '92%', size: '11cqw', rotate: 9, weight: 700, mode: 'static', staticOpacity: 0.20 },
  { id: 'bl-s11', char: '恨', left: '34%', top: '93%', size: '10cqw', rotate: -11, weight: 600, mode: 'static', staticOpacity: 0.19 },
  { id: 'bl-s12', char: '愛', left: '17%', top: '62%', size: '9cqw', rotate: -12, weight: 600, mode: 'static', staticOpacity: 0.18 },
  { id: 'bl-s13', char: '恨', left: '25%', top: '76%', size: '9cqw', rotate: 11, weight: 600, mode: 'static', staticOpacity: 0.17 },
  { id: 'bl-s14', char: '愛', left: '40%', top: '74%', size: '9.5cqw', rotate: -6, weight: 600, mode: 'static', staticOpacity: 0.18 },
  { id: 'bl-s15', char: '恨', left: '40%', top: '86%', size: '9.5cqw', rotate: 7, weight: 600, mode: 'static', staticOpacity: 0.18 },

  // === Pocket 3: Top-Left vertical strip beside upper wrist (x: -1%..18%, y: -8%..40%) ===
  { id: 'tl-hate-hero', char: '恨', left: '0%', top: '11%', size: '17cqw', rotate: -5, weight: 800, condense: true, mode: 'hate', delay: '-0.35s' },
  { id: 'tl-love-hero', char: '愛', left: '0%', top: '28%', size: '16cqw', rotate: 5, weight: 800, condense: true, mode: 'love', delay: '-0.45s' },
  { id: 'tl-s1', char: '愛', left: '1%', top: '0%', size: '12cqw', rotate: 6, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'tl-s2', char: '恨', left: '10%', top: '3%', size: '10cqw', rotate: -8, weight: 600, mode: 'static', staticOpacity: 0.19 },
  { id: 'tl-s3', char: '愛', left: '1%', top: '22%', size: '10cqw', rotate: -10, weight: 600, mode: 'static', staticOpacity: 0.19 },
  { id: 'tl-s4', char: '恨', left: '2%', top: '37%', size: '9.5cqw', rotate: 8, weight: 600, mode: 'static', staticOpacity: 0.20 },
  { id: 'tl-s5', char: '愛', left: '11%', top: '36%', size: '8cqw', rotate: -7, weight: 600, mode: 'static', staticOpacity: 0.17 },
  { id: 'tl-s6', char: '恨', left: '17%', top: '-4%', size: '9cqw', rotate: 10, weight: 600, mode: 'static', staticOpacity: 0.18 },

  // === Pocket 4: Bottom-Right vertical strip beside lower wrist (x: 81%..99%, y: 54%..106%) ===
  { id: 'br-love-hero', char: '愛', left: '81%', top: '61%', size: '17cqw', rotate: 4, weight: 800, condense: true, mode: 'love', delay: '-0.8s' },
  { id: 'br-hate-hero', char: '恨', left: '82%', top: '80%', size: '16cqw', rotate: -5, weight: 800, condense: true, mode: 'hate', delay: '-0.75s' },
  { id: 'br-s1', char: '恨', left: '82%', top: '54%', size: '11cqw', rotate: -7, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'br-s2', char: '愛', left: '89%', top: '58%', size: '9.5cqw', rotate: 10, weight: 600, mode: 'static', staticOpacity: 0.19 },
  { id: 'br-s3', char: '恨', left: '82%', top: '73%', size: '10.5cqw', rotate: 8, weight: 600, mode: 'static', staticOpacity: 0.20 },
  { id: 'br-s4', char: '愛', left: '82%', top: '91%', size: '11.5cqw', rotate: -6, weight: 700, mode: 'static', staticOpacity: 0.22 },
  { id: 'br-s5', char: '恨', left: '80%', top: '98%', size: '10cqw', rotate: 9, weight: 600, mode: 'static', staticOpacity: 0.19 },
  { id: 'br-s6', char: '愛', left: '91%', top: '96%', size: '9cqw', rotate: -11, weight: 600, mode: 'static', staticOpacity: 0.18 },

  // === Subtle tall-phone top & bottom bleed echoes (visible only when viewport is taller than 440:760) ===
  { id: 'cap-t1', char: '愛', left: '16%', top: '-12%', size: '14cqw', rotate: -6, weight: 700, mode: 'static', staticOpacity: 0.18 },
  { id: 'cap-t2', char: '恨', left: '42%', top: '-13%', size: '13cqw', rotate: 8, weight: 700, mode: 'static', staticOpacity: 0.16 },
  { id: 'cap-t3', char: '愛', left: '66%', top: '-14%', size: '15cqw', rotate: -5, weight: 700, mode: 'static', staticOpacity: 0.18 },
  { id: 'cap-t4', char: '恨', left: '86%', top: '-11%', size: '12cqw', rotate: 9, weight: 600, mode: 'static', staticOpacity: 0.16 },
  { id: 'cap-b1', char: '恨', left: '6%', top: '102%', size: '14cqw', rotate: 6, weight: 700, mode: 'static', staticOpacity: 0.18 },
  { id: 'cap-b2', char: '愛', left: '34%', top: '103%', size: '13cqw', rotate: -8, weight: 700, mode: 'static', staticOpacity: 0.17 },
  { id: 'cap-b3', char: '恨', left: '58%', top: '103%', size: '14cqw', rotate: 5, weight: 700, mode: 'static', staticOpacity: 0.16 },
  { id: 'cap-b4', char: '愛', left: '80%', top: '104%', size: '13cqw', rotate: -7, weight: 700, mode: 'static', staticOpacity: 0.18 },
];

// Full-bleed desktop/tablet left wing (flex-1 strictly OUTSIDE the left edge of the 440x760 stage — zero overlap possible!)
const LEFT_WING_GLYPHS: BgGlyphSpec[] = [
  { id: 'lw-love-1', char: '愛', left: '4%', top: '4%', size: 'clamp(4.4rem, 11vw, 10.2rem)', rotate: -6, weight: 800, condense: true, mode: 'love', delay: '-0.1s' },
  { id: 'lw-hate-1', char: '恨', left: '42%', top: '26%', size: 'clamp(4.2rem, 10vw, 9.2rem)', rotate: 6, weight: 800, condense: true, mode: 'hate', delay: '-0.4s' },
  { id: 'lw-love-2', char: '愛', left: '12%', top: '58%', size: 'clamp(4.6rem, 11vw, 9.8rem)', rotate: 5, weight: 800, condense: true, mode: 'love', delay: '-0.85s' },
  { id: 'lw-hate-2', char: '恨', left: '52%', top: '76%', size: 'clamp(3.6rem, 8.2vw, 7.6rem)', rotate: -7, weight: 800, condense: true, mode: 'hate', delay: '-0.25s' },
  { id: 'lw-s1', char: '恨', left: '58%', top: '6%', size: 'clamp(2.4rem, 5.2vw, 4.6rem)', rotate: 9, weight: 700, mode: 'static', staticOpacity: 0.2 },
  { id: 'lw-s2', char: '愛', left: '72%', top: '16%', size: 'clamp(2.2rem, 4.8vw, 4.2rem)', rotate: -10, weight: 600, mode: 'static', staticOpacity: 0.18 },
  { id: 'lw-s3', char: '恨', left: '8%', top: '30%', size: 'clamp(2.8rem, 5.8vw, 5.2rem)', rotate: -8, weight: 700, mode: 'static', staticOpacity: 0.2 },
  { id: 'lw-s4', char: '愛', left: '24%', top: '42%', size: 'clamp(2.4rem, 5vw, 4.5rem)', rotate: 11, weight: 700, mode: 'static', staticOpacity: 0.18 },
  { id: 'lw-s5', char: '恨', left: '66%', top: '46%', size: 'clamp(2.9rem, 6vw, 5.4rem)', rotate: -9, weight: 700, mode: 'static', staticOpacity: 0.21 },
  { id: 'lw-s6', char: '愛', left: '48%', top: '57%', size: 'clamp(2.5rem, 5.4vw, 4.8rem)', rotate: 7, weight: 600, mode: 'static', staticOpacity: 0.19 },
  { id: 'lw-s7', char: '恨', left: '2%', top: '76%', size: 'clamp(2.6rem, 5.6vw, 5.0rem)', rotate: -11, weight: 700, mode: 'static', staticOpacity: 0.2 },
  { id: 'lw-s8', char: '愛', left: '28%', top: '88%', size: 'clamp(2.4rem, 5vw, 4.4rem)', rotate: 8, weight: 700, mode: 'static', staticOpacity: 0.19 },
  { id: 'lw-s9', char: '恨', left: '74%', top: '64%', size: 'clamp(2.1rem, 4.4vw, 3.8rem)', rotate: -6, weight: 600, mode: 'static', staticOpacity: 0.17 },
  { id: 'lw-s10', char: '愛', left: '34%', top: '2%', size: 'clamp(2.0rem, 4.2vw, 3.8rem)', rotate: 12, weight: 600, mode: 'static', staticOpacity: 0.17 },
  { id: 'lw-s11', char: '恨', left: '20%', top: '20%', size: 'clamp(1.9rem, 4vw, 3.5rem)', rotate: -12, weight: 600, mode: 'static', staticOpacity: 0.16 },
  { id: 'lw-s12', char: '愛', left: '4%', top: '48%', size: 'clamp(2.1rem, 4.4vw, 3.9rem)', rotate: -5, weight: 600, mode: 'static', staticOpacity: 0.18 },
  { id: 'lw-s13', char: '恨', left: '76%', top: '90%', size: 'clamp(2.2rem, 4.6vw, 4.1rem)', rotate: 10, weight: 600, mode: 'static', staticOpacity: 0.18 },
];

// Full-bleed desktop/tablet right wing (flex-1 strictly OUTSIDE the right edge of the 440x760 stage — zero overlap possible!)
const RIGHT_WING_GLYPHS: BgGlyphSpec[] = [
  { id: 'rw-hate-1', char: '恨', left: '38%', top: '6%', size: 'clamp(4.4rem, 11vw, 10.0rem)', rotate: 6, weight: 800, condense: true, mode: 'hate', delay: '-0.6s' },
  { id: 'rw-love-1', char: '愛', left: '10%', top: '34%', size: 'clamp(4.2rem, 10vw, 9.2rem)', rotate: -5, weight: 800, condense: true, mode: 'love', delay: '-0.2s' },
  { id: 'rw-hate-2', char: '恨', left: '44%', top: '62%', size: 'clamp(4.6rem, 11vw, 9.8rem)', rotate: -6, weight: 800, condense: true, mode: 'hate', delay: '-0.9s' },
  { id: 'rw-love-2', char: '愛', left: '8%', top: '76%', size: 'clamp(3.8rem, 8.6vw, 8.0rem)', rotate: 7, weight: 800, condense: true, mode: 'love', delay: '-0.5s' },
  { id: 'rw-s1', char: '愛', left: '8%', top: '4%', size: 'clamp(2.5rem, 5.4vw, 4.8rem)', rotate: -9, weight: 700, mode: 'static', staticOpacity: 0.2 },
  { id: 'rw-s2', char: '恨', left: '22%', top: '20%', size: 'clamp(2.3rem, 5vw, 4.4rem)', rotate: 10, weight: 600, mode: 'static', staticOpacity: 0.18 },
  { id: 'rw-s3', char: '愛', left: '62%', top: '28%', size: 'clamp(2.8rem, 5.8vw, 5.2rem)', rotate: 8, weight: 700, mode: 'static', staticOpacity: 0.2 },
  { id: 'rw-s4', char: '恨', left: '54%', top: '44%', size: 'clamp(2.5rem, 5.2vw, 4.6rem)', rotate: -10, weight: 700, mode: 'static', staticOpacity: 0.19 },
  { id: 'rw-s5', char: '愛', left: '6%', top: '54%', size: 'clamp(2.8rem, 5.8vw, 5.2rem)', rotate: 9, weight: 700, mode: 'static', staticOpacity: 0.21 },
  { id: 'rw-s6', char: '恨', left: '26%', top: '62%', size: 'clamp(2.4rem, 5.2vw, 4.6rem)', rotate: -7, weight: 600, mode: 'static', staticOpacity: 0.19 },
  { id: 'rw-s7', char: '愛', left: '72%', top: '48%', size: 'clamp(2.2rem, 4.6vw, 4.0rem)', rotate: -11, weight: 600, mode: 'static', staticOpacity: 0.18 },
  { id: 'rw-s8', char: '恨', left: '70%', top: '86%', size: 'clamp(2.5rem, 5.4vw, 4.8rem)', rotate: 11, weight: 700, mode: 'static', staticOpacity: 0.2 },
  { id: 'rw-s9', char: '愛', left: '36%', top: '90%', size: 'clamp(2.4rem, 5vw, 4.4rem)', rotate: -8, weight: 700, mode: 'static', staticOpacity: 0.19 },
  { id: 'rw-s10', char: '恨', left: '74%', top: '10%', size: 'clamp(2.1rem, 4.4vw, 3.8rem)', rotate: -12, weight: 600, mode: 'static', staticOpacity: 0.17 },
  { id: 'rw-s11', char: '愛', left: '50%', top: '2%', size: 'clamp(2.0rem, 4.2vw, 3.7rem)', rotate: 12, weight: 600, mode: 'static', staticOpacity: 0.16 },
  { id: 'rw-s12', char: '恨', left: '12%', top: '16%', size: 'clamp(2.0rem, 4.2vw, 3.8rem)', rotate: -6, weight: 600, mode: 'static', staticOpacity: 0.17 },
  { id: 'rw-s13', char: '愛', left: '68%', top: '72%', size: 'clamp(2.2rem, 4.6vw, 4.0rem)', rotate: 8, weight: 600, mode: 'static', staticOpacity: 0.18 },
];

function GlyphNode({ g }: { g: BgGlyphSpec }) {
  const baseTransform = g.condense
    ? `rotate(${g.rotate}deg) scale(0.88, 1.12)`
    : `rotate(${g.rotate}deg)`;

  if (g.mode === 'love') {
    return (
      <span
        className="absolute leading-none whitespace-nowrap"
        style={{
          left: g.left,
          top: g.top,
          fontSize: g.size,
          fontWeight: g.weight || 800,
          fontFamily: LITERARY_MINCHO_FONT,
          transform: baseTransform,
          transformOrigin: 'top left',
          fontFeatureSettings: '"palt" 1',
        }}
      >
        <span
          className="block animate-rt-love-base"
          style={{
            color: 'rgba(130, 126, 134, 0.8)',
            animationDelay: g.delay,
          }}
        >
          {g.char}
        </span>
        <span
          aria-hidden="true"
          className="absolute inset-0 block animate-rt-love-glow"
          style={{
            color: '#ff5d78',
            textShadow:
              '0 0 16px rgba(235, 32, 64, 0.92), 0 0 38px rgba(204, 18, 50, 0.65), 0 0 72px rgba(158, 10, 34, 0.44)',
            animationDelay: g.delay,
          }}
        >
          {g.char}
        </span>
      </span>
    );
  }

  if (g.mode === 'hate') {
    return (
      <span
        className="absolute leading-none whitespace-nowrap animate-rt-hate-dim"
        style={{
          left: g.left,
          top: g.top,
          fontSize: g.size,
          fontWeight: g.weight || 800,
          fontFamily: LITERARY_MINCHO_FONT,
          color: 'rgba(160, 158, 168, 0.86)',
          textShadow: '0 0 12px rgba(126, 124, 134, 0.2)',
          transform: baseTransform,
          transformOrigin: 'top left',
          animationDelay: g.delay,
          fontFeatureSettings: '"palt" 1',
        }}
      >
        {g.char}
      </span>
    );
  }

  return (
    <span
      className="absolute leading-none whitespace-nowrap"
      style={{
        left: g.left,
        top: g.top,
        fontSize: g.size,
        fontWeight: g.weight || 600,
        fontFamily: LITERARY_MINCHO_FONT,
        color:
          g.char === '愛'
            ? 'rgba(176, 86, 102, 0.9)'
            : 'rgba(144, 142, 152, 0.9)',
        opacity: g.staticOpacity ?? 0.18,
        transform: baseTransform,
        transformOrigin: 'top left',
      }}
    >
      {g.char}
    </span>
  );
}

export function RedThreadSplash({
  themeStyle = 'gothic',
  splashCustomCss = '',
  variant = 'red-thread',
  onComplete,
}: RedThreadSplashProps) {
  const palette = PALETTES[themeStyle] || PALETTES.gothic;

  const initialPhase: SplashPhase = variant === 'white-butterfly' ? 'butterflies' : 'intro';
  const [phase, setPhase] = useState<SplashPhase>(initialPhase);
  const [frame, setFrame] = useState<DynamicFrameState>(INITIAL_FRAME);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const phaseRef = useRef<SplashPhase>(initialPhase);
  const phaseStartRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const trailARef = useRef<Pt[]>([]);
  const trailBRef = useRef<Pt[]>([]);
  const sparksRef = useRef<TrailSpark[]>([]);
  const lastSparkAtRef = useRef<number>(0);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const pressBoostRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) {
      setPrefersReducedMotion(true);
    }
  }, []);

  const finishSplash = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    phaseRef.current = 'done';
    setPhase('done');
    onCompleteRef.current();
  };

  const handleTrigger = () => {
    if (phaseRef.current === 'pull' || phaseRef.current === 'butterflies' || phaseRef.current === 'done') {
      return;
    }
    if (prefersReducedMotion) {
      finishSplash();
      return;
    }
    try {
      navigator.vibrate?.([14, 34, 24]);
    } catch {
      // Ignore vibration errors silently
    }
    const now = performance.now();
    phaseRef.current = 'pull';
    phaseStartRef.current = now;
    setPhase('pull');
  };

  useEffect(() => {
    if (prefersReducedMotion) {
      const topTip = getExactTopTip(0, -14, 0);
      const botTip = getExactBotTip(0, 14, 0);
      setFrame({
        ...INITIAL_FRAME,
        topOffsetY: -14,
        botOffsetY: 14,
        topTip,
        botTip,
        handsOpacity: 1,
        threadPath: `M ${topTip.x.toFixed(1)},${topTip.y.toFixed(1)} Q ${CENTER_X},${((topTip.y + botTip.y) / 2).toFixed(1)} ${botTip.x.toFixed(1)},${botTip.y.toFixed(1)}`,
        threadOpacity: 0.94,
        threadWidth: 2.1,
        hintOpacity: 1,
      });
      return;
    }

    let rafId = 0;
    const now0 = performance.now();
    startTimeRef.current = now0;
    phaseStartRef.current = now0;
    let lastTime = now0;

    const spawnSpark = (x: number, y: number, hue: TrailSpark['hue'], speed = 1) => {
      const a = Math.random() * Math.PI * 2;
      const sp = (14 + Math.random() * 28) * speed;
      sparksRef.current.push({
        x: x + (Math.random() - 0.5) * 9,
        y: y + (Math.random() - 0.5) * 9,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 12,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.8,
        size: 1.0 + Math.random() * 2.2,
        hue,
      });
      if (sparksRef.current.length > 84) {
        sparksRef.current.shift();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const globalT = (now - startTimeRef.current) / 1000;
      const phaseT = (now - phaseStartRef.current) / 1000;

      const nextSparks: TrailSpark[] = [];
      for (const s of sparksRef.current) {
        const nl = s.life + dt;
        if (nl < s.maxLife) {
          nextSparks.push({
            ...s,
            x: s.x + s.vx * dt,
            y: s.y + s.vy * dt,
            vx: s.vx * (1 - dt * 1.4),
            vy: s.vy * (1 - dt * 1.05) - 9 * dt,
            life: nl,
          });
        }
      }
      sparksRef.current = nextSparks;

      const curPhase = phaseRef.current;

      if (curPhase === 'intro') {
        const arriveEase = easeOutCubic(clamp01(globalT / 1.45));
        let topY = -155 + 162 * arriveEase; // -155 -> +7
        let botY = 155 - 162 * arriveEase; // +155 -> -7

        if (globalT > 1.55) {
          const partEase = easeInOutCubic(clamp01((globalT - 1.55) / 1.05));
          topY = 7 - 23 * partEase; // +7 -> -16
          botY = -7 + 23 * partEase; // -7 -> +16
        }

        const topRot = Math.sin(globalT * 1.05) * 1.1;
        const botRot = -Math.sin(globalT * 1.05) * 1.1;
        const topTip = getExactTopTip(0, topY, topRot);
        const botTip = getExactBotTip(0, botY, botRot);

        const handsOpacity = clamp01(globalT / 0.85);
        const threadOpacity = clamp01((globalT - 0.12) / 0.68) * 0.96;
        const swayX = Math.sin(globalT * 1.9) * 6;
        const midX = (topTip.x + botTip.x) / 2 + swayX;
        const midY = (topTip.y + botTip.y) / 2;
        const introThread = `M ${topTip.x.toFixed(1)},${topTip.y.toFixed(1)} Q ${midX.toFixed(1)},${midY.toFixed(1)} ${botTip.x.toFixed(1)},${botTip.y.toFixed(1)}`;

        setFrame({
          ...INITIAL_FRAME,
          topOffsetY: topY,
          botOffsetY: botY,
          topRot,
          botRot,
          topTip,
          botTip,
          handsOpacity,
          threadPath: introThread,
          threadOpacity,
          threadWidth: 2.1,
          sparks: nextSparks,
          hintOpacity: clamp01((globalT - 1.95) / 0.7),
          globalTime: globalT,
        });

        if (globalT >= 2.6) {
          phaseRef.current = 'tug';
          phaseStartRef.current = now;
          setPhase('tug');
        }
      } else if (curPhase === 'tug') {
        const cycleDur = 5.4;
        const c = phaseT % cycleDur;

        let topTug = 0;
        let botTug = 0;
        let topRotDelta = 0;
        let botRotDelta = 0;
        let waveProgress = -1;
        let waveDir = 1;
        let waveAmp = 0;

        if (c < 2.7) {
          waveDir = 1;
          if (c < 0.75) {
            const p = easeOutCubic(c / 0.75);
            topTug = -13 * p;
            topRotDelta = -2.2 * p;
          } else if (c < 1.9) {
            const p = easeInOutCubic((c - 0.75) / 1.15);
            topTug = -13 * (1 - p);
            topRotDelta = -2.2 * (1 - p);
          }

          if (c >= 0.14 && c <= 1.88) {
            waveProgress = (c - 0.14) / 1.74;
            waveAmp = Math.sin(waveProgress * Math.PI) * 23;
          }

          if (c >= 0.42 && c < 1.15) {
            const r = easeOutCubic((c - 0.42) / 0.73);
            botTug = -10 * r;
            botRotDelta = -1.6 * r;
          } else if (c >= 1.15 && c < 2.2) {
            const r = easeInOutCubic((c - 1.15) / 1.05);
            botTug = -10 * (1 - r);
            botRotDelta = -1.6 * (1 - r);
          }
        } else {
          const bc = c - 2.7;
          waveDir = -1;
          if (bc < 0.75) {
            const p = easeOutCubic(bc / 0.75);
            botTug = 13 * p;
            botRotDelta = 2.2 * p;
          } else if (bc < 1.9) {
            const p = easeInOutCubic((bc - 0.75) / 1.15);
            botTug = 13 * (1 - p);
            botRotDelta = 2.2 * (1 - p);
          }

          if (bc >= 0.14 && bc <= 1.88) {
            waveProgress = 1 - (bc - 0.14) / 1.74;
            waveAmp = Math.sin(((bc - 0.14) / 1.74) * Math.PI) * 23;
          }

          if (bc >= 0.42 && bc < 1.15) {
            const r = easeOutCubic((bc - 0.42) / 0.73);
            topTug = 10 * r;
            topRotDelta = 1.6 * r;
          } else if (bc >= 1.15 && bc < 2.2) {
            const r = easeInOutCubic((bc - 1.15) / 1.05);
            topTug = 10 * (1 - r);
            topRotDelta = 1.6 * (1 - r);
          }
        }

        const breath = Math.sin(globalT * 1.32) * 3.2;
        const boost = pressBoostRef.current ? 18 : 0;
        const topY = -16 + breath + topTug + boost;
        const botY = 16 - breath + botTug - boost;
        const topRot = topRotDelta + Math.sin(globalT * 0.9) * 0.85;
        const botRot = botRotDelta - Math.sin(globalT * 0.9) * 0.85;

        // EXACT mathematically matched pinky tip positions (0.00px drift!)
        const topTip = getExactTopTip(0, topY, topRot);
        const botTip = getExactBotTip(0, botY, botRot);

        const samples = 82;
        const pts: Pt[] = [];
        const trailPts: Pt[] = [];
        const dx = botTip.x - topTip.x;
        const dy = botTip.y - topTip.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        let pulseBead: Pt | null = null;

        for (let i = 0; i <= samples; i++) {
          const s = i / samples;
          const sag = Math.sin(s * Math.PI) * (5.0 + Math.sin(globalT * 2.0) * 2.0);
          let wave = 0;
          if (waveProgress >= 0) {
            const u = (s - waveProgress) / 0.16;
            wave = ecgWaveform(u) * waveAmp * waveDir;
            wave *= clamp01(Math.sin(s * Math.PI) * 2.4);
          }
          const px = topTip.x + dx * s + nx * (sag + wave);
          const py = topTip.y + dy * s + ny * (sag + wave);
          pts.push({ x: px, y: py });

          if (waveProgress >= 0) {
            const dist = (waveProgress - s) * waveDir;
            if (dist >= 0 && dist <= 0.24) {
              trailPts.push({ x: px, y: py });
            }
            if (Math.abs(s - waveProgress) < 1 / samples) {
              pulseBead = { x: px, y: py };
            }
          }
        }

        if (pulseBead && now - lastSparkAtRef.current > 75) {
          lastSparkAtRef.current = now;
          spawnSpark(pulseBead.x, pulseBead.y, Math.random() > 0.45 ? 'crimson' : 'pink', 0.45);
        }

        setFrame({
          ...INITIAL_FRAME,
          topOffsetY: topY,
          botOffsetY: botY,
          topRot,
          botRot,
          topTip,
          botTip,
          handsOpacity: 1,
          threadPath: buildSmoothPath(pts),
          threadTrailPath: trailPts.length >= 2 ? buildSmoothPath(trailPts) : '',
          threadOpacity: pressBoostRef.current ? 1 : 0.98,
          threadWidth: pressBoostRef.current ? 2.6 : 2.15,
          pulseBead,
          pulseBeadOpacity: waveProgress >= 0 ? Math.sin(waveProgress * Math.PI) * 0.98 : 0,
          sparks: nextSparks,
          hintOpacity: 0.72 + Math.sin(globalT * 2.0) * 0.24,
          tugHighlight: waveProgress >= 0 ? Math.sin(waveProgress * Math.PI) * 0.56 : 0,
          globalTime: globalT,
        });
      } else if (curPhase === 'pull') {
        // Zero harsh vibration! Instead: draw close -> crimson thread coils into a glowing tangled knot -> pinky hook promise!
        let topY = -16;
        let botY = 16;
        let handsOpacity = 1;
        let hookImageOpacity = 0;
        let hookImageScale = 0.9;
        let barrierOpacity = 0;
        let barrierScale = 0.4;
        let hookFlash = 0;
        let coilOpacity = 0;
        let coilProgress = 0;
        let coilScale = 1;
        let coilRotate = 0;
        let threadOpacity = 1;

        if (phaseT < 0.52) {
          // 1) Hands glide tenderly toward each other
          const p = easeInOutCubic(phaseT / 0.52);
          topY = -16 + 58 * p; // -16 -> +42
          botY = 16 - 58 * p; // +16 -> -42
          threadOpacity = 1;
          barrierOpacity = p * 0.28;
          barrierScale = 0.42 + p * 0.35;
        } else if (phaseT < 1.56) {
          // 2) Red thread coils & wraps gently into a luminous knotted ball between the pinkies
          const ct = (phaseT - 0.52) / 1.04;
          const drawMore = easeInOutCubic(clamp01(ct / 0.8));
          topY = 42 + drawMore * 26; // +42 -> +68
          botY = -42 - drawMore * 26; // -42 -> -68
          coilProgress = easeOutCubic(ct);
          coilOpacity = Math.min(1, ct * 2.2);
          coilScale = 0.92 + Math.sin(ct * Math.PI) * 0.14;
          coilRotate = ct * 38;
          threadOpacity = Math.max(0.22, 1 - ct * 0.65);
          barrierOpacity = 0.28 + Math.sin(ct * Math.PI) * 0.34;
          barrierScale = 0.72 + ct * 0.45;
          hookFlash = Math.sin(ct * Math.PI * 0.85) * 0.36;

          if (now - lastSparkAtRef.current > 46) {
            lastSparkAtRef.current = now;
            const ang = Math.random() * Math.PI * 2;
            const rad = 26 + Math.random() * 28;
            spawnSpark(
              CENTER_X + Math.cos(ang) * rad,
              CENTER_Y + Math.sin(ang) * rad,
              Math.random() > 0.42 ? 'pink' : 'crimson',
              0.75
            );
          }
        } else if (phaseT < 2.08) {
          // 3) Coiled knot blossoms softly into the pinky-hook close-up (拉钩)
          const bp = clamp01((phaseT - 1.56) / 0.52);
          const ease = easeInOutCubic(bp);
          topY = 68 + ease * 26;
          botY = -68 - ease * 26;
          handsOpacity = Math.max(0, 1 - easeOutCubic(clamp01(bp / 0.78)));
          coilProgress = 1;
          coilOpacity = Math.max(0, 1 - easeOutCubic(clamp01((bp - 0.08) / 0.72)));
          coilScale = 1.0 + bp * 0.36;
          coilRotate = 38 + bp * 26;
          threadOpacity = Math.max(0, 0.35 * (1 - bp));
          hookImageOpacity = easeOutCubic(clamp01((bp - 0.06) / 0.82));
          hookImageScale = 0.9 + 0.1 * easeOutCubic(bp);
          barrierOpacity = (1 - bp) * 0.48;
          barrierScale = 1.15 + bp * 0.95;
          hookFlash = Math.sin(bp * Math.PI) * 0.62;

          if (now - lastSparkAtRef.current > 36) {
            lastSparkAtRef.current = now;
            const r = Math.random();
            spawnSpark(CENTER_X, CENTER_Y, r > 0.5 ? 'pink' : r > 0.2 ? 'blush' : 'ivory', 1.1);
          }
        } else {
          // 4) Hold the interlocked pinky promise gently before dissolving into white light butterflies
          const hp = clamp01((phaseT - 2.08) / 0.84);
          handsOpacity = 0;
          hookImageOpacity = 1;
          hookImageScale = 1 + hp * 0.04;
          coilOpacity = 0;
          threadOpacity = 0;
          hookFlash = Math.max(0.22, 0.46 * (1 - hp * 0.5));
          barrierOpacity = Math.max(0, 0.26 * (1 - hp));
          barrierScale = 1.4 + hp * 1.1;

          if (now - lastSparkAtRef.current > 56) {
            lastSparkAtRef.current = now;
            spawnSpark(
              CENTER_X + (Math.random() - 0.5) * 32,
              CENTER_Y + (Math.random() - 0.5) * 18,
              Math.random() > 0.4 ? 'pink' : 'blush',
              0.7
            );
          }
        }

        const topTip = getExactTopTip(0, topY, 0);
        const botTip = getExactBotTip(0, botY, 0);
        const midSway = Math.sin(phaseT * 3.4) * (phaseT < 0.52 ? 12 * (phaseT / 0.52) : 6);
        const threadPath = `M ${topTip.x.toFixed(1)},${topTip.y.toFixed(1)} C ${(topTip.x + midSway).toFixed(1)},${(topTip.y + (botTip.y - topTip.y) * 0.35).toFixed(1)} ${(botTip.x - midSway).toFixed(1)},${(topTip.y + (botTip.y - topTip.y) * 0.65).toFixed(1)} ${botTip.x.toFixed(1)},${botTip.y.toFixed(1)}`;
        const coilPaths = coilOpacity > 0.01 ? buildCoilKnotPaths(CENTER_X, CENTER_Y, coilProgress, phaseT) : [];

        setFrame({
          ...INITIAL_FRAME,
          topOffsetY: topY,
          botOffsetY: botY,
          topTip,
          botTip,
          handsOpacity,
          hookImageOpacity,
          hookImageScale,
          threadPath,
          threadOpacity,
          threadWidth: 2.25 + hookFlash * 0.6,
          coilPaths,
          coilOpacity,
          coilScale,
          coilRotate,
          barrierOpacity,
          barrierScale,
          hookFlash,
          sparks: nextSparks,
          hintOpacity: 0,
          tugHighlight: hookFlash * 0.8,
          globalTime: globalT,
        });

        if (phaseT >= 2.92) {
          trailARef.current = [];
          trailBRef.current = [];
          phaseRef.current = 'butterflies';
          phaseStartRef.current = now;
          setPhase('butterflies');
        }
      } else if (curPhase === 'butterflies') {
        // Leisurely, unhurried heart dance with smaller, lighter luminous white butterflies
        const dur = variant === 'white-butterfly' ? 6.8 : 6.4;
        const u = clamp01(phaseT / dur);

        const hookImageOpacity =
          variant === 'white-butterfly'
            ? 0
            : Math.max(0, 1 - easeOutCubic(clamp01(phaseT / 1.35)));
        const hookImageScale = 1.04 + easeOutCubic(clamp01(phaseT / 1.35)) * 0.08;
        const hookBlur = easeInOutCubic(clamp01(phaseT / 1.35)) * 5.2;
        const hookFlash =
          variant === 'white-butterfly'
            ? Math.max(0, 0.3 * (1 - clamp01(phaseT / 1.4)))
            : Math.max(0, 0.56 * (1 - clamp01(phaseT / 1.15)));

        const computeButterfly = (mirror: 1 | -1, tNorm: number) => {
          let pos: Pt;
          let nextPos: Pt;
          let scale: number;
          let opacity: number;
          let blur = 0;

          if (tNorm < 0.68) {
            const p = easeInOutCubic(tNorm / 0.68);
            const theta = Math.PI - mirror * p * Math.PI;
            const thetaNext = Math.PI - mirror * Math.min(1, p + 0.014) * Math.PI;
            pos = getHeartPoint(theta, 9.0, CENTER_X, 344);
            nextPos = getHeartPoint(thetaNext, 9.0, CENTER_X, 344);
            if (tNorm < 0.12) {
              const burst = easeOutCubic(tNorm / 0.12);
              pos = {
                x: CENTER_X + (pos.x - CENTER_X) * burst,
                y: CENTER_Y + (pos.y - CENTER_Y) * burst,
              };
            }
            // Smaller, lighter, airy proportions (max 0.68)
            scale = 0.22 + 0.46 * easeOutCubic(clamp01(tNorm / 0.16));
            opacity = clamp01(tNorm / 0.11);
          } else {
            const ep = (tNorm - 0.68) / 0.32;
            const eased = easeInOutCubic(ep);
            const swirlRadius = (1 - eased) * 24 + Math.sin(ep * Math.PI * 2.1) * 13 * (1 - ep * 0.45);
            const swirlAngle = ep * Math.PI * 2.6 + (mirror === 1 ? 0 : Math.PI);
            const crown = getHeartPoint(0, 9.0, CENTER_X, 344);
            const driftX = Math.cos(swirlAngle) * swirlRadius;
            const riseY = -eased * 165;
            pos = {
              x: crown.x + driftX,
              y: crown.y + riseY + Math.sin(swirlAngle) * swirlRadius * 0.44,
            };
            const epNext = Math.min(1, ep + 0.02);
            const swNext = epNext * Math.PI * 2.6 + (mirror === 1 ? 0 : Math.PI);
            const rNext = (1 - easeInOutCubic(epNext)) * 24 + Math.sin(epNext * Math.PI * 2.1) * 13 * (1 - epNext * 0.45);
            nextPos = {
              x: crown.x + Math.cos(swNext) * rNext,
              y: crown.y - easeInOutCubic(epNext) * 165 + Math.sin(swNext) * rNext * 0.44,
            };
            scale = Math.max(0.12, 0.68 * (1 - eased * 0.8));
            blur = eased * 3.6;
            opacity = Math.max(0, 1 - Math.pow(ep, 1.45));
          }

          const angleDeg =
            (Math.atan2(nextPos.y - pos.y, nextPos.x - pos.x) * 180) / Math.PI + 90;
          // Softer, gentler wing flutter for weightless floating feel
          const wing = 0.3 + 0.7 * Math.abs(Math.sin(phaseT * 10.6 + (mirror === 1 ? 0 : 0.75)));
          return { x: pos.x, y: pos.y, angle: angleDeg, scale, wing, opacity, blur };
        };

        const bA = computeButterfly(1, u);
        const bB = computeButterfly(-1, u);

        // Keep ethereal fading ribbon short & dreamy instead of a heavy solid heart line
        if (u < 0.9) {
          trailARef.current.push({ x: bA.x, y: bA.y });
          trailBRef.current.push({ x: bB.x, y: bB.y });
          if (trailARef.current.length > 42) trailARef.current.shift();
          if (trailBRef.current.length > 42) trailBRef.current.shift();

          if (now - lastSparkAtRef.current > 40) {
            lastSparkAtRef.current = now;
            spawnSpark(bA.x, bA.y, 'ivory', 0.42);
            spawnSpark(bB.x, bB.y, Math.random() > 0.35 ? 'ivory' : 'blush', 0.42);
          }
        }

        const splitIdxA = Math.floor(trailARef.current.length * 0.52);
        const splitIdxB = Math.floor(trailBRef.current.length * 0.52);
        const trailAOld =
          trailARef.current.length > 3 ? buildSmoothPath(trailARef.current.slice(0, splitIdxA + 1)) : '';
        const trailANear =
          trailARef.current.length > 2 ? buildSmoothPath(trailARef.current.slice(splitIdxA)) : '';
        const trailBOld =
          trailBRef.current.length > 3 ? buildSmoothPath(trailBRef.current.slice(0, splitIdxB + 1)) : '';
        const trailBNear =
          trailBRef.current.length > 2 ? buildSmoothPath(trailBRef.current.slice(splitIdxB)) : '';

        const trailOpacity =
          u < 0.65 ? 0.78 : Math.max(0, 0.78 * (1 - easeInOutCubic((u - 0.65) / 0.32)));
        const containerOpacity =
          u < 0.78 ? 1 : Math.max(0, 1 - easeInOutCubic((u - 0.78) / 0.22));

        setFrame({
          ...INITIAL_FRAME,
          handsOpacity: 0,
          hookImageOpacity,
          hookImageScale,
          hookBlur,
          hookFlash,
          butterflyVisible: true,
          bA,
          bB,
          trailAOld,
          trailANear,
          trailBOld,
          trailBNear,
          trailOpacity,
          sparks: nextSparks,
          containerOpacity,
          hintOpacity: 0,
          globalTime: globalT,
        });

        if (u >= 1) {
          finishSplash();
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion, variant]);

  const scopedUserCss = useMemo(() => {
    if (!splashCustomCss.trim()) return '';
    return scopeCustomCssToSplash(splashCustomCss);
  }, [splashCustomCss]);

  const canInteract = phase === 'intro' || phase === 'tug';

  return (
    <div
      id="nocturne_splash_root"
      role="dialog"
      aria-modal="true"
      aria-label="夜游开屏动画 — 丝线玉手红线牵引"
      onPointerDown={() => {
        if (canInteract) pressBoostRef.current = true;
      }}
      onPointerUp={() => {
        pressBoostRef.current = false;
      }}
      onPointerLeave={() => {
        pressBoostRef.current = false;
      }}
      onClick={() => {
        if (canInteract) handleTrigger();
      }}
      className="fixed inset-0 z-[100] overflow-hidden select-none"
      style={{
        opacity: frame.containerOpacity,
        background: `radial-gradient(ellipse at 50% 50%, ${palette.bgTop} 0%, ${palette.bgMid} 54%, ${palette.bgBot} 100%)`,
        cursor: canInteract ? 'pointer' : 'default',
        touchAction: 'manipulation',
        transition: prefersReducedMotion ? 'opacity 0.55s ease' : undefined,
      }}
    >
      {scopedUserCss && <style>{scopedUserCss}</style>}

      <div
        className="pointer-events-none absolute inset-0 nocturne-splash-grain opacity-65"
        aria-hidden="true"
      />

      {/* Ambient central ruby heartbeat halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          width: 'min(80vw, 520px)',
          height: 'min(80vw, 520px)',
          background: `radial-gradient(circle, ${palette.halo} 0%, transparent 68%)`,
          opacity: 0.44 + frame.tugHighlight * 0.65 + frame.hookFlash * 0.85,
          transform: `translate(-50%, -50%) scale(${(1 + frame.hookFlash * 0.36 + frame.tugHighlight * 0.16).toFixed(3)})`,
          filter: 'blur(30px)',
        }}
      />

      {/* Ambient drifting dust specks */}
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
                m.id % 3 === 0 ? palette.threadBright : m.id % 2 === 0 ? palette.champagne : palette.ivory,
              opacity: 0.28,
              animationDelay: `${m.delay}s`,
              animationDuration: `${m.duration}s`,
            }}
          />
        ))}
      </div>

      {/* Seamless 3-column layout: [left wing] [440x760 stage with pocket-mapped 愛/恨 + hands + SVG] [right wing] */}
      {/* Note: NO z-index or container-type on the hands' ancestors so mix-blend-mode: screen blends cleanly onto the dark root! */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
        {/* Left outer wing — automatically fills wide screens right up to the stage border with ZERO overlap */}
        <div
          aria-hidden="true"
          className="relative flex-1 h-full overflow-hidden select-none"
          style={{
            opacity:
              variant === 'white-butterfly'
                ? 0.28
                : phase === 'butterflies'
                ? 0.3
                : 1,
            transition: 'opacity 1.1s ease',
          }}
        >
          {LEFT_WING_GLYPHS.map((g) => (
            <GlyphNode key={g.id} g={g} />
          ))}
        </div>

        {/* Unified proportional stage matching 440 x 760 exact SVG & image coordinate space */}
        <div
          className="relative shrink-0 h-full max-h-[100dvh] overflow-visible"
          style={{
            aspectRatio: `${VIEW_W} / ${VIEW_H}`,
            maxWidth: '100vw',
          }}
        >
          {/* Stage-hugging「愛 / 恨」glyphs placed strictly in the open negative-space pockets beside both hands */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible select-none"
            style={{
              containerType: 'inline-size',
              opacity:
                variant === 'white-butterfly'
                  ? 0.22
                  : phase === 'butterflies'
                  ? 0.14
                  : phase === 'pull'
                  ? 0.18
                  : 1,
              transition: 'opacity 0.75s ease',
            }}
          >
            {STAGE_GLYPHS.map((g) => (
              <GlyphNode key={g.id} g={g} />
            ))}
          </div>

          {/* Top Hand wrapper (pure translate + rotate around exact TOP_PIVOT_UV — zero mirror confusion!) */}
          {frame.handsOpacity > 0.01 && (
            <div
              className="absolute pointer-events-none select-none"
              style={{
                left: `${((TOP_LEFT_X / VIEW_W) * 100).toFixed(3)}%`,
                top: `${((TOP_BASE_Y / VIEW_H) * 100).toFixed(3)}%`,
                width: `${((HAND_W / VIEW_W) * 100).toFixed(3)}%`,
                height: `${((HAND_H / VIEW_H) * 100).toFixed(3)}%`,
                opacity: frame.handsOpacity,
                mixBlendMode: 'screen',
                transformOrigin: `${(TOP_PIVOT_UV.u * 100).toFixed(1)}% ${(TOP_PIVOT_UV.v * 100).toFixed(1)}%`,
                transform: `translate3d(${((frame.topOffsetX / HAND_W) * 100).toFixed(3)}%, ${((frame.topOffsetY / HAND_H) * 100).toFixed(3)}%, 0) rotate(${frame.topRot.toFixed(3)}deg)`,
                willChange: 'transform, opacity',
              }}
            >
              <img
                src={silkHandTopUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-full h-full object-fill select-none"
                style={{
                  maskImage: 'radial-gradient(ellipse 90% 94% at 50% 50%, #000 66%, transparent 100%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 90% 94% at 50% 50%, #000 66%, transparent 100%)',
                }}
              />
            </div>
          )}

          {/* Bottom Hand wrapper (translate + rotate around exact BOT_PIVOT_UV; scaleX(-1) isolated on inner img!) */}
          {frame.handsOpacity > 0.01 && (
            <div
              className="absolute pointer-events-none select-none"
              style={{
                left: `${((BOT_LEFT_X / VIEW_W) * 100).toFixed(3)}%`,
                top: `${((BOT_BASE_Y / VIEW_H) * 100).toFixed(3)}%`,
                width: `${((HAND_W / VIEW_W) * 100).toFixed(3)}%`,
                height: `${((HAND_H / VIEW_H) * 100).toFixed(3)}%`,
                opacity: frame.handsOpacity,
                mixBlendMode: 'screen',
                transformOrigin: `${(BOT_PIVOT_UV.u * 100).toFixed(1)}% ${(BOT_PIVOT_UV.v * 100).toFixed(1)}%`,
                transform: `translate3d(${((frame.botOffsetX / HAND_W) * 100).toFixed(3)}%, ${((frame.botOffsetY / HAND_H) * 100).toFixed(3)}%, 0) rotate(${frame.botRot.toFixed(3)}deg)`,
                willChange: 'transform, opacity',
              }}
            >
              <img
                src={silkHandBottomUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-full h-full object-fill select-none"
                style={{
                  transform: 'scaleX(-1)',
                  maskImage: 'radial-gradient(ellipse 90% 94% at 50% 50%, #000 66%, transparent 100%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 90% 94% at 50% 50%, #000 66%, transparent 100%)',
                }}
              />
            </div>
          )}

          {/* Interlocked Pinky Promise close-up (拉钩) revealed upon breaking resistance */}
          {frame.hookImageOpacity > 0.01 && (
            <img
              src={silkPinkyHookUrl}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute left-1/2 top-1/2 pointer-events-none select-none"
              style={{
                width: '104%',
                aspectRatio: '1 / 1',
                objectFit: 'contain',
                mixBlendMode: 'screen',
                opacity: frame.hookImageOpacity,
                transform: `translate(-50%, -50%) scale(${frame.hookImageScale.toFixed(3)})`,
                filter: frame.hookBlur > 0.15 ? `blur(${frame.hookBlur.toFixed(1)}px)` : undefined,
                maskImage: 'radial-gradient(circle at 50% 50%, #000 58%, transparent 94%)',
                WebkitMaskImage: 'radial-gradient(circle at 50% 50%, #000 58%, transparent 94%)',
                willChange: 'transform, opacity, filter',
              }}
            />
          )}

          {/* Live 60fps SVG layer: exact pinky-locked red threads, irregular heart, ECG wave & dual light butterflies */}
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="rt-butterfly-a" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                <stop offset="56%" stopColor="#fff7fa" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#ffeef5" stopOpacity="0.86" />
              </linearGradient>
              <linearGradient id="rt-butterfly-b" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                <stop offset="58%" stopColor="#faf6ff" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#ffebf3" stopOpacity="0.84" />
              </linearGradient>

              <filter id="rt-thread-glow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="2.0" result="tight" />
                <feGaussianBlur stdDeviation="6.2" result="wide" />
                <feMerge>
                  <feMergeNode in="wide" />
                  <feMergeNode in="tight" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter id="rt-butterfly-glow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="2.6" result="inner" />
                <feGaussianBlur stdDeviation="8.5" result="outer" />
                <feMerge>
                  <feMergeNode in="outer" />
                  <feMergeNode in="inner" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter id="rt-butterfly-aura" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="7.5" />
              </filter>

              <filter id="rt-trail-mist" x="-70%" y="-70%" width="240%" height="240%">
                <feGaussianBlur stdDeviation="6.8" />
              </filter>

              <filter id="rt-spark-glow" x="-150%" y="-150%" width="400%" height="400%">
                <feGaussianBlur stdDeviation="2.4" result="sblur" />
                <feMerge>
                  <feMergeNode in="sblur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <radialGradient id="rt-hook-bloom" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fff9f8" stopOpacity="0.95" />
                <stop offset="30%" stopColor="#ffc0d6" stopOpacity="0.62" />
                <stop offset="68%" stopColor={palette.threadCore} stopOpacity="0.22" />
                <stop offset="100%" stopColor={palette.threadCore} stopOpacity="0" />
              </radialGradient>
            </defs>

            {frame.barrierOpacity > 0.01 && (
              <g transform={`translate(${CENTER_X}, ${CENTER_Y})`} opacity={frame.barrierOpacity}>
                <circle
                  r={54 * frame.barrierScale}
                  fill="none"
                  stroke={palette.threadBright}
                  strokeWidth="1.25"
                  opacity="0.6"
                />
                <circle
                  r={88 * frame.barrierScale}
                  fill="none"
                  stroke={palette.threadCore}
                  strokeWidth="0.9"
                  strokeDasharray="6 8"
                  opacity="0.48"
                />
              </g>
            )}

            {/* Irregular heart coiled seamlessly BETWEEN both pinkies with unbroken lead-in crimson threads! */}
            {frame.heartOpacity > 0.01 && (
              <g opacity={frame.heartOpacity}>
                {/* Unbroken upper & lower lead threads connecting exact pinky tips straight into the heart! */}
                {frame.heartTopLeadPath && (
                  <>
                    <path
                      d={frame.heartTopLeadPath}
                      fill="none"
                      stroke={palette.threadGlow}
                      strokeWidth="5.2"
                      strokeLinecap="round"
                      opacity="0.28"
                    />
                    <path
                      d={frame.heartTopLeadPath}
                      fill="none"
                      stroke={palette.threadCore}
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      filter="url(#rt-thread-glow)"
                    />
                    <path
                      d={frame.heartTopLeadPath}
                      fill="none"
                      stroke={palette.threadHot}
                      strokeWidth="0.85"
                      strokeLinecap="round"
                      opacity="0.82"
                    />
                  </>
                )}
                {frame.heartBotLeadPath && (
                  <>
                    <path
                      d={frame.heartBotLeadPath}
                      fill="none"
                      stroke={palette.threadGlow}
                      strokeWidth="5.2"
                      strokeLinecap="round"
                      opacity="0.28"
                    />
                    <path
                      d={frame.heartBotLeadPath}
                      fill="none"
                      stroke={palette.threadCore}
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      filter="url(#rt-thread-glow)"
                    />
                    <path
                      d={frame.heartBotLeadPath}
                      fill="none"
                      stroke={palette.threadHot}
                      strokeWidth="0.85"
                      strokeLinecap="round"
                      opacity="0.82"
                    />
                  </>
                )}

                <g
                  transform={`translate(${CENTER_X}, ${CENTER_Y - 4}) scale(${frame.heartScale.toFixed(3)}) translate(${-CENTER_X}, ${-(CENTER_Y - 4)}) rotate(-4, ${CENTER_X}, ${CENTER_Y})`}
                >
                  <path
                    d={IRREGULAR_HEART_OUTER}
                    fill="none"
                    stroke={palette.threadCore}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="1"
                    strokeDashoffset={1 - frame.heartDraw}
                    filter="url(#rt-thread-glow)"
                  />
                  <path
                    d={IRREGULAR_HEART_INNER}
                    fill="none"
                    stroke={palette.threadBright}
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="1"
                    strokeDashoffset={Math.max(0, 1 - frame.heartDraw * 1.08)}
                    opacity="0.88"
                  />
                  <path
                    d={IRREGULAR_HEART_WHISPER}
                    fill="none"
                    stroke={palette.champagne}
                    strokeWidth="0.78"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="1"
                    strokeDashoffset={Math.max(0, 1 - frame.heartDraw * 1.15)}
                    opacity="0.6"
                  />
                </g>
              </g>
            )}

            {/* Multi-layer luminous red thread anchored with 0.00px drift to BOTH pinky tips */}
            {frame.threadOpacity > 0.01 && frame.threadPath && (
              <g opacity={frame.threadOpacity}>
                <path
                  d={frame.threadPath}
                  fill="none"
                  stroke={palette.threadGlow}
                  strokeWidth={frame.threadWidth + 7.2}
                  strokeLinecap="round"
                  opacity="0.18"
                />
                <path
                  d={frame.threadPath}
                  fill="none"
                  stroke={palette.threadGlow}
                  strokeWidth={frame.threadWidth + 3.4}
                  strokeLinecap="round"
                  opacity="0.34"
                />
                <path
                  d={frame.threadPath}
                  fill="none"
                  stroke={palette.threadCore}
                  strokeWidth={frame.threadWidth}
                  strokeLinecap="round"
                  filter="url(#rt-thread-glow)"
                />
                <path
                  d={frame.threadPath}
                  fill="none"
                  stroke={palette.threadHot}
                  strokeWidth="0.95"
                  strokeLinecap="round"
                  opacity="0.82"
                />
                {/* Bright lingering ECG heartbeat afterglow streak */}
                {frame.threadTrailPath && (
                  <path
                    d={frame.threadTrailPath}
                    fill="none"
                    stroke={palette.threadHot}
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    opacity={0.78 * frame.pulseBeadOpacity}
                    filter="url(#rt-thread-glow)"
                  />
                )}
              </g>
            )}

            {/* Swirling crimson silk loops coiling into a glowing tangled bundle right before the pinky hook */}
            {frame.coilOpacity > 0.01 && frame.coilPaths.length > 0 && (
              <g
                opacity={frame.coilOpacity}
                transform={`translate(${CENTER_X}, ${CENTER_Y}) rotate(${frame.coilRotate.toFixed(1)}) scale(${frame.coilScale.toFixed(3)}) translate(${-CENTER_X}, ${-CENTER_Y})`}
              >
                <circle
                  cx={CENTER_X}
                  cy={CENTER_Y}
                  r="34"
                  fill={palette.threadGlow}
                  opacity="0.26"
                  filter="url(#rt-butterfly-aura)"
                />
                {frame.coilPaths.map((d, idx) => (
                  <g key={idx}>
                    <path
                      d={d}
                      fill="none"
                      stroke={palette.threadGlow}
                      strokeWidth="4.6"
                      strokeLinecap="round"
                      opacity="0.26"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={idx % 2 === 0 ? palette.threadCore : palette.threadBright}
                      strokeWidth={idx < 2 ? '2.1' : '1.45'}
                      strokeLinecap="round"
                      filter="url(#rt-thread-glow)"
                      opacity={0.78 + idx * 0.03}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={palette.threadHot}
                      strokeWidth="0.72"
                      strokeLinecap="round"
                      opacity="0.62"
                    />
                  </g>
                ))}
              </g>
            )}

            {/* Snug glowing crimson knots hugging the EXACT pinky tips */}
            {frame.handsOpacity > 0.08 && phase !== 'butterflies' && (
              <g opacity={frame.handsOpacity * (phase === 'pull' ? Math.max(0, 1 - frame.hookImageOpacity * 1.3) : 1)}>
                <PinkyKnot pt={frame.topTip} palette={palette} pulse={frame.tugHighlight} sway={frame.globalTime} />
                <PinkyKnot pt={frame.botTip} palette={palette} pulse={frame.tugHighlight} sway={frame.globalTime + 1.4} flip />
              </g>
            )}

            {frame.pulseBead && frame.pulseBeadOpacity > 0.02 && (
              <g opacity={frame.pulseBeadOpacity}>
                <circle
                  cx={frame.pulseBead.x}
                  cy={frame.pulseBead.y}
                  r="11"
                  fill={palette.threadGlow}
                  opacity="0.46"
                />
                <circle cx={frame.pulseBead.x} cy={frame.pulseBead.y} r="3.4" fill="#fff9f2" />
              </g>
            )}

            {frame.hookFlash > 0.01 && (
              <circle
                cx={CENTER_X}
                cy={CENTER_Y}
                r={52 + frame.hookFlash * 62}
                fill="url(#rt-hook-bloom)"
                opacity={frame.hookFlash * 0.72}
              />
            )}

            {/* Ethereal gossamer misty flight paths behind the white light butterflies */}
            {frame.butterflyVisible && frame.trailOpacity > 0.01 && (
              <g opacity={frame.trailOpacity}>
                {frame.trailAOld && (
                  <path
                    d={frame.trailAOld}
                    fill="none"
                    stroke="#ffb8d0"
                    strokeWidth="6.2"
                    strokeLinecap="round"
                    opacity="0.14"
                    filter="url(#rt-trail-mist)"
                  />
                )}
                {frame.trailANear && (
                  <>
                    <path
                      d={frame.trailANear}
                      fill="none"
                      stroke="#ffc4da"
                      strokeWidth="5.4"
                      strokeLinecap="round"
                      opacity="0.2"
                      filter="url(#rt-trail-mist)"
                    />
                    <path
                      d={frame.trailANear}
                      fill="none"
                      stroke="#fff0f6"
                      strokeWidth="0.88"
                      strokeLinecap="round"
                      opacity="0.34"
                    />
                  </>
                )}
                {frame.trailBOld && (
                  <path
                    d={frame.trailBOld}
                    fill="none"
                    stroke="#ffc0d8"
                    strokeWidth="6.2"
                    strokeLinecap="round"
                    opacity="0.14"
                    filter="url(#rt-trail-mist)"
                  />
                )}
                {frame.trailBNear && (
                  <>
                    <path
                      d={frame.trailBNear}
                      fill="none"
                      stroke="#ffd0e3"
                      strokeWidth="5.4"
                      strokeLinecap="round"
                      opacity="0.2"
                      filter="url(#rt-trail-mist)"
                    />
                    <path
                      d={frame.trailBNear}
                      fill="none"
                      stroke="#fff5fa"
                      strokeWidth="0.88"
                      strokeLinecap="round"
                      opacity="0.34"
                    />
                  </>
                )}
              </g>
            )}

            {/* Luminous white light particles with a delicate faint blush-pink halo */}
            {frame.sparks.length > 0 && (
              <g filter="url(#rt-spark-glow)">
                {frame.sparks.map((s, idx) => {
                  const alpha = Math.max(0, 1 - s.life / s.maxLife);
                  const rCore = s.size * (0.42 + 0.44 * alpha);
                  const haloFill = s.hue === 'crimson' ? palette.threadBright : '#ffcce0';
                  return (
                    <g key={idx} opacity={(alpha * 0.94).toFixed(2)}>
                      <circle
                        cx={s.x.toFixed(1)}
                        cy={s.y.toFixed(1)}
                        r={(rCore * 2.5).toFixed(2)}
                        fill={haloFill}
                        opacity="0.34"
                      />
                      <circle
                        cx={s.x.toFixed(1)}
                        cy={s.y.toFixed(1)}
                        r={rCore.toFixed(2)}
                        fill="#ffffff"
                        opacity="0.96"
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {frame.butterflyVisible && (
              <>
                <ButterflyShape
                  {...frame.bA}
                  gradId="rt-butterfly-a"
                  coreColor={palette.butterflyA1}
                  edgeColor={palette.butterflyA2}
                />
                <ButterflyShape
                  {...frame.bB}
                  gradId="rt-butterfly-b"
                  coreColor={palette.butterflyB1}
                  edgeColor={palette.butterflyB2}
                />
              </>
            )}
          </svg>
        </div>

        {/* Right outer wing — automatically fills wide screens right from the stage border with ZERO overlap */}
        <div
          aria-hidden="true"
          className="relative flex-1 h-full overflow-hidden select-none"
          style={{
            opacity:
              variant === 'white-butterfly'
                ? 0.28
                : phase === 'butterflies'
                ? 0.3
                : 1,
            transition: 'opacity 1.1s ease',
          }}
        >
          {RIGHT_WING_GLYPHS.map((g) => (
            <GlyphNode key={g.id} g={g} />
          ))}
        </div>
      </div>

      {/* Quiet poetic bottom hint */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-8 sm:bottom-11 z-20 flex flex-col items-center gap-2 transition-opacity duration-500 safe-bottom"
        style={{ opacity: canInteract ? frame.hintOpacity : 0 }}
      >
        <p
          className="text-xs sm:text-[13px] tracking-[0.28em]"
          style={{
            color: palette.textMuted,
            fontFamily: 'var(--font-body)',
          }}
        >
          轻触以拉钩相系
        </p>
      </div>
    </div>
  );
}
