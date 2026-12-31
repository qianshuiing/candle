import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Feather,
  History,
  Library,
  PanelLeftClose,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { AvatarFrameProvider, FramedAvatar } from './components/AvatarFrameContext';
import { BrandEmblem } from './components/BrandEmblem';
import { CharacterEditorView } from './components/CharacterEditorView';
import { ChatView } from './components/ChatView';
import { FloatingMusicPlayer } from './components/FloatingMusicPlayer';
import { LibraryView } from './components/LibraryView';
import { HeartBloomSplash } from './components/HeartBloomSplash';
import { MusicPlayerProvider } from './components/MusicPlayerContext';
import { RedThreadSplash } from './components/RedThreadSplash';
import { SettingsView } from './components/SettingsView';
import { UserProfileView } from './components/UserProfileView';
import { WorldbookView } from './components/WorldbookView';
import { LEI_CHARACTER_ID } from './data/defaults';
import { createDefaultMusicPlayerState } from './utils/musicStore';
import {
  buildChristmasGlobalCss,
  CHRISTMAS_CSS_MARKER,
  CHRISTMAS_SCHEME_ID,
} from './utils/christmasTheme';
import {
  buildHalloweenGlobalCss,
  HALLOWEEN_CSS_MARKER,
  HALLOWEEN_SCHEME_ID,
} from './utils/halloweenTheme';
import {
  buildOceanGlobalCss,
  OCEAN_CSS_MARKER,
  OCEAN_SCHEME_ID,
} from './utils/oceanTheme';
import type {
  AppRoute,
  CharacterCard,
  ChatSession,
  GlobalCssScheme,
  GlobalStyleConfig,
  MusicPlayerState,
  NocturneDatabase,
  SettingsTab,
} from './types/nocturne';
import { buildCharacterOpeningList, scopeCustomCssToApp } from './utils/parser';
import {
  formatDateShort,
  generateId,
  loadDatabase,
  loadDatabaseFromIndexedDB,
  saveDatabaseToIndexedDB,
} from './utils/storage';
import { idbDeletePluginScript, idbDeletePluginVars, idbSetPluginScript } from './utils/idb';
import type { TavernImportResult } from './utils/tavernImport';

function ensureCharacterSession(
  db: NocturneDatabase,
  char: CharacterCard
): ChatSession {
  const existing = db.sessions[char.id];
  if (existing && Array.isArray(existing.branches) && existing.branches.length > 0) {
    return existing;
  }
  const now = new Date().toISOString();
  const branchId = `branch-main-${char.id}`;
  const openings = buildCharacterOpeningList(char);
  return {
    characterId: char.id,
    activeBranchId: branchId,
    updatedAt: now,
    branches: [
      {
        id: branchId,
        name: '主线档案',
        maskId: db.profile.activeMaskId || db.masks[0]?.id || '',
        presetId: db.profile.activePresetId || db.presets[0]?.id || '',
        memoryNotes: '',
        longTermMemory: '',
        createdAt: now,
        updatedAt: now,
        messages:
          openings.length > 0
            ? [
                {
                  id: generateId('msg'),
                  role: 'assistant',
                  content: openings[0],
                  mood: '治愈',
                  timestamp: now,
                  ...(openings.length > 1
                    ? {
                        alternatives: openings,
                        activeAlternativeIndex: 0,
                      }
                    : {}),
                },
              ]
            : [],
      },
    ],
  };
}

