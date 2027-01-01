import type { CSSProperties } from 'react';

export type ParticleFlowerSpecies = 'peony' | 'windmill' | 'bud';

interface ParticleFlowerProps {
  id?: string;
  species: ParticleFlowerSpecies;
  /** Staggered breathing delay in seconds driving the climbing wave */
  delaySec: number;
  /** When true, renders compact static crisp form for the 56x56 switcher thumbnail */
  mini?: boolean;
  /** Slight hue/color variation across blossoms so the climbing wall feels organic */
  tint?: 'crimson' | 'blush' | 'coral' | 'plum';
}

interface RadialPetalSpec {
  id: string;
  outerPath: string;
  midPath: string;
  veinPath: string;
  /** Front-facing radial angle (deg) around center (50, 50) when blooming open */
  openAng: number;
  /** Slight spiral twist angle (deg) when closed so petals fold into a crisp swirling rosebud */
  closedAng: number;
  openSx: number;
  openSy: number;
  /** Negative nudges outward radially on bloom */
  openTy: number;
  closedSx: number;
  closedSy: number;
  /** Positive nudges inward radially toward center on close */
  closedTy: number;
  layer: 'back' | 'mid' | 'front';
  dashGap: string;
  dotWidth: number;
}

const TINT_COLORS: Record<
  NonNullable<ParticleFlowerProps['tint']>,
  {
    rimOpen: string;
    rimClosed: string;
    vein: string;
    bodyFill: string;
    core: string;
    glow: string;
  }
> = {
  crimson: {
    rimOpen: '#ffe4ea',
    rimClosed: '#d87a92',
    vein: '#ff6e90',
    bodyFill: 'rgba(220, 48, 88, 0.22)',
    core: '#fff4d2',
    glow: 'rgba(255, 110, 146, 0.56)',
  },
  blush: {
    rimOpen: '#fff5f8',
    rimClosed: '#cfa0b4',
    vein: '#ff9cb8',
    bodyFill: 'rgba(236, 118, 154, 0.2)',
    core: '#fff6d8',
    glow: 'rgba(255, 178, 200, 0.54)',
  },
  coral: {
    rimOpen: '#fff1e8',
    rimClosed: '#d68882',
    vein: '#ff8a7a',
    bodyFill: 'rgba(232, 88, 76, 0.2)',
    core: '#fff3c4',
    glow: 'rgba(255, 142, 118, 0.54)',
  },
  plum: {
    rimOpen: '#fadcef',
    rimClosed: '#b06488',
    vein: '#dc6ca0',
    bodyFill: 'rgba(160, 48, 98, 0.24)',
    core: '#ffecc8',
    glow: 'rgba(220, 108, 160, 0.5)',
  },
};

// All petals are centered at (50, 50) pointing straight UP so radial rotation forms a true front-facing blossom

// Lush scalloped peony outer petal (front view)
const PEONY_OUTER_PATH =
  'M 50 50 C 33 43, 25 26, 33 15 C 39 8, 45 12, 50 7 C 55 12, 61 8, 67 15 C 75 26, 67 43, 50 50 Z';
const PEONY_OUTER_MID =
  'M 50 47 C 37 40, 32 27, 38 19 C 43 14, 46 16, 50 13 C 54 16, 57 14, 62 19 C 68 27, 63 40, 50 47 Z';
const PEONY_OUTER_VEIN = 'M 50 46 C 49 32, 50 22, 50 13';

// Layered cupped peony inner petal (front view)
const PEONY_INNER_PATH =
  'M 50 50 C 37 43, 32 29, 39 20 C 44 15, 47 17, 50 14 C 53 17, 56 15, 61 20 C 68 29, 63 43, 50 50 Z';
const PEONY_INNER_MID =
  'M 50 46 C 41 40, 38 30, 43 24 C 46 20, 48 21, 50 19 C 52 21, 54 20, 57 24 C 62 30, 59 40, 50 46 Z';
const PEONY_INNER_VEIN = 'M 50 46 C 50 35, 50 26, 50 20';

// Iconic swirled pinwheel petal for Windmill Jasmine / Trumpet Vine (风车茉莉 / 凌霄花, front view)
const WINDMILL_PATH =
  'M 50 50 C 40 44, 34 29, 41 15 C 46 7, 56 6, 63 13 C 67 18, 63 32, 56 44 C 54 47, 52 49, 50 50 Z';
const WINDMILL_MID =
  'M 50 46 C 43 41, 40 30, 45 20 C 48 14, 54 13, 58 18 C 60 22, 58 32, 53 41 Z';
const WINDMILL_VEIN = 'M 50 47 C 48 35, 50 24, 55 14';

// Crisp pointed lotus/camellia petal for closed/semi-open bud (正面花苞)
const BUD_PATH =
  'M 50 50 C 37 42, 34 27, 42 16 C 46 10, 49 8, 50 6 C 51 8, 54 10, 58 16 C 66 27, 63 42, 50 50 Z';
const BUD_MID =
  'M 50 46 C 41 39, 39 29, 45 21 C 47 17, 49 16, 50 14 C 51 16, 53 17, 55 21 C 61 29, 59 39, 50 46 Z';
