import { useEffect, useMemo, useRef, useState } from 'react';
import type { ThemeStyle } from '../types/nocturne';
import { scopeCustomCssToSplash } from '../utils/parser';

interface HeartBloomSplashProps {
  themeStyle?: ThemeStyle;
  splashCustomCss?: string;
  onComplete: () => void;
}

type BloomPhase = 'enter' | 'beat' | 'scatter' | 'done';

interface FloatingPetal {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  tumblePhase: number;
  tumbleSpeed: number;
  scale: number;
  variant: 0 | 1 | 2 | 3 | 4;
  life: number;
  maxLife: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  blur: number;
}

interface GlowEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  warm: boolean;
}

interface FlowerSpec {
  id: string;
  x: number;
  y: number;
  scale: number;
  rot: number;
  /** Staggered cardiac ripple delay (0 = void core first, >0 = spilling clusters follow organically) */
  phaseLag: number;
  /** Delay during entrance bloom (0 = grows first, 1 = blooms last) */
  enterOrder: number;
  /** Outer petal count (5 or 6 for wild natural variety) */
  petals: 5 | 6;
  tone: 'scarlet' | 'ruby' | 'coral' | 'blush';
  kind: 'hero' | 'bloom' | 'bud';
}

interface VineSpec {
  d: string;
  width: number;
  opacity: number;
  /** Draw order during entrance */
  delay: number;
}

const VIEW_W = 460;
const VIEW_H = 500;
const VOID_CX = 236;
const VOID_CY = 228;

const PALETTES: Record<
  ThemeStyle,
  {
    bgTop: string;
    bgMid: string;
    bgBot: string;
    halo: string;
    silkLight: string;
    silkDim: string;
    silkWarm: string;
    vine: string;
    textMuted: string;
  }
> = {
  gothic: {
    bgTop: '#1a060d',
    bgMid: '#0b0306',
    bgBot: '#030103',
    halo: 'rgba(232, 34, 68, 0.48)',
    silkLight: '#f9ebea',
    silkDim: 'rgba(202, 178, 186, 0.36)',
    silkWarm: 'rgba(255, 118, 146, 0.65)',
    vine: 'rgba(218, 114, 134, 0.72)',
    textMuted: 'rgba(240, 222, 216, 0.74)',
  },
  chinese: {
    bgTop: '#0d1a16',
    bgMid: '#050c0a',
    bgBot: '#020404',
    halo: 'rgba(226, 46, 52, 0.44)',
    silkLight: '#f5efe6',
    silkDim: 'rgba(196, 206, 198, 0.34)',
    silkWarm: 'rgba(255, 128, 118, 0.6)',
    vine: 'rgba(204, 128, 118, 0.68)',
    textMuted: 'rgba(230, 236, 228, 0.74)',
  },
  cyber: {
    bgTop: '#0d0c26',
    bgMid: '#050614',
    bgBot: '#020209',
    halo: 'rgba(244, 48, 108, 0.48)',
    silkLight: '#f2efff',
    silkDim: 'rgba(192, 196, 226, 0.35)',
    silkWarm: 'rgba(255, 132, 178, 0.65)',
    vine: 'rgba(224, 122, 168, 0.7)',
    textMuted: 'rgba(222, 228, 255, 0.74)',
  },
};

// Multi-layered spun-silk romantic heart curves (poetic calligraphy ♡ with an open central void!)
const SILK_HEART_MAIN =
  'M 230,152 ' +
  'C 202,102 126,76 86,126 ' +
  'C 42,182 68,266 138,326 ' +
  'C 182,364 214,386 226,408 ' +
  'C 242,384 278,358 324,316 ' +
  'C 394,254 414,174 372,120 ' +
  'C 332,68 258,96 230,152';

const SILK_HEART_THREADS: Array<{ d: string; w: number; op: number; warm?: boolean }> = [
  // Outer sweeping dreamy silk ribbons (slightly offset like hand-wound gossamer thread)
  {
    d: 'M 226,158 C 194,104 118,82 78,136 C 36,192 64,274 134,332 C 180,370 212,394 228,418 C 244,392 282,364 330,322 C 402,258 424,178 378,124 C 336,74 260,104 226,158',
    w: 1.05,
    op: 0.42,
  },
  {
    d: 'M 236,148 C 210,94 136,72 94,122 C 52,174 78,256 146,316 C 188,352 216,378 226,400 C 244,376 276,352 318,312 C 384,248 402,168 362,114 C 322,64 256,94 236,148',
    w: 0.85,
    op: 0.32,
  },
  {
    d: 'M 228,162 C 198,118 134,98 98,144 C 60,192 86,262 148,316 C 188,350 214,372 224,390 C 238,370 272,344 312,306 C 374,248 388,180 352,134 C 318,90 258,114 228,162',
    w: 0.9,
    op: 0.28,
    warm: true,
  },
  // Delicate unraveled lower silk wisps trailing gently beneath the heart tip
  {
    d: 'M 226,406 C 222,424 228,438 220,454',
    w: 0.95,
    op: 0.44,
    warm: true,
  },
  {
    d: 'M 228,402 C 236,418 232,434 242,448',
    w: 0.72,
    op: 0.3,
  },
  // Outer atmospheric whisper loop hugging the left crest
  {
    d: 'M 94,114 C 62,148 52,202 68,252',
    w: 0.7,
    op: 0.28,
  },
  // Outer atmospheric whisper loop hugging the right curve
  {
    d: 'M 384,232 C 414,192 416,144 392,108',
    w: 0.7,
    op: 0.3,
    warm: true,
  },
  // Delicate broken silk arc framing the HOLLOW EMPTY VOID inside the heart (showing the missing space!)
  {
    d: 'M 176,192 C 168,224 180,262 212,282',
    w: 1.15,
    op: 0.56,
  },
  {
    d: 'M 258,284 C 288,266 300,232 292,198',
    w: 1.0,
    op: 0.46,
    warm: true,
  },
  {
    d: 'M 190,174 C 216,158 250,158 274,174',
    w: 0.85,
    op: 0.38,
  },
];

