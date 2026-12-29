import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Frame,
  Image as ImageIcon,
  Link2,
  Plus,
  Sparkles,
  Trash2,
  Unlink,
  Upload,
  Wallpaper,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AvatarFrameBinding,
  GlobalStyleConfig,
  ImageBedItem,
  ImageBedTag,
} from '../types/nocturne';
import floatVinylRecord from '../assets/images/float_vinyl_record_cutout.png';
import { CHRISTMAS_ASSETS } from '../utils/christmasTheme';
import { HALLOWEEN_ASSETS } from '../utils/halloweenTheme';
import { OCEAN_ASSETS } from '../utils/oceanTheme';
import { formatBytes, generateId } from '../utils/storage';

interface ImageBedPanelProps {
  externalItems: ImageBedItem[];
  avatarFrameBinding?: AvatarFrameBinding;
  userAvatarUrl?: string;
  sampleCharAvatarUrl?: string;
  onChangeExternalItems: (next: ImageBedItem[]) => void;
  onUpdateAvatarFrame: (next: AvatarFrameBinding | undefined) => void;
  onApplyBackground: (patch: Partial<GlobalStyleConfig>) => void;
  onGoToTheme?: () => void;
}

type BedSubTab = 'hosted' | 'builtin' | 'external';

const TAG_OPTIONS: ImageBedTag[] = ['头像框', '悬浮装饰', '输入框角饰', '卡片贴纸', '背景', '其他'];

interface BuiltinAssetEntry {
  id: string;
  title: string;
  theme: '基础通用' | '圣诞粉雪' | '星夜万圣' | '碧海人鱼';
  tag: ImageBedTag;
  url: string;
}

const BUILTIN_ASSETS: BuiltinAssetEntry[] = [
  { id: 'base-vinyl', title: '复古酒红黑胶唱片', theme: '基础通用', tag: '悬浮装饰', url: floatVinylRecord },
  { id: 'xmas-peeling-apple', title: '旋转削皮圣诞苹果', theme: '圣诞粉雪', tag: '悬浮装饰', url: CHRISTMAS_ASSETS.peelingApple },
  { id: 'xmas-apple', title: '绯红啃中平安果', theme: '圣诞粉雪', tag: '头像框', url: CHRISTMAS_ASSETS.bittenApple },
  { id: 'xmas-mistletoe', title: '粉结榭寄生金铃角饰', theme: '圣诞粉雪', tag: '输入框角饰', url: CHRISTMAS_ASSETS.mistletoeBellCorner },
  { id: 'xmas-cane-charm', title: '红白拐杖糖蝴蝶结挂饰', theme: '圣诞粉雪', tag: '输入框角饰', url: CHRISTMAS_ASSETS.candyCaneCharm },
  { id: 'xmas-ginger-pair', title: '手拉手姜饼人一对', theme: '圣诞粉雪', tag: '卡片贴纸', url: CHRISTMAS_ASSETS.gingerbreadPair },
  { id: 'xmas-ginger-garland', title: '连体姜饼人彩带', theme: '圣诞粉雪', tag: '卡片贴纸', url: CHRISTMAS_ASSETS.gingerbreadGarland },
  { id: 'xmas-nav-strip', title: '粉红拐杖糖顶栏长条', theme: '圣诞粉雪', tag: '背景', url: CHRISTMAS_ASSETS.candyCaneStrip },
  { id: 'xmas-chat-bg', title: '粉雪铃铛圣诞树背景', theme: '圣诞粉雪', tag: '背景', url: CHRISTMAS_ASSETS.chatBg },
  { id: 'xmas-sidebar-bg', title: '暖红水彩侧边栏背景', theme: '圣诞粉雪', tag: '背景', url: CHRISTMAS_ASSETS.sidebarBg },
  { id: 'xmas-card-bg', title: '绯红平安果卡底纹', theme: '圣诞粉雪', tag: '背景', url: CHRISTMAS_ASSETS.appleCardBg },
  { id: 'hw-spiderweb-float', title: '旋转蛛网小蜘蛛', theme: '星夜万圣', tag: '悬浮装饰', url: HALLOWEEN_ASSETS.spiderWebFloat },
  { id: 'hw-pumpkin', title: '星夜幻梦南瓜贴纸', theme: '星夜万圣', tag: '头像框', url: HALLOWEEN_ASSETS.pumpkin },
  { id: 'hw-cats', title: '可爱黑猫双猫挂饰', theme: '星夜万圣', tag: '卡片贴纸', url: HALLOWEEN_ASSETS.blackCats },
  { id: 'hw-butterfly', title: '蛛网蝴蝶左角饰', theme: '星夜万圣', tag: '输入框角饰', url: HALLOWEEN_ASSETS.webButterfly },
  { id: 'hw-spider', title: '吐丝小蜘蛛右角饰', theme: '星夜万圣', tag: '输入框角饰', url: HALLOWEEN_ASSETS.webSpider },
  { id: 'hw-witch-nav', title: '女巫扫帚剪影长条', theme: '星夜万圣', tag: '背景', url: HALLOWEEN_ASSETS.witchNavBar },
  { id: 'hw-sky', title: '星夜紫云星空长条', theme: '星夜万圣', tag: '背景', url: HALLOWEEN_ASSETS.starrySkyStrip },
  { id: 'hw-chat-bg', title: '古堡幽灵蝙蝠背景', theme: '星夜万圣', tag: '背景', url: HALLOWEEN_ASSETS.chatBg },
  { id: 'oc-conch-music', title: '飘音符珍珠海螺', theme: '碧海人鱼', tag: '悬浮装饰', url: OCEAN_ASSETS.conchMusic },
  { id: 'oc-bubble', title: '虹彩水泡簇贴纸', theme: '碧海人鱼', tag: '头像框', url: OCEAN_ASSETS.bubble },
  { id: 'oc-mermaid', title: '侧躺小美人鱼饰片', theme: '碧海人鱼', tag: '头像框', url: OCEAN_ASSETS.mermaid },
  { id: 'oc-coral', title: '珊瑚海草左角饰', theme: '碧海人鱼', tag: '输入框角饰', url: OCEAN_ASSETS.coralLeft },
  { id: 'oc-shell', title: '珍珠贝壳右角饰', theme: '碧海人鱼', tag: '输入框角饰', url: OCEAN_ASSETS.shellRight },
  { id: 'oc-wave', title: '碧蓝海浪顶栏长卷', theme: '碧海人鱼', tag: '背景', url: OCEAN_ASSETS.waveNavBar },
  { id: 'oc-chat-bg', title: '水母气泡海洋背景', theme: '碧海人鱼', tag: '背景', url: OCEAN_ASSETS.chatBg },
];