const BUD_VEIN = 'M 50 46 C 50 34, 50 24, 50 15';

// Delicate jade-green calyx sepal tip peeking between petals behind the front-facing blossom
const SEPAL_TIP_PATH =
  'M 50 50 C 46 42, 46 28, 50 18 C 54 28, 54 42, 50 50 Z';

function makePeonyPetals(): RadialPetalSpec[] {
  const list: RadialPetalSpec[] = [];
  // 6 broad outer scalloped petals radiating evenly 360°
  for (let i = 0; i < 6; i++) {
    const ang = i * 60;
    list.push({
      id: `po-${i}`,
      outerPath: PEONY_OUTER_PATH,
      midPath: PEONY_OUTER_MID,
      veinPath: PEONY_OUTER_VEIN,
      openAng: ang,
      closedAng: ang + 20, // graceful clockwise swirl when closed into rosebud
      openSx: 1.0,
      openSy: 1.02,
      openTy: -3,
      closedSx: 0.72,
      closedSy: 0.62,
      closedTy: 2,
      layer: 'back',
      dashGap: '0.1 3.3',
      dotWidth: 2.1,
    });
  }
  // 5 layered inner cupped petals offset between outer petals
  for (let i = 0; i < 5; i++) {
    const ang = i * 72 + 30;
    list.push({
      id: `pi-${i}`,
      outerPath: PEONY_INNER_PATH,
      midPath: PEONY_INNER_MID,
      veinPath: PEONY_INNER_VEIN,
      openAng: ang,
      closedAng: ang - 18, // counter-swirl inner heart keeps crisp spiral rosebud form
      openSx: 0.96,
      openSy: 0.98,
      openTy: -2,
      closedSx: 0.66,
      closedSy: 0.56,
      closedTy: 1,
      layer: 'front',
      dashGap: '0.1 3.0',
      dotWidth: 2.0,
    });
  }
  return list;
}

function makeWindmillPetals(): RadialPetalSpec[] {
  const list: RadialPetalSpec[] = [];
  for (let i = 0; i < 5; i++) {
    const ang = i * 72;
    list.push({
      id: `wm-${i}`,
      outerPath: WINDMILL_PATH,
      midPath: WINDMILL_MID,
      veinPath: WINDMILL_VEIN,
      openAng: ang,
      closedAng: ang + 24, // folds into crisp twisted jasmine pinwheel bud
      openSx: 0.98,
      openSy: 1.02,
      openTy: -3,
      closedSx: 0.64,
      closedSy: 0.62,
      closedTy: 2,
      layer: i % 2 === 0 ? 'mid' : 'front',
      dashGap: '0.1 3.2',
      dotWidth: 2.15,
    });
  }
  return list;
}

function makeBudPetals(): RadialPetalSpec[] {
  const list: RadialPetalSpec[] = [];
  for (let i = 0; i < 5; i++) {
    const ang = i * 72;
    list.push({
      id: `bd-${i}`,
      outerPath: BUD_PATH,
      midPath: BUD_MID,
      veinPath: BUD_VEIN,
      openAng: ang,
      closedAng: ang + 14,
      openSx: 0.9,
      openSy: 0.94,
      openTy: -1.5,
      closedSx: 0.72,
      closedSy: 0.68,
      closedTy: 1.5,
      layer: i % 2 === 0 ? 'mid' : 'front',
      dashGap: '0.1 3.2',
      dotWidth: 2.25,
    });
  }
  return list;
}

const PEONY_PETALS = makePeonyPetals();
const WINDMILL_PETALS = makeWindmillPetals();
const BUD_PETALS = makeBudPetals();

// Radial golden glowing stamen crown visible face-on at center (50, 50)
function makeStamens(count: number, radius: number) {
  return Array.from({ length: count }, (_, i) => {
    const theta = (i / count) * Math.PI * 2 - Math.PI / 2;
    return {
      id: `st-${i}`,
      x2: Math.round((50 + Math.cos(theta) * radius) * 10) / 10,
      y2: Math.round((50 + Math.sin(theta) * radius) * 10) / 10,
      r: i % 2 === 0 ? 1.8 : 1.45,
    };
  });
}

const PEONY_STAMENS = makeStamens(8, 12.5);
const WINDMILL_STAMENS = makeStamens(5, 10.5);
const BUD_STAMENS = makeStamens(5, 7.5);