// Graceful organic tendrils & stems growing wild out of the heart cavity and spilling past the rim!
const ORGANIC_VINES: VineSpec[] = [
  // Sweeping upper-right vine bursting past the right lobe into open air
  {
    d: 'M 232,230 C 266,204 316,172 356,136 C 378,116 394,96 410,74',
    width: 1.35,
    opacity: 0.76,
    delay: 0.14,
  },
  {
    d: 'M 326,162 C 356,158 386,164 416,154',
    width: 0.95,
    opacity: 0.6,
    delay: 0.28,
  },
  {
    d: 'M 294,186 C 304,152 308,122 296,90',
    width: 0.9,
    opacity: 0.56,
    delay: 0.24,
  },
  // Cascading lower-left vine spilling across the lower curve and dangling outside
  {
    d: 'M 224,242 C 186,272 138,302 98,334 C 76,352 60,372 48,392',
    width: 1.3,
    opacity: 0.72,
    delay: 0.18,
  },
  {
    d: 'M 148,296 C 142,328 148,358 138,390',
    width: 0.92,
    opacity: 0.58,
    delay: 0.32,
  },
  {
    d: 'M 122,316 C 96,312 72,302 52,286',
    width: 0.85,
    opacity: 0.5,
    delay: 0.36,
  },
  // Small wild tendril curling up toward the left heart crest
  {
    d: 'M 206,204 C 176,174 148,142 126,102',
    width: 0.95,
    opacity: 0.55,
    delay: 0.22,
  },
  // Delicate silk shoot reaching past the lower-right rim
  {
    d: 'M 256,258 C 292,288 328,318 354,352',
    width: 0.9,
    opacity: 0.52,
    delay: 0.34,
  },
];

// Organic, asymmetrical flower clusters — filling the hollow void AND spilling wild outside the heart!
const FLOWER_CLUSTERS: FlowerSpec[] = [
  // === Cluster A: Void Core (fills the empty cavity with lush overlapping blossoms) ===
  { id: 'core-hero', x: 234, y: 224, scale: 1.18, rot: -10, phaseLag: 0.0, enterOrder: 0.05, petals: 6, tone: 'scarlet', kind: 'hero' },
  { id: 'core-up', x: 266, y: 196, scale: 0.82, rot: 22, phaseLag: 0.05, enterOrder: 0.16, petals: 5, tone: 'coral', kind: 'bloom' },
  { id: 'core-low', x: 196, y: 252, scale: 0.86, rot: -28, phaseLag: 0.07, enterOrder: 0.18, petals: 5, tone: 'ruby', kind: 'bloom' },
  { id: 'core-bud1', x: 218, y: 186, scale: 0.54, rot: -38, phaseLag: 0.09, enterOrder: 0.22, petals: 5, tone: 'blush', kind: 'bud' },
  { id: 'core-bud2', x: 264, y: 248, scale: 0.58, rot: 46, phaseLag: 0.08, enterOrder: 0.24, petals: 5, tone: 'coral', kind: 'bud' },

  // === Cluster B: Upper-Right Wild Spill (growing past the right lobe into open night air!) ===
  { id: 'ur-hero', x: 356, y: 136, scale: 0.96, rot: 18, phaseLag: 0.12, enterOrder: 0.34, petals: 6, tone: 'scarlet', kind: 'hero' },
  { id: 'ur-sub1', x: 320, y: 168, scale: 0.68, rot: -14, phaseLag: 0.10, enterOrder: 0.30, petals: 5, tone: 'ruby', kind: 'bloom' },
  { id: 'ur-sub2', x: 392, y: 158, scale: 0.62, rot: 36, phaseLag: 0.16, enterOrder: 0.44, petals: 5, tone: 'blush', kind: 'bloom' },
  { id: 'ur-bud1', x: 404, y: 86, scale: 0.48, rot: 40, phaseLag: 0.18, enterOrder: 0.48, petals: 5, tone: 'coral', kind: 'bud' },
  { id: 'ur-bud2', x: 298, y: 102, scale: 0.46, rot: -12, phaseLag: 0.14, enterOrder: 0.40, petals: 5, tone: 'blush', kind: 'bud' },

  // === Cluster C: Lower-Left Cascade (draping across the bottom curve & drifting outside) ===
  { id: 'll-hero', x: 112, y: 322, scale: 0.92, rot: -22, phaseLag: 0.14, enterOrder: 0.38, petals: 6, tone: 'ruby', kind: 'hero' },
  { id: 'll-sub1', x: 156, y: 294, scale: 0.66, rot: 14, phaseLag: 0.11, enterOrder: 0.32, petals: 5, tone: 'coral', kind: 'bloom' },
  { id: 'll-sub2', x: 64, y: 356, scale: 0.54, rot: -48, phaseLag: 0.19, enterOrder: 0.52, petals: 5, tone: 'blush', kind: 'bloom' },
  { id: 'll-bud1', x: 140, y: 374, scale: 0.46, rot: 162, phaseLag: 0.17, enterOrder: 0.50, petals: 5, tone: 'coral', kind: 'bud' },
  { id: 'll-bud2', x: 64, y: 296, scale: 0.42, rot: -62, phaseLag: 0.2, enterOrder: 0.54, petals: 5, tone: 'blush', kind: 'bud' },

  // === Cluster D: Delicate Left Crest & Lower-Right Wild Accents ===
  { id: 'lc-bloom', x: 136, y: 120, scale: 0.58, rot: -34, phaseLag: 0.15, enterOrder: 0.42, petals: 5, tone: 'coral', kind: 'bloom' },
  { id: 'lc-bud', x: 114, y: 90, scale: 0.42, rot: -52, phaseLag: 0.18, enterOrder: 0.5, petals: 5, tone: 'blush', kind: 'bud' },
  { id: 'lr-bloom', x: 326, y: 318, scale: 0.56, rot: 42, phaseLag: 0.17, enterOrder: 0.46, petals: 5, tone: 'ruby', kind: 'bloom' },
  { id: 'lr-bud', x: 356, y: 352, scale: 0.42, rot: 124, phaseLag: 0.2, enterOrder: 0.56, petals: 5, tone: 'blush', kind: 'bud' },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Realistic cardiac lub-DUB breathing-lamp wave (0 = closed dim ash-wine, 1 = vivid open scarlet bloom) */
function cardiacBloomWave(cycleT: number): number {
  const c = ((cycleT % 1) + 1) % 1;
  const lub = 0.46 * Math.exp(-Math.pow((c - 0.17) / 0.068, 2));
  const dub =
    c < 0.45
      ? Math.exp(-Math.pow((c - 0.45) / 0.095, 2))
      : Math.exp(-Math.pow((c - 0.45) / 0.22, 2));
  return clamp01(Math.max(lub, dub));
}

function cardiacHeartScale(cycleT: number): number {
  const c = ((cycleT % 1) + 1) % 1;
  const lub = 0.018 * Math.exp(-Math.pow((c - 0.16) / 0.052, 2));
  const dub = 0.046 * Math.exp(-Math.pow((c - 0.44) / 0.074, 2));
  const sway = Math.sin(c * Math.PI * 2) * 0.005;
  return 0.988 + lub + dub + sway;
}

const AMBIENT_MOTES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 13) % 92) + 4,
  top: ((i * 53 + 17) % 88) + 6,
  size: (i % 3) + 1.15,
  delay: (i * 0.45) % 6,
  duration: 6.2 + (i % 5) * 1.4,
}));

