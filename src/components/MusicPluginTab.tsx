import {
  Disc3,
  Link2,
  ListMusic,
  Loader2,
  Music2,
  Palette,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  ALLOWED_AUDIO_ACCEPT,
  formatAudioFileSize,
  formatAudioTime,
  MUSIC_ACCENT_SWATCHES,
  MUSIC_FLOAT_PRESETS,
} from '../utils/musicStore';
import { useMusicPlayer } from './MusicPlayerContext';

type MusicSubTab = 'player' | 'add' | 'style';

export function MusicPluginTab() {
  const {
    state,
    activeTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    error,
    togglePlay,
    selectTrack,
    playPrev,
    playNext,
    seek,
    setVolume,
    cycleLoopMode,
    setFloatEnabled,
    setFloatMinimized,
    setFloatPos,
    updateFloatTheme,
    resetFloatTheme,
    addUrlTrack,
    addFileTrack,
    removeTrack,
    clearError,
  } = useMusicPlayer();

  const [subTab, setSubTab] = useState<MusicSubTab>('player');
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [artistInput, setArtistInput] = useState('');
  const [coverInput, setCoverInput] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const progressPercent = (progressRatio * 100).toFixed(2);
  const floatTheme = state.floatTheme;

  const handleAddUrl = async () => {
    setFeedback('');
    clearError();
    setBusy(true);
    try {
      const res = await addUrlTrack({
        url: urlInput,
        title: titleInput,
        artist: artistInput,
        coverUrl: coverInput,
        autoPlay: true,
      });
      if (!res.ok) {
        setFeedback(res.error);
        return;
      }
      setUrlInput('');
      setTitleInput('');
      setArtistInput('');
      setCoverInput('');
      setFeedback('已添加在线音乐并开启悬浮播放器。');
      setSubTab('player');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback('');
    clearError();
    setBusy(true);
    try {
      const res = await addFileTrack(file, {
        title: titleInput,
        artist: artistInput,
        coverUrl: coverInput,
        autoPlay: true,
      });
      if (!res.ok) {
        setFeedback(res.error);
        return;
      }
      setTitleInput('');
      setArtistInput('');
      setCoverInput('');
      setFeedback(`已导入「${file.name}」并开启悬浮播放器。`);
      setSubTab('player');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* 顶部悬浮开关 + 三个分段按钮 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-lg border"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-brass)',
          }}
        >
          {(
            [
              { id: 'player', label: '播放与歌单', icon: <ListMusic size={12} /> },
              { id: 'add', label: '添加音乐', icon: <Upload size={12} /> },
              { id: 'style', label: '悬浮美化', icon: <Palette size={12} /> },
            ] as const
          ).map((item) => {
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSubTab(item.id);
                  setFeedback('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs whitespace-nowrap cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-fg)' : 'var(--fg-secondary)',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setFloatEnabled(!state.floatEnabled)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs whitespace-nowrap cursor-pointer transition-colors"
          style={{
            borderColor: state.floatEnabled ? 'var(--accent)' : 'var(--border-brass)',
            backgroundColor: state.floatEnabled ? 'var(--brass-glow)' : 'var(--bg-elevated)',
            color: state.floatEnabled ? 'var(--brass)' : 'var(--fg-secondary)',
          }}
        >
          <Disc3 size={13} />
          <span>{state.floatEnabled ? '悬浮已开启' : '开启悬浮窗'}</span>
        </button>
      </div>

      {(error || feedback) && (
        <div
          className="px-3 py-2 rounded-lg text-xs border flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: error ? 'var(--danger)' : 'var(--border-brass)',
            color: error ? 'var(--danger)' : 'var(--fg-secondary)',
          }}
        >
          <span className="min-w-0 break-words">{error || feedback}</span>
          <button
            type="button"
            onClick={() => {
              clearError();
              setFeedback('');
            }}
            className="underline cursor-pointer shrink-0"
            style={{ color: 'var(--brass)' }}
          >
            关闭
          </button>
        </div>
      )}

      {/* ==================== 播放与歌单 ==================== */}
      {subTab === 'player' && (
        <div className="flex flex-col gap-3">
          <div
            className="rounded-xl border p-3 flex flex-col gap-2.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
              ['--music-accent' as string]: 'var(--accent)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-full border shrink-0 overflow-hidden flex items-center justify-center ${
                  isPlaying && floatTheme.spinCover ? 'animate-music-spin' : ''
                }`}
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--brass)',
                }}
              >
                {activeTrack?.coverUrl ? (
                  <img
                    src={activeTrack.coverUrl}
                    alt={activeTrack.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Music2 size={18} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
                  {activeTrack ? activeTrack.title : '尚未添加音乐'}
                </p>
                <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  {activeTrack
                    ? `${activeTrack.artist || (activeTrack.source === 'upload' ? '本地上传' : '在线链接')}${
                        activeTrack.sizeBytes ? ` · ${formatAudioFileSize(activeTrack.sizeBytes)}` : ''
                      }`
                    : '切换到「添加音乐」放入链接或上传本地音频'}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void playPrev()}
                  disabled={state.tracks.length < 2}
                  aria-label="上一首"
                  className="w-8 h-8 rounded-lg border inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  <SkipBack size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => void togglePlay()}
                  disabled={!activeTrack && state.tracks.length === 0}
                  aria-label={isPlaying ? '暂停' : '播放'}
                  className="w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer disabled:opacity-45 active:scale-95 transition-transform"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  {isLoading ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : isPlaying ? (
                    <Pause size={15} fill="currentColor" />
                  ) : (
                    <Play size={15} fill="currentColor" className="translate-x-[1px]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void playNext()}
                  disabled={state.tracks.length < 2}
                  aria-label="下一首"
                  className="w-8 h-8 rounded-lg border inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  <SkipForward size={14} />
                </button>
              </div>
            </div>

            {/* 进度条 */}
            <div className="flex items-center gap-2">
              <span
                className="text-[11px] font-mono-code tabular-nums w-10 text-left shrink-0"
                style={{ color: 'var(--fg-muted)' }}
              >
                {formatAudioTime(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 100}
                step={0.1}
                value={duration > 0 ? Math.min(currentTime, duration) : 0}
                disabled={duration <= 0}
                onChange={(e) => seek(Number(e.target.value))}
                aria-label="调节播放进度"
                className="nocturne-music-range flex-1 min-w-0 disabled:opacity-40"
                style={{
                  background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${progressPercent}%, var(--border-brass) ${progressPercent}%, var(--border-brass) 100%)`,
                }}
              />
              <span
                className="text-[11px] font-mono-code tabular-nums w-10 text-right shrink-0"
                style={{ color: 'var(--fg-muted)' }}
              >
                {formatAudioTime(duration)}
              </span>
            </div>

            {/* 音量与循环 */}
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <div className="flex items-center gap-2 flex-1 min-w-0 max-w-[180px]">
                <button
                  type="button"
                  onClick={() => setVolume(state.volume > 0 ? 0 : 0.78)}
                  aria-label={state.volume > 0 ? '静音' : '取消静音'}
                  className="cursor-pointer shrink-0"
                  style={{ color: 'var(--fg-secondary)' }}
                >
                  {state.volume <= 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={state.volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="音量"
                  className="nocturne-music-range flex-1 min-w-0"
                  style={{
                    background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${Math.round(
                      state.volume * 100
                    )}%, var(--border-brass) ${Math.round(
                      state.volume * 100
                    )}%, var(--border-brass) 100%)`,
                  }}
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={cycleLoopMode}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  {state.loopMode === 'one' ? <Repeat1 size={12} /> : <Repeat size={12} />}
                  <span>
                    {state.loopMode === 'all'
                      ? '列表循环'
                      : state.loopMode === 'one'
                      ? '单曲循环'
                      : '顺序播放'}
                  </span>
                </button>
                {state.floatEnabled && (
                  <button
                    type="button"
                    onClick={() => setFloatMinimized(!state.floatMinimized)}
                    className="px-2 py-1 rounded-md border text-[11px] cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                  >
                    {state.floatMinimized ? '展开悬浮' : '缩成唱片'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 歌单 */}
          {state.tracks.length === 0 ? (
            <div
              className="rounded-xl border border-dashed px-4 py-5 text-center text-xs"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
            >
              歌单还是空的。点上方「添加音乐」，粘贴音频直链或上传 .mp3 / .wav / .ogg / .opus（≤10MB）。
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {state.tracks.map((track) => {
                const isActive = activeTrack?.id === track.id;
                return (
                  <div
                    key={track.id}
                    className="rounded-lg border px-2.5 py-2 flex items-center gap-2.5 transition-colors"
                    style={{
                      borderColor: isActive ? 'var(--accent)' : 'var(--border-brass)',
                      backgroundColor: isActive ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => void selectTrack(track.id, true)}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <span
                        className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: isActive ? 'var(--accent)' : 'var(--bg-surface)',
                          color: isActive ? 'var(--accent-fg)' : 'var(--brass)',
                        }}
                      >
                        {isActive && isPlaying ? <Pause size={12} /> : <Play size={12} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className="text-xs font-medium truncate"
                          style={{ color: isActive ? 'var(--fg-primary)' : 'var(--fg-secondary)' }}
                        >
                          {track.title}
                        </p>
                        <p className="text-[10px] truncate mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                          {track.source === 'upload' ? '本地上传' : '在线链接'}
                          {track.artist ? ` · ${track.artist}` : ''}
                          {track.sizeBytes ? ` · ${formatAudioFileSize(track.sizeBytes)}` : ''}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void removeTrack(track.id)}
                      aria-label={`删除 ${track.title}`}
                      className="p-1.5 rounded-md cursor-pointer opacity-70 hover:opacity-100 shrink-0"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== 添加音乐 ==================== */}
      {subTab === 'add' && (
        <div className="flex flex-col gap-3">
          {/* 可选信息 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="曲目名称（可选，留空自动识别）"
              className="w-full min-w-0 px-3 py-2 text-xs rounded-lg border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            <input
              type="text"
              value={artistInput}
              onChange={(e) => setArtistInput(e.target.value)}
              placeholder="歌手或备注（可选）"
              className="w-full min-w-0 px-3 py-2 text-xs rounded-lg border outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
          </div>

          <input
            type="url"
            value={coverInput}
            onChange={(e) => setCoverInput(e.target.value)}
            placeholder="封面图链接（可选，https://... 用于旋转封面）"
            className="w-full min-w-0 px-3 py-2 text-xs rounded-lg border outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          />

          {/* 在线音乐链接 */}
          <div
            className="rounded-xl border p-3 flex flex-col gap-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
            }}
          >
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
              <Link2 size={13} style={{ color: 'var(--brass)' }} />
              <span>放入音乐直链</span>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleAddUrl();
                }}
                placeholder="https://example.com/music.mp3"
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
              <button
                type="button"
                disabled={busy || !urlInput.trim()}
                onClick={() => void handleAddUrl()}
                className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {busy ? '处理中…' : '添加并播放'}
              </button>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              支持公开可直连访问的 .mp3 / .wav / .ogg / .opus 音频地址。
            </p>
          </div>

          {/* 上传本地音频 */}
          <div
            className="rounded-xl border p-3 flex flex-col gap-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                <Upload size={13} style={{ color: 'var(--brass)' }} />
                <span>上传本地音乐</span>
              </div>
              <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                最大 10 MB
              </span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept={ALLOWED_AUDIO_ACCEPT}
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="w-full py-2.5 px-3 rounded-lg border border-dashed text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-45"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-input)',
                color: 'var(--brass)',
              }}
            >
              <Upload size={14} />
              <span>选择本地音频（.mp3 / .wav / .ogg / .opus）</span>
            </button>
            <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              音频仅保存在你的浏览器本地存储中，不上传服务器，静态部署也可离线播放。
            </p>
          </div>
        </div>
      )}

      {/* ==================== 悬浮美化 ==================== */}
      {subTab === 'style' && (
        <div className="flex flex-col gap-3">
          {/* 预设风格 */}
          <div>
            <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--fg-primary)' }}>
              悬浮样式预设
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {MUSIC_FLOAT_PRESETS.map((preset) => {
                const active = floatTheme.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      updateFloatTheme({ preset: preset.id });
                      if (!state.floatEnabled) setFloatEnabled(true);
                    }}
                    className="px-2.5 py-2 rounded-lg border text-left cursor-pointer transition-colors"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border-brass)',
                      backgroundColor: active ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                    }}
                  >
                    <p
                      className="text-xs font-medium truncate"
                      style={{ color: active ? 'var(--brass)' : 'var(--fg-primary)' }}
                    >
                      {preset.label}
                    </p>
                    <p className="text-[10px] truncate mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                      {preset.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 强调色 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
              强调色
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {MUSIC_ACCENT_SWATCHES.map((sw) => {
                const active = floatTheme.accentColor === sw.value;
                return (
                  <button
                    key={sw.label}
                    type="button"
                    onClick={() => updateFloatTheme({ accentColor: sw.value })}
                    title={sw.label}
                    className="px-2 py-1 rounded-md border text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border-brass)',
                      backgroundColor: active ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                      color: 'var(--fg-secondary)',
                    }}
                  >
                    {sw.value && (
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: sw.value }}
                      />
                    )}
                    <span>{sw.label}</span>
                  </button>
                );
              })}
              <input
                type="color"
                aria-label="自定义强调色"
                value={floatTheme.accentColor || '#c9a26b'}
                onChange={(e) => updateFloatTheme({ accentColor: e.target.value })}
                className="w-7 h-7 rounded cursor-pointer border bg-transparent"
                style={{ borderColor: 'var(--border-brass)' }}
              />
            </div>
          </div>

          {/* 外观参数滑块 */}
          <div
            className="rounded-xl border p-3 grid grid-cols-1 sm:grid-cols-2 gap-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
              ['--music-accent' as string]: 'var(--accent)',
            }}
          >
            <label className="flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--fg-secondary)' }}>透明度</span>
                <span className="font-mono-code tabular-nums" style={{ color: 'var(--fg-muted)' }}>
                  {Math.round(floatTheme.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.45}
                max={1}
                step={0.01}
                value={floatTheme.opacity}
                onChange={(e) => updateFloatTheme({ opacity: Number(e.target.value) })}
                className="nocturne-music-range w-full"
                style={{ background: 'var(--border-brass)' }}
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--fg-secondary)' }}>毛玻璃模糊</span>
                <span className="font-mono-code tabular-nums" style={{ color: 'var(--fg-muted)' }}>
                  {floatTheme.blurPx}px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                step={1}
                value={floatTheme.blurPx}
                onChange={(e) => updateFloatTheme({ blurPx: Number(e.target.value) })}
                className="nocturne-music-range w-full"
                style={{ background: 'var(--border-brass)' }}
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--fg-secondary)' }}>圆角</span>
                <span className="font-mono-code tabular-nums" style={{ color: 'var(--fg-muted)' }}>
                  {floatTheme.radiusPx}px
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={32}
                step={1}
                value={floatTheme.radiusPx}
                onChange={(e) => updateFloatTheme({ radiusPx: Number(e.target.value) })}
                className="nocturne-music-range w-full"
                style={{ background: 'var(--border-brass)' }}
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--fg-secondary)' }}>缩放大小</span>
                <span className="font-mono-code tabular-nums" style={{ color: 'var(--fg-muted)' }}>
                  {Math.round(floatTheme.scale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.2}
                step={0.01}
                value={floatTheme.scale}
                onChange={(e) => updateFloatTheme({ scale: Number(e.target.value) })}
                className="nocturne-music-range w-full"
                style={{ background: 'var(--border-brass)' }}
              />
            </label>
          </div>

          {/* 开关项与位置重置 */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'spinCover', label: '封面旋转' },
                { key: 'showProgressBar', label: '悬浮进度条' },
                { key: 'showTitle', label: '显示歌名' },
              ] as const
            ).map((opt) => {
              const on = floatTheme[opt.key];
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => updateFloatTheme({ [opt.key]: !on })}
                  className="px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors"
                  style={{
                    borderColor: on ? 'var(--accent)' : 'var(--border-brass)',
                    backgroundColor: on ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                    color: on ? 'var(--brass)' : 'var(--fg-secondary)',
                  }}
                >
                  {opt.label}：{on ? '开' : '关'}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setFloatPos(null)}
              className="px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
            >
              重置位置
            </button>

            <button
              type="button"
              onClick={resetFloatTheme}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
            >
              <RotateCcw size={12} />
              <span>恢复默认</span>
            </button>
          </div>

          {/* 自定义悬浮 CSS */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium" style={{ color: 'var(--fg-primary)' }}>
                自定义悬浮 CSS（仅作用于悬浮播放器）
              </span>
              {floatTheme.customCss && (
                <button
                  type="button"
                  onClick={() => updateFloatTheme({ customCss: '' })}
                  className="text-[11px] underline cursor-pointer"
                  style={{ color: 'var(--brass)' }}
                >
                  清空
                </button>
              )}
            </div>
            <textarea
              rows={3}
              value={floatTheme.customCss}
              onChange={(e) => updateFloatTheme({ customCss: e.target.value })}
              placeholder={`.nocturne-music-title { letter-spacing: 0.04em; }\n.nocturne-music-play-btn { box-shadow: 0 0 12px rgba(201,162,107,0.5); }`}
              className="w-full px-3 py-2 text-xs font-mono-code rounded-lg border outline-none resize-y"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            <p className="text-[10px]" style={{ color: 'var(--fg-muted)' }}>
              可用选择器：.nocturne-music-disc、.nocturne-music-title、.nocturne-music-progress、.nocturne-music-btn、.nocturne-music-play-btn
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
