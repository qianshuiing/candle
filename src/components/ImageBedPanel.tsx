import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Wallpaper,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GlobalStyleConfig, ImageBedItem, ImageBedTag } from '../types/nocturne';
import { CHRISTMAS_ASSETS } from '../utils/christmasTheme';
import { HALLOWEEN_ASSETS } from '../utils/halloweenTheme';
import { OCEAN_ASSETS } from '../utils/oceanTheme';
import { formatBytes, generateId } from '../utils/storage';

interface ImageBedPanelProps {
  externalItems: ImageBedItem[];
  onChangeExternalItems: (next: ImageBedItem[]) => void;
  onApplyBackground: (patch: Partial<GlobalStyleConfig>) => void;
  onGoToTheme?: () => void;
}

type BedSubTab = 'hosted' | 'external' | 'builtin';

const TAG_OPTIONS: ImageBedTag[] = ['头像框', '输入框角饰', '卡片贴纸', '背景', '其他'];

interface BuiltinAssetEntry {
  id: string;
  title: string;
  theme: '圣诞粉雪' | '星夜万圣' | '碧海人鱼';
  tag: ImageBedTag;
  url: string;
}

const BUILTIN_ASSETS: BuiltinAssetEntry[] = [
  { id: 'xmas-apple', title: '绯红啃中平安果', theme: '圣诞粉雪', tag: '卡片贴纸', url: CHRISTMAS_ASSETS.bittenApple },
  { id: 'xmas-mistletoe', title: '粉结榭寄生金铃角饰', theme: '圣诞粉雪', tag: '输入框角饰', url: CHRISTMAS_ASSETS.mistletoeBellCorner },
  { id: 'xmas-cane-charm', title: '红白拐杖糖蝴蝶结挂饰', theme: '圣诞粉雪', tag: '输入框角饰', url: CHRISTMAS_ASSETS.candyCaneCharm },
  { id: 'xmas-ginger-pair', title: '手拉手姜饼人一对', theme: '圣诞粉雪', tag: '卡片贴纸', url: CHRISTMAS_ASSETS.gingerbreadPair },
  { id: 'xmas-ginger-garland', title: '连体姜饼人彩带', theme: '圣诞粉雪', tag: '卡片贴纸', url: CHRISTMAS_ASSETS.gingerbreadGarland },
  { id: 'xmas-nav-strip', title: '粉红拐杖糖顶栏长条', theme: '圣诞粉雪', tag: '背景', url: CHRISTMAS_ASSETS.candyCaneStrip },
  { id: 'xmas-chat-bg', title: '粉雪铃铛圣诞树背景', theme: '圣诞粉雪', tag: '背景', url: CHRISTMAS_ASSETS.chatBg },
  { id: 'xmas-sidebar-bg', title: '暖红水彩侧边栏背景', theme: '圣诞粉雪', tag: '背景', url: CHRISTMAS_ASSETS.sidebarBg },
  { id: 'xmas-card-bg', title: '绯红平安果卡底纹', theme: '圣诞粉雪', tag: '背景', url: CHRISTMAS_ASSETS.appleCardBg },
  { id: 'hw-pumpkin', title: '星夜幻梦南瓜贴纸', theme: '星夜万圣', tag: '卡片贴纸', url: HALLOWEEN_ASSETS.pumpkin },
  { id: 'hw-cats', title: '可爱黑猫双猫挂饰', theme: '星夜万圣', tag: '卡片贴纸', url: HALLOWEEN_ASSETS.blackCats },
  { id: 'hw-butterfly', title: '蛛网蝴蝶左角饰', theme: '星夜万圣', tag: '输入框角饰', url: HALLOWEEN_ASSETS.webButterfly },
  { id: 'hw-spider', title: '吐丝小蜘蛛右角饰', theme: '星夜万圣', tag: '输入框角饰', url: HALLOWEEN_ASSETS.webSpider },
  { id: 'hw-witch-nav', title: '女巫扫帚剪影长条', theme: '星夜万圣', tag: '背景', url: HALLOWEEN_ASSETS.witchNavBar },
  { id: 'hw-sky', title: '星夜紫云星空长条', theme: '星夜万圣', tag: '背景', url: HALLOWEEN_ASSETS.starrySkyStrip },
  { id: 'hw-chat-bg', title: '古堡幽灵蝙蝠背景', theme: '星夜万圣', tag: '背景', url: HALLOWEEN_ASSETS.chatBg },
  { id: 'oc-bubble', title: '虹彩水泡簇贴纸', theme: '碧海人鱼', tag: '卡片贴纸', url: OCEAN_ASSETS.bubble },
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
  if ((trimmed.startsWith('/api/image-bed/files/') || trimmed.startsWith('/assets/')) && !trimmed.includes('..')) {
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

function buildCssSnippetForAsset(url: string, tag: ImageBedTag, title: string): string {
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
  if (tag === '背景') {
    return `/* 聊天室背景图：${title} */
#nocturne_background_image {
  content: url("${safeUrl}");
  object-fit: cover;
}`;
  }
  return `/* 响应式图片头像框：${title}（等比贴合头像，手机端清晰不裁切） */
.nocturne-avatar-3d,
.nocturne-chat-avatar,
.nocturne-message-avatar {
  position: relative;
  overflow: visible !important;
}
.nocturne-avatar-3d::after,
.nocturne-chat-avatar::after,
.nocturne-message-avatar::after {
  content: "";
  position: absolute;
  inset: -20%;
  background: url("${safeUrl}") center / contain no-repeat;
  pointer-events: none;
  z-index: 5;
}`;
}

export function ImageBedPanel({
  externalItems,
  onChangeExternalItems,
  onApplyBackground,
  onGoToTheme,
}: ImageBedPanelProps) {
  const [subTab, setSubTab] = useState<BedSubTab>('hosted');
  const [hostedItems, setHostedItems] = useState<ImageBedItem[]>([]);
  const [loadingHosted, setLoadingHosted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadTag, setUploadTag] = useState<ImageBedTag>('头像框');

  const [extTitle, setExtTitle] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [extTag, setExtTag] = useState<ImageBedTag>('头像框');

  const [builtinFilter, setBuiltinFilter] = useState<'全部' | '圣诞粉雪' | '星夜万圣' | '碧海人鱼'>('全部');
  const [notice, setNotice] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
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

  const copyText = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showNotice(`已复制${label}，可前往「设置 → 主题 → 全局 CSS」粘贴生效。`);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
    } catch {
      showNotice('浏览器暂未授予剪贴板权限，请手动选中复制。');
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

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

      const resp = await fetch('/api/image-bed/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl,
          title: uploadTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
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
      showNotice(`「${json.item.title}」已上传至本地图床，已生成稳定引用 URL。`);
    } catch {
      showNotice('上传失败，请检查网络连接或图片格式。');
    } finally {
      setUploading(false);
    }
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
      showNotice(`已从图床移除「${item.title}」。`);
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
    const newItem: ImageBedItem = {
      id: generateId('ib'),
      title: extTitle.trim() || '外链美化图片',
      url: safeUrl,
      tag: extTag,
      source: 'external',
      createdAt: new Date().toISOString(),
    };
    onChangeExternalItems([newItem, ...externalItems]);
    setExtTitle('');
    setExtUrl('');
    showNotice(`已收藏外链图片「${newItem.title}」。`);
  };

  const filteredBuiltin = useMemo(
    () =>
      builtinFilter === '全部'
        ? BUILTIN_ASSETS
        : BUILTIN_ASSETS.filter((item) => item.theme === builtinFilter),
    [builtinFilter]
  );

  const renderAssetCard = (
    item: { id: string; title: string; url: string; tag: ImageBedTag; meta?: string },
    onDelete?: () => void
  ) => {
    const absUrl = toAbsoluteUrl(item.url);
    const urlKey = `url-${item.id}`;
    const cssKey = `css-${item.id}`;
    return (
      <div
        key={item.id}
        className="nocturne-card rounded-xl p-3 flex flex-col gap-2.5 border"
        style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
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
            {item.url}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 mt-auto">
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
              void copyText(buildCssSnippetForAsset(item.url, item.tag, item.title), cssKey, `${item.tag} CSS`)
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
            className="nocturne-btn-primary inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg cursor-pointer"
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
      {/* 顶部说明与快捷跳转 */}
      <div
        className="nocturne-panel rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        style={{ borderColor: 'var(--border-brass)' }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles size={15} style={{ color: 'var(--brass)' }} />
            <h2 className="font-display text-sm sm:text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
              美化图床 · 稳定 URL 资源库
            </h2>
          </div>
          <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
            在这里上传透明底头像框/角饰/贴纸、收藏外部图链，或直接取用内置三套主题的精美插画 URL。一键复制 URL 或自适应 CSS 代码即可用于全站与手机端美化。
          </p>
        </div>
        {onGoToTheme && (
          <button
            type="button"
            onClick={onGoToTheme}
            className="nocturne-btn inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs rounded-lg border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
          >
            <ExternalLink size={13} />
            <span>前往主题编辑 CSS</span>
          </button>
        )}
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
          <span>外链收藏（{externalItems.length}）</span>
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

      {/* 1. 上传托管 */}
      {subTab === 'hosted' && (
        <div className="flex flex-col gap-4">
          <div
            className="nocturne-panel rounded-xl p-4 sm:p-5 flex flex-col gap-3"
            style={{ borderColor: 'var(--border-brass)' }}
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
                  onChange={(e) => void handleUploadFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="nocturne-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Upload size={13} />
                  <span>{uploading ? '上传中...' : '选择图片上传'}</span>
                </button>
              </div>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              支持透明底 PNG / JPG / WebP / GIF（单张 ≤ 5 MB，自动生成固定引用链接，推荐上传正方形透明底头像框）。
            </p>
          </div>

          {loadingHosted ? (
            <div className="nocturne-panel rounded-xl p-6 text-center text-xs" style={{ color: 'var(--fg-muted)' }}>
              正在读取图床列表…
            </div>
          ) : hostedItems.length === 0 ? (
            <div className="nocturne-panel rounded-xl p-8 text-center flex flex-col items-center gap-2">
              <ImageIcon size={24} style={{ color: 'var(--brass)', opacity: 0.7 }} />
              <p className="text-xs" style={{ color: 'var(--fg-secondary)' }}>
                还没有上传过自定义美化图片，可以先上传一张透明底头像框，或切到「内置美化素材」直接使用。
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
            {(['全部', '圣诞粉雪', '星夜万圣', '碧海人鱼'] as const).map((themeName) => (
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
                meta: item.theme,
              })
            )}
          </div>
        </div>
      )}

      {/* 3. 外链收藏 */}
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
                <span>收藏链接</span>
              </button>
            </div>
          </div>

          {externalItems.length === 0 ? (
            <div className="nocturne-panel rounded-xl p-8 text-center text-xs" style={{ color: 'var(--fg-muted)' }}>
              暂无外链收藏，可粘贴图床直链（如 `https://...png`）保存并生成 CSS。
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
                    meta: '外链',
                  },
                  () => onChangeExternalItems(externalItems.filter((i) => i.id !== item.id))
                )
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