/** Spawn 54 curved velvet petals bursting organically FROM every actual cluster position! */
function spawnClusterPetals(): FloatingPetal[] {
  const petals: FloatingPetal[] = [];
  let id = 0;
  for (const f of FLOWER_CLUSTERS) {
    const count = f.kind === 'hero' ? 6 : f.kind === 'bloom' ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const outAngle =
        Math.atan2(f.y - VOID_CY, f.x - VOID_CX) +
        (Math.random() - 0.5) * (f.kind === 'hero' ? Math.PI * 2 : 1.5);
      const layer = id % 3;
      const speed =
        layer === 0
          ? 75 + Math.random() * 80
          : layer === 1
          ? 145 + Math.random() * 115
          : 210 + Math.random() * 145;
      petals.push({
        id: id++,
        x: f.x + (Math.random() - 0.5) * 16,
        y: f.y + (Math.random() - 0.5) * 16,
        vx: Math.cos(outAngle) * speed,
        vy: Math.sin(outAngle) * speed - 28 - Math.random() * 58,
        rot: (outAngle * 180) / Math.PI + (Math.random() - 0.5) * 90,
        vRot: (Math.random() > 0.5 ? 1 : -1) * (58 + Math.random() * 120),
        tumblePhase: Math.random() * Math.PI * 2,
        tumbleSpeed: 2.3 + Math.random() * 3.0,
        scale:
          (0.56 + f.scale * 0.34) *
          (layer === 2 ? 1.18 : layer === 1 ? 0.94 : 0.72),
        variant: (id % 5) as 0 | 1 | 2 | 3 | 4,
        life: 0,
        maxLife: 1.7 + Math.random() * 1.15,
        swayAmp: 16 + Math.random() * 32,
        swayFreq: 1.8 + Math.random() * 2.2,
        swayPhase: Math.random() * Math.PI * 2,
        blur: layer === 2 ? 0.55 + Math.random() * 1.1 : 0,
      });
    }
  }
  return petals;
}

