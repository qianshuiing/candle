import {
  ArrowLeft,
  Download,
  Edit3,
  FolderPlus,
  Image as ImageIcon,
  Images,
  Mic,
  Music2,
  Pin,
  Plus,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useMusicPlayer } from './MusicPlayerContext';
import { MusicPluginTab } from './MusicPluginTab';
import type {
  GalleryAlbum,
  GalleryItem,
  ImagePromptPreset,
  QuickCommand,
  QuickCommandKind,
  VoiceProfile,
} from '../types/nocturne';
import { generateId } from '../utils/storage';

export type PluginPanelTab = 'hub' | 'image' | 'gallery' | 'voice' | 'commands' | 'music';

interface ChatPluginsTrayProps {
  open: boolean;
  initialTab?: PluginPanelTab;
  onClose: () => void;
  // 生图预设（全局）
  imagePresets: ImagePromptPreset[];
  activeImagePresetId: string;
  onChangeImagePresets: (next: ImagePromptPreset[], nextActiveId?: string) => void;
  onSelectImagePreset: (id: string) => void;
  onGenerateImageForLastReply: (customScenePrompt: string, preset: ImagePromptPreset) => Promise<void>;
  generatingImage: boolean;
  lastReplyPreview: string;
  // 全局图库
  galleryAlbums: GalleryAlbum[];
  galleryItems: GalleryItem[];
  onChangeGallery: (albums: GalleryAlbum[], items: GalleryItem[]) => void;
  // 全局语音模型
  voiceProfiles: VoiceProfile[];
  activeVoiceProfileId: string;
  readAloudFullText: boolean;
  onChangeVoiceProfiles: (next: VoiceProfile[], nextActiveId?: string) => void;
  onSelectVoiceProfile: (id: string) => void;
  onToggleReadAloudFullText: (full: boolean) => void;
  onTestVoice: (profile: VoiceProfile) => Promise<void>;
  testingVoice: boolean;
  // 全局快捷指令
  quickCommands: QuickCommand[];
  onChangeQuickCommands: (next: QuickCommand[]) => void;
  onSendQuickCommand: (cmd: QuickCommand) => void;
  streaming: boolean;
  onOpenApiSettings: () => void;
}

/**
 * 微信/QQ 风格底部展开式扩展面板：
 * 直接嵌入输入栏下方，点击左侧「+」展开图标宫格；点击具体功能在底部区域内平滑切换设置视图。
 */
