import { useEffect, useState } from 'react';
import type { ThemeStyle } from '../types/nocturne';

interface BrandEmblemProps {
  size?: number;
  className?: string;
  /** 是否使用衬底（暗曜石/宣白/深蓝）保持高对比度 */
  framed?: boolean;
  /** 显式指定风格；未传时自动跟随全局 html class */
  variant?: ThemeStyle;
}

export const BRAND_ICON_URL = '/assets/aistudio/_______3d50a9b6.png';
export const CHINESE_BRAND_ICON_URL = '/src/assets/images/emblem_chinese_candle_1798037277855.jpg';
export const CYBER_BRAND_ICON_URL = '/src/assets/images/emblem_cyber_pixel_candle_1798110827282.jpg';

function readGlobalThemeStyle(): ThemeStyle {
  if (typeof document === 'undefined') return 'gothic';
  const cl = document.documentElement.classList;
  if (cl.contains('style-cyber')) return 'cyber';
  if (cl.contains('style-chinese')) return 'chinese';
  return 'gothic';
}

function useGlobalThemeStyle(): ThemeStyle {
  const [style, setStyle] = useState<ThemeStyle>(readGlobalThemeStyle);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setStyle(readGlobalThemeStyle());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  return style;
}

/**
 * 夜游 NOCTURNE 品牌图标
 * - 西方哥特风：流泪烛焰瞳徽章
 * - 中式古风：柔美墨绿水墨毛笔烛火图标
 * - 赛博科技风：方正像素发光烛火图标
 */
export function BrandEmblem({
  size = 32,
  className = '',
  framed = true,
  variant,
}: BrandEmblemProps) {
  const globalStyle = useGlobalThemeStyle();
  const activeVariant = variant || globalStyle;

  if (activeVariant === 'cyber') {
    if (!framed) {
      return (
        <img
          src={CYBER_BRAND_ICON_URL}
          alt="夜游像素烛火徽章"
          width={size}
          height={size}
          className={`object-contain select-none shrink-0 pixelated mix-blend-screen ${className}`}
          style={{ width: size, height: size }}
          draggable={false}
        />
      );
    }

    return (
      <span
        className={`inline-flex items-center justify-center rounded-[4px] overflow-hidden shrink-0 select-none ${className}`}
        style={{
          width: size,
          height: size,
          backgroundColor: '#070918',
          border: '1px solid rgba(139, 124, 246, 0.42)',
          boxShadow: 'inset 0 0 10px rgba(115, 194, 251, 0.14)',
        }}
      >
        <img
          src={CYBER_BRAND_ICON_URL}
          alt="夜游像素烛火徽章"
          className="w-full h-full object-contain pixelated scale-[1.22]"
          draggable={false}
        />
      </span>
    );
  }

  if (activeVariant === 'chinese') {
    if (!framed) {
      return (
        <img
          src={CHINESE_BRAND_ICON_URL}
          alt="夜游水墨烛火徽章"
          width={size}
          height={size}
          className={`object-contain select-none shrink-0 mix-blend-multiply ${className}`}
          style={{ width: size, height: size }}
          draggable={false}
        />
      );
    }

    return (
      <span
        className={`inline-flex items-center justify-center rounded-lg overflow-hidden shrink-0 select-none ${className}`}
        style={{
          width: size,
          height: size,
          backgroundColor: '#f8faf6',
          border: '1px solid rgba(29, 78, 63, 0.24)',
        }}
      >
        <img
          src={CHINESE_BRAND_ICON_URL}
          alt="夜游水墨烛火徽章"
          className="w-full h-full object-contain scale-[1.12] mix-blend-multiply"
          draggable={false}
        />
      </span>
    );
  }

  if (!framed) {
    return (
      <img
        src={BRAND_ICON_URL}
        alt="夜游 NOCTURNE 徽章"
        width={size}
        height={size}
        className={`object-contain select-none shrink-0 mix-blend-screen ${className}`}
        style={{ width: size, height: size }}
        draggable={false}
      />
    );
  }

  return (
    <span
      className={`nocturne-brand-emblem inline-flex items-center justify-center rounded-lg overflow-hidden shrink-0 select-none ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: '#050404',
        border: '1px solid rgba(201, 162, 107, 0.28)',
      }}
    >
      <img
        src={BRAND_ICON_URL}
        alt="夜游 NOCTURNE 徽章"
        className="nocturne-brand-emblem-img w-full h-full object-cover scale-[1.18]"
        draggable={false}
      />
    </span>
  );
}