/** Multi-whorl organic SVG blossom whose petals curl closed in dim wine-gray & bloom vivid scarlet on heartbeat! */
function BlossomCluster({
  spec,
  bloom,
  grow,
  scatterFade,
  timeSec,
}: {
  spec: FlowerSpec;
  bloom: number;
  grow: number;
  scatterFade: number;
  timeSec: number;
}) {
  if (grow <= 0.01 || scatterFade <= 0.01) return null;

  const b = clamp01(bloom);
  const g = easeOutCubic(clamp01(grow));
  const gentleSway = Math.sin(timeSec * 0.95 + spec.enterOrder * 9) * 2.6;

  // Pick rich vivid vs dim tone gradient pairs
  const outerGrad =
    spec.tone === 'scarlet'
      ? 'hb2-petal-scarlet'
      : spec.tone === 'ruby'
      ? 'hb2-petal-ruby'
      : spec.tone === 'coral'
      ? 'hb2-petal-coral'
      : 'hb2-petal-blush';
  const innerGrad =
    spec.tone === 'ruby'
      ? 'hb2-petal-scarlet'
      : spec.tone === 'blush'
      ? 'hb2-petal-ivory'
      : 'hb2-petal-coral';

  // Dramatic breathing-lamp color saturation & brightness shift (echoing 愛/恨 breathing lamp!)
  const sat = 0.28 + b * 1.24; // 0.28 muted smoky ash-wine -> 1.52 vivid radiant crimson!
  const bright = 0.56 + b * 0.72; // 0.56 quiet resting shadow -> 1.28 glowing petal lantern!

  // Whorl geometry: petals actually OPEN outward (scale + radial shift + slight twist) on heartbeat!
  const outerAngles = Array.from({ length: spec.petals }, (_, i) => (i * 360) / spec.petals);
  const midAngles = Array.from(
    { length: spec.petals },
    (_, i) => (i * 360) / spec.petals + 180 / spec.petals
  );

  if (spec.kind === 'bud') {
    const budOpen = 0.42 + b * 0.62;
    return (
      <g
        transform={`translate(${spec.x}, ${spec.y}) rotate(${(spec.rot + gentleSway).toFixed(1)}) scale(${(spec.scale * g).toFixed(3)})`}
        opacity={scatterFade}
        style={{
          filter: `saturate(${sat.toFixed(2)}) brightness(${bright.toFixed(2)})`,
        }}
      >
        <circle r={18 + b * 10} fill="#ff3b63" opacity={(0.04 + b * 0.28).toFixed(2)} filter="url(#hb2-soft-aura)" />
        {/* Tiny delicate calyx cradling the bud */}
        <path
          d="M -6,12 Q 0,4 6,12 M -9,9 Q 0,2 9,9"
          fill="none"
          stroke="rgba(220, 146, 160, 0.58)"
          strokeWidth="1.0"
          strokeLinecap="round"
        />
        {/* Tight overlapping bud petals parting gently on heartbeat */}
        <g transform={`rotate(${(-12 * budOpen).toFixed(1)}) translate(${(-2.2 * budOpen).toFixed(1)}, 0)`}>
          <path
            d="M 0,10 C -9,4 -11,-8 -2,-16 C 3,-11 5,2 0,10 Z"
            fill={`url(#${outerGrad})`}
            opacity="0.92"
          />
        </g>
        <g transform={`rotate(${(12 * budOpen).toFixed(1)}) translate(${(2.2 * budOpen).toFixed(1)}, 0)`}>
          <path
            d="M 0,10 C 9,4 11,-8 2,-16 C -3,-11 -5,2 0,10 Z"
            fill={`url(#${outerGrad})`}
            opacity="0.9"
          />
        </g>
        <path
          d="M 0,10 C -6,2 -5,-11 0,-18 C 5,-11 6,2 0,10 Z"
          fill={`url(#${innerGrad})`}
          opacity={0.78 + b * 0.22}
        />
        <circle cy="-3" r={1.8 + b * 1.4} fill="#fff2f6" opacity={(0.22 + b * 0.72).toFixed(2)} />
      </g>
    );
  }

  const outerReach = 5.5 + b * 9.5;
  const outerScaleX = 0.68 + b * 0.44;
  const outerScaleY = 0.64 + b * 0.46;
  const midReach = 2.6 + b * 6.2;
  const midScale = 0.54 + b * 0.42;
  const coreScale = 0.36 + b * 0.66;

  return (
    <g
      transform={`translate(${spec.x}, ${spec.y}) rotate(${(spec.rot + gentleSway).toFixed(1)}) scale(${(spec.scale * g).toFixed(3)})`}
      opacity={scatterFade}
      style={{
        filter: `saturate(${sat.toFixed(2)}) brightness(${bright.toFixed(2)})`,
      }}
    >
      {/* Breathing crimson lantern halo blooming underneath the flower */}
      <circle
        r={spec.kind === 'hero' ? 38 + b * 18 : 28 + b * 12}
        fill="#ff2e58"
        opacity={(0.05 + b * (spec.kind === 'hero' ? 0.36 : 0.26)).toFixed(2)}
        filter="url(#hb2-soft-aura)"
      />

      {/* Outer velvet petal whorl */}
      <g transform={`rotate(${(b * 9).toFixed(1)})`}>
        {outerAngles.map((deg) => (
          <g key={`o-${deg}`} transform={`rotate(${deg}) translate(0, ${(-outerReach).toFixed(1)}) scale(${outerScaleX.toFixed(3)}, ${outerScaleY.toFixed(3)})`}>
            <path
              d="M 0,13 C -12,9 -17,-3 -11,-15 C -6,-21 -2,-18 0,-14 C 2,-18 6,-21 11,-15 C 17,-3 12,9 0,13 Z"
              fill={`url(#${outerGrad})`}
              opacity={0.78 + b * 0.22}
            />
            <path
              d="M -9,-13 C -4,-18 4,-18 9,-13"
              fill="none"
              stroke="#ffe8ef"
              strokeWidth="0.72"
              strokeLinecap="round"
              opacity={0.2 + b * 0.52}
            />
          </g>
        ))}
      </g>

      {/* Mid translucent coral-rose petal whorl (slightly offset for lush fullness) */}
      <g transform={`rotate(${(-b * 12).toFixed(1)})`}>
        {midAngles.map((deg) => (
          <g key={`m-${deg}`} transform={`rotate(${deg}) translate(0, ${(-midReach).toFixed(1)}) scale(${midScale.toFixed(3)})`}>
            <path
              d="M 0,11 C -10,8 -14,-4 -9,-14 C -4,-19 4,-19 9,-14 C 14,-4 10,8 0,11 Z"
              fill={`url(#${innerGrad})`}
              opacity={0.82 + b * 0.18}
            />
          </g>
        ))}
      </g>

      {/* Inner unfurling silk petals + delicate glowing pearl-gold stamens */}
      <g transform={`scale(${coreScale.toFixed(3)})`} opacity={0.45 + b * 0.55}>
        {[0, 90, 180, 270].map((deg) => (
          <g key={`i-${deg}`} transform={`rotate(${deg + b * 18}) translate(0, -3.5)`}>
            <path
              d="M 0,6 C -6,3 -8,-4 -4,-10 C -1,-12 1,-12 4,-10 C 8,-4 6,3 0,6 Z"
              fill="url(#hb2-petal-ivory)"
              opacity="0.88"
            />
          </g>
        ))}
        {/* Radiant glowing flower heart & stamens */}
        <circle r="4.4" fill="#ffe5eb" opacity={0.55 + b * 0.45} filter="url(#hb2-stamen-glow)" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const tx = Math.cos(rad) * (5.5 + b * 2.8);
          const ty = Math.sin(rad) * (5.5 + b * 2.8);
          return (
            <g key={`st-${deg}`}>
              <line x1="0" y1="0" x2={tx.toFixed(1)} y2={ty.toFixed(1)} stroke="#ffd6c8" strokeWidth="0.65" opacity="0.85" />
              <circle cx={tx.toFixed(1)} cy={ty.toFixed(1)} r="1.1" fill="#fff6eb" opacity="0.95" />
            </g>
          );
        })}
      </g>
    </g>
  );
}