function toAbsoluteUrl(url: string): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (typeof window !== 'undefined' && url.startsWith('/')) {
    return `${window.location.origin}${url}`;
  }
  return url;
}

function isSafeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    (trimmed.startsWith('/api/image-bed/files/') || trimmed.startsWith('/assets/')) &&
    !trimmed.includes('..')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sourceTypeLabel(source: 'upload' | 'external' | 'builtin'): string {
  if (source === 'upload') return '本地托管 URL';
  if (source === 'builtin') return '内置素材 URL';
  return '外部直链';
}

function buildCssSnippetForAsset(
  url: string,
  tag: ImageBedTag,
  title: string,
  insetPercent = -20,
  offsetYPercent = 0,
  opacity = 1
): string {
  const safeUrl = toAbsoluteUrl(url).replace(/["'()\\\r\n]/g, '');
  if (tag === '输入框角饰') {
    return `/* 输入框角饰：${title}（手机与桌面等比自适应） */
#nocturne_input_box {
  position: relative;
  overflow: visible !important;
}
#nocturne_input_box::before {
  content: "";
  position: absolute;
  left: -8px;
  top: -18px;
  width: clamp(36px, 10vw, 56px);
  height: clamp(36px, 10vw, 56px);
  background: url("${safeUrl}") center / contain no-repeat;
  pointer-events: none;
  z-index: 4;
}`;
  }
  if (tag === '卡片贴纸') {
    return `/* 功能卡片右下贴纸：${title} */
.nocturne-feature-card {
  position: relative;
  overflow: hidden;
}
.nocturne-feature-card::after {
  content: "";
  position: absolute;
  right: 10px;
  top: 50%;
  width: clamp(44px, 12vw, 66px);
  height: clamp(44px, 12vw, 66px);
  transform: translateY(-50%);
  background: url("${safeUrl}") center / contain no-repeat;
  opacity: 0.55;
  pointer-events: none;
}`;
  }
  if (tag === '悬浮装饰') {
    const isConch = title.includes('海螺');
    const isWeb = title.includes('蛛网') || title.includes('蜘蛛');
    if (isConch) {
      return `/* 悬浮装饰：${title}（海螺轻摇 + 音符持续飘出） */
@keyframes floatConchSway {
  0%, 100% { transform: rotate(-4deg) translateY(0); }
  50% { transform: rotate(4deg) translateY(-3px); }
}
@keyframes floatNoteRiseA {
  0% { opacity: 0; transform: translate3d(0, 6px, 0) scale(0.75); }
  20% { opacity: 0.95; }
  100% { opacity: 0; transform: translate3d(-14px, -28px, 0) scale(1.12); }
}
@keyframes floatNoteRiseB {
  0% { opacity: 0; transform: translate3d(0, 4px, 0) scale(0.7); }
  22% { opacity: 0.92; }
  100% { opacity: 0; transform: translate3d(14px, -32px, 0) scale(1.18); }
}
#nocturne_music_float .nocturne-float-disc { opacity: 0 !important; }
#nocturne_music_float .nocturne-float-art {
  position: absolute; inset: 0;
  background: url("${safeUrl}") center / contain no-repeat;
  animation: floatConchSway 3.4s ease-in-out infinite;
}
#nocturne_music_float .nocturne-float-notes::before {
  content: "♪"; position: absolute; right: 8px; top: 2px;
  font-size: 14px; color: #21a4c6;
  animation: floatNoteRiseA 2.6s ease-out infinite;
}
#nocturne_music_float .nocturne-float-notes::after {
  content: "♫"; position: absolute; right: 2px; top: 6px;
  font-size: 13px; color: #8f7ae6;
  animation: floatNoteRiseB 2.9s ease-out 0.9s infinite;
}`;
    }
    const animName = isWeb ? 'floatWebSpin' : 'floatCharmSpin';
    const dur = isWeb ? '16s' : '14s';
    return `/* 悬浮装饰：${title}（整体旋转动画 · 绑定 URL） */
@keyframes ${animName} {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
#nocturne_music_float .nocturne-float-disc { opacity: 0 !important; }
#nocturne_music_float .nocturne-float-art {
  position: absolute; inset: 0;
  background: url("${safeUrl}") center / contain no-repeat;
  animation: ${animName} ${dur} linear infinite;
}`;
  }
  if (tag === '背景') {
    return `/* 聊天室背景图：${title} */
#nocturne_background_image {
  content: url("${safeUrl}");
  object-fit: cover;
}`;
  }
  const sizePct = 100 - insetPercent * 2;
  return `/* 真实叠加层头像框：${title}（绑定 URL：${safeUrl}） */
.nocturne-avatar-frame-overlay {
  content: url("${safeUrl}");
  top: ${insetPercent + offsetYPercent}% !important;
  right: ${insetPercent}% !important;
  bottom: ${insetPercent - offsetYPercent}% !important;
  left: ${insetPercent}% !important;
  width: ${sizePct}% !important;
  height: ${sizePct}% !important;
  opacity: ${opacity} !important;
  object-fit: contain !important;
}`;
}

export function ImageBedPanel({
  externalItems,
  avatarFrameBinding,
  userAvatarUrl,
  sampleCharAvatarUrl,
  onChangeExternalItems,
  onUpdateAvatarFrame,
  onApplyBackground,
  onGoToTheme,
}: ImageBedPanelProps) {
  const [subTab, setSubTab] = useState<BedSubTab>('hosted');
  const [hostedItems, setHostedItems] = useState<ImageBedItem[]>([]);
  const [loadingHosted, setLoadingHosted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadTag, setUploadTag] = useState<ImageBedTag>('头像框');
  const [autoBindOnUpload, setAutoBindOnUpload] = useState(true);

  const [extTitle, setExtTitle] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [extTag, setExtTag] = useState<ImageBedTag>('头像框');
  const [autoBindOnExternal, setAutoBindOnExternal] = useState(true);

  const [builtinFilter, setBuiltinFilter] = useState<'全部' | '基础通用' | '圣诞粉雪' | '星夜万圣' | '碧海人鱼'>('全部');
  const [notice, setNotice] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  const fetchHosted = useCallback(async () => {
    setLoadingHosted(true);
    try {
      const resp = await fetch('/api/image-bed');
      if (!resp.ok) throw new Error('fetch failed');
      const data = (await resp.json()) as { items?: ImageBedItem[] };
      setHostedItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      showNotice('读取托管图床列表失败，请确认服务端已启动。');
    } finally {
      setLoadingHosted(false);
    }
  }, [showNotice]);

  useEffect(() => {
    void fetchHosted();
  }, [fetchHosted]);

  const bindFrameUrl = useCallback(
    (
      url: string,
      title: string,
      sourceType: 'upload' | 'external' | 'builtin',
      silent = false
    ) => {
      onUpdateAvatarFrame({
        enabled: true,
        url,
        title: title.trim() || '自定义头像框',
        sourceType,
        insetPercent: avatarFrameBinding?.insetPercent ?? -20,
        offsetYPercent: avatarFrameBinding?.offsetYPercent ?? 0,
        opacity: avatarFrameBinding?.opacity ?? 1,
        applyToUser: avatarFrameBinding?.applyToUser ?? true,
        applyToChar: avatarFrameBinding?.applyToChar ?? true,
        updatedAt: new Date().toISOString(),
      });
      if (!silent) {
        showNotice(`已自动生成并绑定头像框 URL：「${title}」，侧边栏与聊天头像已实时生效！`);
      }
    },
    [avatarFrameBinding, onUpdateAvatarFrame, showNotice]
  );

  const updateBindingField = (patch: Partial<AvatarFrameBinding>) => {
    if (!avatarFrameBinding) return;
    onUpdateAvatarFrame({
      ...avatarFrameBinding,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const copyText = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showNotice(`已复制${label}。`);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
    } catch {
      showNotice('浏览器暂未授予剪贴板权限，请手动选中复制。');
    }
  };

  const processUploadFile = async (file: File) => {
    const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
    if (!allowedTypes.has(file.type)) {
      showNotice('仅支持上传 PNG、JPG、WebP 或 GIF 图片（不支持 SVG）。');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showNotice('单张图片需在 5 MB 以内。');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });

      const resolvedTitle = uploadTitle.trim() || file.name.replace(/\.[^.]+$/, '');
      const resp = await fetch('/api/image-bed/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl,
          title: resolvedTitle,
          tag: uploadTag,
        }),
      });
      const json = (await resp.json()) as { item?: ImageBedItem; error?: string };
      if (!resp.ok || !json.item) {
        showNotice(json.error || '上传失败，请稍后重试。');
        return;
      }
      setHostedItems((prev) => [json.item!, ...prev]);
      setUploadTitle('');
      if (uploadTag === '头像框' && autoBindOnUpload) {
        bindFrameUrl(json.item.url, json.item.title, 'upload', true);
        showNotice(`「${json.item.title}」已上传托管并自动绑定为全站头像框 URL！`);
      } else {
        showNotice(`「${json.item.title}」已上传至本地图床，已生成稳定引用 URL。`);
      }
    } catch {
      showNotice('上传失败，请检查网络连接或图片格式。');
    } finally {
      setUploading(false);
    }
  };

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processUploadFile(file);
  };

  const handleDropFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processUploadFile(file);
  };

  const handleDeleteHosted = async (item: ImageBedItem) => {
    try {
      const resp = await fetch(`/api/image-bed/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
      if (!resp.ok) {
        showNotice('删除失败，请刷新重试。');
        return;
      }
      setHostedItems((prev) => prev.filter((i) => i.id !== item.id));
      if (avatarFrameBinding?.url === item.url) {
        onUpdateAvatarFrame(undefined);
        showNotice(`已移除「${item.title}」并解除头像框 URL 绑定。`);
      } else {
        showNotice(`已从图床移除「${item.title}」。`);
      }
    } catch {
      showNotice('删除失败，请稍后重试。');
    }
  };

  const handleAddExternal = () => {
    const safeUrl = isSafeExternalUrl(extUrl);
    if (!safeUrl) {
      showNotice('请输入有效的 http:// 或 https:// 图片链接（不支持其他协议）。');
      return;
    }
    const resolvedTitle = extTitle.trim() || '外链美化头像框';
    const newItem: ImageBedItem = {
      id: generateId('ib'),
      title: resolvedTitle,
      url: safeUrl,
      tag: extTag,
      source: 'external',
      createdAt: new Date().toISOString(),
    };
    onChangeExternalItems([newItem, ...externalItems]);
    setExtTitle('');
    setExtUrl('');
    if (extTag === '头像框' && autoBindOnExternal) {
      bindFrameUrl(newItem.url, newItem.title, 'external', true);
      showNotice(`已引入外链「${newItem.title}」并自动绑定为全站头像框 URL！`);
    } else {
      showNotice(`已引入外链图片「${newItem.title}」。`);
    }
  };

  const filteredBuiltin = useMemo(
    () =>
      builtinFilter === '全部'
        ? BUILTIN_ASSETS
        : BUILTIN_ASSETS.filter((item) => item.theme === builtinFilter),
    [builtinFilter]
  );

  const previewAvatarSrc = sampleCharAvatarUrl || userAvatarUrl || '';
  const activeUrl = avatarFrameBinding?.enabled ? avatarFrameBinding.url : '';

  const renderLivePreviewAvatar = (sizePx: number, shape: 'rounded-full' | 'rounded-xl', label: string) => {
    const b = avatarFrameBinding;
    return (
      <div className="flex flex-col items-center gap-1.5">
        <div
          className="relative inline-flex items-center justify-center overflow-visible"
          style={{ width: sizePx, height: sizePx }}
        >
          {previewAvatarSrc ? (
            <img
              src={previewAvatarSrc}
              alt=""
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover object-top border ${shape}`}
              style={{ borderColor: 'var(--border-brass)' }}
            />
          ) : (
            <div
              className={`w-full h-full flex items-center justify-center font-display text-xs border ${shape}`}
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--brass)',
              }}
            >
              夜
            </div>
          )}
          {b?.enabled && b.url && (
            <img
              src={b.url}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none select-none max-w-none"
              style={{
                position: 'absolute',
                top: `${b.insetPercent + b.offsetYPercent}%`,
                right: `${b.insetPercent}%`,
                bottom: `${b.insetPercent - b.offsetYPercent}%`,
                left: `${b.insetPercent}%`,
                width: `${100 - b.insetPercent * 2}%`,
                height: `${100 - b.insetPercent * 2}%`,
                objectFit: 'contain',
                opacity: b.opacity,
              }}
            />
          )}
        </div>
        <span className="text-[10px]" style={{ color: 'var(--fg-muted)' }}>
          {label}
        </span>
      </div>
    );
  };

  const renderAssetCard = (
    item: {
      id: string;
      title: string;
      url: string;
      tag: ImageBedTag;
      sourceType: 'upload' | 'external' | 'builtin';
      meta?: string;
    },
    onDelete?: () => void
  ) => {
    const absUrl = toAbsoluteUrl(item.url);
    const urlKey = `url-${item.id}`;
    const cssKey = `css-${item.id}`;
    const isBound = activeUrl === item.url;
    return (
      <div
        key={item.id}
        className="nocturne-card rounded-xl p-3 flex flex-col gap-2.5 border transition-shadow"
        style={{
          borderColor: isBound ? 'var(--accent)' : 'var(--border-brass)',
          backgroundColor: 'var(--bg-elevated)',
          boxShadow: isBound ? '0 0 0 2px var(--brass-glow)' : undefined,
        }}
      >
        <div
          className="relative w-full aspect-[4/3] rounded-lg overflow-hidden border flex items-center justify-center p-2"
          style={{
            borderColor: 'var(--border-brass)',
            backgroundImage:
              'linear-gradient(45deg, rgba(160,160,175,0.12) 25%, transparent 25%), linear-gradient(-45deg, rgba(160,160,175,0.12) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(160,160,175,0.12) 75%), linear-gradient(-45deg, transparent 75%, rgba(160,160,175,0.12) 75%)',
            backgroundSize: '14px 14px',
            backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
          }}
        >
          <img
            src={item.url}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-full object-contain drop-shadow-sm"
          />
          <span
            className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium border backdrop-blur-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
              color: 'var(--brass)',
            }}
          >
            {item.tag}
          </span>
          {isBound && (
            <span
              className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-medium"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Check size={10} />
              <span>已绑定</span>
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium truncate" style={{ color: 'var(--fg-primary)' }} title={item.title}>
              {item.title}
            </p>
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                aria-label="删除图片"
                className="p-1 rounded hover:opacity-80 cursor-pointer shrink-0"
                style={{ color: 'var(--danger, #c44558)' }}
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
          <p className="text-[10px] font-mono-code truncate mt-0.5" style={{ color: 'var(--fg-muted)' }} title={absUrl}>
            {item.meta ? `${item.meta} · ` : ''}
            {sourceTypeLabel(item.sourceType)}
          </p>
        </div>

        {/* 一键绑定 / 解除头像框 URL */}
        <button
          type="button"
          onClick={() => {
            if (isBound) {
              updateBindingField({ enabled: false });
              showNotice(`已解除「${item.title}」的头像框绑定。`);
            } else {
              bindFrameUrl(item.url, item.title, item.sourceType);
            }
          }}
          className={`${
            isBound ? 'nocturne-btn border' : 'nocturne-btn-primary'
          } inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg cursor-pointer`}
          style={
            isBound
              ? { borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }
              : undefined
          }
        >
          {isBound ? <Unlink size={12} /> : <Frame size={12} />}
          <span>{isBound ? '解除头像框绑定' : '绑定为头像框'}</span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => void copyText(absUrl, urlKey, '图片 URL')}
            className="nocturne-btn inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
          >
            {copiedKey === urlKey ? <Check size={12} /> : <Copy size={12} />}
            <span>{copiedKey === urlKey ? '已复制' : '复制 URL'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              void copyText(
                buildCssSnippetForAsset(
                  item.url,
                  item.tag,
                  item.title,
                  avatarFrameBinding?.insetPercent ?? -20,
                  avatarFrameBinding?.offsetYPercent ?? 0,
                  avatarFrameBinding?.opacity ?? 1
                ),
                cssKey,
                `${item.tag} CSS`
              )
            }
            className="nocturne-btn inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
          >
            {copiedKey === cssKey ? <Check size={12} /> : <Code2 size={12} />}
            <span>{copiedKey === cssKey ? '已复制' : '复制 CSS'}</span>
          </button>
        </div>

        {item.tag === '背景' && (
          <button
            type="button"
            onClick={() => {
              onApplyBackground({ bgImageUrl: item.url });
              showNotice(`已将「${item.title}」设为聊天室背景。`);
            }}
            className="nocturne-btn inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
          >
            <Wallpaper size={12} />
            <span>设为聊天背景</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 顶部：当前头像框 URL 来源绑定 & 实时多尺寸预览 */}
      <div
        className="nocturne-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-4 border"
        style={{ borderColor: avatarFrameBinding?.enabled ? 'var(--accent)' : 'var(--border-brass)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles size={15} style={{ color: 'var(--brass)' }} />
              <h2 className="font-display text-sm sm:text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
                当前头像框 URL 来源绑定
              </h2>
              {avatarFrameBinding?.enabled ? (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  已实时生效
                </span>
              ) : (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] border"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
                >
                  未绑定
                </span>
              )}
            </div>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
              上传透明底 PNG/WebP/GIF 或粘贴外链后，系统自动生成稳定 URL 并绑定至全站头像（聊天顶栏、消息头像、侧边栏头像均同步生效）。
            </p>
          </div>
          {onGoToTheme && (
            <button
              type="button"
              onClick={onGoToTheme}
              className="nocturne-btn inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border cursor-pointer shrink-0"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
            >
              <ExternalLink size={12} />
              <span>主题 CSS</span>
            </button>
          )}
        </div>

        {/* 多尺寸实时预览 + 微调 */}
        <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-4 items-center pt-1">
          <div
            className="flex items-end justify-around gap-5 px-5 py-5 rounded-xl border"
            style={{
              borderColor: 'var(--border-brass)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            {renderLivePreviewAvatar(28, 'rounded-full', '消息 28px')}
            {renderLivePreviewAvatar(42, 'rounded-full', '顶栏 42px')}
            {renderLivePreviewAvatar(56, 'rounded-xl', '卡片 56px')}
          </div>

          {avatarFrameBinding ? (
            <div className="flex flex-col gap-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate" style={{ color: 'var(--fg-primary)' }}>
                    {avatarFrameBinding.title}
                    <span
                      className="ml-2 text-[10px] font-normal px-1.5 py-0.5 rounded border"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                    >
                      {sourceTypeLabel(avatarFrameBinding.sourceType)}
                    </span>
                  </p>
                  <p
                    className="text-[10px] font-mono-code truncate mt-0.5"
                    style={{ color: 'var(--fg-muted)' }}
                    title={toAbsoluteUrl(avatarFrameBinding.url)}
                  >
                    {toAbsoluteUrl(avatarFrameBinding.url)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        toAbsoluteUrl(avatarFrameBinding.url),
                        'bound-url',
                        '绑定 URL'
                      )
                    }
                    className="nocturne-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                  >
                    {copiedKey === 'bound-url' ? <Check size={11} /> : <Copy size={11} />}
                    <span>复制 URL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateAvatarFrame(undefined);
                      showNotice('已解除头像框 URL 绑定。');
                    }}
                    className="nocturne-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--danger, #c44558)' }}
                  >
                    <Unlink size={11} />
                    <span>解绑</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                <label className="flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                  <span className="flex justify-between">
                    <span>外扩大小</span>
                    <span className="font-mono-code">{Math.abs(avatarFrameBinding.insetPercent)}%</span>
                  </span>
                  <input
                    type="range"
                    min={-40}
                    max={0}
                    step={2}
                    value={avatarFrameBinding.insetPercent}
                    onChange={(e) => updateBindingField({ insetPercent: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
                <label className="flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                  <span className="flex justify-between">
                    <span>上下微调</span>
                    <span className="font-mono-code">{avatarFrameBinding.offsetYPercent}%</span>
                  </span>
                  <input
                    type="range"
                    min={-20}
                    max={20}
                    step={1}
                    value={avatarFrameBinding.offsetYPercent}
                    onChange={(e) => updateBindingField({ offsetYPercent: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
                <label className="flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                  <span className="flex justify-between">
                    <span>透明度</span>
                    <span className="font-mono-code">{Math.round(avatarFrameBinding.opacity * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.3}
                    max={1}
                    step={0.05}
                    value={avatarFrameBinding.opacity}
                    onChange={(e) => updateBindingField({ opacity: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer" style={{ color: 'var(--fg-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={avatarFrameBinding.enabled}
                    onChange={(e) => updateBindingField({ enabled: e.target.checked })}
                  />
                  <span>启用绑定</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer" style={{ color: 'var(--fg-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={avatarFrameBinding.applyToChar}
                    onChange={(e) => updateBindingField({ applyToChar: e.target.checked })}
                  />
                  <span>应用到角色头像</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer" style={{ color: 'var(--fg-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={avatarFrameBinding.applyToUser}
                    onChange={(e) => updateBindingField({ applyToUser: e.target.checked })}
                  />
                  <span>应用到用户头像</span>
                </label>
              </div>
            </div>
          ) : (
            <div className="text-xs leading-relaxed px-1" style={{ color: 'var(--fg-muted)' }}>
              暂未绑定头像框。在下方「上传托管」拖入透明底头像框图片，或在「内置美化素材 / 外链引入」中点击任意卡片的
              <strong style={{ color: 'var(--fg-primary)' }}>「绑定为头像框」</strong>，即可自动生成并启用 URL 来源绑定。
            </div>
          )}
        </div>
      </div>

      {/* 子标签切换 */}
      <div className="nocturne-tab-group flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('hosted')}
          className={`nocturne-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg cursor-pointer ${
            subTab === 'hosted' ? 'nocturne-tab-btn-active' : ''
          }`}
        >
          <Upload size={13} />
          <span>上传托管（{hostedItems.length}）</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('builtin')}
          className={`nocturne-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg cursor-pointer ${
            subTab === 'builtin' ? 'nocturne-tab-btn-active' : ''
          }`}
        >
          <ImageIcon size={13} />
          <span>内置美化素材（{BUILTIN_ASSETS.length}）</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('external')}
          className={`nocturne-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg cursor-pointer ${
            subTab === 'external' ? 'nocturne-tab-btn-active' : ''
          }`}
        >
          <Link2 size={13} />
          <span>引入外链（{externalItems.length}）</span>
        </button>
      </div>

      {notice && (
        <div
          className="px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2"
          style={{
            borderColor: 'var(--border-brass)',
            backgroundColor: 'var(--brass-glow)',
            color: 'var(--fg-primary)',
          }}
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-[11px] opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            知道了
          </button>
        </div>
      )}

      {/* 1. 上传托管（支持拖拽 + 自动绑定） */}
      {subTab === 'hosted' && (
        <div className="flex flex-col gap-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => void handleDropFile(e)}
            className="nocturne-panel rounded-xl p-4 sm:p-5 flex flex-col gap-3 border-2 border-dashed transition-colors"
            style={{
              borderColor: isDragging ? 'var(--accent)' : 'var(--border-brass)',
              backgroundColor: isDragging ? 'var(--brass-glow)' : undefined,
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2.5 items-end">
              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-secondary)' }}>
                  素材名称（可选）
                </label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="例如：粉色蝴蝶结头像框"
                  maxLength={60}
                  className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-secondary)' }}>
                  用途分类
                </label>
                <select
                  value={uploadTag}
                  onChange={(e) => setUploadTag(e.target.value as ImageBedTag)}
                  className="w-full sm:w-auto px-3 py-2 text-xs rounded-lg border outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                >
                  {TAG_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => void handleUploadChange(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="nocturne-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Upload size={13} />
                  <span>{uploading ? '上传中...' : '选择或拖入上传'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <p style={{ color: 'var(--fg-muted)' }}>
                支持 PNG / JPG / WebP / GIF（单张 ≤ 5 MB），自动生成稳定 URL。
              </p>
              {uploadTag === '头像框' && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer" style={{ color: 'var(--fg-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={autoBindOnUpload}
                    onChange={(e) => setAutoBindOnUpload(e.target.checked)}
                  />
                  <span>上传后自动绑定为全站头像框</span>
                </label>
              )}
            </div>
          </div>

          {loadingHosted ? (
            <div className="nocturne-panel rounded-xl p-6 text-center text-xs" style={{ color: 'var(--fg-muted)' }}>
              正在读取图床列表…
            </div>
          ) : hostedItems.length === 0 ? (
            <div className="nocturne-panel rounded-xl p-8 text-center flex flex-col items-center gap-2">
              <ImageIcon size={24} style={{ color: 'var(--brass)', opacity: 0.7 }} />
              <p className="text-xs" style={{ color: 'var(--fg-secondary)' }}>
                还没有上传过自定义头像框图片，可直接拖入上方虚线框上传，或切到「内置美化素材」一键绑定。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {hostedItems.map((item) =>
                renderAssetCard(
                  {
                    id: item.id,
                    title: item.title,
                    url: item.url,
                    tag: item.tag,
                    sourceType: 'upload',
                    meta: item.sizeBytes ? formatBytes(item.sizeBytes) : undefined,
                  },
                  () => void handleDeleteHosted(item)
                )
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. 内置美化素材 */}
      {subTab === 'builtin' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['全部', '基础通用', '圣诞粉雪', '星夜万圣', '碧海人鱼'] as const).map((themeName) => (
              <button
                key={themeName}
                type="button"
                onClick={() => setBuiltinFilter(themeName)}
                className="nocturne-btn px-3 py-1.5 text-xs rounded-full border cursor-pointer"
                style={{
                  borderColor: builtinFilter === themeName ? 'var(--accent)' : 'var(--border-brass)',
                  backgroundColor: builtinFilter === themeName ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: builtinFilter === themeName ? 'var(--accent-fg)' : 'var(--fg-secondary)',
                }}
              >
                {themeName}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredBuiltin.map((item) =>
              renderAssetCard({
                id: item.id,
                title: item.title,
                url: item.url,
                tag: item.tag,
                sourceType: 'builtin',
                meta: item.theme,
              })
            )}
          </div>
        </div>
      )}

      {/* 3. 引入外链 */}
      {subTab === 'external' && (
        <div className="flex flex-col gap-4">
          <div
            className="nocturne-panel rounded-xl p-4 sm:p-5 flex flex-col gap-3"
            style={{ borderColor: 'var(--border-brass)' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-secondary)' }}>
                  素材名称
                </label>
                <input
                  type="text"
                  value={extTitle}
                  onChange={(e) => setExtTitle(e.target.value)}
                  placeholder="例如：草莓蕾丝头像框"
                  maxLength={60}
                  className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-secondary)' }}>
                  用途分类
                </label>
                <select
                  value={extTag}
                  onChange={(e) => setExtTag(e.target.value as ImageBedTag)}
                  className="w-full px-3 py-2 text-xs rounded-lg border outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                >
                  {TAG_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={extUrl}
                onChange={(e) => setExtUrl(e.target.value)}
                placeholder="https://example.com/frame.png"
                className="flex-1 px-3 py-2 text-xs rounded-lg border outline-none font-mono-code"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
              <button
                type="button"
                onClick={handleAddExternal}
                className="nocturne-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer shrink-0"
              >
                <Plus size={13} />
                <span>引入并保存</span>
              </button>
            </div>
            {extTag === '头像框' && (
              <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer" style={{ color: 'var(--fg-secondary)' }}>
                <input
                  type="checkbox"
                  checked={autoBindOnExternal}
                  onChange={(e) => setAutoBindOnExternal(e.target.checked)}
                />
                <span>引入后自动绑定为全站头像框</span>
              </label>
            )}
          </div>

          {externalItems.length === 0 ? (
            <div className="nocturne-panel rounded-xl p-8 text-center text-xs" style={{ color: 'var(--fg-muted)' }}>
              暂无外链收藏，可粘贴图片直链（如 https://...png）保存并自动绑定。
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {externalItems.map((item) =>
                renderAssetCard(
                  {
                    id: item.id,
                    title: item.title,
                    url: item.url,
                    tag: item.tag,
                    sourceType: 'external',
                  },
                  () => {
                    onChangeExternalItems(externalItems.filter((i) => i.id !== item.id));
                    if (avatarFrameBinding?.url === item.url) {
                      onUpdateAvatarFrame(undefined);
                    }
                  }
                )
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
