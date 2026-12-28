import type {
  MusicFloatPreset,
  MusicFloatTheme,
  MusicPlayerState,
  MusicTrack,
  ThemeMode,
  ThemeStyle,
} from '../types/nocturne';

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.opus'] as const;
export const ALLOWED_AUDIO_ACCEPT =
  '.mp3,.wav,.ogg,.opus,audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/ogg,audio/opus';

const MUSIC_IDB_NAME = 'nocturne_music_blobs_v1';
const MUSIC_IDB_VERSION = 1;
const MUSIC_STORE = 'audio_blobs';

function openMusicDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持本地音频存储'));
      return;
    }
    const req = indexedDB.open(MUSIC_IDB_NAME, MUSIC_IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MUSIC_STORE)) {
        db.createObjectStore(MUSIC_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('打开本地音频库失败'));
  });
}

export async function saveAudioBlob(trackId: string, blob: Blob): Promise<boolean> {
  try {
    const db = await openMusicDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(MUSIC_STORE, 'readwrite');
      const store = tx.objectStore(MUSIC_STORE);
      const req = store.put(blob, trackId);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error ?? new Error('写入本地音频失败'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return false;
  }
}

export async function getAudioBlob(trackId: string): Promise<Blob | null> {
  try {
    const db = await openMusicDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(MUSIC_STORE, 'readonly');
      const store = tx.objectStore(MUSIC_STORE);
      const req = store.get(trackId);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => reject(req.error ?? new Error('读取本地音频失败'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function deleteAudioBlob(trackId: string): Promise<void> {
  try {
    const db = await openMusicDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(MUSIC_STORE, 'readwrite');
      const store = tx.objectStore(MUSIC_STORE);
      store.delete(trackId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // 忽略删除异常
  }
}

export function validateAudioFile(file: File): { ok: true } | { ok: false; error: string } {
  const lower = file.name.toLowerCase();
  const hasValidExt = ALLOWED_AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!hasValidExt) {
    return {
      ok: false,
      error: '仅支持 .mp3、.wav、.ogg、.opus 格式的音频文件。',
    };
  }
  if (file.size <= 0) {
    return { ok: false, error: '所选音频文件为空，请重新选择。' };
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return {
      ok: false,
      error: `音频文件不能超过 10 MB（当前约 ${formatAudioFileSize(file.size)}）。`,
    };
  }
  return { ok: true };
}

export function validateAudioUrl(
  raw: string
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: '请输入有效的音乐直链（http:// 或 https://）。' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: '仅支持 http:// 或 https:// 开头的音乐链接。' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: '音乐链接格式不正确，请检查是否包含完整地址。' };
  }
}

export function validateOptionalImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function stripAudioExtension(filename: string): string {
  return filename.replace(/\.(mp3|wav|ogg|opus)$/i, '').trim() || '未命名曲目';
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatAudioFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function createDefaultMusicFloatTheme(): MusicFloatTheme {
  return {
    preset: 'glass',
    accentColor: '',
    opacity: 0.9,
    blurPx: 14,
    radiusPx: 20,
    scale: 1,
    spinCover: true,
    showProgressBar: true,
    showTitle: true,
    customCss: '',
  };
}

export function createDefaultMusicPlayerState(): MusicPlayerState {
  return {
    tracks: [],
    activeTrackId: '',
    volume: 0.78,
    loopMode: 'all',
    floatEnabled: false,
    floatMinimized: false,
    floatPos: null,
    floatTheme: createDefaultMusicFloatTheme(),
  };
}

export const MUSIC_FLOAT_PRESETS: Array<{
  id: MusicFloatPreset;
  label: string;
  desc: string;
}> = [
  { id: 'glass', label: '磨砂琉璃', desc: '通透毛玻璃' },
  { id: 'vinyl', label: '黑胶唱片', desc: '暗金胶片质感' },
  { id: 'pill', label: '极简胶囊', desc: '轻巧圆润条' },
  { id: 'parchment', label: '复古羊皮', desc: '暖纸烫金书签' },
  { id: 'cyber', label: '赛博霓虹', desc: '冰蓝星紫光边' },
];

export const MUSIC_ACCENT_SWATCHES = [
  { label: '跟随主题', value: '' },
  { label: '古金', value: '#c9a26b' },
  { label: '绯粉', value: '#e07a96' },
  { label: '雾紫', value: '#a58bf6' },
  { label: '海青', value: '#5ec2dc' },
  { label: '竹青', value: '#6eb59b' },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(20, 12, 16, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getMusicFloatPalette(
  theme: MusicFloatTheme,
  appTheme: ThemeMode,
  _themeStyle?: ThemeStyle
): {
  background: string;
  borderColor: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentFg: string;
  boxShadow: string;
  radiusPx: number;
} {
  const op = Math.min(1, Math.max(0.45, theme.opacity));
  const customAccent = theme.accentColor && /^#[0-9a-fA-F]{6}$/.test(theme.accentColor)
    ? theme.accentColor
    : '';

  switch (theme.preset) {
    case 'vinyl': {
      const accent = customAccent || '#d7b06e';
      return {
        background: `linear-gradient(135deg, ${hexToRgba('#141114', op)} 0%, ${hexToRgba('#221b18', Math.min(1, op + 0.04))} 100%)`,
        borderColor: hexToRgba(accent, 0.45),
        textPrimary: '#f6ede0',
        textMuted: '#b8a692',
        accent,
        accentFg: '#161110',
        boxShadow: `0 16px 38px -14px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,235,200,0.16)`,
        radiusPx: theme.radiusPx,
      };
    }
    case 'parchment': {
      const accent = customAccent || '#8b2f3f';
      return {
        background: `linear-gradient(150deg, ${hexToRgba('#f9f1e4', op)} 0%, ${hexToRgba('#eddcc2', op)} 100%)`,
        borderColor: hexToRgba('#9a6e3b', 0.48),
        textPrimary: '#2f161b',
        textMuted: '#6f4c49',
        accent,
        accentFg: '#fbf5ea',
        boxShadow: `0 16px 34px -16px rgba(58, 30, 24, 0.34), inset 0 1.5px 0 rgba(255,255,255,0.72)`,
        radiusPx: theme.radiusPx,
      };
    }
    case 'cyber': {
      const accent = customAccent || '#73c2fb';
      return {
        background: `linear-gradient(135deg, ${hexToRgba('#0c1029', op)} 0%, ${hexToRgba('#1a163d', Math.min(1, op + 0.03))} 100%)`,
        borderColor: hexToRgba('#8b7cf6', 0.6),
        textPrimary: '#eef2ff',
        textMuted: '#9eaad6',
        accent,
        accentFg: '#080c21',
        boxShadow: `0 0 24px rgba(115, 194, 251, 0.22), 0 14px 36px -14px rgba(6, 4, 24, 0.78), inset 0 1px 0 rgba(165, 205, 255, 0.24)`,
        radiusPx: theme.radiusPx,
      };
    }
    case 'pill': {
      const isDark = appTheme === 'dark';
      const base = isDark ? '#1a1216' : '#fbf6ee';
      const accent = customAccent || (isDark ? '#dfb982' : '#7b2432');
      return {
        background: hexToRgba(base, op),
        borderColor: hexToRgba(accent, 0.38),
        textPrimary: isDark ? '#f4ebe1' : '#2a1218',
        textMuted: isDark ? '#b49e8d' : '#6c4d52',
        accent,
        accentFg: isDark ? '#1b0f13' : '#faf3e9',
        boxShadow: isDark
          ? '0 12px 30px -12px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.12)'
          : '0 12px 28px -14px rgba(42,18,24,0.22), inset 0 1px 0 rgba(255,255,255,0.86)',
        radiusPx: 999,
      };
    }
    case 'glass':
    default: {
      const isDark = appTheme === 'dark';
      const base = isDark ? '#1d1016' : '#f8f0e4';
      const accent = customAccent || (isDark ? '#c9a26b' : '#7b2432');
      return {
        background: hexToRgba(base, op),
        borderColor: hexToRgba(accent, isDark ? 0.36 : 0.28),
        textPrimary: 'var(--fg-primary)',
        textMuted: 'var(--fg-muted)',
        accent: customAccent || 'var(--accent)',
        accentFg: customAccent ? '#140c10' : 'var(--accent-fg)',
        boxShadow: isDark
          ? '0 18px 40px -16px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,255,255,0.16)'
          : '0 16px 34px -16px rgba(42,18,24,0.2), inset 0 1px 0 rgba(255,255,255,0.84)',
        radiusPx: theme.radiusPx,
      };
    }
  }
}

export function normalizeMusicPlayerState(raw: unknown): MusicPlayerState {
  const def = createDefaultMusicPlayerState();
  if (!raw || typeof raw !== 'object') return def;
  const src = raw as Partial<MusicPlayerState>;
  const tracks: MusicTrack[] = Array.isArray(src.tracks)
    ? src.tracks
        .filter((t): t is MusicTrack => Boolean(t && typeof t === 'object' && typeof t.id === 'string'))
        .map((t) => ({
          id: t.id,
          title: typeof t.title === 'string' && t.title.trim() ? t.title.trim() : '未命名曲目',
          artist: typeof t.artist === 'string' ? t.artist.trim() : '',
          source: t.source === 'upload' ? 'upload' : 'url',
          url: typeof t.url === 'string' ? validateOptionalImageUrl(t.url) : '',
          coverUrl: typeof t.coverUrl === 'string' ? validateOptionalImageUrl(t.coverUrl) : '',
          fileName: typeof t.fileName === 'string' ? t.fileName : undefined,
          mimeType: typeof t.mimeType === 'string' ? t.mimeType : undefined,
          sizeBytes: typeof t.sizeBytes === 'number' && Number.isFinite(t.sizeBytes) ? t.sizeBytes : undefined,
          createdAt: typeof t.createdAt === 'string' && t.createdAt ? t.createdAt : new Date().toISOString(),
        }))
    : [];
  const rawTheme = (src.floatTheme || {}) as Partial<MusicFloatTheme>;
  const validPresets: MusicFloatPreset[] = ['glass', 'vinyl', 'pill', 'parchment', 'cyber'];
  const preset = validPresets.includes(rawTheme.preset as MusicFloatPreset)
    ? (rawTheme.preset as MusicFloatPreset)
    : def.floatTheme.preset;

  const rawPos = src.floatPos;
  const floatPos =
    rawPos &&
    typeof rawPos === 'object' &&
    typeof rawPos.x === 'number' &&
    typeof rawPos.y === 'number' &&
    Number.isFinite(rawPos.x) &&
    Number.isFinite(rawPos.y)
      ? { x: rawPos.x, y: rawPos.y }
      : null;

  return {
    tracks,
    activeTrackId:
      typeof src.activeTrackId === 'string' && tracks.some((t) => t.id === src.activeTrackId)
        ? src.activeTrackId
        : tracks[0]?.id || '',
    volume:
      typeof src.volume === 'number' && Number.isFinite(src.volume)
        ? Math.min(1, Math.max(0, src.volume))
        : def.volume,
    loopMode: src.loopMode === 'one' || src.loopMode === 'off' ? src.loopMode : 'all',
    floatEnabled: Boolean(src.floatEnabled),
    floatMinimized: Boolean(src.floatMinimized),
    floatPos,
    floatTheme: {
      preset,
      accentColor:
        typeof rawTheme.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawTheme.accentColor)
          ? rawTheme.accentColor
          : '',
      opacity:
        typeof rawTheme.opacity === 'number' && Number.isFinite(rawTheme.opacity)
          ? Math.min(1, Math.max(0.45, rawTheme.opacity))
          : def.floatTheme.opacity,
      blurPx:
        typeof rawTheme.blurPx === 'number' && Number.isFinite(rawTheme.blurPx)
          ? Math.min(24, Math.max(0, rawTheme.blurPx))
          : def.floatTheme.blurPx,
      radiusPx:
        typeof rawTheme.radiusPx === 'number' && Number.isFinite(rawTheme.radiusPx)
          ? Math.min(32, Math.max(10, rawTheme.radiusPx))
          : def.floatTheme.radiusPx,
      scale:
        typeof rawTheme.scale === 'number' && Number.isFinite(rawTheme.scale)
          ? Math.min(1.2, Math.max(0.85, rawTheme.scale))
          : def.floatTheme.scale,
      spinCover: typeof rawTheme.spinCover === 'boolean' ? rawTheme.spinCover : true,
      showProgressBar:
        typeof rawTheme.showProgressBar === 'boolean' ? rawTheme.showProgressBar : true,
      showTitle: typeof rawTheme.showTitle === 'boolean' ? rawTheme.showTitle : true,
      customCss: typeof rawTheme.customCss === 'string' ? rawTheme.customCss : '',
    },
  };
}

/**
 * 将用户自定义悬浮播放器 CSS 安全限定在 #nocturne_music_float 内，防止污染全局界面。
 */
export function scopeCustomCssToMusicFloat(rawCss: string): string {
  const cleaned = rawCss
    .replace(/<\/style/gi, '')
    .replace(/@import[^;]*;/gi, '')
    .trim();
  if (!cleaned) return '';
  return cleaned.replace(/(^|\})\s*([^{}@]+)\s*\{/g, (_match, brace: string, selectorList: string) => {
    const trimmed = selectorList.trim();
    if (!trimmed) return `${brace} `;
    const scoped = trimmed
      .split(',')
      .map((sel) => {
        const s = sel.trim();
        if (!s) return '';
        if (s.includes('#nocturne_music_float')) return s;
        return `#nocturne_music_float ${s}`;
      })
      .filter(Boolean)
      .join(', ');
    return `${brace} ${scoped} {`;
  });
}