export default function App() {
  const [db, setDb] = useState<NocturneDatabase>(() => loadDatabase());
  const [route, setRoute] = useState<AppRoute>(() =>
    loadDatabase().styleConfig.splashPreset === 'none' ? 'library' : 'splash'
  );
  const [splashReturnRoute, setSplashReturnRoute] = useState<'library' | 'settings'>('library');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('hub');
  const [activeCharId, setActiveCharId] = useState<string>(
    () => db.characters[0]?.id || ''
  );
  const [editingCard, setEditingCard] = useState<CharacterCard | null>(null);
  const [returnFromEditor, setReturnFromEditor] = useState<AppRoute>('library');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [idbReady, setIdbReady] = useState(false);
  const [livePreviewTheme, setLivePreviewTheme] = useState<{
    name: string;
    css: string;
  } | null>(null);

  // ESC 键收起侧边折叠栏
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  // 从 IndexedDB 异步加载或自动迁移旧版 localStorage 存档（突破 5MB 上限）
  useEffect(() => {
    let alive = true;
    void loadDatabaseFromIndexedDB().then(({ db: hydrated, source }) => {
      if (!alive) return;
      if (source === 'indexeddb' || source === 'migrated-local') {
        setDb(hydrated);
        setActiveCharId((curr) => curr || hydrated.characters[0]?.id || '');
      }
      setIdbReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (db.styleConfig.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.classList.remove('style-chinese', 'style-cyber');
    if (db.styleConfig.themeStyle === 'chinese') {
      root.classList.add('style-chinese');
    } else if (db.styleConfig.themeStyle === 'cyber') {
      root.classList.add('style-cyber');
    }
  }, [db.styleConfig.theme, db.styleConfig.themeStyle]);

  // 同步手机端可视视口（避免 iOS 软键盘弹出或地址栏伸缩时页面与顶部栏乱跑）
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let rafId = 0;
    const applyViewport = () => {
      rafId = 0;
      const height = Math.round(vv.height);
      const offsetTop = Math.max(0, Math.round(vv.offsetTop));
      root.style.setProperty('--app-height', `${height}px`);
      root.style.setProperty('--app-offset-top', `${offsetTop}px`);
      if (offsetTop > 0) {
        window.scrollTo(0, 0);
      }
    };
    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(applyViewport);
    };
    applyViewport();
    vv.addEventListener('resize', schedule);
    vv.addEventListener('scroll', schedule);
    window.addEventListener('orientationchange', schedule);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      vv.removeEventListener('resize', schedule);
      vv.removeEventListener('scroll', schedule);
      window.removeEventListener('orientationchange', schedule);
      root.style.removeProperty('--app-height');
      root.style.removeProperty('--app-offset-top');
    };
  }, []);

  useEffect(() => {
    if (!idbReady) return;
    void saveDatabaseToIndexedDB(db);
  }, [db, idbReady]);

  const activeCharacter =
    db.characters.find((c) => c.id === activeCharId) || db.characters[0] || null;
  const activeMask =
    db.masks.find((m) => m.id === db.profile.activeMaskId) || db.masks[0];
  const userName = activeMask?.callName || db.profile.signatureName || '夜游者';

  const historyRecords = useMemo(() => {
    const charMap = new Map(db.characters.map((c) => [c.id, c]));
    const items: Array<{
      key: string;
      characterId: string;
      characterName: string;
      avatarUrl: string;
      branchId: string;
      branchName: string;
      messageCount: number;
      updatedAt: string;
    }> = [];
    for (const [charId, sess] of Object.entries(db.sessions)) {
      const char = charMap.get(charId);
      if (!char || !sess || !Array.isArray(sess.branches)) continue;
      for (const branch of sess.branches) {
        if (!Array.isArray(branch.messages) || branch.messages.length === 0) continue;
        items.push({
          key: `${charId}::${branch.id}`,
          characterId: charId,
          characterName: char.name,
          avatarUrl: char.avatarUrl,
          branchId: branch.id,
          branchName: branch.name,
          messageCount: branch.messages.length,
          updatedAt: branch.updatedAt || sess.updatedAt || char.updatedAt,
        });
      }
    }
    return items
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 8);
  }, [db.characters, db.sessions]);

  const handleOpenChat = (characterId: string) => {
    const char = db.characters.find((c) => c.id === characterId);
    if (char && !db.sessions[characterId]) {
      const created = ensureCharacterSession(db, char);
      setDb((prev) => ({
        ...prev,
        sessions: { ...prev.sessions, [characterId]: created },
      }));
    }
    setActiveCharId(characterId);
    setRoute('chat');
  };

  const handleOpenHistorySave = (characterId: string, branchId: string) => {
    setDb((prev) => {
      const sess = prev.sessions[characterId];
      if (!sess) return prev;
      return {
        ...prev,
        sessions: {
          ...prev.sessions,
          [characterId]: {
            ...sess,
            activeBranchId: branchId,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
    setActiveCharId(characterId);
    setSidebarOpen(false);
    setRoute('chat');
  };

  const handleOpenCreate = (from: AppRoute) => {
    setEditingCard(null);
    setReturnFromEditor(from);
    setRoute('create');
  };

  const handleOpenEdit = (card: CharacterCard, from: AppRoute) => {
    setEditingCard(card);
    setReturnFromEditor(from);
    setRoute('create');
  };

  const handleSaveCharacter = (card: CharacterCard, openChatAfter: boolean) => {
    setDb((prev) => {
      const exists = prev.characters.some((c) => c.id === card.id);
      const nextChars = exists
        ? prev.characters.map((c) => (c.id === card.id ? card : c))
        : [card, ...prev.characters];

      const existingSession = prev.sessions[card.id];
      const nextOpenings = buildCharacterOpeningList(card);
      const nextSessions = existingSession
        ? {
            ...prev.sessions,
            [card.id]: {
              ...existingSession,
              branches: existingSession.branches.map((branch) => {
                // 仅当分支尚未开始对话（无消息或仅含首条开场白）时自动同步最新的全局美化与多页开场白
                const isOnlyOpening =
                  branch.messages.length === 0 ||
                  (branch.messages.length === 1 && branch.messages[0].role === 'assistant');
                if (!isOnlyOpening) return branch;
                if (nextOpenings.length === 0) return { ...branch, messages: [] };
                const prevMsg = branch.messages[0];
                const nextIdx = Math.min(
                  prevMsg?.activeAlternativeIndex ?? 0,
                  nextOpenings.length - 1
                );
                return {
                  ...branch,
                  messages: [
                    {
                      ...(prevMsg || {
                        id: generateId('msg'),
                        role: 'assistant' as const,
                        mood: '治愈' as const,
                        timestamp: new Date().toISOString(),
                      }),
                      content: nextOpenings[nextIdx],
                      ...(nextOpenings.length > 1
                        ? { alternatives: nextOpenings, activeAlternativeIndex: nextIdx }
                        : { alternatives: undefined, activeAlternativeIndex: undefined }),
                    },
                  ],
                };
              }),
            },
          }
        : {
            ...prev.sessions,
            [card.id]: ensureCharacterSession(prev, card),
          };

      return { ...prev, characters: nextChars, sessions: nextSessions };
    });

    setActiveCharId(card.id);
    setRoute(openChatAfter ? 'chat' : 'library');
  };

  const handleImportCharacterResult = (result: TavernImportResult) => {
    const {
      card,
      alternateGreetings,
      worldbookBook,
      worldbookEntries,
      pendingPluginScripts,
    } = result;
    if (pendingPluginScripts) {
      for (const [scriptKey, code] of Object.entries(pendingPluginScripts)) {
        void idbSetPluginScript(scriptKey, code);
      }
    }
    const now = new Date().toISOString();
    setDb((prev) => {
      const nextBooks = worldbookBook
        ? [worldbookBook, ...prev.worldbookBooks]
        : prev.worldbookBooks;
      const nextWorldbook =
        worldbookEntries.length > 0
          ? [...worldbookEntries, ...prev.worldbook]
          : prev.worldbook;
      const nextChars = [card, ...prev.characters];

      const branchId = `branch-main-${card.id}`;
      const importedOpenings = buildCharacterOpeningList(card);
      const openings =
        importedOpenings.length > 0 ? importedOpenings : alternateGreetings;
      const openingContent = openings[0] || '';
      const session: ChatSession = {
        characterId: card.id,
        activeBranchId: branchId,
        updatedAt: now,
        branches: [
          {
            id: branchId,
            name: '主线档案',
            maskId: prev.profile.activeMaskId || prev.masks[0]?.id || '',
            presetId: prev.profile.activePresetId || prev.presets[0]?.id || '',
            memoryNotes: '',
            longTermMemory: '',
            createdAt: now,
            updatedAt: now,
            messages: openingContent
              ? [
                  {
                    id: generateId('msg'),
                    role: 'assistant',
                    content: openingContent,
                    mood: '治愈',
                    timestamp: now,
                    ...(openings.length > 1
                      ? {
                          alternatives: openings,
                          activeAlternativeIndex: 0,
                        }
                      : {}),
                  },
                ]
              : [],
          },
        ],
      };

      return {
        ...prev,
        worldbookBooks: nextBooks,
        worldbook: nextWorldbook,
        characters: nextChars,
        sessions: { ...prev.sessions, [card.id]: session },
      };
    });
    setActiveCharId(card.id);
  };

  const handleDeleteCharacter = (characterId: string) => {
    const targetCard = db.characters.find((c) => c.id === characterId);
    for (const plugin of targetCard?.embeddedPhonePlugins || []) {
      if (plugin.scriptKey) {
        void idbDeletePluginScript(plugin.scriptKey);
      }
      void idbDeletePluginVars(`${characterId}:${plugin.id}`);
    }
    setDb((prev) => {
      const nextChars = prev.characters.filter((c) => c.id !== characterId);
      const nextSessions = { ...prev.sessions };
      delete nextSessions[characterId];
      return {
        ...prev,
        profile:
          characterId === LEI_CHARACTER_ID
            ? { ...prev.profile, leiDismissed: true }
            : prev.profile,
        characters: nextChars,
        sessions: nextSessions,
      };
    });
    if (activeCharId === characterId) {
      setActiveCharId('');
    }
  };

  const handleUpdateStyle = (patch: Partial<GlobalStyleConfig>) => {
    setDb((prev) => ({
      ...prev,
      styleConfig: { ...prev.styleConfig, ...patch },
    }));
  };

  const handleUpdateMusic = (updater: (prev: MusicPlayerState) => MusicPlayerState) => {
    setDb((prev) => ({
      ...prev,
      musicPlayer: updater(prev.musicPlayer ?? createDefaultMusicPlayerState()),
    }));
  };

  const handleSaveThemeScheme = (name: string, css: string) => {
    const cleanName = name.trim() || '泪的星冕美化方案';
    const scheme: GlobalCssScheme = {
      id: generateId('gcss'),
      name: cleanName,
      css,
      source: 'lei',
      summary: '由美化小助手「泪」定制生成并保存至美化包',
      updatedAt: new Date().toISOString(),
    };
    setDb((prev) => {
      const existing = Array.isArray(prev.styleConfig.globalCssSchemes)
        ? prev.styleConfig.globalCssSchemes
        : [];
      return {
        ...prev,
        styleConfig: {
          ...prev.styleConfig,
          globalCssSchemes: [...existing, scheme],
          activeGlobalCssSchemeId: scheme.id,
        },
      };
    });
    setLivePreviewTheme(null);
  };

  // 计算当前启用的全局自定义美化代码（仅作用于 #nocturne_app_shell，绝不影响开屏动画）
  const isChristmasActive = db.styleConfig.activeGlobalCssSchemeId === CHRISTMAS_SCHEME_ID;
  const isHalloweenActive = db.styleConfig.activeGlobalCssSchemeId === HALLOWEEN_SCHEME_ID;
  const isOceanActive = db.styleConfig.activeGlobalCssSchemeId === OCEAN_SCHEME_ID;
  const activeGlobalCssRaw = (() => {
    if (
      !db.styleConfig.activeGlobalCssSchemeId ||
      !Array.isArray(db.styleConfig.globalCssSchemes)
    ) {
      return '';
    }
    const found = db.styleConfig.globalCssSchemes.find(
      (s) => s.id === db.styleConfig.activeGlobalCssSchemeId
    );
    const raw = found?.css || '';
    if (isChristmasActive && !raw.includes(CHRISTMAS_CSS_MARKER)) {
      return buildChristmasGlobalCss();
    }
    if (isHalloweenActive && !raw.includes(HALLOWEEN_CSS_MARKER)) {
      return buildHalloweenGlobalCss();
    }
    if (isOceanActive && !raw.includes(OCEAN_CSS_MARKER)) {
      return buildOceanGlobalCss();
    }
    return raw;
  })();
  const scopedGlobalCss = scopeCustomCssToApp(activeGlobalCssRaw);
  const scopedLivePreviewCss = useMemo(
    () => (livePreviewTheme ? scopeCustomCssToApp(livePreviewTheme.css) : ''),
    [livePreviewTheme]
  );

  const floatingPlayerNode = (
    <FloatingMusicPlayer
      visible={route !== 'splash'}
      appTheme={db.styleConfig.theme}
      themeStyle={db.styleConfig.themeStyle}
    />
  );

  const livePreviewBanner = livePreviewTheme ? (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] px-3.5 py-2 rounded-full border backdrop-blur-md shadow-xl flex items-center gap-2.5 text-xs"
      style={{
        borderColor: 'rgba(138, 174, 255, 0.52)',
        background:
          'linear-gradient(135deg, rgba(12, 16, 38, 0.94) 0%, rgba(22, 18, 48, 0.94) 100%)',
        color: '#e6eeff',
        boxShadow: '0 8px 28px rgba(4, 8, 28, 0.5), 0 0 18px rgba(126, 168, 255, 0.22)',
      }}
    >
      <Sparkles size={13} className="shrink-0" style={{ color: '#9ec6ff' }} />
      <span className="truncate max-w-[180px] sm:max-w-[260px]">
        正在预览「{livePreviewTheme.name}」
      </span>
      <button
        type="button"
        onClick={() => handleSaveThemeScheme(livePreviewTheme.name, livePreviewTheme.css)}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium cursor-pointer shrink-0 transition-opacity hover:opacity-90"
        style={{
          background: 'linear-gradient(135deg, #6f9eff 0%, #8f7dff 100%)',
          color: '#090d1f',
        }}
      >
        <Check size={11} />
        <span>应用并存入美化包</span>
      </button>
      <button
        type="button"
        onClick={() => setLivePreviewTheme(null)}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-full border cursor-pointer shrink-0 hover:opacity-85"
        style={{
          borderColor: 'rgba(164, 188, 255, 0.35)',
          color: '#c7d6f5',
        }}
        title="取消临时预览，恢复原样"
      >
        <X size={11} />
        <span>取消</span>
      </button>
    </div>
  ) : null;

  let pageContent: React.ReactNode;

  if (route === 'chat' && activeCharacter) {
    const currentSession = ensureCharacterSession(db, activeCharacter);
    const enabledGroupIds = new Set(
      db.regexGroups.filter((g) => g.enabled).map((g) => g.id)
    );
    const activeGlobalRegexRules = db.regexRules.filter(
      (r) => !r.groupId || enabledGroupIds.has(r.groupId)
    );
    pageContent = (
      <AvatarFrameProvider value={db.styleConfig.avatarFrameBinding}>
      <div id="nocturne_app_shell" className="fixed inset-0 flex flex-col w-full overflow-hidden">
        {scopedGlobalCss && <style id="nocturne-global-custom-css">{scopedGlobalCss}</style>}
        {scopedLivePreviewCss && (
          <style id="nocturne-lei-live-preview">{scopedLivePreviewCss}</style>
        )}
        <ChatView
        character={activeCharacter}
        session={currentSession}
        masks={db.masks}
        presets={db.presets}
        worldbook={db.worldbook}
        worldbookBooks={db.worldbookBooks}
        globalRegexRules={activeGlobalRegexRules}
        styleConfig={db.styleConfig}
        modelConfig={db.modelConfig}
        apiEndpoints={db.apiEndpoints}
        contextConfig={db.contextConfig}
        imagePresets={db.imagePresets}
        activeImagePresetId={db.activeImagePresetId}
        galleryAlbums={db.galleryAlbums}
        galleryItems={db.galleryItems}
        voiceProfiles={db.voiceProfiles}
        activeVoiceProfileId={db.activeVoiceProfileId}
        readAloudFullText={db.readAloudFullText}
        quickCommands={db.quickCommands}
        userAvatarUrl={db.profile.avatarUrl}
        onChangeImagePresets={(next, nextActiveId) =>
          setDb((prev) => ({
            ...prev,
            imagePresets: next,
            activeImagePresetId:
              nextActiveId !== undefined ? nextActiveId : prev.activeImagePresetId,
          }))
        }
        onSelectImagePreset={(id) =>
          setDb((prev) => ({ ...prev, activeImagePresetId: id }))
        }
        onChangeGallery={(albums, items) =>
          setDb((prev) => ({ ...prev, galleryAlbums: albums, galleryItems: items }))
        }
        onChangeVoiceProfiles={(next, nextActiveId) =>
          setDb((prev) => ({
            ...prev,
            voiceProfiles: next,
            activeVoiceProfileId:
              nextActiveId !== undefined ? nextActiveId : prev.activeVoiceProfileId,
          }))
        }
        onSelectVoiceProfile={(id) =>
          setDb((prev) => ({ ...prev, activeVoiceProfileId: id }))
        }
        onToggleReadAloudFullText={(full) =>
          setDb((prev) => ({ ...prev, readAloudFullText: full }))
        }
        onChangeQuickCommands={(next) =>
          setDb((prev) => ({ ...prev, quickCommands: next }))
        }
        onUpdateCharacterCast={(castMembers, phoneGroups) =>
          setDb((prev) => ({
            ...prev,
            characters: prev.characters.map((c) =>
              c.id === activeCharacter.id
                ? { ...c, castMembers, phoneGroups, updatedAt: new Date().toISOString() }
                : c
            ),
          }))
        }
        onBack={() => setRoute('library')}
        onEditCharacter={() => handleOpenEdit(activeCharacter, 'chat')}
        onOpenStyles={() => {
          setSettingsTab('styles');
          setRoute('settings');
        }}
        onOpenApiSettings={() => {
          setSettingsTab('model');
          setRoute('settings');
        }}
        onChangeModelConfig={(patch) =>
          setDb((prev) => {
            const nextEndpointId = patch.activeEndpointId ?? prev.modelConfig.activeEndpointId;
            const nextModelId = patch.activeModelId ?? prev.modelConfig.activeModelId;
            const prevBindings = prev.modelConfig.apiBindings ?? {
              chat: { endpointId: prev.modelConfig.activeEndpointId, modelId: prev.modelConfig.activeModelId },
              image: { endpointId: '', modelId: '' },
              voice: { endpointId: '', modelId: '' },
              memory: { endpointId: 'ep-builtin-gemini', modelId: 'gemini-3.5-flash-lite' },
            };
            const nextBindings = patch.apiBindings
              ? patch.apiBindings
              : patch.activeEndpointId !== undefined || patch.activeModelId !== undefined
              ? {
                  ...prevBindings,
                  chat: { endpointId: nextEndpointId, modelId: nextModelId },
                }
              : prevBindings;
            return {
              ...prev,
              modelConfig: {
                ...prev.modelConfig,
                ...patch,
                apiBindings: nextBindings,
              },
            };
          })
        }
        onChangeStyle={handleUpdateStyle}
        onChangeContextConfig={(patch) =>
          setDb((prev) => ({ ...prev, contextConfig: { ...prev.contextConfig, ...patch } }))
        }
        onUpdateSession={(nextSession) =>
          setDb((prev) => ({
            ...prev,
            sessions: { ...prev.sessions, [activeCharacter.id]: nextSession },
          }))
        }
        onUpdateCharacterMemory={(notes) =>
          setDb((prev) => ({
            ...prev,
            characters: prev.characters.map((c) =>
              c.id === activeCharacter.id
                ? { ...c, memoryNotes: notes, updatedAt: new Date().toISOString() }
                : c
            ),
          }))
        }
        livePreviewTheme={livePreviewTheme}
        onPreviewTheme={(name, css) => setLivePreviewTheme({ name, css })}
        onCancelPreviewTheme={() => setLivePreviewTheme(null)}
        onSaveThemeScheme={handleSaveThemeScheme}
      />
      {floatingPlayerNode}
      {livePreviewBanner}
      </div>
      </AvatarFrameProvider>
    );
  } else {
    pageContent = (
    <AvatarFrameProvider value={db.styleConfig.avatarFrameBinding}>
    <div
      id="nocturne_app_shell"
      className="fixed inset-0 flex flex-col w-full overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--fg-primary)' }}
    >
      {scopedGlobalCss && <style id="nocturne-global-custom-css">{scopedGlobalCss}</style>}
      {scopedLivePreviewCss && (
        <style id="nocturne-lei-live-preview">{scopedLivePreviewCss}</style>
      )}
      <header
        id="nocturne_app_header"
        className="relative z-30 shrink-0 safe-top border-b backdrop-blur-md"
        style={{
          borderColor: 'var(--border-brass)',
          backgroundColor:
            db.styleConfig.themeStyle === 'cyber'
              ? db.styleConfig.theme === 'dark'
                ? 'rgba(7, 9, 24, 0.88)'
                : 'rgba(238, 241, 250, 0.92)'
              : db.styleConfig.themeStyle === 'chinese'
              ? db.styleConfig.theme === 'dark'
                ? 'rgba(12, 22, 19, 0.88)'
                : 'rgba(245, 247, 242, 0.9)'
              : db.styleConfig.theme === 'dark'
              ? 'rgba(20, 10, 14, 0.86)'
              : 'rgba(242, 230, 211, 0.88)',
        }}
      >
        <div className="max-w-[1120px] mx-auto px-3.5 sm:px-6 h-[52px] sm:h-14 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              id="nocturne_sidebar_trigger"
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? '收起侧边导航栏' : '点击图标展开侧边导航栏'}
              title={sidebarOpen ? '收起侧边导航栏' : '点击图标展开侧边导航栏'}
              aria-expanded={sidebarOpen}
              className="p-1.5 -ml-1.5 rounded-xl border transition-all duration-200 shrink-0 cursor-pointer hover:scale-[1.04] active:scale-[0.98]"
              style={{
                borderColor:
                  db.styleConfig.themeStyle === 'cyber'
                    ? sidebarOpen
                      ? 'rgba(115, 194, 251, 0.72)'
                      : 'rgba(139, 124, 246, 0.42)'
                    : sidebarOpen
                    ? 'var(--accent)'
                    : 'var(--border-brass)',
                background:
                  db.styleConfig.themeStyle === 'cyber'
                    ? db.styleConfig.theme === 'dark'
                      ? 'linear-gradient(145deg, rgba(79, 124, 255, 0.16), rgba(139, 124, 246, 0.14))'
                      : 'linear-gradient(145deg, rgba(91, 75, 219, 0.1), rgba(79, 124, 255, 0.08))'
                    : sidebarOpen
                    ? 'var(--brass-glow)'
                    : 'var(--bg-surface)',
                boxShadow:
                  db.styleConfig.themeStyle === 'cyber'
                    ? sidebarOpen
                      ? '0 0 18px rgba(115, 194, 251, 0.35), inset 0 0 10px rgba(139, 124, 246, 0.22)'
                      : '0 0 10px rgba(139, 124, 246, 0.18)'
                    : undefined,
              }}
            >
              <BrandEmblem size={26} />
            </button>

            <button
              type="button"
              onClick={() => setRoute('library')}
              className="font-display text-base font-semibold tracking-[0.1em] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
            >
              NOCTURNE 夜游
            </button>
          </div>

          <span
            id="nocturne_route_badge"
            className="text-xs font-mono-code tracking-wider whitespace-nowrap shrink-0"
            style={{ color: 'var(--fg-muted)' }}
          >
            {route === 'library'
              ? '资料库'
              : route === 'create'
              ? editingCard
                ? '编辑角色'
                : '创建'
              : route === 'worldbook'
              ? '世界书'
              : route === 'settings'
              ? '设置'
              : route === 'profile'
              ? '用户面具'
              : ''}
          </span>
        </div>
      </header>

      {/* 左侧图标触发的可折叠导航栏 */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-250 ${
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!sidebarOpen}
      >
        <div
          id="nocturne_sidebar_backdrop"
          className="absolute inset-0 backdrop-blur-[3px]"
          style={{
            background:
              db.styleConfig.themeStyle === 'cyber'
                ? 'radial-gradient(circle at 0% 50%, rgba(79, 124, 255, 0.14), rgba(4, 6, 18, 0.68) 65%)'
                : 'rgba(0, 0, 0, 0.5)',
          }}
          onClick={() => setSidebarOpen(false)}
        />
        <aside
          id="nocturne_sidebar"
          role="dialog"
          aria-modal="true"
          aria-label="侧边导航栏"
          className={`absolute top-0 left-0 bottom-0 w-64 max-w-[82vw] flex flex-col safe-top safe-bottom backdrop-blur-xl transition-transform duration-300 ease-out overflow-hidden ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          style={{
            background:
              db.styleConfig.themeStyle === 'cyber'
                ? db.styleConfig.theme === 'dark'
                  ? 'radial-gradient(ellipse at 18% 8%, rgba(115, 194, 251, 0.18) 0%, transparent 48%), radial-gradient(ellipse at 86% 90%, rgba(139, 124, 246, 0.24) 0%, transparent 52%), linear-gradient(165deg, rgba(8, 12, 36, 0.94) 0%, rgba(15, 16, 46, 0.95) 52%, rgba(24, 14, 48, 0.96) 100%)'
                  : 'radial-gradient(ellipse at 16% 8%, rgba(115, 194, 251, 0.22) 0%, transparent 50%), radial-gradient(ellipse at 88% 92%, rgba(139, 124, 246, 0.18) 0%, transparent 55%), linear-gradient(165deg, rgba(242, 245, 255, 0.96) 0%, rgba(235, 238, 252, 0.97) 55%, rgba(240, 234, 252, 0.98) 100%)'
                : db.styleConfig.themeStyle === 'chinese'
                ? db.styleConfig.theme === 'dark'
                  ? 'linear-gradient(170deg, rgba(13, 25, 21, 0.97) 0%, rgba(10, 20, 17, 0.98) 100%)'
                  : 'linear-gradient(170deg, rgba(248, 250, 245, 0.98) 0%, rgba(238, 244, 239, 0.98) 100%)'
                : db.styleConfig.theme === 'dark'
                ? 'radial-gradient(ellipse at 18% 10%, rgba(201, 162, 107, 0.09) 0%, transparent 52%), linear-gradient(170deg, rgba(26, 12, 18, 0.97) 0%, rgba(17, 8, 12, 0.98) 100%)'
                : 'linear-gradient(170deg, rgba(247, 239, 224, 0.98) 0%, rgba(239, 227, 206, 0.98) 100%)',
            borderRight:
              db.styleConfig.themeStyle === 'cyber'
                ? db.styleConfig.theme === 'dark'
                  ? '1px solid rgba(139, 124, 246, 0.56)'
                  : '1px solid rgba(91, 75, 219, 0.34)'
                : '1px solid var(--border-brass)',
            boxShadow:
              db.styleConfig.themeStyle === 'cyber'
                ? db.styleConfig.theme === 'dark'
                  ? '0 0 32px rgba(79, 124, 255, 0.24), 2px 0 20px rgba(139, 124, 246, 0.28), inset -1px 0 0 rgba(115, 194, 251, 0.28), inset 0 1px 0 rgba(165, 205, 255, 0.14)'
                  : '0 0 26px rgba(91, 75, 219, 0.16), inset -1px 0 0 rgba(115, 194, 251, 0.45)'
                : '12px 0 36px rgba(0, 0, 0, 0.28)',
          }}
        >
          {/* 细腻右侧微光发光边线（赛博科技风专属冰蓝-星紫渐变流光） */}
          {db.styleConfig.themeStyle === 'cyber' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 bottom-0 w-[1.5px]"
              style={{
                background:
                  'linear-gradient(180deg, rgba(115, 194, 251, 0.12) 0%, rgba(115, 194, 251, 0.85) 28%, rgba(139, 124, 246, 0.9) 62%, rgba(115, 194, 251, 0.18) 100%)',
                boxShadow: '0 0 10px rgba(115, 194, 251, 0.55)',
              }}
            />
          )}

          {/* 赛博微光星点装饰光雾 */}
          {db.styleConfig.themeStyle === 'cyber' && db.styleConfig.theme === 'dark' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -left-10 w-44 h-44 rounded-full blur-3xl animate-cyber-breathe"
              style={{
                background:
                  'radial-gradient(circle, rgba(115, 194, 251, 0.22) 0%, rgba(139, 124, 246, 0.12) 50%, transparent 75%)',
              }}
            />
          )}

          <div
            id="nocturne_sidebar_header"
            className="relative h-14 px-4 flex items-center justify-between gap-2 shrink-0"
            style={{
              borderBottom:
                db.styleConfig.themeStyle === 'cyber'
                  ? '1px solid rgba(139, 124, 246, 0.26)'
                  : '1px solid var(--border-brass)',
            }}
          >
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="点击图标收起导航栏"
              className="inline-flex items-center gap-2.5 cursor-pointer group"
            >
              <span
                className="p-1 rounded-lg border transition-all group-hover:scale-105"
                style={{
                  borderColor:
                    db.styleConfig.themeStyle === 'cyber'
                      ? 'rgba(115, 194, 251, 0.45)'
                      : 'var(--border-brass)',
                  boxShadow:
                    db.styleConfig.themeStyle === 'cyber'
                      ? '0 0 12px rgba(115, 194, 251, 0.28)'
                      : undefined,
                }}
              >
                <BrandEmblem size={22} />
              </span>
              <span
                className="font-display text-sm font-semibold tracking-[0.12em]"
                style={{ color: 'var(--fg-primary)' }}
              >
                NOCTURNE
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="收起导航栏"
              className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85 transition-opacity"
              style={{
                borderColor:
                  db.styleConfig.themeStyle === 'cyber'
                    ? 'rgba(139, 124, 246, 0.36)'
                    : 'var(--border-brass)',
                color: 'var(--brass)',
                backgroundColor:
                  db.styleConfig.themeStyle === 'cyber'
                    ? 'rgba(15, 20, 52, 0.5)'
                    : 'var(--bg-surface)',
              }}
            >
              <PanelLeftClose size={15} />
            </button>
          </div>

          <nav id="nocturne_sidebar_nav" className="relative flex-1 overflow-y-auto p-3 flex flex-col gap-1.5">
            {(
              [
                { id: 'library', label: '资料库', desc: '角色卡与对话', icon: <Library size={17} /> },
                { id: 'create', label: '创建', desc: '编写新角色卡', icon: <Feather size={17} /> },
                { id: 'worldbook', label: '世界书', desc: '设定与词条组', icon: <BookOpen size={17} /> },
                { id: 'settings', label: '设置', desc: 'API、主题与存储', icon: <Settings size={17} /> },
              ] as const
            ).map((item) => {
              const isActive = route === item.id;
              const isCyber = db.styleConfig.themeStyle === 'cyber';
              const isCyberDark = isCyber && db.styleConfig.theme === 'dark';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'create') {
                      handleOpenCreate(route);
                    } else if (item.id === 'settings') {
                      setSettingsTab('hub');
                      setRoute('settings');
                    } else {
                      setRoute(item.id);
                    }
                    setSidebarOpen(false);
                  }}
                  className={`nocturne-sidebar-item ${
                    isActive ? 'nocturne-sidebar-item-active ' : ''
                  }w-full text-left px-3 py-2.5 rounded-xl border flex items-center gap-3 transition-all duration-200 cursor-pointer hover:translate-x-0.5`}
                  style={{
                    background: isActive
                      ? isCyber
                        ? isCyberDark
                          ? 'linear-gradient(120deg, rgba(79, 124, 255, 0.22) 0%, rgba(139, 124, 246, 0.2) 100%)'
                          : 'linear-gradient(120deg, rgba(91, 75, 219, 0.14) 0%, rgba(79, 124, 255, 0.12) 100%)'
                        : 'var(--brass-glow)'
                      : 'transparent',
                    borderColor: isActive
                      ? isCyber
                        ? isCyberDark
                          ? 'rgba(115, 194, 251, 0.48)'
                          : 'rgba(91, 75, 219, 0.36)'
                        : 'var(--border-brass)'
                      : 'transparent',
                    boxShadow:
                      isActive && isCyberDark
                        ? '0 0 16px rgba(115, 194, 251, 0.16), inset 0 0 12px rgba(139, 124, 246, 0.14)'
                        : undefined,
                    color: isActive ? 'var(--fg-primary)' : 'var(--fg-secondary)',
                  }}
                >
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-all"
                    style={{
                      backgroundColor: isActive
                        ? isCyberDark
                          ? 'rgba(16, 22, 58, 0.85)'
                          : 'var(--bg-elevated)'
                        : isCyberDark
                        ? 'rgba(14, 18, 48, 0.55)'
                        : 'var(--bg-surface)',
                      borderColor: isActive
                        ? isCyber
                          ? 'rgba(115, 194, 251, 0.65)'
                          : 'var(--accent)'
                        : isCyber
                        ? 'rgba(139, 124, 246, 0.26)'
                        : 'var(--border-brass)',
                      color: isActive
                        ? isCyberDark
                          ? '#9ad2ff'
                          : 'var(--brass)'
                        : 'var(--fg-muted)',
                      boxShadow:
                        isActive && isCyberDark
                          ? '0 0 12px rgba(115, 194, 251, 0.34)'
                          : undefined,
                    }}
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <p
                      className="text-sm font-medium leading-tight"
                      style={{
                        color: isActive
                          ? isCyberDark
                            ? '#e6eeff'
                            : 'var(--brass)'
                          : 'var(--fg-primary)',
                        textShadow:
                          isActive && isCyberDark
                            ? '0 0 10px rgba(115, 194, 251, 0.42)'
                            : undefined,
                      }}
                    >
                      {item.label}
                    </p>
                    <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                      {item.desc}
                    </p>
                  </div>
                </button>
              );
            })}

            {/* 分界线与游玩历史记录 */}
            <div
              className="mt-2 pt-3 flex flex-col gap-1.5"
              style={{
                borderTop:
                  db.styleConfig.themeStyle === 'cyber'
                    ? '1px solid rgba(139, 124, 246, 0.28)'
                    : '1px solid var(--border-brass)',
              }}
            >
              <div
                className="px-2 pb-1 flex items-center justify-between text-[11px]"
                style={{ color: 'var(--fg-muted)' }}
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <History size={12} style={{ color: 'var(--brass)' }} />
                  <span>历史记录</span>
                </span>
                {historyRecords.length > 0 && (
                  <span className="font-mono-code text-[10px] opacity-80">
                    {historyRecords.length}
                  </span>
                )}
              </div>

              {historyRecords.length === 0 ? (
                <p className="px-2 py-2 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                  暂无游玩存档
                </p>
              ) : (
                <div className="flex flex-col gap-1">
                  {historyRecords.map((rec) => (
                    <button
                      key={rec.key}
                      type="button"
                      onClick={() => handleOpenHistorySave(rec.characterId, rec.branchId)}
                      className="w-full text-left px-2 py-1.5 rounded-lg border border-transparent flex items-center gap-2.5 transition-colors cursor-pointer hover:border-[var(--border-brass)]"
                      style={{
                        backgroundColor:
                          db.styleConfig.themeStyle === 'cyber' && db.styleConfig.theme === 'dark'
                            ? 'rgba(18, 22, 54, 0.36)'
                            : 'transparent',
                      }}
                    >
                      <FramedAvatar target="char">
                        {rec.avatarUrl ? (
                          <img
                            src={rec.avatarUrl}
                            alt={rec.characterName}
                            referrerPolicy="no-referrer"
                            className="nocturne-avatar-3d w-7 h-7 rounded-lg object-cover object-top shrink-0"
                          />
                        ) : (
                          <span
                            className="nocturne-avatar-3d w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-display shrink-0"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              color: 'var(--brass)',
                            }}
                          >
                            {rec.characterName.slice(0, 1)}
                          </span>
                        )}
                      </FramedAvatar>
                      <div className="min-w-0 flex-1">
                        <p
                          className="text-xs font-medium truncate leading-tight"
                          style={{ color: 'var(--fg-primary)' }}
                        >
                          {rec.characterName}
                        </p>
                        <p
                          className="text-[10px] truncate mt-0.5 font-mono-code"
                          style={{ color: 'var(--fg-muted)' }}
                        >
                          {rec.branchName} · {rec.messageCount}条 · {formatDateShort(rec.updatedAt)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* 侧边栏最底部：可点击的用户头像，进入用户档案与面具设定 */}
          <div
            id="nocturne_sidebar_footer"
            className="relative px-3 py-2.5 shrink-0"
            style={{
              borderTop:
                db.styleConfig.themeStyle === 'cyber'
                  ? '1px solid rgba(139, 124, 246, 0.26)'
                  : '1px solid var(--border-brass)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setRoute('profile');
                setSidebarOpen(false);
              }}
              className="w-full px-2 py-1.5 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer hover:opacity-90"
              style={{
                borderColor: route === 'profile' ? 'var(--accent)' : 'transparent',
                backgroundColor: route === 'profile' ? 'var(--brass-glow)' : 'transparent',
              }}
              title="点击进入用户档案与 User 面具设定"
            >
              <FramedAvatar target="user">
                {db.profile.avatarUrl ? (
                  <img
                    src={db.profile.avatarUrl}
                    alt={userName}
                    referrerPolicy="no-referrer"
                    className="nocturne-avatar-3d w-9 h-9 rounded-full object-cover shrink-0"
                    style={{ borderColor: 'var(--accent)' }}
                  />
                ) : (
                  <span
                    className="nocturne-avatar-3d w-9 h-9 rounded-full flex items-center justify-center text-sm font-display font-semibold shrink-0"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--bg-elevated)',
                      color: 'var(--brass)',
                    }}
                  >
                    {userName.slice(0, 1)}
                  </span>
                )}
              </FramedAvatar>
              <div className="min-w-0 flex-1 text-left">
                <p
                  className="text-xs font-medium truncate leading-tight"
                  style={{ color: 'var(--fg-primary)' }}
                >
                  {userName}
                </p>
                <p className="text-[10px] truncate mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  面具设定 · {activeMask?.name || '默认'}
                </p>
              </div>
              <span className="font-mono-code text-[10px] shrink-0" style={{ color: 'var(--brass)' }}>
                ESC
              </span>
            </button>
          </div>
        </aside>
      </div>

      <main
        id="nocturne_main_scroll"
        className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden overscroll-contain safe-bottom"
      >
        {(route === 'library' || route === 'splash') && (
          <LibraryView
            characters={db.characters}
            sessions={db.sessions}
            onOpenChat={handleOpenChat}
            onCreateNew={() => handleOpenCreate('library')}
            onEditCharacter={(card) => handleOpenEdit(card, 'library')}
            onDeleteCharacter={handleDeleteCharacter}
            onImportCharacter={handleImportCharacterResult}
          />
        )}

        {route === 'create' && (
          <CharacterEditorView
            initialCard={editingCard}
            worldbook={db.worldbook}
            worldbookBooks={db.worldbookBooks}
            globalRegexRules={db.regexRules}
            userName={userName}
            theme={db.styleConfig.theme}
            apiEndpoints={db.apiEndpoints}
            modelConfig={db.modelConfig}
            onBack={() => setRoute(returnFromEditor)}
            onSave={handleSaveCharacter}
          />
        )}

        {route === 'worldbook' && (
          <WorldbookView
            books={db.worldbookBooks}
            entries={db.worldbook}
            onBack={() => setRoute('library')}
            onChange={(books, entries) =>
              setDb((prev) => ({ ...prev, worldbookBooks: books, worldbook: entries }))
            }
          />
        )}

        {route === 'settings' && (
          <SettingsView
            db={db}
            tab={settingsTab}
            onChangeTab={setSettingsTab}
            onBackHall={() => setRoute('library')}
            onUpdateDb={setDb}
            onReplaySplash={() => {
              setSplashReturnRoute('settings');
              setRoute('splash');
            }}
            onOpenProfile={() => setRoute('profile')}
          />
        )}

        {route === 'profile' && (
          <UserProfileView
            profile={db.profile}
            masks={db.masks}
            onBack={() => setRoute('library')}
            onUpdateDb={setDb}
          />
        )}
      </main>
      {floatingPlayerNode}
      {livePreviewBanner}
    </div>
    </AvatarFrameProvider>
    );
  }

  return (
    <MusicPlayerProvider value={db.musicPlayer} onChange={handleUpdateMusic}>
      {pageContent}
      {route === 'splash' &&
        (db.styleConfig.splashPreset === 'heart-bloom' ? (
          <HeartBloomSplash
            themeStyle={db.styleConfig.themeStyle}
            splashCustomCss={db.styleConfig.splashCustomCss}
            onComplete={() => setRoute(splashReturnRoute)}
          />
        ) : (
          <RedThreadSplash
            themeStyle={db.styleConfig.themeStyle}
            splashCustomCss={db.styleConfig.splashCustomCss}
            variant={
              db.styleConfig.splashPreset === 'white-butterfly'
                ? 'white-butterfly'
                : 'red-thread'
            }
            onComplete={() => setRoute(splashReturnRoute)}
          />
        ))}
    </MusicPlayerProvider>
  );
}
