import type { ThemeStyle } from '../types/nocturne';
import {
  BRAND_ICON_URL,
  CHINESE_BRAND_ICON_URL,
  CYBER_BRAND_ICON_URL,
} from './BrandEmblem';

interface WaxEmblemSealProps {
  size?: number;
  className?: string;
  variant?: ThemeStyle;
}

/**
 * 落款印章
 * - 西方哥特：红色火漆圆章（中央压印流泪烛焰瞳徽章）
 * - 中式古风：朱砂篆刻方印（中央反白压印柔美水墨烛火）
 * - 赛博科技：深蓝紫发光像素身份章（中央方正像素烛火）
 */
export function WaxEmblemSeal({
  size = 68,
  className = '',
  variant = 'gothic',
}: WaxEmblemSealProps) {
  if (variant === 'cyber') {
    const iconSize = Math.round(size * 0.72);
    return (
      <div
        className={`nocturne-wax-seal relative inline-flex items-center justify-center select-none pointer-events-none ${className}`}
        style={{
          width: size,
          height: size,
          borderRadius: '4px',
          background: 'linear-gradient(145deg, rgba(25, 29, 72, 0.92) 0%, rgba(13, 15, 42, 0.96) 100%)',
          border: '1.5px solid rgba(115, 194, 251, 0.68)',
          boxShadow:
            '0 0 22px rgba(139, 124, 246, 0.45), inset 0 0 14px rgba(115, 194, 251, 0.22)',
        }}
        aria-label="赛博像素认证章"
      >
        {/* 四角直角瞄准线 */}
        <span className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-[#73c2fb]" />
        <span className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-[#73c2fb]" />
        <span className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-[#8b7cf6]" />
        <span className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-[#8b7cf6]" />

        <img
          src={CYBER_BRAND_ICON_URL}
          alt="像素烛火印记"
          width={iconSize}
          height={iconSize}
          className="object-contain select-none pixelated mix-blend-screen"
          style={{ width: iconSize, height: iconSize }}
          draggable={false}
        />
      </div>
    );
  }

  if (variant === 'chinese') {
    const iconSize = Math.round(size * 0.72);
    return (
      <div
        className={`nocturne-wax-seal relative inline-flex items-center justify-center select-none pointer-events-none ${className}`}
        style={{
          width: size,
          height: size,
          borderRadius: '6px 8px 7px 5px',
          background:
            'linear-gradient(145deg, #c63b2f 0%, #a5281f 52%, #7f1c16 100%)',
          boxShadow:
            '0 6px 16px -4px rgba(42, 12, 8, 0.55), inset 0 1px 2px rgba(255, 224, 210, 0.35), inset 0 -2px 4px rgba(68, 12, 8, 0.45)',
          border: '2px solid rgba(255, 232, 220, 0.25)',
        }}
        aria-label="朱砂方印"
      >
        <div
          className="absolute inset-[4px]"
          style={{
            borderRadius: '3px',
            border: '1px solid rgba(255, 236, 224, 0.55)',
          }}
        />
        <img
          src={CHINESE_BRAND_ICON_URL}
          alt="朱砂烛火印纹"
          width={iconSize}
          height={iconSize}
          className="object-contain select-none"
          style={{
            width: iconSize,
            height: iconSize,
            filter: 'invert(1) grayscale(1) contrast(1.4) brightness(1.08)',
            mixBlendMode: 'screen',
            opacity: 0.92,
          }}
          draggable={false}
        />
      </div>
    );
  }

  const innerSize = Math.round(size * 0.72);
  const iconSize = Math.round(size * 0.56);

  return (
    <div
      className={`nocturne-wax-seal relative inline-flex items-center justify-center select-none pointer-events-none ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: '49% 51% 48% 52% / 51% 48% 52% 49%',
        background:
          'radial-gradient(circle at 32% 28%, #c9384e 0%, #971e31 36%, #6a1220 74%, #3d0811 100%)',
        boxShadow:
          '0 10px 22px -6px rgba(24, 4, 8, 0.78), 0 3px 6px rgba(0, 0, 0, 0.45), inset 0 2px 4px rgba(255, 198, 180, 0.3), inset 0 -4px 8px rgba(32, 4, 10, 0.65)',
      }}
      aria-label="夜游红色火漆印章"
    >
      <div
        className="absolute inset-[3px]"
        style={{
          borderRadius: '51% 49% 52% 48% / 48% 52% 49% 51%',
          border: '1px solid rgba(255, 204, 186, 0.16)',
        }}
      />
      <div
        className="relative flex items-center justify-center rounded-full overflow-hidden"
        style={{
          width: innerSize,
          height: innerSize,
          background:
            'radial-gradient(circle at 42% 38%, #731424 0%, #560d19 65%, #3d0811 100%)',
          border: '1.5px solid rgba(244, 214, 182, 0.24)',
          boxShadow:
            'inset 0 2px 5px rgba(18, 2, 6, 0.72), inset 0 -1px 2px rgba(255, 200, 175, 0.18)',
        }}
      >
        <img
          src={BRAND_ICON_URL}
          alt="火漆烛焰徽章"
          width={iconSize}
          height={iconSize}
          className="object-contain select-none mix-blend-screen"
          style={{
            width: iconSize,
            height: iconSize,
            filter:
              'sepia(0.28) saturate(0.75) brightness(1.06) drop-shadow(0 1px 1px rgba(28, 3, 7, 0.85))',
            opacity: 0.92,
          }}
          draggable={false}
        />
      </div>
    </div>
  );
}