interface BloomFrameState {
  heartDraw: number;
  heartOpacity: number;
  heartScale: number;
  heartBlur: number;
  vineDraw: number;
  enterProgress: number;
  cycleTime: number;
  globalTime: number;
  bloomMain: number;
  pulseRingOpacity: number;
  pulseRingScale: number;
  burstFlash: number;
  scatterFade: number;
  hintOpacity: number;
  containerOpacity: number;
  petals: FloatingPetal[];
  embers: GlowEmber[];
}

const INITIAL_FRAME: BloomFrameState = {
  heartDraw: 0,
  heartOpacity: 0,
  heartScale: 0.94,
  heartBlur: 0,
  vineDraw: 0,
  enterProgress: 0,
  cycleTime: 0,
  globalTime: 0,
  bloomMain: 0,
  pulseRingOpacity: 0,
  pulseRingScale: 0.72,
  burstFlash: 0,
  scatterFade: 1,
  hintOpacity: 0,
  containerOpacity: 1,
  petals: [],
  embers: [],
};

/** Individual curved velvet petal drifting & tumbling in 3D space after tap */
function FallingPetalGlyph({ p }: { p: FloatingPetal }) {
  const alphaIn = clamp01(p.life / 0.12);
  const alphaOut = clamp01((p.maxLife - p.life) / 0.75);
  const opacity = alphaIn * alphaOut * (p.blur > 0.7 ? 0.74 : 0.96);
  if (opacity <= 0.01) return null;

  const flipX = Math.cos(p.tumblePhase + p.life * p.tumbleSpeed);
  const sx = p.scale * (0.26 + 0.74 * Math.abs(flipX));
  const sy = p.scale * (0.86 + 0.14 * Math.sin(p.life * 2.5 + p.swayPhase));
  const gradId =
    p.variant === 0
      ? 'hb2-petal-scarlet'
      : p.variant === 1
      ? 'hb2-petal-ruby'
      : p.variant === 2
      ? 'hb2-petal-coral'
      : p.variant === 3
      ? 'hb2-petal-blush'
      : 'hb2-petal-ivory';

  return (
    <g
      transform={`translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`}
      opacity={opacity.toFixed(2)}
      style={p.blur > 0.25 ? { filter: `blur(${p.blur.toFixed(1)}px)` } : undefined}
    >
      <path
        d="M 0,13 C -11,10 -16,-2 -12,-12 C -8,-18 -3,-16 0,-12 C 3,-16 8,-18 12,-12 C 16,-2 11,10 0,13 Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M -9,-10 C -5,-15 5,-15 9,-10"
        fill="none"
        stroke="#fff0f4"
        strokeWidth="0.82"
        strokeLinecap="round"
        opacity="0.62"
      />
    </g>
  );
}