export function ChatPluginsTray({
  open,
  initialTab = 'hub',
  onClose,
  imagePresets,
  activeImagePresetId,
  onChangeImagePresets,
  onSelectImagePreset,
  onGenerateImageForLastReply,
  generatingImage,
  lastReplyPreview,
  galleryAlbums,
  galleryItems,
  onChangeGallery,
  voiceProfiles,
  activeVoiceProfileId,
  readAloudFullText,
  onChangeVoiceProfiles,
  onSelectVoiceProfile,
  onToggleReadAloudFullText,
  onTestVoice,
  testingVoice,
  quickCommands,
  onChangeQuickCommands,
  onSendQuickCommand,
  streaming,
  onOpenApiSettings,
}: ChatPluginsTrayProps) {
  const { state: musicState, isPlaying: musicIsPlaying } = useMusicPlayer();
  const [tab, setTab] = useState<PluginPanelTab>(initialTab);
  const [customScene, setCustomScene] = useState('');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('all');
  const [newAlbumName, setNewAlbumName] = useState('');
  const [previewImg, setPreviewImg] = useState<GalleryItem | null>(null);
  const [pluginNotice, setPluginNotice] = useState('');
  const [cmdEditingId, setCmdEditingId] = useState<string | null>(null);
  const [cmdFormOpen, setCmdFormOpen] = useState(false);
  const [cmdLabel, setCmdLabel] = useState('');
  const [cmdKind, setCmdKind] = useState<QuickCommandKind>('direct');
  const [cmdTrigger, setCmdTrigger] = useState('');
  const [cmdPrompt, setCmdPrompt] = useState('');
  const [cmdPinned, setCmdPinned] = useState(false);

  // 每次重新展开面板时回到简洁宫格（除非指定了特定 tab）
  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setPluginNotice('');
      setCmdFormOpen(false);
      setCmdEditingId(null);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const activeImagePreset =
    imagePresets.find((p) => p.id === activeImagePresetId) || imagePresets[0];
  const activeVoice =
    voiceProfiles.find((v) => v.id === activeVoiceProfileId) || voiceProfiles[0];

  const handleAddImagePreset = () => {
    const created: ImagePromptPreset = {
      id: generateId('imgp'),
      name: `新风格预设 ${imagePresets.length + 1}`,
      positive: 'cinematic lighting, detailed illustration, warm atmospheric shadows',
      negative: 'text, watermark, blurry, low quality, bad anatomy',
      aspectRatio: '3:4',
    };
    onChangeImagePresets([created, ...imagePresets], created.id);
    setPluginNotice('已新建全局生图提示词预设。');
  };

  const handleAddVoiceProfile = () => {
    const created: VoiceProfile = {
      id: generateId('voice'),
      name: `新音色 ${voiceProfiles.length + 1}`,
      voiceId: 'Kore',
      styleHint: '自然温和，语调舒缓',
      speed: 1,
    };
    onChangeVoiceProfiles([created, ...voiceProfiles], created.id);
    setPluginNotice('已新建全局语音模型配置。');
  };

  const handleCreateAlbum = () => {
    const name = newAlbumName.trim();
    if (!name) return;
    const album: GalleryAlbum = {
      id: generateId('album'),
      name: name.slice(0, 24),
      createdAt: new Date().toISOString(),
    };
    onChangeGallery([...galleryAlbums, album], galleryItems);
    setNewAlbumName('');
    setSelectedAlbumId(album.id);
  };

  const filteredGallery =
    selectedAlbumId === 'all'
      ? galleryItems
      : galleryItems.filter((item) => item.albumId === selectedAlbumId);

  const downloadImage = (url: string, name: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const pinnedCount = quickCommands.filter((c) => c.pinnedToBar).length;

  const openNewCommandForm = () => {
    setCmdEditingId(null);
    setCmdLabel('');
    setCmdKind('direct');
    setCmdTrigger('');
    setCmdPrompt('');
    setCmdPinned(pinnedCount < 5);
    setCmdFormOpen(true);
    setPluginNotice('');
  };

  const openEditCommandForm = (cmd: QuickCommand) => {
    setCmdEditingId(cmd.id);
    setCmdLabel(cmd.label);
    setCmdKind(cmd.kind);
    setCmdTrigger(cmd.trigger || '');
    setCmdPrompt(cmd.prompt);
    setCmdPinned(cmd.pinnedToBar);
    setCmdFormOpen(true);
    setPluginNotice('');
  };

  const handleSaveCommand = () => {
    const label = cmdLabel.trim();
    const prompt = cmdPrompt.trim();
    const trigger = cmdTrigger.trim();
    if (!label) {
      setPluginNotice('请填写胶囊上显示的短名称。');
      return;
    }
    if (!prompt) {
      setPluginNotice(
        cmdKind === 'direct' ? '请填写要直接发送的提示词内容。' : '请填写该指令的含义与 AI 响应说明。'
      );
      return;
    }
    if (cmdKind === 'explained' && !trigger) {
      setPluginNotice('请填写指令触发词（例如：$拥抱）。');
      return;
    }

    const otherPinnedCount = quickCommands.filter(
      (c) => c.pinnedToBar && c.id !== cmdEditingId
    ).length;
    let finalPinned = cmdPinned;
    if (cmdPinned && otherPinnedCount >= 5) {
      finalPinned = false;
      setPluginNotice('模型栏最多固定 5 个快捷指令，已自动保存至全局指令列表。');
    } else {
      setPluginNotice(cmdEditingId ? '已更新快捷指令。' : '已新增全局快捷指令。');
    }

    const now = new Date().toISOString();
    if (cmdEditingId) {
      onChangeQuickCommands(
        quickCommands.map((c) =>
          c.id === cmdEditingId
            ? {
                ...c,
                label: label.slice(0, 14),
                kind: cmdKind,
                trigger: cmdKind === 'explained' ? trigger : '',
                prompt,
                pinnedToBar: finalPinned,
                updatedAt: now,
              }
            : c
        )
      );
    } else {
      const created: QuickCommand = {
        id: generateId('qc'),
        label: label.slice(0, 14),
        kind: cmdKind,
        trigger: cmdKind === 'explained' ? trigger : '',
        prompt,
        pinnedToBar: finalPinned,
        updatedAt: now,
      };
      onChangeQuickCommands([...quickCommands, created]);
    }
    setCmdFormOpen(false);
    setCmdEditingId(null);
  };

  const handleTogglePinCommand = (cmd: QuickCommand) => {
    if (!cmd.pinnedToBar && pinnedCount >= 5) {
      setPluginNotice('模型栏最多固定 5 个快捷指令，请先取消一个已固定的指令，其余指令仍可在此全局一键发送。');
      return;
    }
    onChangeQuickCommands(
      quickCommands.map((c) =>
        c.id === cmd.id
          ? { ...c, pinnedToBar: !c.pinnedToBar, updatedAt: new Date().toISOString() }
          : c
      )
    );
    setPluginNotice(
      !cmd.pinnedToBar ? `已将「${cmd.label}」固定到模型栏。` : `已将「${cmd.label}」移出模型栏（仍保留在全局列表）。`
    );
  };

  const handleDeleteCommand = (cmd: QuickCommand) => {
    onChangeQuickCommands(quickCommands.filter((c) => c.id !== cmd.id));
    if (cmdEditingId === cmd.id) {
      setCmdFormOpen(false);
      setCmdEditingId(null);
    }
    setPluginNotice(`已删除快捷指令「${cmd.label}」。`);
  };

  return (
    <div
      className="mt-2 pt-2.5 border-t flex flex-col overflow-hidden transition-all duration-200"
      style={{
        borderColor: 'var(--border-brass)',
      }}
    >
      {/* 仅在进入子功能设置页时显示返回栏，宫格首页保持微信/QQ 的极致清爽 */}
      {tab !== 'hub' && (
        <div
          className="px-1 pb-2.5 mb-2.5 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-brass)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                setTab('hub');
                setPluginNotice('');
                setCmdFormOpen(false);
                setCmdEditingId(null);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs cursor-pointer hover:opacity-80"
              style={{ color: 'var(--brass)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <ArrowLeft size={13} />
              <span>返回</span>
            </button>
            <h3 className="font-display text-sm font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
              {tab === 'image' && '生图设置（全局预设）'}
              {tab === 'gallery' && `全局图库（${galleryItems.length}）`}
              {tab === 'voice' && '语音设置（全局音色）'}
              {tab === 'commands' && `快捷指令（全局 · 已固定 ${Math.min(pinnedCount, 5)}/5）`}
              {tab === 'music' && '音乐播放器（可悬浮美化）'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="收起插件栏"
            className="p-1 rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--fg-muted)' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* 主体区域 */}
      <div
        className={
          tab === 'hub'
            ? 'py-2 px-1'
            : 'max-h-[48dvh] sm:max-h-[380px] overflow-y-auto px-0.5 pb-2 flex flex-col gap-3.5'
        }
      >
        {pluginNotice && (
          <div
            className="px-3 py-2 rounded-lg text-xs border flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-secondary)',
            }}
          >
            <span>{pluginNotice}</span>
            <button
              type="button"
              onClick={() => setPluginNotice('')}
              className="underline cursor-pointer shrink-0"
              style={{ color: 'var(--brass)' }}
            >
              关闭
            </button>
          </div>
        )}

        {/* ==================== 微信/QQ 风格图标宫格 ==================== */}
        {tab === 'hub' && (
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-y-3.5 gap-x-1.5 sm:gap-x-2 max-w-[660px] mx-auto px-0.5">
            <button
              type="button"
              onClick={() => setTab('commands')}
              className="flex flex-col items-center gap-1.5 group cursor-pointer touch-manipulation"
            >
              <span
                className="w-14 h-14 rounded-2xl border flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--brass)',
                }}
              >
                <Zap size={24} strokeWidth={1.7} />
              </span>
              <span className="text-[11px] leading-tight" style={{ color: 'var(--fg-secondary)' }}>
                快捷指令{quickCommands.length > 0 ? ` (${quickCommands.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('image')}
              className="flex flex-col items-center gap-1.5 group cursor-pointer"
            >
              <span
                className="w-14 h-14 rounded-2xl border flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--brass)',
                }}
              >
                <ImageIcon size={24} strokeWidth={1.7} />
              </span>
              <span className="text-[11px] leading-tight" style={{ color: 'var(--fg-secondary)' }}>
                生图
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('gallery')}
              className="flex flex-col items-center gap-1.5 group cursor-pointer"
            >
              <span
                className="relative w-14 h-14 rounded-2xl border flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--brass)',
                }}
              >
                <Images size={24} strokeWidth={1.7} />
              </span>
              <span className="text-[11px] leading-tight" style={{ color: 'var(--fg-secondary)' }}>
                图库{galleryItems.length > 0 ? ` (${galleryItems.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('voice')}
              className="flex flex-col items-center gap-1.5 group cursor-pointer"
            >
              <span
                className="w-14 h-14 rounded-2xl border flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--brass)',
                }}
              >
                <Mic size={24} strokeWidth={1.7} />
              </span>
              <span className="text-[11px] leading-tight" style={{ color: 'var(--fg-secondary)' }}>
                语音
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleReadAloudFullText(!readAloudFullText)}
              className="flex flex-col items-center gap-1.5 group cursor-pointer"
              title="切换朗读模式：仅台词与心理活动 / 朗读全文"
            >
              <span
                className="w-14 h-14 rounded-2xl border flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                style={{
                  backgroundColor: readAloudFullText ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                  borderColor: readAloudFullText ? 'var(--accent)' : 'var(--border-brass)',
                  color: readAloudFullText ? 'var(--accent)' : 'var(--fg-secondary)',
                }}
              >
                <Volume2 size={24} strokeWidth={1.7} />
              </span>
              <span className="text-[11px] leading-tight" style={{ color: 'var(--fg-secondary)' }}>
                {readAloudFullText ? '全文朗读' : '仅念台词'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenApiSettings();
              }}
              className="flex flex-col items-center gap-1.5 group cursor-pointer"
            >
              <span
                className="w-14 h-14 rounded-2xl border flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-secondary)',
                }}
              >
                <Settings size={22} strokeWidth={1.7} />
              </span>
              <span className="text-[11px] leading-tight" style={{ color: 'var(--fg-secondary)' }}>
                接口设置
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('music')}
              className="flex flex-col items-center gap-1.5 group cursor-pointer touch-manipulation"
              title="音乐播放器：支持直链、本地音频与可美化悬浮窗"
            >
              <span
                className="w-14 h-14 rounded-2xl border flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                style={{
                  backgroundColor:
                    musicState.floatEnabled || musicIsPlaying
                      ? 'var(--brass-glow)'
                      : 'var(--bg-elevated)',
                  borderColor:
                    musicState.floatEnabled || musicIsPlaying
                      ? 'var(--accent)'
                      : 'var(--border-brass)',
                  color:
                    musicState.floatEnabled || musicIsPlaying
                      ? 'var(--accent)'
                      : 'var(--brass)',
                }}
              >
                <Music2 size={24} strokeWidth={1.7} />
              </span>
              <span className="text-[11px] leading-tight" style={{ color: 'var(--fg-secondary)' }}>
                音乐{musicState.tracks.length > 0 ? ` (${musicState.tracks.length})` : ''}
              </span>
            </button>
          </div>
        )}

        {/* ==================== 音乐播放器插件 ==================== */}
        {tab === 'music' && <MusicPluginTab />}

          {/* ==================== 生图插件 ==================== */}
          {tab === 'image' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: 'var(--fg-secondary)' }}>
                  全局正负提示词预设（切换角色依然通用）
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenApiSettings}
                    className="underline cursor-pointer"
                    style={{ color: 'var(--brass)' }}
                  >
                    配置生图API
                  </button>
                  <button
                    type="button"
                    onClick={handleAddImagePreset}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                  >
                    <Plus size={12} />
                    <span>新增预设</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {imagePresets.map((p) => {
                  const active = activeImagePreset?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectImagePreset(p.id)}
                      className="px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-brass)',
                        backgroundColor: active ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                        color: active ? 'var(--fg-primary)' : 'var(--fg-secondary)',
                      }}
                    >
                      {p.name} · {p.aspectRatio}
                    </button>
                  );
                })}
              </div>

              {activeImagePreset && (
                <div
                  className="rounded-xl p-4 border flex flex-col gap-3"
                  style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={activeImagePreset.name}
                      onChange={(e) =>
                        onChangeImagePresets(
                          imagePresets.map((p) =>
                            p.id === activeImagePreset.id ? { ...p, name: e.target.value } : p
                          )
                        )
                      }
                      placeholder="预设名称"
                      className="sm:col-span-2 px-3 py-1.5 text-xs rounded-lg border outline-none"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                    />
                    <select
                      value={activeImagePreset.aspectRatio}
                      onChange={(e) =>
                        onChangeImagePresets(
                          imagePresets.map((p) =>
                            p.id === activeImagePreset.id
                              ? { ...p, aspectRatio: e.target.value as ImagePromptPreset['aspectRatio'] }
                              : p
                          )
                        )
                      }
                      className="px-2.5 py-1.5 text-xs rounded-lg border outline-none"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                    >
                      <option value="3:4">3:4 竖版立绘</option>
                      <option value="1:1">1:1 方形</option>
                      <option value="4:3">4:3 横版场景</option>
                      <option value="9:16">9:16 手机壁纸</option>
                      <option value="16:9">16:9 宽屏插图</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                      正向提示词（画风、光影、质感）
                    </label>
                    <textarea
                      rows={2}
                      value={activeImagePreset.positive}
                      onChange={(e) =>
                        onChangeImagePresets(
                          imagePresets.map((p) =>
                            p.id === activeImagePreset.id ? { ...p, positive: e.target.value } : p
                          )
                        )
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg border outline-none resize-y"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                      负向提示词（不想出现的元素）
                    </label>
                    <textarea
                      rows={2}
                      value={activeImagePreset.negative}
                      onChange={(e) =>
                        onChangeImagePresets(
                          imagePresets.map((p) =>
                            p.id === activeImagePreset.id ? { ...p, negative: e.target.value } : p
                          )
                        )
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg border outline-none resize-y"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                    />
                  </div>
                  {imagePresets.length > 1 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          const next = imagePresets.filter((p) => p.id !== activeImagePreset.id);
                          onChangeImagePresets(next, next[0]?.id || '');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] cursor-pointer"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 size={12} />
                        <span>删除此预设</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-xl p-4 border flex flex-col gap-2.5" style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}>
                <label className="block text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                  补充画面描述（留空则自动识别最新一条 AI 回复生成）
                </label>
                {lastReplyPreview && (
                  <p className="text-[11px] line-clamp-2" style={{ color: 'var(--fg-muted)' }}>
                    当前将识别：{lastReplyPreview}
                  </p>
                )}
                <textarea
                  rows={2}
                  value={customScene}
                  onChange={(e) => setCustomScene(e.target.value)}
                  placeholder="可选：手动补充镜头、表情、服装或场景关键词……"
                  className="w-full px-3 py-2 text-xs rounded-lg border outline-none resize-y"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                />
                <button
                  type="button"
                  disabled={generatingImage || !activeImagePreset}
                  onClick={async () => {
                    if (!activeImagePreset) return;
                    try {
                      await onGenerateImageForLastReply(customScene, activeImagePreset);
                      setCustomScene('');
                      onClose();
                    } catch (err) {
                      setPluginNotice(err instanceof Error ? err.message : '生成失败，请稍后重试。');
                    }
                  }}
                  className="w-full py-2.5 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <Sparkles size={14} />
                  <span>{generatingImage ? '正在绘制画面…' : '在最新 AI 回复下方生成配图'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ==================== 图库插件（全局收藏与分组） ==================== */}
          {tab === 'gallery' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newAlbumName}
                  onChange={(e) => setNewAlbumName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateAlbum();
                  }}
                  placeholder="新建图库分组名称"
                  className="flex-1 min-w-[160px] px-3 py-1.5 text-xs rounded-lg border outline-none"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                />
                <button
                  type="button"
                  onClick={handleCreateAlbum}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <FolderPlus size={13} />
                  <span>建组</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedAlbumId('all')}
                  className="px-3 py-1 text-xs rounded-lg border cursor-pointer"
                  style={{
                    borderColor: selectedAlbumId === 'all' ? 'var(--accent)' : 'var(--border-brass)',
                    backgroundColor: selectedAlbumId === 'all' ? 'var(--brass-glow)' : 'transparent',
                    color: 'var(--fg-primary)',
                  }}
                >
                  全部（{galleryItems.length}）
                </button>
                {galleryAlbums.map((album) => {
                  const count = galleryItems.filter((i) => i.albumId === album.id).length;
                  const active = selectedAlbumId === album.id;
                  return (
                    <div key={album.id} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => setSelectedAlbumId(album.id)}
                        className="px-3 py-1 text-xs rounded-lg border cursor-pointer"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border-brass)',
                          backgroundColor: active ? 'var(--brass-glow)' : 'transparent',
                          color: 'var(--fg-primary)',
                        }}
                      >
                        {album.name}（{count}）
                      </button>
                      {galleryAlbums.length > 1 && album.id !== 'album-default' && (
                        <button
                          type="button"
                          onClick={() => {
                            const fallbackAlbum = galleryAlbums.find((a) => a.id !== album.id)?.id || 'album-default';
                            onChangeGallery(
                              galleryAlbums.filter((a) => a.id !== album.id),
                              galleryItems.map((i) =>
                                i.albumId === album.id ? { ...i, albumId: fallbackAlbum } : i
                              )
                            );
                            if (selectedAlbumId === album.id) setSelectedAlbumId('all');
                          }}
                          className="ml-0.5 p-1 cursor-pointer opacity-60 hover:opacity-100"
                          style={{ color: 'var(--danger)' }}
                          title="删除分组（图片自动移入其他组）"
                        >
                          <X size={11} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {filteredGallery.length === 0 ? (
                <div className="rounded-xl p-10 text-center border" style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}>
                  <Images size={26} className="mx-auto mb-2 opacity-50" style={{ color: 'var(--brass)' }} />
                  <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                    当前分组还没有收藏的图片。在聊天里生图后点击「收藏」即可保存至此。
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {filteredGallery.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl overflow-hidden border flex flex-col"
                      style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewImg(item)}
                        className="aspect-[3/4] w-full overflow-hidden cursor-pointer"
                      >
                        <img
                          src={item.url}
                          alt={item.prompt.slice(0, 24)}
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <div className="p-2 flex flex-col gap-1.5">
                        <select
                          value={item.albumId}
                          onChange={(e) =>
                            onChangeGallery(
                              galleryAlbums,
                              galleryItems.map((gi) =>
                                gi.id === item.id ? { ...gi, albumId: e.target.value } : gi
                              )
                            )
                          }
                          className="w-full px-1.5 py-1 text-[10px] rounded border outline-none"
                          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                        >
                          {galleryAlbums.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] truncate" style={{ color: 'var(--fg-muted)' }}>
                            {item.charName || '收藏'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => downloadImage(item.url, `nocturne-${item.id}`)}
                              className="p-1 cursor-pointer"
                              style={{ color: 'var(--brass)' }}
                              title="下载图片"
                            >
                              <Download size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onChangeGallery(
                                  galleryAlbums,
                                  galleryItems.filter((gi) => gi.id !== item.id)
                                )
                              }
                              className="p-1 cursor-pointer"
                              style={{ color: 'var(--danger)' }}
                              title="移除收藏"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ==================== 语音插件 ==================== */}
          {tab === 'voice' && (
            <div className="flex flex-col gap-4">
              <div
                className="rounded-xl p-4 border flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <div>
                  <p className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                    开启朗读全文模式
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                    关闭时仅念角色说出的话与心理活动（跳过环境与动作描写）；开启后朗读全部正文。
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={readAloudFullText}
                  onChange={(e) => onToggleReadAloudFullText(e.target.checked)}
                  className="accent-[#c9a26b] w-4 h-4 shrink-0"
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: 'var(--fg-secondary)' }}>
                  全局音色模型配置（跨角色通用）
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={onOpenApiSettings} className="underline cursor-pointer" style={{ color: 'var(--brass)' }}>
                    配置语音API
                  </button>
                  <button
                    type="button"
                    onClick={handleAddVoiceProfile}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                  >
                    <Plus size={12} />
                    <span>新增音色</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {voiceProfiles.map((v) => {
                  const active = activeVoice?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVoiceProfile(v.id)}
                      className="px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-brass)',
                        backgroundColor: active ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                        color: active ? 'var(--fg-primary)' : 'var(--fg-secondary)',
                      }}
                    >
                      {v.name}
                    </button>
                  );
                })}
              </div>

              {activeVoice && (
                <div
                  className="rounded-xl p-4 border flex flex-col gap-3"
                  style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                        音色备注名
                      </label>
                      <input
                        type="text"
                        value={activeVoice.name}
                        onChange={(e) =>
                          onChangeVoiceProfiles(
                            voiceProfiles.map((v) =>
                              v.id === activeVoice.id ? { ...v, name: e.target.value } : v
                            )
                          )
                        }
                        className="w-full px-3 py-1.5 text-xs rounded-lg border outline-none"
                        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                        音色 ID（如 Kore/Charon/Puck/Zephyr/alloy）
                      </label>
                      <input
                        type="text"
                        value={activeVoice.voiceId}
                        onChange={(e) =>
                          onChangeVoiceProfiles(
                            voiceProfiles.map((v) =>
                              v.id === activeVoice.id ? { ...v, voiceId: e.target.value } : v
                            )
                          )
                        }
                        className="w-full px-3 py-1.5 text-xs font-mono-code rounded-lg border outline-none"
                        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--fg-muted)' }}>
                      语气与情绪描述（Gemini TTS 生效）
                    </label>
                    <input
                      type="text"
                      value={activeVoice.styleHint}
                      onChange={(e) =>
                        onChangeVoiceProfiles(
                          voiceProfiles.map((v) =>
                            v.id === activeVoice.id ? { ...v, styleHint: e.target.value } : v
                          )
                        )
                      }
                      className="w-full px-3 py-1.5 text-xs rounded-lg border outline-none"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="text-[11px] inline-flex items-center gap-2" style={{ color: 'var(--fg-secondary)' }}>
                      <span>语速：{activeVoice.speed.toFixed(2)}x</span>
                      <input
                        type="range"
                        min={0.75}
                        max={1.3}
                        step={0.05}
                        value={activeVoice.speed}
                        onChange={(e) =>
                          onChangeVoiceProfiles(
                            voiceProfiles.map((v) =>
                              v.id === activeVoice.id
                                ? { ...v, speed: Number(e.target.value) }
                                : v
                            )
                          )
                        }
                        className="accent-[#c9a26b]"
                      />
                    </label>
                    <div className="flex items-center gap-2">
                      {voiceProfiles.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = voiceProfiles.filter((v) => v.id !== activeVoice.id);
                            onChangeVoiceProfiles(next, next[0]?.id || '');
                          }}
                          className="text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          style={{ color: 'var(--danger)' }}
                        >
                          <Trash2 size={12} />
                          <span>删除</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={testingVoice}
                        onClick={async () => {
                          try {
                            await onTestVoice(activeVoice);
                            setPluginNotice('正在试听音色。');
                          } catch (err) {
                            setPluginNotice(err instanceof Error ? err.message : '试听失败。');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer disabled:opacity-60"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                      >
                        <Volume2 size={13} />
                        <span>{testingVoice ? '合成中…' : '试听此音色'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== 全局快捷指令插件 ==================== */}
          {tab === 'commands' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: 'var(--fg-secondary)' }}>
                  最多固定 5 个到模型栏，其余指令仍可在此全局一键发送
                </span>
                <button
                  type="button"
                  onClick={openNewCommandForm}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border shrink-0 cursor-pointer"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--brass)',
                  }}
                >
                  <Plus size={12} />
                  <span>新增指令</span>
                </button>
              </div>

              {cmdFormOpen && (
                <div
                  className="rounded-xl border p-3 flex flex-col gap-2.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--accent)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                      {cmdEditingId ? '编辑快捷指令' : '新建快捷指令'}
                    </span>
                    <div
                      className="inline-flex rounded-lg p-0.5 border text-[11px]"
                      style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <button
                        type="button"
                        onClick={() => setCmdKind('direct')}
                        className="px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                        style={{
                          backgroundColor: cmdKind === 'direct' ? 'var(--accent)' : 'transparent',
                          color: cmdKind === 'direct' ? 'var(--accent-fg)' : 'var(--fg-secondary)',
                        }}
                      >
                        $+提示词 / 纯提示词
                      </button>
                      <button
                        type="button"
                        onClick={() => setCmdKind('explained')}
                        className="px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                        style={{
                          backgroundColor: cmdKind === 'explained' ? 'var(--accent)' : 'transparent',
                          color: cmdKind === 'explained' ? 'var(--accent-fg)' : 'var(--fg-secondary)',
                        }}
                      >
                        指令 + 响应说明
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-secondary)' }}>
                      <span>胶囊显示名称（建议 2–6 字）</span>
                      <input
                        type="text"
                        maxLength={14}
                        value={cmdLabel}
                        onChange={(e) => setCmdLabel(e.target.value)}
                        placeholder={cmdKind === 'direct' ? '如：推进剧情' : '如：拥抱'}
                        className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-brass)',
                          color: 'var(--fg-primary)',
                        }}
                      />
                    </label>

                    {cmdKind === 'explained' && (
                      <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-secondary)' }}>
                        <span>发送 / 触发指令文本</span>
                        <input
                          type="text"
                          maxLength={32}
                          value={cmdTrigger}
                          onChange={(e) => setCmdTrigger(e.target.value)}
                          placeholder="如：$拥抱"
                          className="rounded-lg border px-2.5 py-1.5 text-xs font-mono-code outline-none"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-brass)',
                            color: 'var(--fg-primary)',
                          }}
                        />
                      </label>
                    )}
                  </div>

                  <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-secondary)' }}>
                    <span>
                      {cmdKind === 'direct'
                        ? '直接发送的提示词内容（可带 $ 前缀或纯提示词）'
                        : '解释指令含义与 AI 应如何响应（聊天气泡仅显示触发词，发送给 AI 时附带本说明）'}
                    </span>
                    <textarea
                      rows={3}
                      value={cmdPrompt}
                      onChange={(e) => setCmdPrompt(e.target.value)}
                      placeholder={
                        cmdKind === 'direct'
                          ? '例如：$推进剧情 请顺着当前氛围自然推进下一步剧情，加入更多动作细节。'
                          : '例如：含义：用户走近并轻轻拥抱了你。响应要求：结合角色性格与关系，写出自然的动作与回应。'
                      }
                      className="rounded-lg border px-2.5 py-1.5 text-xs outline-none resize-y leading-relaxed"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <label
                      className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer select-none"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      <input
                        type="checkbox"
                        checked={cmdPinned}
                        onChange={(e) => setCmdPinned(e.target.checked)}
                        className="accent-[var(--accent)]"
                      />
                      <span>
                        固定到聊天模型栏（当前 {Math.min(pinnedCount, 5)}/5）
                      </span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCmdFormOpen(false);
                          setCmdEditingId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg border text-xs cursor-pointer"
                        style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveCommand}
                        className="px-3 py-1 rounded-lg text-xs font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                      >
                        保存指令
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {quickCommands.length === 0 ? (
                <div
                  className="rounded-xl border border-dashed py-6 px-4 text-center text-xs"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
                >
                  暂无快捷指令，点击右上角「新增指令」创建。
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {quickCommands.map((cmd) => (
                    <div
                      key={cmd.id}
                      className="rounded-xl border px-3 py-2 flex items-start justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: cmd.pinnedToBar ? 'var(--accent)' : 'var(--border-brass)',
                      }}
                    >
                      <button
                        type="button"
                        disabled={streaming}
                        onClick={() => onSendQuickCommand(cmd)}
                        title="点击立即发送此快捷指令"
                        className="flex-1 min-w-0 text-left flex flex-col gap-1 cursor-pointer disabled:opacity-50 group"
                      >
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span
                            className="inline-flex items-center gap-1 text-xs font-medium group-hover:underline"
                            style={{ color: 'var(--fg-primary)' }}
                          >
                            <Send size={11} style={{ color: 'var(--brass)' }} />
                            <span>{cmd.label}</span>
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] border"
                            style={{
                              borderColor: 'var(--border-brass)',
                              color: 'var(--brass)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
                          >
                            {cmd.kind === 'direct' ? '提示词' : '说明指令'}
                          </span>
                          {cmd.kind === 'explained' && cmd.trigger && (
                            <span
                              className="text-[10px] font-mono-code"
                              style={{ color: 'var(--accent)' }}
                            >
                              {cmd.trigger}
                            </span>
                          )}
                          {cmd.pinnedToBar && (
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px]"
                              style={{
                                backgroundColor: 'var(--brass-glow)',
                                color: 'var(--accent)',
                              }}
                            >
                              已固定
                            </span>
                          )}
                        </div>
                        <p
                          className="text-[11px] line-clamp-2 leading-relaxed"
                          style={{ color: 'var(--fg-muted)' }}
                        >
                          {cmd.prompt}
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleTogglePinCommand(cmd)}
                          title={cmd.pinnedToBar ? '移出模型栏' : '固定到模型栏（最多 5 个）'}
                          className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85"
                          style={{
                            borderColor: cmd.pinnedToBar ? 'var(--accent)' : 'var(--border-brass)',
                            backgroundColor: cmd.pinnedToBar ? 'var(--brass-glow)' : 'transparent',
                            color: cmd.pinnedToBar ? 'var(--accent)' : 'var(--fg-muted)',
                          }}
                        >
                          <Pin size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCommandForm(cmd)}
                          title="编辑"
                          className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85"
                          style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCommand(cmd)}
                          title="删除"
                          className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85"
                          style={{ borderColor: 'var(--border-brass)', color: 'var(--danger)' }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

      {/* 图库大图预览弹窗 */}
      {previewImg && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(8, 3, 6, 0.88)' }}
          onClick={(e) => {
            e.stopPropagation();
            setPreviewImg(null);
          }}
        >
          <div className="max-w-[520px] w-full flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
            <img
              src={previewImg.url}
              alt="图库预览"
              className="w-full max-h-[75dvh] object-contain rounded-xl border"
              style={{ borderColor: 'var(--border-brass)' }}
            />
            <div className="flex items-center justify-between gap-2 text-xs text-[#f2e8dc]">
              <span className="truncate opacity-80">{previewImg.presetName || '收藏配图'}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadImage(previewImg.url, `nocturne-${previewImg.id}`)}
                  className="px-3 py-1.5 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)' }}
                >
                  <Download size={13} />
                  <span>下载</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewImg(null)}
                  className="px-3 py-1.5 rounded-lg cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  关闭
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
