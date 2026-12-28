import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { MusicFloatTheme, MusicPlayerState, MusicTrack } from '../types/nocturne';
import {
  createDefaultMusicPlayerState,
  deleteAudioBlob,
  getAudioBlob,
  saveAudioBlob,
  stripAudioExtension,
  validateAudioFile,
  validateAudioUrl,
  validateOptionalImageUrl,
} from '../utils/musicStore';
import { generateId } from '../utils/storage';

interface MusicPlayerContextValue {
  state: MusicPlayerState;
  activeTrack: MusicTrack | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  error: string;
  togglePlay: () => Promise<void>;
  selectTrack: (trackId: string, autoPlay?: boolean) => Promise<void>;
  playPrev: () => Promise<void>;
  playNext: () => Promise<void>;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  cycleLoopMode: () => void;
  setFloatEnabled: (enabled: boolean) => void;
  setFloatMinimized: (minimized: boolean) => void;
  setFloatPos: (pos: { x: number; y: number } | null) => void;
  updateFloatTheme: (patch: Partial<MusicFloatTheme>) => void;
  resetFloatTheme: () => void;
  addUrlTrack: (input: {
    url: string;
    title?: string;
    artist?: string;
    coverUrl?: string;
    autoPlay?: boolean;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  addFileTrack: (
    file: File,
    meta?: { title?: string; artist?: string; coverUrl?: string; autoPlay?: boolean }
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  removeTrack: (trackId: string) => Promise<void>;
  clearError: () => void;
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

interface MusicPlayerProviderProps {
  value: MusicPlayerState | undefined;
  onChange: (updater: (prev: MusicPlayerState) => MusicPlayerState) => void;
  children: ReactNode;
}

export function MusicPlayerProvider({
  value,
  onChange,
  children,
}: MusicPlayerProviderProps) {
  const defaultState = useMemo(() => createDefaultMusicPlayerState(), []);
  const state = value ?? defaultState;
  const stateRef = useRef(state);
  stateRef.current = state;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadedTrackIdRef = useRef<string>('');
  const loadSeqRef = useRef(0);
  const pendingPlayRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeObjectUrl();
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [revokeObjectUrl]);

  const activeTrack = useMemo(
    () =>
      state.tracks.find((t) => t.id === state.activeTrackId) ||
      state.tracks[0] ||
      null,
    [state.tracks, state.activeTrackId]
  );

  const loadTrackSource = useCallback(
    async (track: MusicTrack | null, autoPlay: boolean) => {
      const audio = audioRef.current;
      if (!audio) return;
      const seq = ++loadSeqRef.current;
      setError('');
      setCurrentTime(0);
      setDuration(0);

      if (!track) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        revokeObjectUrl();
        loadedTrackIdRef.current = '';
        setIsPlaying(false);
        setIsLoading(false);
        return;
      }

      loadedTrackIdRef.current = track.id;
      setIsLoading(true);
      pendingPlayRef.current = autoPlay;

      try {
        revokeObjectUrl();
        let src = '';
        if (track.source === 'upload') {
          const blob = await getAudioBlob(track.id);
          if (seq !== loadSeqRef.current) return;
          if (!blob) {
            setIsLoading(false);
            setIsPlaying(false);
            pendingPlayRef.current = false;
            setError('未找到本地音频缓存（可能已被浏览器清理），请重新上传该音频。');
            loadedTrackIdRef.current = '';
            return;
          }
          src = URL.createObjectURL(blob);
          objectUrlRef.current = src;
        } else {
          const checked = validateAudioUrl(track.url || '');
          if (!checked.ok) {
            setIsLoading(false);
            setIsPlaying(false);
            pendingPlayRef.current = false;
            setError(checked.error);
            loadedTrackIdRef.current = '';
            return;
          }
          src = checked.url;
        }

        if (seq !== loadSeqRef.current) return;
        audio.src = src;
        audio.volume = Math.min(1, Math.max(0, stateRef.current.volume));
        audio.load();

        if (autoPlay) {
          try {
            await audio.play();
            if (seq === loadSeqRef.current) setIsPlaying(true);
          } catch (err) {
            if (seq !== loadSeqRef.current) return;
            setIsPlaying(false);
            const msg = err instanceof Error ? err.message : '';
            if (msg.toLowerCase().includes('interact') || msg.toLowerCase().includes('autoplay')) {
              setError('浏览器拦截了自动播放，请轻点播放按钮开始。');
            } else {
              setError('无法播放该音频，请确认链接可公开直连访问且格式受支持。');
            }
          } finally {
            if (seq === loadSeqRef.current) pendingPlayRef.current = false;
          }
        }
      } catch {
        if (seq !== loadSeqRef.current) return;
        setIsPlaying(false);
        setError('音频加载失败，请重试。');
        pendingPlayRef.current = false;
      } finally {
        if (seq === loadSeqRef.current) setIsLoading(false);
      }
    },
    [revokeObjectUrl]
  );

  // 切换曲目时同步 audio 源
  useEffect(() => {
    const nextId = activeTrack?.id || '';
    if (nextId === loadedTrackIdRef.current) return;
    const shouldPlay = pendingPlayRef.current;
    pendingPlayRef.current = false;
    void loadTrackSource(activeTrack, shouldPlay);
  }, [activeTrack, loadTrackSource]);

  // 音量同步
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.min(1, Math.max(0, state.volume));
    }
  }, [state.volume]);

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!activeTrack) {
      setError('请先在音乐插件中添加音频链接或上传本地音乐。');
      return;
    }
    setError('');
    if (loadedTrackIdRef.current !== activeTrack.id || !audio.src) {
      await loadTrackSource(activeTrack, true);
      onChange((prev) => ({ ...prev, floatEnabled: true }));
      return;
    }
    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
        onChange((prev) => ({ ...prev, floatEnabled: true }));
      } catch {
        setIsPlaying(false);
        setError('播放失败，请检查音乐链接是否有效或允许浏览器跨域访问。');
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [activeTrack, loadTrackSource, onChange]);

  const selectTrack = useCallback(
    async (trackId: string, autoPlay = true) => {
      const target = stateRef.current.tracks.find((t) => t.id === trackId);
      if (!target) return;
      onChange((prev) => ({
        ...prev,
        activeTrackId: trackId,
        floatEnabled: true,
      }));
      if (loadedTrackIdRef.current === trackId && audioRef.current?.src) {
        if (autoPlay) {
          audioRef.current.currentTime = 0;
          try {
            await audioRef.current.play();
            setIsPlaying(true);
            setError('');
          } catch {
            setError('无法播放该音频，请轻点播放按钮重试。');
          }
        }
      } else {
        await loadTrackSource(target, autoPlay);
      }
    },
    [loadTrackSource, onChange]
  );

  const playPrev = useCallback(async () => {
    const list = stateRef.current.tracks;
    if (list.length === 0) return;
    const idx = Math.max(
      0,
      list.findIndex((t) => t.id === stateRef.current.activeTrackId)
    );
    const prevIdx = (idx - 1 + list.length) % list.length;
    await selectTrack(list[prevIdx].id, true);
  }, [selectTrack]);

  const playNext = useCallback(async () => {
    const list = stateRef.current.tracks;
    if (list.length === 0) return;
    const idx = Math.max(
      0,
      list.findIndex((t) => t.id === stateRef.current.activeTrackId)
    );
    const nextIdx = (idx + 1) % list.length;
    await selectTrack(list[nextIdx].id, true);
  }, [selectTrack]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    const max = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : seconds;
    const clamped = Math.min(max, Math.max(0, seconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const setVolume = useCallback(
    (volume: number) => {
      const clamped = Math.min(1, Math.max(0, volume));
      if (audioRef.current) audioRef.current.volume = clamped;
      onChange((prev) => ({ ...prev, volume: clamped }));
    },
    [onChange]
  );

  const cycleLoopMode = useCallback(() => {
    onChange((prev) => ({
      ...prev,
      loopMode: prev.loopMode === 'all' ? 'one' : prev.loopMode === 'one' ? 'off' : 'all',
    }));
  }, [onChange]);

  const setFloatEnabled = useCallback(
    (enabled: boolean) => {
      onChange((prev) => ({ ...prev, floatEnabled: enabled }));
    },
    [onChange]
  );

  const setFloatMinimized = useCallback(
    (minimized: boolean) => {
      onChange((prev) => ({ ...prev, floatMinimized: minimized }));
    },
    [onChange]
  );

  const setFloatPos = useCallback(
    (pos: { x: number; y: number } | null) => {
      onChange((prev) => ({ ...prev, floatPos: pos }));
    },
    [onChange]
  );

  const updateFloatTheme = useCallback(
    (patch: Partial<MusicFloatTheme>) => {
      onChange((prev) => ({
        ...prev,
        floatTheme: { ...prev.floatTheme, ...patch },
      }));
    },
    [onChange]
  );

  const resetFloatTheme = useCallback(() => {
    const def = createDefaultMusicPlayerState().floatTheme;
    onChange((prev) => ({
      ...prev,
      floatPos: null,
      floatTheme: def,
    }));
  }, [onChange]);

  const addUrlTrack: MusicPlayerContextValue['addUrlTrack'] = useCallback(
    async ({ url, title, artist, coverUrl, autoPlay = true }) => {
      const check = validateAudioUrl(url);
      if (!check.ok) return check;
      let inferredTitle = title?.trim() || '';
      if (!inferredTitle) {
        try {
          const parsed = new URL(check.url);
          const lastSeg = decodeURIComponent(parsed.pathname.split('/').pop() || '');
          inferredTitle = stripAudioExtension(lastSeg) || parsed.hostname;
        } catch {
          inferredTitle = '在线音乐';
        }
      }
      const track: MusicTrack = {
        id: generateId('mus'),
        title: inferredTitle.slice(0, 60),
        artist: artist?.trim().slice(0, 40) || '在线链接',
        source: 'url',
        url: check.url,
        coverUrl: coverUrl ? validateOptionalImageUrl(coverUrl) : '',
        createdAt: new Date().toISOString(),
      };
      onChange((prev) => ({
        ...prev,
        tracks: [track, ...prev.tracks],
        activeTrackId: track.id,
        floatEnabled: true,
      }));
      if (autoPlay) {
        await loadTrackSource(track, true);
      }
      return { ok: true };
    },
    [loadTrackSource, onChange]
  );

  const addFileTrack: MusicPlayerContextValue['addFileTrack'] = useCallback(
    async (file, meta) => {
      const check = validateAudioFile(file);
      if (!check.ok) return check;
      const trackId = generateId('mus');
      const saved = await saveAudioBlob(trackId, file);
      if (!saved) {
        return { ok: false, error: '保存本地音频失败，请确认浏览器存储空间充足。' };
      }
      const track: MusicTrack = {
        id: trackId,
        title: (meta?.title?.trim() || stripAudioExtension(file.name)).slice(0, 60),
        artist: meta?.artist?.trim().slice(0, 40) || '本地上传',
        source: 'upload',
        fileName: file.name,
        mimeType: file.type || 'audio/mpeg',
        sizeBytes: file.size,
        coverUrl: meta?.coverUrl ? validateOptionalImageUrl(meta.coverUrl) : '',
        createdAt: new Date().toISOString(),
      };
      onChange((prev) => ({
        ...prev,
        tracks: [track, ...prev.tracks],
        activeTrackId: track.id,
        floatEnabled: true,
      }));
      if (meta?.autoPlay !== false) {
        await loadTrackSource(track, true);
      }
      return { ok: true };
    },
    [loadTrackSource, onChange]
  );

  const removeTrack = useCallback(
    async (trackId: string) => {
      const target = stateRef.current.tracks.find((t) => t.id === trackId);
      if (!target) return;
      if (target.source === 'upload') {
        await deleteAudioBlob(trackId);
      }
      const wasActive = loadedTrackIdRef.current === trackId || stateRef.current.activeTrackId === trackId;
      if (wasActive && audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
        loadedTrackIdRef.current = '';
      }
      onChange((prev) => {
        const nextTracks = prev.tracks.filter((t) => t.id !== trackId);
        const nextActive =
          prev.activeTrackId === trackId ? nextTracks[0]?.id || '' : prev.activeTrackId;
        return {
          ...prev,
          tracks: nextTracks,
          activeTrackId: nextActive,
        };
      });
    },
    [onChange]
  );

  const handleEnded = useCallback(() => {
    const { loopMode, tracks, activeTrackId } = stateRef.current;
    const audio = audioRef.current;
    if (!audio || tracks.length === 0) {
      setIsPlaying(false);
      return;
    }
    if (loopMode === 'one') {
      audio.currentTime = 0;
      void audio.play().catch(() => setIsPlaying(false));
      return;
    }
    const idx = tracks.findIndex((t) => t.id === activeTrackId);
    if (loopMode === 'off' && idx === tracks.length - 1) {
      setIsPlaying(false);
      return;
    }
    const nextIdx = (idx + 1) % tracks.length;
    void selectTrack(tracks[nextIdx].id, true);
  }, [selectTrack]);

  const ctxValue: MusicPlayerContextValue = useMemo(
    () => ({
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
      clearError: () => setError(''),
    }),
    [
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
    ]
  );

  return (
    <MusicPlayerContext.Provider value={ctxValue}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          setDuration(Number.isFinite(d) ? d : 0);
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          setDuration(Number.isFinite(d) ? d : 0);
        }}
        onWaiting={() => setIsLoading(true)}
        onCanPlay={() => setIsLoading(false)}
        onEnded={handleEnded}
        onError={() => {
          setIsLoading(false);
          setIsPlaying(false);
          if (activeTrack) {
            setError('音频加载或解码失败，请确认链接有效或格式为 mp3/wav/ogg/opus。');
          }
        }}
        className="hidden"
      />
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer(): MusicPlayerContextValue {
  const ctx = useContext(MusicPlayerContext);
  if (!ctx) {
    throw new Error('useMusicPlayer must be used within MusicPlayerProvider');
  }
  return ctx;
}