export function HeartBloomSplash({
  themeStyle = 'gothic',
  splashCustomCss = '',
  onComplete,
}: HeartBloomSplashProps) {
  const palette = PALETTES[themeStyle] || PALETTES.gothic;

  const [phase, setPhase] = useState<BloomPhase>('enter');
  const [frame, setFrame] = useState<BloomFrameState>(INITIAL_FRAME);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const phaseRef = useRef<BloomPhase>('enter');
  const phaseStartRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const petalsRef = useRef<FloatingPetal[]>([]);
  const embersRef = useRef<GlowEmber[]>([]);
  const lastEmberRef = useRef<number>(0);
  const pressBoostRef = useRef<boolean>(false);
  const completedRef = useRef<boolean>(false);
  const onCompleteRef = useRef(onComplete);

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
    if (phaseRef.current === 'scatter' || phaseRef.current === 'done') return;
    if (prefersReducedMotion) {
      finishSplash();
      return;
    }
    try {
      navigator.vibrate?.([16, 28, 22]);
    } catch {
      // Ignore vibration errors silently
    }
    petalsRef.current = spawnClusterPetals();
    phaseRef.current = 'scatter';
    phaseStartRef.current = performance.now();
    setPhase('scatter');
  };

  useEffect(() => {
    if (prefersReducedMotion) {
      setFrame({
        ...INITIAL_FRAME,
        heartDraw: 1,
        heartOpacity: 1,
        heartScale: 1,
        vineDraw: 1,
        enterProgress: 1,
        bloomMain: 0.92,
        hintOpacity: 1,
      });
      return;
    }

    let rafId = 0;
    const now0 = performance.now();
    startTimeRef.current = now0;
    phaseStartRef.current = now0;
    let lastTime = now0;

    const spawnEmber = (originX = VOID_CX, originY = VOID_CY, speed = 1, warm = true) => {
      const a = Math.random() * Math.PI * 2;
      const sp = (14 + Math.random() * 28) * speed;
      embersRef.current.push({
        x: originX + (Math.random() - 0.5) * 32,
        y: originY + (Math.random() - 0.5) * 32,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 18,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.95,
        size: 1.15 + Math.random() * 2.1,
        warm,
      });
      if (embersRef.current.length > 68) {
        embersRef.current.shift();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const globalT = (now - startTimeRef.current) / 1000;
      const phaseT = (now - phaseStartRef.current) / 1000;

      const nextEmbers: GlowEmber[] = [];
      for (const e of embersRef.current) {
        const nl = e.life + dt;
        if (nl < e.maxLife) {
          nextEmbers.push({
            ...e,
            x: e.x + e.vx * dt,
            y: e.y + e.vy * dt,
            vx: e.vx * (1 - dt * 1.1),
            vy: e.vy * (1 - dt * 0.82) - 10 * dt,
            life: nl,
          });
        }
      }
      embersRef.current = nextEmbers;

      const cur = phaseRef.current;

      if (cur === 'enter') {
        // 0.0 -> 1.15s: delicate spun-silk heart draws itself around an empty longing center void
        const heartDraw = easeInOutCubic(clamp01(globalT / 1.18));
        const heartOpacity = clamp01(globalT / 0.55);
        const heartScale = 0.92 + 0.08 * easeOutCubic(clamp01(globalT / 1.35));

        // 0.8 -> 2.1s: vines creep organically out of the empty cavity past the heart rim
        const vineDraw = easeInOutCubic(clamp01((globalT - 0.78) / 1.3));
        // 0.88 -> 2.6s: asymmetrical flower clusters sprout, fill the void & spill over the edge!
        const enterProgress = clamp01((globalT - 0.88) / 1.72);
        const firstBloom = easeInOutCubic(clamp01((globalT - 1.45) / 1.15)) * 0.62;

        if (globalT > 1.2 && now - lastEmberRef.current > 105) {
          lastEmberRef.current = now;
          spawnEmber(VOID_CX, VOID_CY, 0.55, Math.random() > 0.45);
        }

        setFrame({
          ...INITIAL_FRAME,
          heartDraw,
          heartOpacity,
          heartScale,
          vineDraw,
          enterProgress,
          globalTime: globalT,
          bloomMain: firstBloom,
          embers: nextEmbers,
          hintOpacity: clamp01((globalT - 2.05) / 0.65),
        });

        if (globalT >= 2.65) {
          phaseRef.current = 'beat';
          phaseStartRef.current = now;
          setPhase('beat');
        }
      } else if (cur === 'beat') {
        // Continuous 3.8s lub-DUB cardiac breathing-lamp ripple!
        const speedMul = pressBoostRef.current ? 1.55 : 1.0;
        const cycleDur = 3.8;
        const cycleTime = (phaseT * speedMul) / cycleDur;
        const c = cycleTime % 1;

        const bloomMain = clamp01(cardiacBloomWave(cycleTime) + (pressBoostRef.current ? 0.22 : 0));
        const heartScale = cardiacHeartScale(cycleTime) + (pressBoostRef.current ? 0.016 : 0);

        // Soft glowing cardiac ripple ring expanding on each DUB beat
        let pulseRingOpacity = 0;
        let pulseRingScale = 0.75;
        if (c >= 0.42 && c <= 0.94) {
          const rp = (c - 0.42) / 0.52;
          pulseRingScale = 0.78 + easeOutCubic(rp) * 1.95;
          pulseRingOpacity = Math.sin(rp * Math.PI) * (1 - rp * 0.38) * 0.44;
        }

        if (bloomMain > 0.5 && now - lastEmberRef.current > 90) {
          lastEmberRef.current = now;
          const pick = FLOWER_CLUSTERS[Math.floor(Math.random() * 10)];
          spawnEmber(pick.x, pick.y, 0.72, Math.random() > 0.35);
        }

        setFrame({
          ...INITIAL_FRAME,
          heartDraw: 1,
          heartOpacity: 1,
          heartScale,
          vineDraw: 1,
          enterProgress: 1,
          cycleTime,
          globalTime: globalT,
          bloomMain,
          pulseRingOpacity,
          pulseRingScale,
          embers: nextEmbers,
          hintOpacity: 0.74 + Math.sin(globalT * 2.0) * 0.22,
        });
      } else if (cur === 'scatter') {
        // Ecstatic full-bloom burst -> 54 curved petals detach from EVERY cluster and flutter across the screen!
        const dur = 2.8;
        const u = clamp01(phaseT / dur);

        const burstFlash = Math.max(0, Math.sin(clamp01(phaseT / 0.56) * Math.PI) * 0.85);
        const heartScale = 1.04 + easeOutCubic(clamp01(phaseT / 1.45)) * 0.14;
        const heartOpacity =
          phaseT < 0.32 ? 1 : Math.max(0, 1 - easeInOutCubic(clamp01((phaseT - 0.32) / 1.4)));
        const heartBlur = easeInOutCubic(clamp01((phaseT - 0.32) / 1.4)) * 5.8;

        // Flower clusters swell bright and vanish right as the individual petals scatter outward
        const scatterFade =
          phaseT < 0.14 ? 1 : Math.max(0, 1 - easeOutCubic(clamp01((phaseT - 0.14) / 0.56)));

        const rp = clamp01(phaseT / 1.18);
        const pulseRingScale = 0.8 + easeOutCubic(rp) * 2.85;
        const pulseRingOpacity = Math.max(0, (1 - rp) * 0.6);

        const nextPetals: FloatingPetal[] = [];
        for (const p of petalsRef.current) {
          const nl = p.life + dt;
          if (nl < p.maxLife) {
            const drag = Math.exp(-dt * 1.1);
            const sway = Math.cos(nl * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
            nextPetals.push({
              ...p,
              x: p.x + p.vx * dt + sway,
              y: p.y + p.vy * dt,
              vx: p.vx * drag,
              vy: p.vy * drag + 18 * dt,
              rot: p.rot + p.vRot * dt,
              life: nl,
            });
          }
        }
        petalsRef.current = nextPetals;

        if (phaseT < 0.92 && now - lastEmberRef.current > 36) {
          lastEmberRef.current = now;
          const pick = FLOWER_CLUSTERS[Math.floor(Math.random() * FLOWER_CLUSTERS.length)];
          spawnEmber(pick.x, pick.y, 1.35, true);
        }

        const containerOpacity =
          u < 0.72 ? 1 : Math.max(0, 1 - easeInOutCubic((u - 0.72) / 0.28));

        setFrame({
          ...INITIAL_FRAME,
          heartDraw: 1,
          heartOpacity,
          heartScale,
          heartBlur,
          vineDraw: 1,
          enterProgress: 1,
          globalTime: globalT,
          bloomMain: 1,
          pulseRingOpacity,
          pulseRingScale,
          burstFlash,
          scatterFade,
          hintOpacity: 0,
          containerOpacity,
          petals: nextPetals,
          embers: nextEmbers,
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
  }, [prefersReducedMotion]);

  const scopedUserCss = useMemo(() => {
    if (!splashCustomCss.trim()) return '';
    return scopeCustomCssToSplash(splashCustomCss);
  }, [splashCustomCss]);

  const canInteract = phase === 'enter' || phase === 'beat';

  return (
    <div
      id="nocturne_splash_root"
      role="dialog"
      aria-modal="true"
      aria-label="夜游开屏动画 — 丝心繁花"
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
      className="fixed inset-0 z-[100] overflow-hidden select-none flex items-center justify-center"
      style={{
        opacity: frame.containerOpacity,
        background: `radial-gradient(ellipse at 50% 50%, ${palette.bgTop} 0%, ${palette.bgMid} 56%, ${palette.bgBot} 100%)`,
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

      {/* Breathing crimson lantern halo syncing softly behind the spun-silk heart */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
        style={{
          width: 'min(90vw, 560px)',
          height: 'min(90vw, 560px)',
          background: `radial-gradient(circle, ${palette.halo} 0%, rgba(168, 18, 44, 0.2) 44%, transparent 72%)`,
          opacity: 0.14 + frame.bloomMain * 0.72 + frame.burstFlash * 0.5,
          transform: `translate(-50%, -50%) scale(${(0.84 + frame.bloomMain * 0.26 + frame.burstFlash * 0.34).toFixed(3)})`,
          filter: 'blur(36px)',
          willChange: 'transform, opacity',
        }}
      />

      {/* Quiet drifting rose-gold dust specks */}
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
                m.id % 3 === 0 ? '#ff88a6' : m.id % 2 === 0 ? '#f2c8c8' : '#fff2f5',
              opacity: 0.24,
              animationDelay: `${m.delay}s`,
              animationDuration: `${m.duration}s`,
            }}
          />
        ))}
      </div>

      {/* Pure CSS + ultra-fine vector spun-silk heart & overflowing organic flower clusters */}
      <div
        className="relative pointer-events-none overflow-visible"
        style={{
          width: 'min(96vw, 500px)',
          maxHeight: '86dvh',
          aspectRatio: `${VIEW_W} / ${VIEW_H}`,
        }}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Velvet crimson / scarlet / coral / blush-ivory petal gradients */}
            <linearGradient id="hb2-petal-scarlet" x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#ff6884" />
              <stop offset="48%" stopColor="#e01b3f" />
              <stop offset="100%" stopColor="#6a091e" />
            </linearGradient>
            <linearGradient id="hb2-petal-ruby" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="#f25072" />
              <stop offset="52%" stopColor="#b8163a" />
              <stop offset="100%" stopColor="#4c0618" />
            </linearGradient>
            <linearGradient id="hb2-petal-coral" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffb0c0" />
              <stop offset="46%" stopColor="#f03b5f" />
              <stop offset="100%" stopColor="#8e0e2c" />
            </linearGradient>
            <linearGradient id="hb2-petal-blush" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff0f4" />
              <stop offset="46%" stopColor="#ff94b0" />
              <stop offset="100%" stopColor="#b01a3c" />
            </linearGradient>
            <linearGradient id="hb2-petal-ivory" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="54%" stopColor="#ffdbe6" />
              <stop offset="100%" stopColor="#e86284" />
            </linearGradient>

            <radialGradient id="hb2-void-fill" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#050103" stopOpacity="0.92" />
              <stop offset="68%" stopColor="#080205" stopOpacity="0.54" />
              <stop offset="100%" stopColor="#080205" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="hb2-flash-bloom" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff6f8" stopOpacity="0.94" />
              <stop offset="28%" stopColor="#ff7c9b" stopOpacity="0.6" />
              <stop offset="68%" stopColor="#d61a3c" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#d61a3c" stopOpacity="0" />
            </radialGradient>

            <filter id="hb2-silk-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.1" result="sg1" />
              <feGaussianBlur stdDeviation="5.4" result="sg2" />
              <feMerge>
                <feMergeNode in="sg2" />
                <feMergeNode in="sg1" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <filter id="hb2-soft-aura" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="8" />
            </filter>

            <filter id="hb2-stamen-glow" x="-140%" y="-140%" width="380%" height="380%">
              <feGaussianBlur stdDeviation="2.8" result="sb" />
              <feMerge>
                <feMergeNode in="sb" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Living pulsing spun-silk heart + overflowing organic botanical clusters */}
          <g
            transform={`translate(${VOID_CX}, ${VOID_CY}) scale(${frame.heartScale.toFixed(4)}) translate(${-VOID_CX}, ${-VOID_CY})`}
            style={
              frame.heartBlur > 0.2
                ? { filter: `blur(${frame.heartBlur.toFixed(1)}px)` }
                : undefined
            }
          >
            {/* Ethereal soft dark hollow cavity inside the heart chest */}
            <g opacity={frame.heartOpacity}>
              {/* Outer soft glowing halo hugging the romantic heart outline */}
              <path
                d={SILK_HEART_MAIN}
                fill="rgba(22, 4, 10, 0.36)"
                stroke={palette.silkWarm}
                strokeWidth={5.2 + frame.bloomMain * 2.8}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - frame.heartDraw}
                opacity={(0.14 + frame.bloomMain * 0.26).toFixed(2)}
                filter="url(#hb2-soft-aura)"
              />

              {/* Multi-layered hand-spun silk ribbons framing the heart */}
              {SILK_HEART_THREADS.map((t, idx) => (
                <path
                  key={`silk-${idx}`}
                  d={t.d}
                  fill="none"
                  stroke={t.warm ? palette.silkWarm : palette.silkLight}
                  strokeWidth={t.w}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="1"
                  strokeDashoffset={Math.max(0, 1 - frame.heartDraw * (1 + idx * 0.04))}
                  opacity={(t.op * (0.72 + frame.bloomMain * 0.42)).toFixed(2)}
                />
              ))}

              {/* Main luminous calligraphy heart contour */}
              <path
                d={SILK_HEART_MAIN}
                fill="none"
                stroke={palette.silkLight}
                strokeWidth="1.95"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - frame.heartDraw}
                filter="url(#hb2-silk-glow)"
                opacity={0.82 + frame.bloomMain * 0.18}
              />

              {/* Hollow void shadow emphasizing the missing space inside before flowers fill it */}
              <circle cx={VOID_CX} cy={VOID_CY} r="66" fill="url(#hb2-void-fill)" />
            </g>

            {/* Graceful silk vines & shoots creeping out of the hollow cavity past the heart rim */}
            {frame.vineDraw > 0.01 && (
              <g opacity={frame.scatterFade}>
                {ORGANIC_VINES.map((v, idx) => {
                  const localDraw = clamp01((frame.vineDraw - v.delay) / (1 - v.delay));
                  if (localDraw <= 0.01) return null;
                  return (
                    <path
                      key={`vine-${idx}`}
                      d={v.d}
                      fill="none"
                      stroke={palette.vine}
                      strokeWidth={v.width}
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray="1"
                      strokeDashoffset={1 - localDraw}
                      opacity={(v.opacity * (0.64 + frame.bloomMain * 0.44)).toFixed(2)}
                    />
                  );
                })}
              </g>
            )}

            {/* Wild asymmetrical flower clusters blooming in a staggered cardiac ripple! */}
            {FLOWER_CLUSTERS.map((spec) => {
              const grow =
                phase === 'enter'
                  ? clamp01((frame.enterProgress - spec.enterOrder * 0.65) / 0.36)
                  : 1;
              const localBloom =
                phase === 'beat'
                  ? clamp01(
                      cardiacBloomWave(frame.cycleTime - spec.phaseLag) +
                        (pressBoostRef.current ? 0.2 : 0)
                    )
                  : frame.bloomMain;
              return (
                <BlossomCluster
                  key={spec.id}
                  spec={spec}
                  bloom={localBloom}
                  grow={grow}
                  scatterFade={frame.scatterFade}
                  timeSec={frame.globalTime}
                />
              );
            })}
          </g>

          {/* Expanding translucent ruby cardiac pulse ring */}
          {frame.pulseRingOpacity > 0.01 && (
            <circle
              cx={VOID_CX}
              cy={VOID_CY}
              r={82 * frame.pulseRingScale}
              fill="none"
              stroke="#ff6886"
              strokeWidth="1.25"
              opacity={frame.pulseRingOpacity}
            />
          )}

          {/* Burst flash right as flower clusters shatter into drifting petals */}
          {frame.burstFlash > 0.01 && (
            <circle
              cx={VOID_CX}
              cy={VOID_CY}
              r={108 + frame.burstFlash * 116}
              fill="url(#hb2-flash-bloom)"
              opacity={frame.burstFlash * 0.78}
            />
          )}

          {/* Exhaling luminous rose-gold & crimson embers */}
          {frame.embers.length > 0 && (
            <g filter="url(#hb2-stamen-glow)">
              {frame.embers.map((e, idx) => {
                const a = Math.max(0, 1 - e.life / e.maxLife);
                return (
                  <g key={idx} opacity={(a * 0.92).toFixed(2)}>
                    <circle
                      cx={e.x.toFixed(1)}
                      cy={e.y.toFixed(1)}
                      r={(e.size * 2.2 * a).toFixed(2)}
                      fill={e.warm ? '#ff7c98' : '#ffd2e2'}
                      opacity="0.34"
                    />
                    <circle
                      cx={e.x.toFixed(1)}
                      cy={e.y.toFixed(1)}
                      r={(e.size * 0.76 * a).toFixed(2)}
                      fill="#fff8fa"
                      opacity="0.96"
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* 54 swirling curved velvet petals erupting from every flower cluster on tap */}
          {frame.petals.map((p) => (
            <FallingPetalGlyph key={p.id} p={p} />
          ))}
        </svg>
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
          轻触以散作满天飞花
        </p>
      </div>
    </div>
  );
}