export function ParticleFlower({
  species,
  delaySec,
  mini = false,
  tint = 'crimson',
}: ParticleFlowerProps) {
  const palette = TINT_COLORS[tint];
  const petals =
    species === 'peony'
      ? PEONY_PETALS
      : species === 'windmill'
      ? WINDMILL_PETALS
      : BUD_PETALS;
  const stamens =
    species === 'peony'
      ? PEONY_STAMENS
      : species === 'windmill'
      ? WINDMILL_STAMENS
      : BUD_STAMENS;
  const sepalCount = species === 'peony' ? 6 : 5;
  const sepalOffset = species === 'peony' ? 30 : 36;
  const dotBoost = mini ? 1.55 : 1;

  return (
    <span className="relative block w-full h-full overflow-visible">
      {/* Subtle radial jade-green calyx sepal tips peeking around the back of the front-facing blossom */}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
        aria-hidden="true"
      >
        {Array.from({ length: sepalCount }, (_, i) => {
          const ang = i * (360 / sepalCount) + sepalOffset;
          return (
            <path
              key={`sep-${i}`}
              d={SEPAL_TIP_PATH}
              transform={`rotate(${ang} 50 50)`}
              fill="rgba(82, 174, 122, 0.16)"
              stroke="#9beec0"
              strokeWidth={1.3 * dotBoost}
              strokeLinecap="round"
              strokeDasharray="0.1 4.2"
              opacity={mini ? 0.55 : 0.68}
            />
          );
        })}
      </svg>

      {/* Individually sculpted front-facing petals pivoting around true center (50%, 50%) */}
      {petals.map((p) => {
        const layerOpacity = p.layer === 'back' ? 0.8 : p.layer === 'mid' ? 0.9 : 1;
        const style = {
          transformOrigin: '50% 50%',
          ['--pf-open-rot' as string]: `${p.openAng}deg`,
          ['--pf-open-sx' as string]: `${p.openSx}`,
          ['--pf-open-sy' as string]: `${p.openSy}`,
          ['--pf-open-ty' as string]: `${p.openTy}%`,
          ['--pf-closed-rot' as string]: `${p.closedAng}deg`,
          ['--pf-closed-sx' as string]: `${p.closedSx}`,
          ['--pf-closed-sy' as string]: `${p.closedSy}`,
          ['--pf-closed-ty' as string]: `${p.closedTy}%`,
          ['--pf-rim-open' as string]: palette.rimOpen,
          ['--pf-rim-closed' as string]: palette.rimClosed,
          ['--pf-glow' as string]: palette.glow,
          ['--pf-layer-op' as string]: `${layerOpacity}`,
          ['--hb-delay' as string]: `${delaySec.toFixed(2)}s`,
        } as CSSProperties;

        return (
          <svg
            key={p.id}
            viewBox="0 0 100 100"
            aria-hidden="true"
            className={`absolute inset-0 w-full h-full overflow-visible pointer-events-none ${
              mini ? 'pf-petal-mini' : 'pf-petal-breathe'
            }`}
            style={style}
          >
            {/* Whisper-light translucent petal body so layered front-facing petals remain crisp & distinct */}
            <path
              d={p.outerPath}
              fill={palette.bodyFill}
              stroke={palette.vein}
              strokeWidth={mini ? 0.85 : 0.45}
              strokeOpacity={mini ? 0.5 : 0.34}
            />
            {/* Crisp outer contour reconstructed from luminous round light-particle beads */}
            <path
              d={p.outerPath}
              fill="none"
              stroke={palette.rimOpen}
              strokeWidth={p.dotWidth * dotBoost}
              strokeLinecap="round"
              strokeDasharray={p.dashGap}
              className={mini ? undefined : 'pf-petal-rim'}
            />
            {/* Inner concentric stipple contour highlighting sculpted petal curvature */}
            {!mini && (
              <path
                d={p.midPath}
                fill="none"
                stroke={palette.vein}
                strokeWidth={1.28}
                strokeLinecap="round"
                strokeDasharray="0.1 4.6"
                opacity="0.82"
              />
            )}
            {/* Luminous particle midrib */}
            <path
              d={p.veinPath}
              fill="none"
              stroke={palette.rimOpen}
              strokeWidth={mini ? 1.4 : 1.15}
              strokeLinecap="round"
              strokeDasharray="0.1 4.0"
              opacity={mini ? 0.7 : 0.66}
            />
          </svg>
        );
      })}

      {/* Radiant front-facing pistil & golden stamen ring centered at (50, 50) */}
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className={`absolute inset-0 w-full h-full overflow-visible pointer-events-none ${
          mini ? '' : 'pf-stamen-pulse'
        }`}
        style={
          {
            transformOrigin: '50% 50%',
            ['--hb-delay' as string]: `${delaySec.toFixed(2)}s`,
          } as CSSProperties
        }
      >
        {stamens.map((st) => (
          <g key={st.id}>
            <line
              x1="50"
              y1="50"
              x2={st.x2}
              y2={st.y2}
              stroke={palette.core}
              strokeWidth={mini ? 1.0 : 0.85}
              strokeLinecap="round"
              strokeDasharray="0.1 3.2"
              opacity="0.72"
            />
            <circle cx={st.x2} cy={st.y2} r={st.r * (mini ? 1.35 : 1)} fill={palette.core} />
          </g>
        ))}
        {/* Luminous center pearl */}
        <circle cx="50" cy="50" r={mini ? 3.8 : 2.8} fill="#fffaf0" opacity="0.96" />
        <circle cx="50" cy="50" r={mini ? 6.2 : 5.4} fill={palette.core} opacity="0.28" />
      </svg>
    </span>
  );
}
