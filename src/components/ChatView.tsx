import {
  ArrowLeft,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Cpu,
  Download,
  Edit3,
  Heart,
  Image as ImageIcon,
  MoreHorizontal,
  Palette,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FramedAvatar } from './AvatarFrameContext';
import type {
  ApiEndpointProfile,
  CastMember,
  CharacterCard,
  ChatBranch,
  ChatMessage,
  ChatPreset,
  ChatSession,
  ContextLabConfig,
  GalleryAlbum,
  GalleryItem,
  GeneratedChatImage,
  GlobalStyleConfig,
  ImagePromptPreset,
  ModelConfig,
  PhoneAction,
  PhoneGroup,
  PhoneTheaterScene,
  QuickCommand,
  RegexRule,
  UserMask,
  VoiceProfile,
  WorldbookBook,
  WorldbookEntry,
} from '../types/nocturne';
import {
  buildApiUrl,
  readApiErrorMessage,
  sanitizeAuthToken,
  sanitizeRelayBaseUrl,
} from '../utils/apiClient';
import {
  fetchCustomChatWithFallback,
  fetchCustomImageWithFallback,
  fetchCustomTtsWithFallback,
} from '../utils/directRelay';
import { assembleContextPreview, splitThinkTags } from '../utils/context';
import { applyRegexRules, buildCharacterOpeningList, scopeCustomCssToChat } from '../utils/parser';
import { downloadJsonFile, formatTimeShort, generateId } from '../utils/storage';
import {
  compressLongTermMemory,
  resolvePurposeBinding,
  summarizeRecentDialogue,
} from '../utils/memorySummary';
import { extractSpeechText } from '../utils/speech';
import { extractThemeCssBlocks } from '../utils/beautifyExtract';
import { LEI_CHARACTER_ID } from '../data/defaults';
import {
  buildSyncedPhoneMessages,
  extractPhoneCues,
  formatPhoneActionSummary,
} from '../utils/phoneSync';
import { extractEmbeddedPhonePanels } from '../utils/embeddedPhone';
import { BurningCandleThought } from './BurningCandleThought';
import { ChatPluginsTray, type PluginPanelTab } from './ChatPluginsDrawer';
import { EmbeddedPhoneModal } from './EmbeddedPhoneModal';
import { MiniPhoneModal } from './MiniPhoneModal';
import { RichMessageView, type MiniPhoneJumpTarget } from './RichMessageView';

type RightDrawerTab = 'branch' | 'memory' | 'settings' | null;

interface ChatViewProps {
  character: CharacterCard;
  session: ChatSession;
  masks: UserMask[];
  presets: ChatPreset[];
  worldbook: WorldbookEntry[];
  worldbookBooks: WorldbookBook[];
  globalRegexRules: RegexRule[];
  styleConfig: GlobalStyleConfig;
  modelConfig: ModelConfig;
  apiEndpoints: ApiEndpointProfile[];
  contextConfig: ContextLabConfig;
  imagePresets: ImagePromptPreset[];
  activeImagePresetId: string;
  galleryAlbums: GalleryAlbum[];
  galleryItems: GalleryItem[];
  voiceProfiles: VoiceProfile[];
  activeVoiceProfileId: string;
  readAloudFullText: boolean;
  quickCommands: QuickCommand[];
  userAvatarUrl?: string;
  onChangeImagePresets: (next: ImagePromptPreset[], nextActiveId?: string) => void;
  onSelectImagePreset: (id: string) => void;
  onChangeGallery: (albums: GalleryAlbum[], items: GalleryItem[]) => void;
  onChangeVoiceProfiles: (next: VoiceProfile[], nextActiveId?: string) => void;
  onSelectVoiceProfile: (id: string) => void;
  onToggleReadAloudFullText: (full: boolean) => void;
  onChangeQuickCommands: (next: QuickCommand[]) => void;
  onUpdateCharacterCast: (castMembers: CastMember[], phoneGroups: PhoneGroup[]) => void;
  onBack: () => void;
  onEditCharacter: () => void;
  onOpenStyles: () => void;
  onOpenApiSettings: () => void;
  onChangeModelConfig: (patch: Partial<ModelConfig>) => void;
  onChangeStyle: (patch: Partial<GlobalStyleConfig>) => void;
  onChangeContextConfig: (patch: Partial<ContextLabConfig>) => void;
  onUpdateSession: (nextSession: ChatSession) => void;
  onUpdateCharacterMemory: (notes: string) => void;
  livePreviewTheme?: { name: string; css: string } | null;
  onPreviewTheme?: (name: string, css: string) => void;
  onCancelPreviewTheme?: () => void;
  onSaveThemeScheme?: (name: string, css: string) => void;
}

export function ChatView({
  character,
  session,
  masks,
  presets,
  worldbook,
  worldbookBooks,
  globalRegexRules,
  styleConfig,
  modelConfig,
  apiEndpoints,
  contextConfig,
  imagePresets,
  activeImagePresetId,
  galleryAlbums,
  galleryItems,
  voiceProfiles,
  activeVoiceProfileId,
  readAloudFullText,
  quickCommands,
  userAvatarUrl,
  onChangeImagePresets,
  onSelectImagePreset,
  onChangeGallery,
  onChangeVoiceProfiles,
  onSelectVoiceProfile,
  onToggleReadAloudFullText,
  onChangeQuickCommands,
  onUpdateCharacterCast,
  onBack,
  onEditCharacter,
  onOpenStyles,
  onOpenApiSettings,
  onChangeModelConfig,
  onChangeStyle,
  onChangeContextConfig,
  onUpdateSession,
  onUpdateCharacterMemory,
  livePreviewTheme,
  onPreviewTheme,
  onCancelPreviewTheme,
  onSaveThemeScheme,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamStartedAt, setStreamStartedAt] = useState<number>(0);
  const [activeReplyId, setActiveReplyId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState('');
  const [drawerTab, setDrawerTab] = useState<RightDrawerTab>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneModeOverride, setPhoneModeOverride] = useState<'auto' | 'embedded' | 'builtin'>('auto');
  const [embeddedPhoneInitialId, setEmbeddedPhoneInitialId] = useState<string | null>(null);
  const [phoneLaunchTarget, setPhoneLaunchTarget] = useState<{
    tab: 'contacts' | 'moments' | 'shop' | 'apps' | 'theme';
    overlay?: 'none' | 'memo' | 'gallery' | 'companion' | 'wallet' | 'forum' | 'schedule';
    seq: number;
  } | null>(null);
  useEffect(() => {
    setPhoneModeOverride('auto');
    setEmbeddedPhoneInitialId(null);
  }, [character.id]);
  const openMiniPhoneAt = (target: MiniPhoneJumpTarget) => {
    const seq = Date.now();
    if (embeddedPhone.hasEmbeddedPhone) {
      const targetTagMap: Record<MiniPhoneJumpTarget, string[]> = {
        contacts: ['phone', 'wechat', 'sms', 'qq'],
        moments: ['moments', 'moment'],
        forum: ['forum', 'weibo'],
        memo: ['memo', 'diary'],
        apps: ['status', 'statusbox', 'hud', 'phone'],
      };
      const preferredTags = targetTagMap[target] || ['phone'];
      const matched = embeddedPhone.panels.find((p) =>
        preferredTags.includes(p.tag.toLowerCase())
      );
      if (matched) {
        setEmbeddedPhoneInitialId(matched.id);
        setPhoneModeOverride('embedded');
        setPhoneOpen(true);
        return;
      }
      if (target === 'contacts') {
        setEmbeddedPhoneInitialId(embeddedPhone.primaryPanel?.id || null);
        setPhoneModeOverride('embedded');
        setPhoneOpen(true);
        return;
      }
    }
    if (target === 'forum') {
      setPhoneLaunchTarget({ tab: 'apps', overlay: 'forum', seq });
    } else if (target === 'memo') {
      setPhoneLaunchTarget({ tab: 'apps', overlay: 'memo', seq });
    } else if (target === 'moments') {
      setPhoneLaunchTarget({ tab: 'moments', overlay: 'none', seq });
    } else if (target === 'apps') {
      setPhoneLaunchTarget({ tab: 'apps', overlay: 'none', seq });
    } else {
      setPhoneLaunchTarget({ tab: 'contacts', overlay: 'none', seq });
    }
    if (embeddedPhone.hasEmbeddedPhone) {
      setPhoneModeOverride('builtin');
    }
    setPhoneOpen(true);
  };
  const [modelPopoverOpen, setModelPopoverOpen] = useState(false);
  const [showSourceToggle, setShowSourceToggle] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [branchNotice, setBranchNotice] = useState('');
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [memoryBusy, setMemoryBusy] = useState<'none' | 'extract' | 'compress'>('none');
  const [memoryStatusMsg, setMemoryStatusMsg] = useState('');
  const [prevLongTermBackup, setPrevLongTermBackup] = useState<string | null>(null);
  const [pluginsOpen, setPluginsOpen] = useState(false);
  const [pluginsTab, setPluginsTab] = useState<PluginPanelTab>('hub');
  const [generatingImage, setGeneratingImage] = useState(false);
  const [generatingImageMsgId, setGeneratingImageMsgId] = useState<string>('');
  const [playingMsgId, setPlayingMsgId] = useState<string>('');
  const [loadingVoiceMsgId, setLoadingVoiceMsgId] = useState<string>('');
  const [testingVoice, setTestingVoice] = useState(false);
  const [favoritePicker, setFavoritePicker] = useState<{
    img: GeneratedChatImage;
    msgId: string;
  } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // 长按 / 上下文操作菜单
  const [menuTarget, setMenuTarget] = useState<ChatMessage | null>(null);
  const [rollbackConfirmMsg, setRollbackConfirmMsg] = useState<ChatMessage | null>(null);

  // 行内编辑消息
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  // 泪的美化方案名称草稿
  const [schemeNameDrafts, setSchemeNameDrafts] = useState<Record<string, string>>({});

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const modelPickerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const branchImportRef = useRef<HTMLInputElement | null>(null);

  // 长按手势跟踪
  const longPressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);

  const branches = session.branches;
  const activeBranch =
    branches.find((b) => b.id === session.activeBranchId) || branches[0];
  const messages = activeBranch?.messages || [];
  const lastMessage = messages[messages.length - 1] || null;

  const activeMask =
    masks.find((m) => m.id === activeBranch?.maskId) || masks[0];
  const activePreset =
    presets.find((p) => p.id === activeBranch?.presetId) || presets[0];
  const userName = activeMask?.callName || activeMask?.name || '夜游者';

  const activeEndpoint =
    apiEndpoints.find((e) => e.id === modelConfig.activeEndpointId) ||
    apiEndpoints.find((e) => e.providerType === 'builtin-gemini') ||
    apiEndpoints[0];

  const activeModelLabel =
    modelConfig.activeModelId ||
    activeEndpoint?.favoriteModels[0] ||
    modelConfig.model;

  const groupedFavorites = useMemo(
    () =>
      apiEndpoints
        .map((ep) => ({
          endpoint: ep,
          models: ep.favoriteModels.length > 0 ? ep.favoriteModels : [],
        }))
        .filter((g) => g.models.length > 0),
    [apiEndpoints]
  );

  const combinedRules = useMemo(
    () => [...globalRegexRules, ...character.regexRules],
    [globalRegexRules, character.regexRules]
  );

  const embeddedPhone = useMemo(
    () =>
      extractEmbeddedPhonePanels({
        character,
        messages: activeBranch?.messages || [],
        globalRegexRules,
        userName,
      }),
    [character, activeBranch?.messages, globalRegexRules, userName]
  );

  const useEmbeddedPhone =
    embeddedPhone.hasEmbeddedPhone && phoneModeOverride !== 'builtin';

  const contextPreview = useMemo(() => {
    if (!activeBranch) return null;
    return assembleContextPreview({
      character,
      branch: activeBranch,
      preset: activePreset,
      mask: activeMask,
      worldbook,
      worldbookBooks,
      mood: '沉浸',
      responseLengthHint: modelConfig.responseLengthHint,
      contextConfig,
      draftInput: input,
    });
  }, [
    character,
    activeBranch,
    activePreset,
    activeMask,
    worldbook,
    worldbookBooks,
    modelConfig.responseLengthHint,
    contextConfig,
    input,
  ]);

  const scopedCss = useMemo(
    () => scopeCustomCssToChat(styleConfig.customCss),
    [styleConfig.customCss]
  );

  const showToast = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 1800);
  };

  // 进入聊天或切换角色/分支时，立即定位到最底部最新消息（无需从头下滑）
  useLayoutEffect(() => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    scroller.scrollTop = scroller.scrollHeight;
    const raf = window.requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
      setShowScrollBottom(false);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [character.id, session.activeBranchId]);

  // 仅在流式输出或新消息追加时平滑跟随底部
  useEffect(() => {
    if (!streaming) return;
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    scroller.scrollTop = scroller.scrollHeight;
  }, [messages, streaming]);

  const handleChatScroll = () => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    const distanceFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    setShowScrollBottom(distanceFromBottom > 160);
  };

  const scrollToLatest = () => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
  };

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!modelPopoverOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (modelPickerRef.current && !modelPickerRef.current.contains(e.target as Node)) {
        setModelPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [modelPopoverOpen]);

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  };

  const handlePressStart = (e: React.PointerEvent, msg: ChatMessage) => {
    if (msg.role !== 'assistant' || editingMsgId === msg.id || streaming) return;
    cancelLongPress();
    pressOriginRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      setMenuTarget(msg);
      longPressTimerRef.current = null;
    }, 420);
  };

  const handlePressMove = (e: React.PointerEvent) => {
    const origin = pressOriginRef.current;
    if (!origin) return;
    if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 10) {
      cancelLongPress();
    }
  };

  const patchActiveBranch = (patch: Partial<ChatBranch>) => {
    if (!activeBranch) return;
    const now = new Date().toISOString();
    onUpdateSession({
      ...session,
      updatedAt: now,
      branches: session.branches.map((b) =>
        b.id === activeBranch.id ? { ...b, ...patch, updatedAt: now } : b
      ),
    });
  };

  const handleForkBranch = (sliceUpToMsgId?: string) => {
    if (!activeBranch) return;
    const now = new Date().toISOString();
    const baseMsgs = sliceUpToMsgId
      ? (() => {
          const idx = activeBranch.messages.findIndex((m) => m.id === sliceUpToMsgId);
          return idx >= 0 ? activeBranch.messages.slice(0, idx + 1) : activeBranch.messages;
        })()
      : activeBranch.messages;

    const newBranch: ChatBranch = {
      id: generateId('branch'),
      name: `${activeBranch.name.slice(0, 10)} · 分支 ${session.branches.length + 1}`,
      messages: baseMsgs.map((m) => ({ ...m })),
      memoryNotes: activeBranch.memoryNotes,
      longTermMemory: activeBranch.longTermMemory || '',
      maskId: activeBranch.maskId,
      presetId: activeBranch.presetId,
      createdAt: now,
      updatedAt: now,
    };

    onUpdateSession({
      ...session,
      activeBranchId: newBranch.id,
      updatedAt: now,
      branches: [newBranch, ...session.branches],
    });
    setDrawerTab('branch');
  };

  const handleSwitchBranch = (branchId: string) => {
    if (streaming) abortRef.current?.abort();
    setEditingMsgId(null);
    setMenuTarget(null);
    onUpdateSession({
      ...session,
      activeBranchId: branchId,
      updatedAt: new Date().toISOString(),
    });
    setErrorMsg('');
  };

  const handleDeleteBranch = (branchId: string) => {
    if (session.branches.length <= 1) return;
    const nextBranches = session.branches.filter((b) => b.id !== branchId);
    onUpdateSession({
      ...session,
      activeBranchId:
        session.activeBranchId === branchId ? nextBranches[0].id : session.activeBranchId,
      branches: nextBranches,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleResetCurrentBranch = () => {
    const openings = buildCharacterOpeningList(character);
    const opening: ChatMessage[] =
      openings.length > 0
        ? [
            {
              id: generateId('msg'),
              role: 'assistant',
              content: openings[0],
              memorySnapshot: '',
              timestamp: new Date().toISOString(),
              ...(openings.length > 1
                ? { alternatives: openings, activeAlternativeIndex: 0 }
                : {}),
            },
          ]
        : [];
    patchActiveBranch({ messages: opening, memoryNotes: '', longTermMemory: '' });
    setConfirmClear(false);
    setEditingMsgId(null);
    setErrorMsg('');
    showToast('已清空当前对话与记忆');
  };

  const handleExportBranch = () => {
    if (!activeBranch) return;
    downloadJsonFile(
      `nocturne-${character.name}-${activeBranch.name}.json`,
      {
        characterId: character.id,
        characterName: character.name,
        branch: activeBranch,
      }
    );
    setBranchNotice('已导出当前分支聊天存档。');
  };

  const handleImportBranch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { branch?: Partial<ChatBranch>; messages?: ChatMessage[] };
      const rawBranch =
        parsed.branch || (Array.isArray(parsed.messages) ? { messages: parsed.messages } : null);
      if (!rawBranch || !Array.isArray(rawBranch.messages)) {
        setBranchNotice('导入失败：未识别到有效的聊天分支消息数组。');
        return;
      }
      const now = new Date().toISOString();
      const restored: ChatBranch = {
        id: generateId('branch'),
        name:
          typeof rawBranch.name === 'string' && rawBranch.name.trim()
            ? `${rawBranch.name.trim()}（恢复）`
            : `恢复的存档 ${session.branches.length + 1}`,
        messages: rawBranch.messages.filter(
          (m): m is ChatMessage =>
            Boolean(m) &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string'
        ),
        memoryNotes: typeof rawBranch.memoryNotes === 'string' ? rawBranch.memoryNotes : '',
        longTermMemory:
          typeof rawBranch.longTermMemory === 'string' ? rawBranch.longTermMemory : '',
        maskId:
          typeof rawBranch.maskId === 'string' && masks.some((m) => m.id === rawBranch.maskId)
            ? rawBranch.maskId
            : activeBranch?.maskId || masks[0]?.id || '',
        presetId:
          typeof rawBranch.presetId === 'string' && presets.some((p) => p.id === rawBranch.presetId)
            ? rawBranch.presetId
            : activeBranch?.presetId || presets[0]?.id || '',
        createdAt: now,
        updatedAt: now,
      };
      onUpdateSession({
        ...session,
        activeBranchId: restored.id,
        updatedAt: now,
        branches: [restored, ...session.branches],
      });
      setBranchNotice(`已恢复存档「${restored.name}」（${restored.messages.length} 条记录）。`);
    } catch {
      setBranchNotice('导入失败：请确认选择的是合法 JSON 存档文件。');
    } finally {
      e.target.value = '';
    }
  };

  /**
   * 通用生成助手：
   * - mode === 'reply'：新建一条 AI 回复
   * - mode === 'continue'：无缝续写最后一条 AI 回复
   * - mode === 'regenerate'：保留旧版回复到 alternatives，追加新版本并切换过去
   */
  const executeGeneration = async (
    baseHistory: ChatMessage[],
    mode: 'reply' | 'continue' | 'regenerate',
    targetMsg?: ChatMessage,
    options?: {
      channel?: 'offline' | 'online';
      phoneThreadId?: string;
      phoneThreadName?: string;
      extraSystemNote?: string;
    }
  ) => {
    if (!activeBranch) return;
    const replyChannel = options?.channel ?? targetMsg?.channel ?? 'offline';
    const replyThreadId = options?.phoneThreadId ?? targetMsg?.phoneThreadId;
    const replyThreadName = options?.phoneThreadName ?? targetMsg?.phoneThreadName;
    setErrorMsg('');
    setStreaming(true);
    const startTs = Date.now();
    setStreamStartedAt(startTs);

    const existingTarget =
      mode === 'regenerate' && targetMsg
        ? targetMsg
        : mode === 'continue' && baseHistory[baseHistory.length - 1]?.role === 'assistant'
        ? baseHistory[baseHistory.length - 1]
        : null;

    const contextHistory =
      mode === 'regenerate' && existingTarget
        ? (() => {
            const idx = baseHistory.findIndex((m) => m.id === existingTarget.id);
            return idx >= 0 ? baseHistory.slice(0, idx) : baseHistory;
          })()
        : mode === 'continue' && existingTarget
        ? [
            ...baseHistory,
            {
              id: 'tmp-continue-cue',
              role: 'user' as const,
              content:
                '请紧接你上一条回复的末尾自然续写后续内容，不要重复已经写过的句子，也不要解释你在续写。',
              timestamp: new Date().toISOString(),
            },
          ]
        : baseHistory;

    const assembled = assembleContextPreview({
      character,
      branch: { ...activeBranch, messages: contextHistory },
      preset: activePreset,
      mask: activeMask,
      worldbook,
      worldbookBooks,
      mood: '沉浸',
      responseLengthHint: modelConfig.responseLengthHint,
      contextConfig,
    });

    const systemInstructionWithChannel =
      replyChannel === 'online'
        ? `${assembled.systemInstruction}\n\n【当前交流渠道：线上小手机】\n用户刚刚通过「小手机」发了一条线上消息（主聊天室代表线下剧情，两者共享同一时间线）。请直接以手机聊天软件发消息的口吻自然回复，贴合当前线下剧情发展与人物性格，言辞简洁真实，不要输出线下大段旁白。${
            options?.extraSystemNote ? `\n${options.extraSystemNote}` : ''
          }`
        : `${assembled.systemInstruction}\n\n【线上/线下互通规则】\n如果用户消息里出现如「（回复消息：…）」「（发微信：…）」等手机消息片段，不论小手机面板是否打开，都请按用户正在通过手机线上回复角色来理解，并紧扣当前剧情自然承接。${
            options?.extraSystemNote ? `\n${options.extraSystemNote}` : ''
          }`;

    const maxMsgs = Math.max(2, contextConfig.maxHistoryTurns * 2);
    const cleanedHistory = contextHistory.slice(-maxMsgs).map((m) => {
      const baseText = m.phoneAction
        ? formatPhoneActionSummary(m.phoneAction)
        : m.aiPromptOverride || m.content;
      const rawContent =
        m.role === 'user'
          ? applyRegexRules(baseText, combinedRules, 'prompt').output
          : baseText;
      if (m.channel === 'online') {
        const tag = m.phoneThreadName ? `线上手机·${m.phoneThreadName}` : '线上手机消息';
        return {
          role: m.role,
          content: `【${tag}】${rawContent}`,
        };
      }
      if (m.role === 'user' && extractPhoneCues(m.content).length > 0) {
        return {
          role: m.role,
          content: `${rawContent}\n（提示：上述内容包含用户通过手机发送/回复的线上消息，请结合剧情自然回应。）`,
        };
      }
      return {
        role: m.role,
        content: rawContent,
      };
    });

    const replyId = existingTarget ? existingTarget.id : generateId('msg');
    setActiveReplyId(replyId);

    const previousVersions =
      mode === 'regenerate' && existingTarget
        ? existingTarget.alternatives && existingTarget.alternatives.length > 0
          ? [...existingTarget.alternatives]
          : [existingTarget.content]
        : [];
    const newAltIndex = previousVersions.length;
    const initialContent =
      mode === 'continue' && existingTarget ? existingTarget.content : '';
    const memoryAtGeneration = activeBranch.memoryNotes;
    const longTermAtGeneration = activeBranch.longTermMemory || '';

    const workingMessages = existingTarget
      ? baseHistory.map((m) =>
          m.id === replyId && mode === 'regenerate'
            ? {
                ...m,
                content: '',
                alternatives: [...previousVersions, ''],
                activeAlternativeIndex: newAltIndex,
                memorySnapshot: memoryAtGeneration,
                longTermMemorySnapshot: longTermAtGeneration,
                modelLabel: activeModelLabel,
              }
            : m
        )
      : [
          ...baseHistory,
          {
            id: replyId,
            role: 'assistant' as const,
            content: '',
            ...(replyChannel === 'online' ? { channel: 'online' as const } : {}),
            ...(replyThreadId ? { phoneThreadId: replyThreadId } : {}),
            ...(replyThreadName ? { phoneThreadName: replyThreadName } : {}),
            modelLabel: activeModelLabel,
            memorySnapshot: memoryAtGeneration,
            longTermMemorySnapshot: longTermAtGeneration,
            timestamp: new Date().toISOString(),
          },
        ];

    if (mode !== 'continue') {
      patchActiveBranch({ messages: workingMessages });
    }

    const controller = new AbortController();
    abortRef.current = controller;

    const isCustomEndpoint = activeEndpoint?.providerType === 'openai-compatible';
    const endpointPath = isCustomEndpoint ? '/api/custom-proxy/chat' : '/api/chat';

    const applyContentUpdate = (
      mergedContent: string,
      meta?: { thoughtContent?: string; thinkingDurationMs?: number }
    ) => {
      patchActiveBranch({
        messages: workingMessages.map((m) => {
          if (m.id !== replyId) return m;
          const thoughtPatch = meta?.thoughtContent
            ? {
                thoughtContent: meta.thoughtContent,
                ...(meta.thinkingDurationMs !== undefined
                  ? { thinkingDurationMs: meta.thinkingDurationMs }
                  : {}),
              }
            : {};
          if (mode === 'regenerate') {
            const alts = [...previousVersions, mergedContent];
            return {
              ...m,
              content: mergedContent,
              alternatives: alts,
              activeAlternativeIndex: newAltIndex,
              memorySnapshot: memoryAtGeneration,
              ...thoughtPatch,
            };
          }
          if (mode === 'continue' && m.alternatives && m.alternatives.length > 0) {
            const idx = m.activeAlternativeIndex ?? m.alternatives.length - 1;
            const alts = m.alternatives.map((a, i) => (i === idx ? mergedContent : a));
            return { ...m, content: mergedContent, alternatives: alts, ...thoughtPatch };
          }
          return { ...m, content: mergedContent, memorySnapshot: memoryAtGeneration, ...thoughtPatch };
        }),
      });
    };

    try {
      const response =
        isCustomEndpoint && activeEndpoint
          ? await fetchCustomChatWithFallback({
              endpoint: activeEndpoint,
              modelId:
                activeModelLabel.trim() ||
                activeEndpoint.favoriteModels[0] ||
                activeEndpoint.models[0] ||
                '',
              systemInstruction: systemInstructionWithChannel,
              messages: cleanedHistory,
              stream: modelConfig.streamEnabled,
              signal: controller.signal,
            })
          : await fetch(buildApiUrl(endpointPath), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                model:
                  activeModelLabel === 'gemini-3.5-flash-lite'
                    ? 'gemini-3.5-flash-lite'
                    : 'gemini-helium',
                thinkingLevel: modelConfig.thinkingLevel,
                stream: modelConfig.streamEnabled,
                systemInstruction: systemInstructionWithChannel,
                messages: cleanedHistory,
              }),
            });

      if (!response.ok) {
        const errMsg = await readApiErrorMessage(
          response,
          `请求失败（${response.status}）`,
          endpointPath
        );
        throw new Error(errMsg);
      }

      const mergeContinuation = (prev: string, added: string) => {
        if (!prev) return added;
        if (!added) return prev;
        return prev.endsWith('\n') || added.startsWith('\n')
          ? `${prev}${added}`
          : `${prev}\n${added}`;
      };

      if (!modelConfig.streamEnabled) {
        const data = (await response.json()) as { text?: string };
        const split = splitThinkTags(data.text || '');
        const mergedContent =
          mode === 'continue' ? mergeContinuation(initialContent, split.body) : split.body;
        applyContentUpdate(mergedContent);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('未能读取服务端流式响应。');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let rawAdded = '';
      let rawThought = '';

      const processSseLine = (rawLine: string) => {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) return;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr || jsonStr === '[DONE]') return;
        let evt: {
          type?: string;
          text?: string;
          message?: string;
          antiBlankRetried?: boolean;
          durationMs?: number;
        };
        try {
          evt = JSON.parse(jsonStr) as typeof evt;
        } catch {
          return;
        }
        if (evt.type === 'thought' && evt.text) {
          rawThought += evt.text;
        } else if (evt.type === 'thought_replace' && typeof evt.text === 'string') {
          rawThought = evt.text;
        } else if (evt.type === 'delta' && evt.text) {
          rawAdded += evt.text;
          const split = splitThinkTags(rawAdded);
          const merged =
            mode === 'continue' ? mergeContinuation(initialContent, split.body) : split.body;
          applyContentUpdate(merged);
        } else if (evt.type === 'done') {
          if (rawThought.trim()) {
            const split = splitThinkTags(rawAdded);
            const merged =
              mode === 'continue' ? mergeContinuation(initialContent, split.body) : split.body;
            applyContentUpdate(merged, {
              thoughtContent: rawThought.trim(),
              thinkingDurationMs:
                typeof evt.durationMs === 'number' ? evt.durationMs : undefined,
            });
          }
          if (evt.antiBlankRetried) {
            showToast('检测到上游空回，已自动切换非流式重试成功');
          }
        } else if (evt.type === 'error') {
          throw new Error(evt.message || '生成回复时发生错误');
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          processSseLine(rawLine);
        }
      }
      if (buffer.trim()) {
        processSseLine(buffer);
      }

      const finalSplit = splitThinkTags(rawAdded);
      if (!finalSplit.body.trim() && mode !== 'continue') {
        throw new Error('模型未返回正文内容，请重试或切换模型。');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const message = err instanceof Error ? err.message : '网络中断，请稍后重试。';
      setErrorMsg(message);
      patchActiveBranch({ messages: baseHistory });
    } finally {
      setStreaming(false);
      setActiveReplyId('');
      abortRef.current = null;
    }
  };

  const pinnedQuickCommands = useMemo(
    () => quickCommands.filter((c) => c.pinnedToBar).slice(0, 5),
    [quickCommands]
  );

  const extraQuickCommandCount = Math.max(0, quickCommands.length - pinnedQuickCommands.length);

  const buildQuickCommandPayload = (
    cmd: QuickCommand
  ): { content: string; aiPromptOverride?: string } => {
    if (cmd.kind === 'explained') {
      const shown = (cmd.trigger || cmd.label).trim();
      const explanation = cmd.prompt.trim();
      return {
        content: shown,
        aiPromptOverride: `${shown}\n\n[指令说明与响应要求]\n${explanation}`,
      };
    }
    return { content: cmd.prompt.trim() };
  };

  const handleSendQuickCommand = async (cmd: QuickCommand) => {
    if (streaming) return;
    const payload = buildQuickCommandPayload(cmd);
    if (!payload.content) return;
    if (pluginsOpen) setPluginsOpen(false);
    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      content: payload.content,
      ...(payload.aiPromptOverride ? { aiPromptOverride: payload.aiPromptOverride } : {}),
      memorySnapshot: activeBranch?.memoryNotes ?? '',
      longTermMemorySnapshot: activeBranch?.longTermMemory ?? '',
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    await executeGeneration(nextHistory, 'reply');
  };

  const syncedPhoneCount = useMemo(
    () => buildSyncedPhoneMessages(messages).length,
    [messages]
  );

  const handleSendOnlineMessage = async (params: {
    text: string;
    threadId: string;
    threadName: string;
    members?: string[];
    isGroup?: boolean;
    phoneAction?: PhoneAction;
    extraSystemNote?: string;
  }) => {
    const trimmed = params.text.trim();
    if ((!trimmed && !params.phoneAction) || streaming) return;
    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      content: trimmed,
      channel: 'online',
      phoneThreadId: params.threadId,
      phoneThreadName: params.threadName,
      ...(params.phoneAction ? { phoneAction: params.phoneAction } : {}),
      memorySnapshot: activeBranch?.memoryNotes ?? '',
      longTermMemorySnapshot: activeBranch?.longTermMemory ?? '',
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    await executeGeneration(nextHistory, 'reply', undefined, {
      channel: 'online',
      phoneThreadId: params.threadId,
      phoneThreadName: params.threadName,
      extraSystemNote: params.extraSystemNote,
    });
  };

  const handleSendTheaterPrompt = async (scene: PhoneTheaterScene) => {
    if (streaming) return;
    setPhoneOpen(false);
    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      content: scene.title,
      aiPromptOverride: scene.prompt,
      memorySnapshot: activeBranch?.memoryNotes ?? '',
      longTermMemorySnapshot: activeBranch?.longTermMemory ?? '',
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    await executeGeneration(nextHistory, 'reply');
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || streaming) return;
    setInput('');
    if (pluginsOpen) setPluginsOpen(false);
    const matchedExplained = quickCommands.find(
      (c) => c.kind === 'explained' && c.trigger?.trim() && c.trigger.trim() === text
    );
    const aiPromptOverride = matchedExplained
      ? buildQuickCommandPayload(matchedExplained).aiPromptOverride
      : undefined;
    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      content: text,
      ...(aiPromptOverride ? { aiPromptOverride } : {}),
      memorySnapshot: activeBranch?.memoryNotes ?? '',
      longTermMemorySnapshot: activeBranch?.longTermMemory ?? '',
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    await executeGeneration(nextHistory, 'reply');
  };

  const handleRegenerateMessage = async (msg?: ChatMessage) => {
    if (streaming || messages.length === 0) return;
    const target =
      msg && msg.role === 'assistant'
        ? msg
        : messages[messages.length - 1]?.role === 'assistant'
        ? messages[messages.length - 1]
        : null;

    if (target) {
      await executeGeneration(messages, 'regenerate', target);
    } else {
      await executeGeneration(messages, 'reply');
    }
  };

  const handleContinue = async () => {
    if (streaming || !lastMessage || lastMessage.role !== 'assistant') return;
    await executeGeneration(messages, 'continue');
  };

  const handleSwitchAlternative = (msgId: string, delta: number) => {
    patchActiveBranch({
      messages: messages.map((m) => {
        if (m.id !== msgId || !m.alternatives || m.alternatives.length <= 1) return m;
        const total = m.alternatives.length;
        const current = m.activeAlternativeIndex ?? total - 1;
        const nextIdx = (current + delta + total) % total;
        return {
          ...m,
          content: m.alternatives[nextIdx],
          activeAlternativeIndex: nextIdx,
        };
      }),
    });
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setActiveReplyId('');
  };

  const handleStartEdit = (msg: ChatMessage) => {
    setMenuTarget(null);
    setEditingMsgId(msg.id);
    setEditingDraft(msg.content);
  };

  const handleSaveEdit = async (msg: ChatMessage, regenerateAfter: boolean) => {
    const nextText = editingDraft.trim();
    if (!nextText) return;
    const updatedMessages = messages.map((m) => {
      if (m.id !== msg.id) return m;
      if (m.alternatives && m.alternatives.length > 0) {
        const idx = m.activeAlternativeIndex ?? m.alternatives.length - 1;
        const alts = m.alternatives.map((a, i) => (i === idx ? nextText : a));
        return { ...m, content: nextText, alternatives: alts };
      }
      return { ...m, content: nextText };
    });
    setEditingMsgId(null);
    setEditingDraft('');

    if (regenerateAfter && msg.role === 'user') {
      const idx = updatedMessages.findIndex((m) => m.id === msg.id);
      const truncated = idx >= 0 ? updatedMessages.slice(0, idx + 1) : updatedMessages;
      await executeGeneration(truncated, 'reply');
    } else {
      patchActiveBranch({ messages: updatedMessages });
    }
  };

  const handleCopyMessage = async (text: string) => {
    setMenuTarget(null);
    try {
      await navigator.clipboard.writeText(text);
      showToast('已复制消息内容');
    } catch {
      showToast('复制失败，请手动选中文本');
    }
  };

  /**
   * 退回到该条 AI 回复：清除该消息之后的全部聊天记录，并回退恢复分支记忆至当时的快照
   */
  const handleConfirmRollback = (msg: ChatMessage) => {
    const idx = messages.findIndex((m) => m.id === msg.id);
    if (idx < 0) {
      setRollbackConfirmMsg(null);
      return;
    }
    const kept = messages.slice(0, idx + 1);
    const restoredMemory =
      typeof msg.memorySnapshot === 'string' ? msg.memorySnapshot : '';
    const restoredLongTerm =
      typeof msg.longTermMemorySnapshot === 'string'
        ? msg.longTermMemorySnapshot
        : activeBranch?.longTermMemory || '';
    patchActiveBranch({
      messages: kept,
      memoryNotes: restoredMemory,
      longTermMemory: restoredLongTerm,
    });
    setRollbackConfirmMsg(null);
    setMenuTarget(null);
    setEditingMsgId(null);
    showToast('已退回至此条回复，后续记录与记忆已清除还原');
  };

  const handleDeleteMessage = (msgId: string) => {
    setMenuTarget(null);
    if (editingMsgId === msgId) setEditingMsgId(null);
    patchActiveBranch({
      messages: messages.filter((m) => m.id !== msgId),
    });
  };

  /** 调用生图 API，在指定 AI 回复（默认最新一条）下方生成并挂载配图 */
  const handleGenerateImageForMessage = async (
    customScenePrompt: string,
    preset: ImagePromptPreset,
    targetMsgId?: string
  ) => {
    const target = targetMsgId
      ? messages.find((m) => m.id === targetMsgId && m.role === 'assistant')
      : [...messages].reverse().find((m) => m.role === 'assistant');
    if (!target) {
      throw new Error('当前还没有可供识别画面的 AI 回复。');
    }
    const cleanReply = target.content
      .replace(/```[\s\S]*?```/g, '')
      .replace(/<svg[\s\S]*?<\/svg>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/\[[^\]]+\]/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 380);

    const scenePrompt = [
      preset.positive,
      `Character: ${character.name}`,
      customScenePrompt.trim() || `Illustrate this roleplay scene vividly: ${cleanReply}`,
    ]
      .filter(Boolean)
      .join('. ');

    const explicitImageEpId = modelConfig.apiBindings?.image?.endpointId || '';
    const explicitImageEp = explicitImageEpId
      ? apiEndpoints.find((e) => e.id === explicitImageEpId)
      : undefined;
    const binding = resolvePurposeBinding(modelConfig, apiEndpoints, 'image');
    const useCustom = Boolean(explicitImageEp && explicitImageEp.providerType === 'openai-compatible');

    setGeneratingImage(true);
    setGeneratingImageMsgId(target.id);
    showToast('正在为回复绘制配图…');
    try {
      const imgPath = useCustom ? '/api/custom-proxy/image' : '/api/image';
      const res =
        useCustom && explicitImageEp
          ? await fetchCustomImageWithFallback({
              endpoint: explicitImageEp,
              modelId:
                binding.modelId.trim() ||
                explicitImageEp.favoriteModels[0] ||
                explicitImageEp.models[0] ||
                'dall-e-3',
              prompt: scenePrompt,
              negativePrompt: preset.negative,
              aspectRatio: preset.aspectRatio,
            })
          : await fetch(buildApiUrl(imgPath), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                prompt: scenePrompt,
                negativePrompt: preset.negative,
                aspectRatio: preset.aspectRatio,
              }),
            });
      if (!res.ok) {
        const errMsg = await readApiErrorMessage(res, `生图失败（${res.status}）`, imgPath);
        throw new Error(errMsg);
      }
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!data.url) {
        throw new Error(data.error || '生图失败，请检查生图 API 配置。');
      }
      const newImg: GeneratedChatImage = {
        id: generateId('img'),
        url: data.url,
        prompt: scenePrompt,
        negativePrompt: preset.negative,
        presetName: preset.name,
        createdAt: new Date().toISOString(),
      };
      patchActiveBranch({
        messages: messages.map((m) =>
          m.id === target.id
            ? { ...m, generatedImages: [...(m.generatedImages || []), newImg] }
            : m
        ),
      });
      showToast('配图已生成并展示在回复下方');
    } finally {
      setGeneratingImage(false);
      setGeneratingImageMsgId('');
    }
  };

  const handleGenerateImageForLastReply = async (
    customScenePrompt: string,
    preset: ImagePromptPreset
  ) => {
    await handleGenerateImageForMessage(customScenePrompt, preset);
  };

  const handleQuickGenerateImage = async (msg: ChatMessage) => {
    if (generatingImage) return;
    const activePreset =
      imagePresets.find((p) => p.id === activeImagePresetId) || imagePresets[0];
    if (!activePreset) {
      setErrorMsg('请先在底部「+」插件区的生图设置中创建至少一个提示词预设。');
      return;
    }
    setErrorMsg('');
    try {
      await handleGenerateImageForMessage('', activePreset, msg.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '生图失败，请检查生图 API 配置。');
    }
  };

  const handleDeleteGeneratedImage = (msgId: string, imgId: string) => {
    patchActiveBranch({
      messages: messages.map((m) =>
        m.id === msgId
          ? { ...m, generatedImages: (m.generatedImages || []).filter((g) => g.id !== imgId) }
          : m
      ),
    });
  };

  const handleDownloadChatImage = (url: string, name: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSaveImageToAlbum = (img: GeneratedChatImage, msgId: string, albumId: string) => {
    if (galleryItems.some((item) => item.url === img.url && item.albumId === albumId)) {
      showToast('该图片已在此图库分组中');
      setFavoritePicker(null);
      return;
    }
    const item: GalleryItem = {
      id: generateId('gal'),
      albumId,
      url: img.url,
      prompt: img.prompt,
      negativePrompt: img.negativePrompt,
      presetName: img.presetName,
      charId: character.id,
      charName: character.name,
      sourceMsgId: msgId,
      createdAt: new Date().toISOString(),
    };
    onChangeGallery(galleryAlbums, [item, ...galleryItems]);
    setFavoritePicker(null);
    showToast('已收藏至全局图库');
  };

  const stopVoicePlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingMsgId('');
  };

  const synthesizeAndPlay = async (
    text: string,
    profile: VoiceProfile,
    tagId: string
  ) => {
    const explicitVoiceEpId = modelConfig.apiBindings?.voice?.endpointId || '';
    const explicitVoiceEp = explicitVoiceEpId
      ? apiEndpoints.find((e) => e.id === explicitVoiceEpId)
      : undefined;
    const binding = resolvePurposeBinding(modelConfig, apiEndpoints, 'voice');
    const useCustom = Boolean(explicitVoiceEp && explicitVoiceEp.providerType === 'openai-compatible');

    const ttsPath = useCustom ? '/api/custom-proxy/tts' : '/api/tts';
    const res =
      useCustom && explicitVoiceEp
        ? await fetchCustomTtsWithFallback({
            endpoint: explicitVoiceEp,
            modelId:
              binding.modelId.trim() ||
              explicitVoiceEp.favoriteModels[0] ||
              explicitVoiceEp.models[0] ||
              'tts-1',
            text,
            voiceId: profile.voiceId,
            speed: profile.speed,
          })
        : await fetch(buildApiUrl(ttsPath), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text,
              voiceId: profile.voiceId,
              styleHint: profile.styleHint,
            }),
          });
    if (!res.ok) {
      const errMsg = await readApiErrorMessage(res, `语音合成失败（${res.status}）`, ttsPath);
      throw new Error(errMsg);
    }
    const data = (await res.json().catch(() => ({}))) as { audioUrl?: string; error?: string };
    if (!data.audioUrl) {
      throw new Error(data.error || '语音合成失败，请检查语音 API 配置。');
    }

    stopVoicePlayback();
    const audio = new Audio(data.audioUrl);
    audio.playbackRate = profile.speed || 1;
    audioRef.current = audio;
    setPlayingMsgId(tagId);
    audio.onended = () => setPlayingMsgId('');
    audio.onerror = () => setPlayingMsgId('');
    await audio.play();
  };

  const handlePlayMessageVoice = async (msg: ChatMessage) => {
    if (playingMsgId === msg.id) {
      stopVoicePlayback();
      return;
    }
    const speechText = extractSpeechText(msg.content, readAloudFullText);
    if (!speechText) {
      showToast(
        readAloudFullText
          ? '该条回复没有可朗读的文字'
          : '未识别到台词或心理活动，可在「+ → 语音」中开启朗读全文'
      );
      return;
    }
    const profile = voiceProfiles.find((v) => v.id === activeVoiceProfileId) || voiceProfiles[0];
    if (!profile) {
      showToast('请先在「+ → 语音」中添加音色配置');
      return;
    }
    setLoadingVoiceMsgId(msg.id);
    try {
      await synthesizeAndPlay(speechText, profile, msg.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '语音播放失败');
    } finally {
      setLoadingVoiceMsgId('');
    }
  };

  const handleTestVoiceProfile = async (profile: VoiceProfile) => {
    setTestingVoice(true);
    try {
      await synthesizeAndPlay(
        `你好，我是${character.name}。烛火正好，今晚想和我聊些什么呢？`,
        profile,
        'preview-voice'
      );
    } finally {
      setTestingVoice(false);
    }
  };

  const chatStyleVars = {
    '--chat-font-size': `${styleConfig.fontSize}px`,
    '--chat-line-height': `${styleConfig.lineHeight}`,
    '--chat-spacing': `${styleConfig.spacing}px`,
    '--bubble-radius': `${styleConfig.bubbleRadius}px`,
    '--chat-overlay-opacity': `${styleConfig.overlayOpacity}`,
  } as React.CSSProperties;

  return (
    <div
      id="nocturne_chat_root"
      style={chatStyleVars}
      className="relative flex flex-col h-full min-h-0 flex-1 w-full overflow-hidden"
    >
      {scopedCss && <style data-nocturne-custom-css="true">{scopedCss}</style>}

      {/* 背景层 */}
      <div id="nocturne_background_image" className="absolute inset-0 pointer-events-none overflow-hidden">
        {styleConfig.bgImageUrl && !bgFailed && (
          <img
            src={styleConfig.bgImageUrl}
            alt="聊天舞台背景"
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="w-full h-full object-cover"
            style={{
              filter: `brightness(${styleConfig.chatBgBrightness ?? 100}%) blur(${
                styleConfig.chatBgBlur ?? 0
              }px)`,
              transform: (styleConfig.chatBgBlur ?? 0) > 0 ? 'scale(1.06)' : undefined,
            }}
          />
        )}
      </div>
      <div
        id="nocturne_background_overlay"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundColor:
            styleConfig.themeStyle === 'cyber'
              ? styleConfig.theme === 'dark'
                ? `rgba(7, 9, 24, ${Math.max(0.72, styleConfig.overlayOpacity)})`
                : `rgba(238, 241, 250, ${Math.max(0.86, styleConfig.overlayOpacity)})`
              : styleConfig.themeStyle === 'chinese'
              ? styleConfig.theme === 'dark'
                ? `rgba(12, 22, 19, ${styleConfig.overlayOpacity})`
                : `rgba(245, 247, 242, ${Math.max(0.84, styleConfig.overlayOpacity)})`
              : styleConfig.theme === 'dark'
              ? `rgba(18, 8, 12, ${styleConfig.overlayOpacity})`
              : `rgba(242, 230, 211, ${styleConfig.overlayOpacity})`,
        }}
      />

      {/* 极简顶部栏（右上角仅保留 1 个简约按钮） */}
      <header
        id="nocturne_chat_header"
        className="relative z-20 safe-top flex items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-2.5 min-h-[52px] border-b backdrop-blur-md shrink-0"
        style={{
          borderColor: 'var(--border-brass)',
          backgroundColor:
            styleConfig.themeStyle === 'cyber'
              ? styleConfig.theme === 'dark'
                ? 'rgba(10, 13, 33, 0.88)'
                : 'rgba(238, 241, 250, 0.92)'
              : styleConfig.themeStyle === 'chinese'
              ? styleConfig.theme === 'dark'
                ? 'rgba(13, 24, 20, 0.88)'
                : 'rgba(245, 247, 242, 0.92)'
              : styleConfig.theme === 'dark'
              ? 'rgba(22, 10, 15, 0.84)'
              : 'rgba(242, 230, 211, 0.88)',
        }}
      >
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 -ml-1 rounded-xl inline-flex items-center justify-center transition-all hover:opacity-80 active:scale-95 cursor-pointer shrink-0 touch-manipulation"
            style={{ color: 'var(--brass)' }}
            aria-label="返回资料库"
          >
            <ArrowLeft size={19} />
          </button>
          <FramedAvatar target="char">
            {character.avatarUrl && !avatarFailed ? (
              <img
                src={character.avatarUrl}
                alt={character.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className={`nocturne-chat-avatar nocturne-avatar-3d w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover object-top shrink-0 ${
                  character.avatarPopout3d ? 'nocturne-avatar-cutout' : ''
                }`}
                style={{ borderColor: 'var(--border-strong)' }}
              />
            ) : (
              <div
                className="nocturne-chat-avatar w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-xs font-display border shrink-0"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--brass)',
                }}
              >
                {character.name.slice(0, 1)}
              </div>
            )}
          </FramedAvatar>
          <div className="min-w-0 flex-1">
            <h1 className="nocturne-chat-title font-display text-sm sm:text-base font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
              {character.name}
            </h1>
            <p className="nocturne-chat-subtitle text-[11px] truncate" style={{ color: 'var(--fg-muted)' }}>
              {activeBranch?.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setPhoneOpen((v) => !v)}
            title={
              embeddedPhone.hasEmbeddedPhone
                ? `已识别角色卡自带小手机（${embeddedPhone.primaryPanel?.title || `${embeddedPhone.panels.length} 个界面`}），点击直接打开`
                : character.phoneDetection && character.phoneDetection.mode !== 'none'
                ? `${character.phoneDetection.summary}（点击打开内置小手机）`
                : '打开小手机（线上聊天，与线下剧情互通）'
            }
            aria-label={embeddedPhone.hasEmbeddedPhone ? '打开角色卡小手机' : '打开小手机'}
            className="nocturne-header-btn relative w-9 h-9 sm:w-auto sm:h-auto sm:px-2.5 sm:py-2 rounded-xl sm:rounded-lg border inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 text-xs touch-manipulation"
            style={{
              borderColor:
                phoneOpen ||
                embeddedPhone.hasEmbeddedPhone ||
                (character.phoneDetection && character.phoneDetection.mode !== 'none')
                  ? 'var(--accent)'
                  : 'var(--border-brass)',
              color: phoneOpen || embeddedPhone.hasEmbeddedPhone ? 'var(--accent)' : 'var(--brass)',
              backgroundColor: phoneOpen ? 'var(--brass-glow)' : 'var(--bg-elevated)',
            }}
          >
            <Smartphone size={16} />
            <span className="hidden sm:inline font-medium">
              {embeddedPhone.hasEmbeddedPhone ? '卡内手机' : '小手机'}
            </span>
            {(syncedPhoneCount > 0 || embeddedPhone.hasEmbeddedPhone) && (
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0 absolute top-1.5 right-1.5 sm:static"
                style={{
                  backgroundColor: embeddedPhone.hasEmbeddedPhone
                    ? 'var(--accent)'
                    : 'var(--success)',
                }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setDrawerTab(drawerTab ? null : 'branch')}
            aria-label="打开分支、记忆与设置抽屉"
            className="nocturne-header-btn w-9 h-9 sm:w-auto sm:h-auto sm:p-2 rounded-xl sm:rounded-lg border inline-flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 touch-manipulation"
            style={{
              borderColor: drawerTab ? 'var(--accent)' : 'var(--border-brass)',
              color: drawerTab ? 'var(--brass)' : 'var(--fg-primary)',
              backgroundColor: 'var(--bg-elevated)',
            }}
          >
            <SlidersHorizontal size={16} />
          </button>
        </div>
      </header>

      {/* 轻提示 Toast */}
      {toast && (
        <div
          className="absolute top-[calc(3.6rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 max-w-[calc(100%-24px)] px-3.5 py-1.5 rounded-lg text-xs border shadow-lg animate-fade-rise pointer-events-none"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--brass)',
          }}
        >
          {toast}
        </div>
      )}

      {/* 中央消息舞台（进入即自动定位在最底部） */}
      <main
        ref={scrollContainerRef}
        onScroll={handleChatScroll}
        className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-3 sm:px-6 py-4 sm:py-7"
      >
        <div
          id="nocturne_message_list"
          className="mx-auto w-full max-w-[780px] flex flex-col min-w-0"
          style={{ gap: `${styleConfig.spacing}px` }}
        >
          {/* 角色头像、名称与简介卡片 */}
          <div
            className="nocturne-intro-card nocturne-panel rounded-2xl sm:rounded-xl p-3.5 sm:p-5 flex items-start gap-3 sm:gap-4"
            style={{
              backgroundColor:
                styleConfig.themeStyle === 'cyber'
                  ? styleConfig.theme === 'dark'
                    ? 'rgba(15, 18, 41, 0.86)'
                    : 'rgba(247, 248, 253, 0.92)'
                  : styleConfig.themeStyle === 'chinese'
                  ? styleConfig.theme === 'dark'
                    ? 'rgba(19, 34, 29, 0.84)'
                    : 'rgba(252, 253, 249, 0.9)'
                  : styleConfig.theme === 'dark'
                  ? 'rgba(30, 16, 21, 0.78)'
                  : 'rgba(247, 239, 226, 0.85)',
            }}
          >
            {character.avatarUrl && !avatarFailed ? (
              <img
                src={character.avatarUrl}
                alt={character.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl object-cover object-top border shrink-0"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            ) : (
              <div
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center text-lg sm:text-xl font-display border shrink-0"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--brass)',
                }}
              >
                {character.name.slice(0, 1)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="font-display text-base sm:text-lg font-semibold" style={{ color: 'var(--fg-primary)' }}>
                  {character.name}
                </h2>
                {character.subtitle && (
                  <span className="text-xs" style={{ color: 'var(--brass)' }}>
                    {character.subtitle}
                  </span>
                )}
              </div>
              {character.description && (
                <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                  {character.description}
                </p>
              )}
            </div>
          </div>

          {messages.length === 0 && (
            <div className="nocturne-panel rounded-xl p-8 text-center">
              <p className="font-display text-base mb-2" style={{ color: 'var(--fg-primary)' }}>
                烛火已点亮，等待你的第一句话
              </p>
              <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                在下方输入内容开始多轮对话，支持换行（Shift + Enter）与 Markdown / 代码块显示。
              </p>
            </div>
          )}

          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isLatest = idx === messages.length - 1;
            const isCurrentThinking =
              !isUser && streaming && msg.id === activeReplyId && !msg.content;
            const isEditing = editingMsgId === msg.id;
            const altCount = msg.alternatives?.length ?? 0;
            const altIndex = msg.activeAlternativeIndex ?? Math.max(0, altCount - 1);

            return (
              <div
                key={msg.id}
                className={`group flex flex-col ${
                  isUser ? 'nocturne-message-user items-end' : 'nocturne-message-ai items-start'
                } w-full`}
              >
                {/* 元信息行（AI 附带精致小头像） */}
                <div
                  className={`flex items-center gap-2 mb-1.5 text-[11px] px-0.5 ${
                    isUser ? 'flex-row-reverse' : 'flex-row'
                  }`}
                  style={{ color: 'var(--fg-muted)' }}
                >
                  {!isUser && (
                    <FramedAvatar target="char">
                      {character.avatarUrl && !avatarFailed ? (
                        <img
                          src={character.avatarUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className={`nocturne-message-avatar nocturne-avatar-3d w-5 h-5 rounded-full object-cover object-top shrink-0 ${
                            character.avatarPopout3d ? 'nocturne-avatar-cutout' : ''
                          }`}
                          style={{ borderColor: 'var(--border-brass)' }}
                        />
                      ) : (
                        <span
                          className="nocturne-message-avatar w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-display border shrink-0"
                          style={{
                            borderColor: 'var(--border-brass)',
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--brass)',
                          }}
                        >
                          {character.name.slice(0, 1)}
                        </span>
                      )}
                    </FramedAvatar>
                  )}
                  <span className={!isUser ? 'font-medium' : ''} style={!isUser ? { color: 'var(--fg-secondary)' } : undefined}>
                    {isUser ? userName : character.name}
                  </span>
                  {msg.channel === 'online' && (
                    <span
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[10px]"
                      style={{
                        borderColor: 'var(--border-brass)',
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--brass)',
                      }}
                    >
                      <Smartphone size={9} />
                      <span>
                        线上手机{msg.phoneThreadName ? ` · ${msg.phoneThreadName}` : ''}
                      </span>
                    </span>
                  )}
                  {msg.timestamp && (
                    <span className="font-mono-code opacity-80">· {formatTimeShort(msg.timestamp)}</span>
                  )}
                  {!isUser && !isCurrentThinking && !isEditing && (
                    <button
                      type="button"
                      onClick={() => setMenuTarget(msg)}
                      title="更多操作（或长按 AI 回复）"
                      className="p-0.5 rounded opacity-55 hover:opacity-100 cursor-pointer"
                      style={{ color: 'var(--fg-muted)' }}
                    >
                      <MoreHorizontal size={14} />
                    </button>
                  )}
                </div>

                {/* 仅在等待正文回复前显示，回复开始后立即消失 */}
                {!isUser && (
                  <BurningCandleThought
                    isActiveThinking={isCurrentThinking}
                    startedAtMs={msg.id === activeReplyId ? streamStartedAt : undefined}
                  />
                )}

                {/* 消息气泡（AI 回复支持长按 / 右键弹出操作菜单） */}
                <div
                  className={`min-w-0 ${isEditing ? 'w-full' : isUser ? 'max-w-[90%] sm:max-w-[76%]' : 'w-full'}`}
                  onPointerDown={(e) => handlePressStart(e, msg)}
                  onPointerMove={handlePressMove}
                  onPointerUp={cancelLongPress}
                  onPointerLeave={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onContextMenu={(e) => {
                    if (!isUser && !editingMsgId && !streaming) {
                      e.preventDefault();
                      setMenuTarget(msg);
                    }
                  }}
                >
                  {isEditing ? (
                    <div
                      className="rounded-xl p-3 border flex flex-col gap-2.5"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--accent)',
                      }}
                    >
                      <textarea
                        rows={4}
                        value={editingDraft}
                        onChange={(e) => setEditingDraft(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border outline-none resize-y leading-relaxed"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-brass)',
                          color: 'var(--fg-primary)',
                        }}
                      />
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingMsgId(null)}
                          className="px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                          style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(msg, false)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                          style={{
                            borderColor: 'var(--border-strong)',
                            color: 'var(--brass)',
                            backgroundColor: 'var(--bg-elevated)',
                          }}
                        >
                          <Check size={12} />
                          <span>保存</span>
                        </button>
                        {isUser && (
                          <button
                            type="button"
                            onClick={() => void handleSaveEdit(msg, true)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer"
                            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                          >
                            <RefreshCw size={12} />
                            <span>保存并重答</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : isCurrentThinking ? null : (
                    <RichMessageView
                      content={msg.content}
                      role={msg.role}
                      userName={userName}
                      charName={character.name}
                      regexRules={combinedRules}
                      theme={styleConfig.theme}
                      allowSourceToggle={showSourceToggle}
                      onOpenMiniPhone={openMiniPhoneAt}
                    />
                  )}
                </div>

                {/* 多版本切换（重新生成保留旧版）与轻量操作 */}
                {!isEditing && !isCurrentThinking && (
                  <div
                    className={`nocturne-message-actions mt-2 px-0.5 flex flex-wrap items-center gap-1.5 sm:gap-3 text-[11px] max-w-full ${
                      isUser ? 'flex-row-reverse' : 'flex-row'
                    }`}
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    {!isUser && altCount > 1 && (
                      <div
                        className="nocturne-version-pager inline-flex items-center gap-1 px-2 py-1 sm:py-0.5 rounded-lg sm:rounded border font-mono-code min-h-[30px] sm:min-h-0"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--brass)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleSwitchAlternative(msg.id, -1)}
                          className="p-1 sm:p-0.5 hover:opacity-75 active:scale-90 cursor-pointer touch-manipulation"
                          aria-label={idx === 0 ? '切换上一页开场白' : '切换上一版本回复'}
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <span>
                          {idx === 0 ? `开场白 ${altIndex + 1} / ${altCount}` : `${altIndex + 1} / ${altCount}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSwitchAlternative(msg.id, 1)}
                          className="p-1 sm:p-0.5 hover:opacity-75 active:scale-90 cursor-pointer touch-manipulation"
                          aria-label={idx === 0 ? '切换下一页开场白' : '切换下一版本回复'}
                        >
                          <ChevronRight size={13} />
                        </button>
                      </div>
                    )}

                    {isUser ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(msg)}
                          disabled={streaming}
                          className="nocturne-action-chip px-2.5 py-1 sm:px-0 sm:py-0 rounded-lg sm:rounded-none border sm:border-0 opacity-85 sm:opacity-0 group-hover:opacity-100 transition-all active:scale-95 hover:underline cursor-pointer disabled:opacity-30 touch-manipulation min-h-[28px] sm:min-h-0"
                          style={{
                            borderColor: 'var(--border-brass)',
                            backgroundColor: 'var(--bg-elevated)',
                          }}
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg.id)}
                          disabled={streaming}
                          className="nocturne-action-chip px-2.5 py-1 sm:px-0 sm:py-0 rounded-lg sm:rounded-none border sm:border-0 opacity-85 sm:opacity-0 group-hover:opacity-100 transition-all active:scale-95 hover:underline cursor-pointer disabled:opacity-30 touch-manipulation min-h-[28px] sm:min-h-0"
                          style={{
                            color: 'var(--danger)',
                            borderColor: 'var(--border-brass)',
                            backgroundColor: 'var(--bg-elevated)',
                          }}
                        >
                          删除
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-x-3.5 sm:gap-y-1.5">
                        <button
                          type="button"
                          disabled={loadingVoiceMsgId === msg.id}
                          onClick={() => void handlePlayMessageVoice(msg)}
                          title={
                            readAloudFullText
                              ? '朗读全文（含环境与动作描写）'
                              : '仅朗读台词与心理活动'
                          }
                          className="nocturne-action-chip inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-0 sm:py-0 rounded-lg sm:rounded-none border sm:border-0 hover:opacity-100 opacity-90 sm:opacity-80 active:scale-95 transition-all cursor-pointer disabled:opacity-40 touch-manipulation min-h-[30px] sm:min-h-0 whitespace-nowrap"
                          style={{
                            color: playingMsgId === msg.id ? 'var(--accent)' : 'var(--brass)',
                            borderColor: 'var(--border-brass)',
                            backgroundColor: 'var(--bg-elevated)',
                          }}
                        >
                          {playingMsgId === msg.id ? (
                            <>
                              <Square size={10} fill="currentColor" />
                              <span>停止朗读</span>
                            </>
                          ) : (
                            <>
                              <Volume2 size={12} />
                              <span>
                                {loadingVoiceMsgId === msg.id ? '合成中…' : '朗读'}
                              </span>
                            </>
                          )}
                        </button>
                        {!streaming && (
                          <button
                            type="button"
                            onClick={() => void handleRegenerateMessage(msg)}
                            title="重新生成这条回复（保留旧版可左右切换）"
                            className="nocturne-action-chip inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-0 sm:py-0 rounded-lg sm:rounded-none border sm:border-0 hover:opacity-100 opacity-90 sm:opacity-80 active:scale-95 transition-all cursor-pointer touch-manipulation min-h-[30px] sm:min-h-0 whitespace-nowrap"
                            style={{
                              color: 'var(--brass)',
                              borderColor: 'var(--border-brass)',
                              backgroundColor: 'var(--bg-elevated)',
                            }}
                          >
                            <RefreshCw size={11} />
                            <span>重新生成</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={generatingImage || streaming}
                          onClick={() => void handleQuickGenerateImage(msg)}
                          title="按插件区当前生图预设，为这条回复快速生成配图"
                          className="nocturne-action-chip inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-0 sm:py-0 rounded-lg sm:rounded-none border sm:border-0 hover:opacity-100 opacity-90 sm:opacity-80 active:scale-95 transition-all cursor-pointer disabled:opacity-45 touch-manipulation min-h-[30px] sm:min-h-0 whitespace-nowrap"
                          style={{
                            color: 'var(--brass)',
                            borderColor: 'var(--border-brass)',
                            backgroundColor: 'var(--bg-elevated)',
                          }}
                        >
                          <ImageIcon size={12} />
                          <span>{generatingImageMsgId === msg.id ? '绘制中…' : '生图'}</span>
                        </button>
                        {isLatest && !streaming && (
                          <button
                            type="button"
                            onClick={() => void handleContinue()}
                            className="nocturne-action-chip inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-0 sm:py-0 rounded-lg sm:rounded-none border sm:border-0 hover:opacity-100 opacity-90 sm:opacity-80 active:scale-95 transition-all cursor-pointer touch-manipulation min-h-[30px] sm:min-h-0 whitespace-nowrap"
                            style={{
                              color: 'var(--brass)',
                              borderColor: 'var(--border-brass)',
                              backgroundColor: 'var(--bg-elevated)',
                            }}
                          >
                            <Play size={11} />
                            <span>继续生成</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* AI 回复下方展示的配图 */}
                {!isUser && Array.isArray(msg.generatedImages) && msg.generatedImages.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-3 w-full">
                    {msg.generatedImages.map((img) => {
                      const isSaved = galleryItems.some((g) => g.url === img.url);
                      return (
                        <div
                          key={img.id}
                          className="rounded-2xl sm:rounded-xl overflow-hidden border max-w-full sm:max-w-[260px] w-full shadow-sm"
                          style={{
                            borderColor: 'var(--border-brass)',
                            backgroundColor: 'var(--bg-elevated)',
                          }}
                        >
                          <img
                            src={img.url}
                            alt={img.presetName || 'AI 生成配图'}
                            className="w-full h-auto max-h-[360px] sm:max-h-[340px] object-cover block"
                          />
                          <div
                            className="px-3 py-2 border-t flex items-center justify-between gap-2 text-[11px]"
                            style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                          >
                            <span className="truncate opacity-80 min-w-0">{img.presetName || '配图'}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setFavoritePicker({ img, msgId: msg.id })}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:opacity-80 active:scale-95 cursor-pointer touch-manipulation"
                                style={{ color: isSaved ? 'var(--accent)' : 'var(--brass)' }}
                                title="收藏到全局图库"
                              >
                                <Heart size={13} fill={isSaved ? 'currentColor' : 'none'} />
                                <span>{isSaved ? '已藏' : '收藏'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadChatImage(img.url, `nocturne-${img.id}`)}
                                className="p-1.5 rounded-md hover:opacity-80 active:scale-95 cursor-pointer touch-manipulation"
                                style={{ color: 'var(--fg-secondary)' }}
                                title="下载图片"
                                aria-label="下载图片"
                              >
                                <Download size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteGeneratedImage(msg.id, img.id)}
                                className="p-1.5 rounded-md hover:opacity-80 active:scale-95 cursor-pointer touch-manipulation"
                                style={{ color: 'var(--danger)' }}
                                title="删除此图"
                                aria-label="删除此图"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {/* AI 回复中检测到美化 CSS 方案：实时预览效果 + 用户允许后保存至主题 */}
                {!isUser &&
                  !isEditing &&
                  !isCurrentThinking &&
                  (() => {
                    const extractedSchemes = extractThemeCssBlocks(
                      msg.content,
                      character.id === LEI_CHARACTER_ID
                    );
                    if (extractedSchemes.length === 0) return null;
                    return (
                      <div className="mt-2.5 flex flex-col gap-2 w-full">
                        {extractedSchemes.map((scheme, sIdx) => {
                          const draftKey = `${msg.id}-${sIdx}`;
                          const displayName =
                            schemeNameDrafts[draftKey] !== undefined
                              ? schemeNameDrafts[draftKey]
                              : scheme.name;
                          const isPreviewingThis =
                            Boolean(livePreviewTheme) && livePreviewTheme?.css === scheme.css;
                          return (
                            <div
                              key={draftKey}
                              className="rounded-xl border px-3.5 py-3 flex flex-col gap-2.5"
                              style={{
                                borderColor: isPreviewingThis
                                  ? 'rgba(138, 174, 255, 0.72)'
                                  : 'rgba(142, 184, 255, 0.34)',
                                background:
                                  'linear-gradient(155deg, rgba(13, 18, 42, 0.92) 0%, rgba(22, 17, 46, 0.90) 100%)',
                                boxShadow: isPreviewingThis
                                  ? '0 0 22px rgba(126, 168, 255, 0.24), inset 0 1px 0 rgba(190, 220, 255, 0.16)'
                                  : '0 6px 20px rgba(4, 8, 24, 0.32)',
                              }}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: '#a8cbff' }}>
                                  <Sparkles size={13} />
                                  <span>
                                    {character.id === LEI_CHARACTER_ID
                                      ? '泪 · 占卜美化方案'
                                      : '检测到全局美化方案'}
                                  </span>
                                  {isPreviewingThis && (
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[10px] font-mono-code"
                                      style={{
                                        backgroundColor: 'rgba(126, 168, 255, 0.2)',
                                        color: '#dce8ff',
                                      }}
                                    >
                                      预览中
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px]" style={{ color: '#8ca2cf' }}>
                                  开屏动画受保护 · 仅修改主应用
                                </span>
                              </div>

                              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                <input
                                  type="text"
                                  value={displayName}
                                  onChange={(e) =>
                                    setSchemeNameDrafts((prev) => ({
                                      ...prev,
                                      [draftKey]: e.target.value,
                                    }))
                                  }
                                  placeholder="输入美化方案名称"
                                  aria-label="美化方案名称"
                                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border outline-none"
                                  style={{
                                    backgroundColor: 'rgba(8, 11, 28, 0.85)',
                                    borderColor: 'rgba(142, 184, 255, 0.3)',
                                    color: '#e6eeff',
                                  }}
                                />
                                <div className="grid grid-cols-1 sm:flex sm:items-center gap-2 shrink-0 w-full sm:w-auto">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isPreviewingThis) {
                                        onCancelPreviewTheme?.();
                                        showToast('已退出实时预览');
                                      } else {
                                        onPreviewTheme?.(
                                          displayName.trim() || scheme.name,
                                          scheme.css
                                        );
                                        showToast(`已开启「${displayName.trim() || scheme.name}」实时预览`);
                                      }
                                    }}
                                    className="inline-flex items-center justify-center gap-1 px-3 py-2 sm:py-1.5 text-xs rounded-lg border cursor-pointer transition-all hover:opacity-90 active:scale-95 touch-manipulation"
                                    style={{
                                      borderColor: isPreviewingThis
                                        ? 'rgba(164, 196, 255, 0.65)'
                                        : 'rgba(142, 184, 255, 0.42)',
                                      backgroundColor: isPreviewingThis
                                        ? 'rgba(111, 158, 255, 0.22)'
                                        : 'rgba(20, 26, 58, 0.8)',
                                      color: '#dce8ff',
                                    }}
                                  >
                                    {isPreviewingThis ? <X size={12} /> : <Play size={11} />}
                                    <span>{isPreviewingThis ? '取消预览' : '实时预览效果'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      const finalName = displayName.trim() || scheme.name;
                                      onSaveThemeScheme?.(finalName, scheme.css);
                                      showToast(`已将「${finalName}」保存至美化包并启用`);
                                    }}
                                    className="inline-flex items-center justify-center gap-1 px-3 py-2 sm:py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-all hover:opacity-90 active:scale-95 touch-manipulation"
                                    style={{
                                      background:
                                        'linear-gradient(135deg, #6f9eff 0%, #8f7dff 100%)',
                                      color: '#090d1f',
                                    }}
                                  >
                                    <Check size={12} />
                                    <span>允许应用并保存至美化包</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
              </div>
            );
          })}

          {errorMsg && (
            <div
              className="rounded-lg px-4 py-3 text-xs border flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
            >
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => void handleRegenerateMessage()}
                className="underline cursor-pointer shrink-0"
              >
                重试
              </button>
            </div>
          )}

          <div className="h-2" />
        </div>
      </main>

      {/* 仅在上翻浏览历史时浮现「回到底部」按钮 */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={scrollToLatest}
          aria-label="回到最新消息"
          className="absolute right-3 sm:right-8 bottom-[calc(7.5rem+env(safe-area-inset-bottom))] sm:bottom-32 z-30 inline-flex items-center gap-1 px-3.5 py-2 sm:px-3 sm:py-1.5 rounded-full border text-xs sm:text-[11px] shadow-lg backdrop-blur-md cursor-pointer active:scale-95 transition-transform animate-fade-rise touch-manipulation"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor:
              styleConfig.themeStyle === 'cyber'
                ? styleConfig.theme === 'dark'
                  ? 'rgba(15, 18, 41, 0.9)'
                  : 'rgba(247, 248, 253, 0.94)'
                : styleConfig.themeStyle === 'chinese'
                ? styleConfig.theme === 'dark'
                  ? 'rgba(19, 34, 29, 0.9)'
                  : 'rgba(252, 253, 249, 0.94)'
                : styleConfig.theme === 'dark'
                ? 'rgba(26, 13, 18, 0.88)'
                : 'rgba(247, 239, 226, 0.92)',
            color: 'var(--brass)',
          }}
        >
          <ChevronDown size={14} />
          <span>回到最新</span>
        </button>
      )}

      {/* 底部输入台 */}
      <footer
        id="nocturne_input_container"
        className="relative z-20 safe-bottom border-t px-2.5 sm:px-6 pt-2.5 backdrop-blur-md shrink-0"
        style={{
          borderColor: 'var(--border-brass)',
          backgroundColor:
            styleConfig.themeStyle === 'cyber'
              ? styleConfig.theme === 'dark'
                ? 'rgba(10, 13, 33, 0.9)'
                : 'rgba(238, 241, 250, 0.94)'
              : styleConfig.themeStyle === 'chinese'
              ? styleConfig.theme === 'dark'
                ? 'rgba(12, 22, 19, 0.9)'
                : 'rgba(245, 247, 242, 0.94)'
              : styleConfig.theme === 'dark'
              ? 'rgba(20, 9, 13, 0.88)'
              : 'rgba(242, 230, 211, 0.92)',
        }}
      >
        <div className="mx-auto w-full max-w-[780px] flex flex-col gap-2 min-w-0">
          <div className="nocturne-model-bar flex items-center gap-1.5 sm:gap-2 min-w-0">
            {/* 模型收藏选择器小图标 */}
            <div ref={modelPickerRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setModelPopoverOpen((v) => !v)}
                title="选择收藏的 API 模型（按地址分组）"
                className="nocturne-model-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-xl sm:rounded-md border text-[11px] min-h-[32px] sm:min-h-0 active:scale-95 transition-transform cursor-pointer max-w-[126px] sm:max-w-[190px] touch-manipulation"
                style={{
                  borderColor: modelPopoverOpen ? 'var(--accent)' : 'var(--border-brass)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--brass)',
                }}
              >
                <Cpu size={13} className="shrink-0" />
                <span className="truncate font-mono-code">{activeModelLabel}</span>
              </button>

              {modelPopoverOpen && (
                <div
                  className="absolute left-0 bottom-full mb-2 w-[min(288px,calc(100vw-24px))] max-w-[calc(100vw-24px)] max-h-[56dvh] sm:max-h-80 overflow-y-auto overscroll-contain rounded-2xl sm:rounded-xl border p-3 shadow-2xl z-40"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b" style={{ borderColor: 'var(--border-brass)' }}>
                    <span className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                      已收藏模型（按地址分组）
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setModelPopoverOpen(false);
                        onOpenApiSettings();
                      }}
                      className="text-[11px] underline cursor-pointer px-1 py-0.5 touch-manipulation"
                      style={{ color: 'var(--brass)' }}
                    >
                      管理
                    </button>
                  </div>

                  {groupedFavorites.length === 0 ? (
                    <p className="text-xs py-3 text-center" style={{ color: 'var(--fg-muted)' }}>
                      暂无收藏模型，请前往「设置 → API 地址与模型收藏」加星标收藏。
                    </p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {groupedFavorites.map(({ endpoint, models }) => (
                        <div key={endpoint.id}>
                          <p className="text-[10px] mb-1.5 px-1 truncate" style={{ color: 'var(--fg-muted)' }}>
                            {endpoint.name}
                          </p>
                          <div className="flex flex-col gap-1">
                            {models.map((mId) => {
                              const isActive =
                                endpoint.id === activeEndpoint?.id && mId === activeModelLabel;
                              return (
                                <button
                                  key={`${endpoint.id}-${mId}`}
                                  type="button"
                                  onClick={() => {
                                    onChangeModelConfig({
                                      activeEndpointId: endpoint.id,
                                      activeModelId: mId,
                                      ...(endpoint.providerType === 'builtin-gemini' &&
                                      (mId === 'gemini-helium' || mId === 'gemini-3.5-flash-lite')
                                        ? { model: mId }
                                        : {}),
                                    });
                                    setModelPopoverOpen(false);
                                  }}
                                  className="w-full text-left px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-xl sm:rounded-lg text-xs font-mono-code truncate cursor-pointer border active:scale-[0.99] touch-manipulation"
                                  style={{
                                    borderColor: isActive ? 'var(--accent)' : 'transparent',
                                    backgroundColor: isActive ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                                    color: isActive ? 'var(--brass)' : 'var(--fg-primary)',
                                  }}
                                >
                                  {mId}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 最多 5 个固定快捷指令胶囊（与 AI 模型栏同行，窄屏可横向滑动） */}
            <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto snap-x scroll-smooth [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-0.5">
              {pinnedQuickCommands.map((cmd) => (
                <button
                  key={cmd.id}
                  type="button"
                  disabled={streaming}
                  onClick={() => void handleSendQuickCommand(cmd)}
                  title={
                    cmd.kind === 'explained'
                      ? `${cmd.trigger || cmd.label} — ${cmd.prompt}`
                      : cmd.prompt
                  }
                  className="nocturne-quick-chip snap-start inline-flex items-center gap-1 px-2.5 py-1.5 sm:py-1 rounded-full border text-[11px] leading-tight whitespace-nowrap shrink-0 min-h-[30px] sm:min-h-0 transition-all hover:opacity-90 active:scale-95 cursor-pointer disabled:opacity-45 touch-manipulation"
                  style={{
                    borderColor:
                      cmd.kind === 'explained' ? 'var(--accent)' : 'var(--border-brass)',
                    backgroundColor: 'var(--bg-elevated)',
                    color:
                      cmd.kind === 'explained' ? 'var(--brass)' : 'var(--fg-secondary)',
                  }}
                >
                  {cmd.kind === 'explained' && (
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                  <span>{cmd.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (pluginsOpen && pluginsTab === 'commands') {
                    setPluginsOpen(false);
                  } else {
                    setPluginsTab('commands');
                    setPluginsOpen(true);
                  }
                }}
                title="管理与发送全部全局快捷指令"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-2 sm:py-1 rounded-full border text-[11px] min-h-[32px] sm:min-h-0 cursor-pointer whitespace-nowrap active:scale-95 transition-transform touch-manipulation"
                style={{
                  borderColor:
                    pluginsOpen && pluginsTab === 'commands'
                      ? 'var(--accent)'
                      : 'var(--border-brass)',
                  backgroundColor:
                    pluginsOpen && pluginsTab === 'commands'
                      ? 'var(--brass-glow)'
                      : 'var(--bg-elevated)',
                  color:
                    pluginsOpen && pluginsTab === 'commands'
                      ? 'var(--accent)'
                      : 'var(--brass)',
                }}
              >
                <Zap size={12} />
                <span>{extraQuickCommandCount > 0 ? `+${extraQuickCommandCount}` : '指令'}</span>
              </button>

              {lastMessage?.role === 'assistant' && !streaming && (
                <button
                  type="button"
                  onClick={() => void handleRegenerateMessage(lastMessage)}
                  title="重新生成上一条 AI 回复（保留旧版）"
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] cursor-pointer whitespace-nowrap"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  <RefreshCw size={11} />
                  <span>重新生成</span>
                </button>
              )}
            </div>
          </div>

          <div
            id="nocturne_input_box"
            className="flex items-end gap-1.5 sm:gap-2 rounded-2xl sm:rounded-xl p-1.5 sm:p-2 border min-w-0"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                if (pluginsOpen && pluginsTab === 'hub') {
                  setPluginsOpen(false);
                } else {
                  setPluginsTab('hub');
                  setPluginsOpen(true);
                }
              }}
              title={pluginsOpen ? '收起扩展功能' : '展开扩展功能（快捷指令 / 生图 / 图库 / 语音）'}
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl sm:rounded-lg shrink-0 border inline-flex items-center justify-center transition-all hover:opacity-85 active:scale-95 cursor-pointer touch-manipulation"
              style={{
                borderColor: pluginsOpen ? 'var(--accent)' : 'var(--border-brass)',
                backgroundColor: pluginsOpen ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                color: pluginsOpen ? 'var(--accent)' : 'var(--brass)',
              }}
              aria-label={pluginsOpen ? '收起扩展功能' : '展开扩展功能'}
              aria-expanded={pluginsOpen}
            >
              <Plus
                size={18}
                className={`transition-transform duration-200 ${pluginsOpen ? 'rotate-45' : ''}`}
              />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onFocus={() => {
                if (pluginsOpen) setPluginsOpen(false);
              }}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={`向 ${character.name} 发送消息`}
              className="nocturne-textarea flex-1 min-w-0 bg-transparent resize-none outline-none text-base sm:text-sm px-1.5 sm:px-2 py-2 sm:py-1.5 max-h-36 sm:max-h-40 leading-snug sm:leading-relaxed"
              style={{ color: 'var(--fg-primary)' }}
            />

            {streaming ? (
              <button
                type="button"
                onClick={handleStop}
                title="停止生成"
                className="nocturne-stop-btn w-10 h-10 sm:w-10 sm:h-10 rounded-xl sm:rounded-lg shrink-0 inline-flex items-center justify-center active:scale-95 transition-transform cursor-pointer touch-manipulation"
                style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
                aria-label="停止生成"
              >
                <Square size={15} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={!input.trim()}
                title="发送消息"
                className="nocturne-send-btn w-10 h-10 sm:w-10 sm:h-10 rounded-xl sm:rounded-lg shrink-0 inline-flex items-center justify-center transition-all active:scale-95 cursor-pointer disabled:opacity-40 touch-manipulation"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                aria-label="发送消息"
              >
                <Send size={16} />
              </button>
            )}
          </div>

          {/* 微信/QQ 风格内嵌式底部扩展功能栏（快捷指令 / 生图 / 图库 / 语音 / 朗读模式 / 接口设置） */}
          <ChatPluginsTray
            open={pluginsOpen}
            initialTab={pluginsTab}
            onClose={() => setPluginsOpen(false)}
            imagePresets={imagePresets}
            activeImagePresetId={activeImagePresetId}
            onChangeImagePresets={onChangeImagePresets}
            onSelectImagePreset={onSelectImagePreset}
            onGenerateImageForLastReply={handleGenerateImageForLastReply}
            generatingImage={generatingImage}
            lastReplyPreview={
              [...messages]
                .reverse()
                .find((m) => m.role === 'assistant')
                ?.content.replace(/<style[\s\S]*?<\/style>/gi, '')
                .replace(/<[^>]+>/g, ' ')
                .slice(0, 80) || ''
            }
            galleryAlbums={galleryAlbums}
            galleryItems={galleryItems}
            onChangeGallery={onChangeGallery}
            voiceProfiles={voiceProfiles}
            activeVoiceProfileId={activeVoiceProfileId}
            readAloudFullText={readAloudFullText}
            onChangeVoiceProfiles={onChangeVoiceProfiles}
            onSelectVoiceProfile={onSelectVoiceProfile}
            onToggleReadAloudFullText={onToggleReadAloudFullText}
            onTestVoice={handleTestVoiceProfile}
            testingVoice={testingVoice}
            quickCommands={quickCommands}
            onChangeQuickCommands={onChangeQuickCommands}
            onSendQuickCommand={(cmd) => void handleSendQuickCommand(cmd)}
            streaming={streaming}
            onOpenApiSettings={() => {
              setPluginsOpen(false);
              onOpenApiSettings();
            }}
          />
        </div>
      </footer>

      {/* 长按 / 右键 AI 回复操作菜单（编辑 / 重新生成 / 复制 / 退回） */}
      {menuTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 pb-[max(0.875rem,env(safe-area-inset-bottom))]"
          style={{ backgroundColor: 'rgba(8, 3, 5, 0.56)' }}
          onClick={() => {
            setMenuTarget(null);
            setRollbackConfirmMsg(null);
          }}
        >
          <div
            className="w-full max-w-[340px] sm:max-w-[320px] rounded-2xl border p-2 shadow-2xl animate-fade-rise"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {rollbackConfirmMsg ? (
              <div className="p-3 flex flex-col gap-3">
                <p className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
                  确认退回至此条回复？
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                  退回后，此消息之后的全部聊天记录将被清除，分支记忆也会还原至该条回复当时的状态。
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRollbackConfirmMsg(null)}
                    className="flex-1 py-2.5 sm:py-2 text-xs rounded-xl sm:rounded-lg border cursor-pointer active:scale-95 touch-manipulation"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmRollback(rollbackConfirmMsg)}
                    className="flex-1 py-2.5 sm:py-2 text-xs font-medium rounded-xl sm:rounded-lg cursor-pointer active:scale-95 touch-manipulation"
                    style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
                  >
                    确认退回
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col">
                <button
                  type="button"
                  onClick={() => handleStartEdit(menuTarget)}
                  className="w-full px-4 py-3 rounded-xl text-sm flex items-center gap-3 hover:opacity-85 active:scale-[0.99] cursor-pointer touch-manipulation"
                  style={{ color: 'var(--fg-primary)' }}
                >
                  <Edit3 size={16} style={{ color: 'var(--brass)' }} />
                  <span>编辑</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = menuTarget;
                    setMenuTarget(null);
                    void handleRegenerateMessage(target);
                  }}
                  className="w-full px-4 py-3 rounded-xl text-sm flex items-center gap-3 hover:opacity-85 active:scale-[0.99] cursor-pointer touch-manipulation"
                  style={{ color: 'var(--fg-primary)' }}
                >
                  <RefreshCw size={16} style={{ color: 'var(--brass)' }} />
                  <span>重新生成（保留旧版）</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyMessage(menuTarget.content)}
                  className="w-full px-4 py-3 rounded-xl text-sm flex items-center gap-3 hover:opacity-85 active:scale-[0.99] cursor-pointer touch-manipulation"
                  style={{ color: 'var(--fg-primary)' }}
                >
                  <Copy size={16} style={{ color: 'var(--brass)' }} />
                  <span>复制</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRollbackConfirmMsg(menuTarget)}
                  className="w-full px-4 py-3 rounded-xl text-sm flex items-center gap-3 hover:opacity-85 active:scale-[0.99] cursor-pointer border-t mt-1 pt-3 touch-manipulation"
                  style={{ color: 'var(--danger)', borderColor: 'var(--border-brass)' }}
                >
                  <RotateCcw size={16} />
                  <span>退回至此条（清除后续记录与记忆）</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 统一滑出抽屉：分支 / 记忆 / 折叠栏 */}
      {drawerTab && (
        <div
          className="fixed inset-0 z-40 flex justify-end items-end sm:items-stretch"
          style={{ backgroundColor: 'rgba(8, 3, 5, 0.62)' }}
          onClick={() => {
            setDrawerTab(null);
            setConfirmClear(false);
          }}
        >
          <aside
            className="w-full sm:w-[370px] max-h-[85dvh] sm:max-h-full overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-none border-t sm:border-t-0 sm:border-l p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-5 animate-fade-rise"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-brass)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border-brass)' }}>
              <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 rounded-xl sm:rounded-lg border flex-1 sm:flex-initial" style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-input)' }}>
                {(
                  [
                    { id: 'branch', label: '分支' },
                    { id: 'memory', label: '记忆' },
                    { id: 'settings', label: '折叠栏' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDrawerTab(item.id)}
                    className="px-3 py-1.5 sm:py-1 text-xs rounded-lg sm:rounded-md cursor-pointer active:scale-95 transition-transform touch-manipulation text-center"
                    style={{
                      backgroundColor: drawerTab === item.id ? 'var(--bg-elevated)' : 'transparent',
                      color: drawerTab === item.id ? 'var(--brass)' : 'var(--fg-muted)',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setDrawerTab(null)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-xl cursor-pointer active:scale-95 touch-manipulation shrink-0"
                style={{ color: 'var(--fg-secondary)' }}
                aria-label="关闭抽屉"
              >
                <X size={18} />
              </button>
            </div>

            {drawerTab === 'branch' && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleForkBranch()}
                    className="py-2.5 px-3 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    <Plus size={14} />
                    <span>新建分支</span>
                  </button>

                  {confirmClear ? (
                    <button
                      type="button"
                      onClick={handleResetCurrentBranch}
                      className="py-2.5 px-3 text-xs rounded-lg cursor-pointer"
                      style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
                    >
                      确认清空当前
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="py-2.5 px-3 text-xs rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                      <span>清空对话</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportBranch}
                    className="py-2 px-3 text-xs rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-secondary)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <Download size={13} />
                    <span>导出本存档</span>
                  </button>
                  <input
                    ref={branchImportRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportBranch}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => branchImportRef.current?.click()}
                    className="py-2 px-3 text-xs rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-secondary)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <Upload size={13} />
                    <span>恢复存档</span>
                  </button>
                </div>

                {branchNotice && (
                  <p className="text-[11px]" style={{ color: 'var(--brass)' }}>
                    {branchNotice}
                  </p>
                )}

                <div className="flex flex-col gap-2.5">
                  {branches.map((branch) => {
                    const isActive = branch.id === activeBranch?.id;
                    return (
                      <div
                        key={branch.id}
                        className="rounded-xl p-3.5 border flex flex-col gap-2"
                        style={{
                          borderColor: isActive ? 'var(--accent)' : 'var(--border-brass)',
                          backgroundColor: isActive ? 'var(--bg-elevated)' : 'var(--bg-input)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={branch.name}
                            onChange={(e) =>
                              onUpdateSession({
                                ...session,
                                branches: session.branches.map((b) =>
                                  b.id === branch.id ? { ...b, name: e.target.value } : b
                                ),
                              })
                            }
                            className="bg-transparent outline-none text-sm font-medium flex-1 min-w-0"
                            style={{ color: 'var(--fg-primary)' }}
                          />
                          {branches.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteBranch(branch.id)}
                              className="p-1 cursor-pointer"
                              style={{ color: 'var(--danger)' }}
                              title="删除此分支"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                          <span className="font-mono-code">
                            {branch.messages.length} 条 · {formatTimeShort(branch.updatedAt)}
                          </span>
                          {isActive ? (
                            <span style={{ color: 'var(--success)' }}>当前所在分支</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSwitchBranch(branch.id)}
                              className="underline cursor-pointer"
                              style={{ color: 'var(--brass)' }}
                            >
                              切换至此分支
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {drawerTab === 'memory' && activeBranch && (() => {
              const memoryBinding = resolvePurposeBinding(modelConfig, apiEndpoints, 'memory');
              const longTermValue = activeBranch.longTermMemory || '';
              const handleExtractToLongTerm = async () => {
                if (memoryBusy !== 'none') return;
                setMemoryBusy('extract');
                setMemoryStatusMsg('');
                try {
                  const summary = await summarizeRecentDialogue({
                    messages: activeBranch.messages,
                    shortTermMemory: activeBranch.memoryNotes,
                    charName: character.name,
                    userName,
                    modelConfig,
                    endpoints: apiEndpoints,
                  });
                  setPrevLongTermBackup(longTermValue);
                  const dateTag = new Date().toLocaleDateString('zh-CN', {
                    month: '2-digit',
                    day: '2-digit',
                  });
                  const nextLongTerm = longTermValue.trim()
                    ? `${longTermValue.trim()}\n- [${dateTag}] ${summary}`
                    : `- [${dateTag}] ${summary}`;
                  patchActiveBranch({ longTermMemory: nextLongTerm });
                  setMemoryStatusMsg('已用记忆总结 API 提炼近期剧情并追加至长期记忆。');
                } catch (err) {
                  setMemoryStatusMsg(
                    `提炼失败：${err instanceof Error ? err.message : '请检查记忆总结 API 配置'}`
                  );
                } finally {
                  setMemoryBusy('none');
                }
              };

              const handleCompressLongTerm = async () => {
                if (memoryBusy !== 'none') return;
                if (!longTermValue.trim() && !activeBranch.memoryNotes.trim()) {
                  setMemoryStatusMsg('请先记录一些短期或长期记忆再执行压缩总结。');
                  return;
                }
                setMemoryBusy('compress');
                setMemoryStatusMsg('');
                try {
                  const compressed = await compressLongTermMemory({
                    longTermMemory: longTermValue,
                    shortTermMemory: '',
                    charName: character.name,
                    userName,
                    modelConfig,
                    endpoints: apiEndpoints,
                  });
                  setPrevLongTermBackup(longTermValue);
                  patchActiveBranch({ longTermMemory: compressed });
                  setMemoryStatusMsg('已将长期记忆压缩总结为唯一一条存档摘要（可点击撤销还原）。');
                } catch (err) {
                  setMemoryStatusMsg(
                    `总结失败：${err instanceof Error ? err.message : '请检查记忆总结 API 配置'}`
                  );
                } finally {
                  setMemoryBusy('none');
                }
              };

              const handleArchiveShortToLong = () => {
                const st = activeBranch.memoryNotes.trim();
                if (!st) {
                  setMemoryStatusMsg('当前短期记忆为空，无需归档。');
                  return;
                }
                setPrevLongTermBackup(longTermValue);
                const nextLong = longTermValue.trim()
                  ? `${longTermValue.trim()}\n${st}`
                  : st;
                patchActiveBranch({ longTermMemory: nextLong, memoryNotes: '' });
                setMemoryStatusMsg('已将短期记忆归档移入长期记忆。');
              };

              return (
                <div className="flex flex-col gap-4">
                  {/* 当前记忆总结通道提示 */}
                  <div
                    className="rounded-lg px-3 py-2 border flex items-center justify-between gap-2 text-[11px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-secondary)',
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <Brain size={13} style={{ color: 'var(--brass)' }} className="shrink-0" />
                      <span className="truncate">
                        总结模型：{memoryBinding.modelId || '未指定'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenApiSettings}
                      className="shrink-0 underline cursor-pointer"
                      style={{ color: 'var(--brass)' }}
                    >
                      切换API
                    </button>
                  </div>

                  {memoryStatusMsg && (
                    <p
                      className="text-[11px] px-3 py-2 rounded-lg border"
                      style={{
                        borderColor: 'var(--border-brass)',
                        backgroundColor: 'var(--bg-elevated)',
                        color: memoryStatusMsg.includes('失败')
                          ? 'var(--danger)'
                          : 'var(--fg-secondary)',
                      }}
                    >
                      {memoryStatusMsg}
                    </p>
                  )}

                  {/* 短期记忆 */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                        短期记忆（近期细节 · {activeBranch.name}）
                      </label>
                      <button
                        type="button"
                        onClick={handleArchiveShortToLong}
                        className="text-[11px] underline cursor-pointer shrink-0"
                        style={{ color: 'var(--brass)' }}
                      >
                        归档进长期
                      </button>
                    </div>
                    <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                      记录本段场景的临时约定、情绪线索；退回消息时会同步还原。
                    </p>
                    <textarea
                      rows={4}
                      value={activeBranch.memoryNotes}
                      onChange={(e) => patchActiveBranch({ memoryNotes: e.target.value })}
                      placeholder="例如：约定明晚一起拆旧信；角色正有些疲惫但愿意倾听……"
                      className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg border outline-none resize-y"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                  </div>

                  {/* 长期记忆 */}
                  <div
                    className="pt-3 border-t flex flex-col gap-2.5"
                    style={{ borderColor: 'var(--border-brass)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                        长期记忆（分支沉淀存档）
                      </label>
                      {prevLongTermBackup !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            patchActiveBranch({ longTermMemory: prevLongTermBackup });
                            setPrevLongTermBackup(null);
                            setMemoryStatusMsg('已撤销上一次长期记忆压缩/归档。');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] underline cursor-pointer"
                          style={{ color: 'var(--brass)' }}
                        >
                          <Undo2 size={11} />
                          <span>撤销上次</span>
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={5}
                      value={longTermValue}
                      onChange={(e) => patchActiveBranch({ longTermMemory: e.target.value })}
                      placeholder="多轮积累后的剧情摘要会沉淀在此，也可随时继续压缩成唯一一条便于长期存档。"
                      className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg border outline-none resize-y"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                    <div className="grid grid-cols-1 gap-2">
                      <button
                        type="button"
                        disabled={memoryBusy !== 'none'}
                        onClick={() => void handleExtractToLongTerm()}
                        className="w-full py-2 text-xs rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--fg-primary)',
                        }}
                      >
                        <Sparkles size={13} style={{ color: 'var(--brass)' }} />
                        <span>
                          {memoryBusy === 'extract'
                            ? '正在提炼近期对话…'
                            : '总结近期对话并追加至长期记忆'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={memoryBusy !== 'none'}
                        onClick={() => void handleCompressLongTerm()}
                        className="w-full py-2 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-fg)',
                        }}
                      >
                        <Brain size={13} />
                        <span>
                          {memoryBusy === 'compress'
                            ? '正在压缩为一条存档…'
                            : '将长期记忆继续总结为一条存档'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* 角色全局基础记忆 */}
                  <div
                    className="pt-3 border-t flex flex-col gap-2"
                    style={{ borderColor: 'var(--border-brass)' }}
                  >
                    <label
                      className="inline-flex items-center gap-2 text-xs cursor-pointer"
                      style={{ color: 'var(--fg-primary)' }}
                    >
                      <input
                        type="checkbox"
                        checked={contextConfig.includeGlobalMemory}
                        onChange={(e) =>
                          onChangeContextConfig({ includeGlobalMemory: e.target.checked })
                        }
                        className="accent-[#c9a26b] w-4 h-4"
                      />
                      <span>叠加角色跨分支全局基础记忆</span>
                    </label>
                    <textarea
                      rows={3}
                      value={character.memoryNotes}
                      onChange={(e) => onUpdateCharacterMemory(e.target.value)}
                      placeholder="该角色所有分支共享的基础设定或偏好记忆"
                      className="w-full px-3 py-2 text-xs rounded-lg border outline-none resize-y"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-secondary)',
                      }}
                    />
                  </div>
                </div>
              );
            })()}

            {drawerTab === 'settings' && activeBranch && (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-3">
                  <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                    以下选项仅绑定当前分支（{activeBranch.name}），随时修改并独立保存。
                  </p>
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--fg-secondary)' }}>
                      当前分支 User 设定面具
                    </label>
                    <select
                      value={activeBranch.maskId || masks[0]?.id || ''}
                      onChange={(e) => patchActiveBranch({ maskId: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    >
                      {masks.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}（{m.callName}）
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--fg-secondary)' }}>
                      当前分支对话预设
                    </label>
                    <select
                      value={activeBranch.presetId || presets[0]?.id || ''}
                      onChange={(e) => patchActiveBranch({ presetId: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    >
                      {presets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-3 pt-3 border-t" style={{ borderColor: 'var(--border-brass)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                      快捷视觉调节
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerTab(null);
                        onOpenStyles();
                      }}
                      className="inline-flex items-center gap-1 text-xs cursor-pointer"
                      style={{ color: 'var(--brass)' }}
                    >
                      <Palette size={13} />
                      <span>CSS 工坊</span>
                    </button>
                  </div>

                  <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                    <span>字号：{styleConfig.fontSize}px</span>
                    <input
                      type="range"
                      min={13}
                      max={20}
                      value={styleConfig.fontSize}
                      onChange={(e) => onChangeStyle({ fontSize: Number(e.target.value) })}
                      className="accent-[#c9a26b]"
                    />
                  </label>

                  <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                    <span>气泡圆角：{styleConfig.bubbleRadius}px</span>
                    <input
                      type="range"
                      min={2}
                      max={24}
                      value={styleConfig.bubbleRadius}
                      onChange={(e) => onChangeStyle({ bubbleRadius: Number(e.target.value) })}
                      className="accent-[#c9a26b]"
                    />
                  </label>

                  <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                    <span>背景遮罩：{Math.round(styleConfig.overlayOpacity * 100)}%</span>
                    <input
                      type="range"
                      min={0.1}
                      max={0.95}
                      step={0.05}
                      value={styleConfig.overlayOpacity}
                      onChange={(e) => onChangeStyle({ overlayOpacity: Number(e.target.value) })}
                      className="accent-[#c9a26b]"
                    />
                  </label>
                </div>

                {contextPreview && (
                  <div className="pt-3 border-t flex flex-col gap-2" style={{ borderColor: 'var(--border-brass)' }}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--fg-primary)' }}>
                        <BookOpen size={13} style={{ color: 'var(--brass)' }} />
                        <span>世界书命中 {contextPreview.matchedWorldbook.length}</span>
                      </span>
                      <span className="font-mono-code text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        约 {contextPreview.totalTokens} tokens
                      </span>
                    </div>
                    {contextPreview.matchedWorldbook.length > 0 && (
                      <div className="flex flex-col gap-1">
                        {contextPreview.matchedWorldbook.map((wb) => {
                          const reason = contextPreview.matchedWorldbookReasons[wb.id];
                          const reasonLabel =
                            reason?.reason === 'constant'
                              ? '常驻'
                              : reason?.reason === 'referenced'
                              ? '引用连带'
                              : '关键词';
                          return (
                            <div
                              key={wb.id}
                              className="text-[11px] px-2.5 py-1.5 rounded border flex items-center justify-between gap-2"
                              style={{
                                borderColor: 'var(--border-brass)',
                                backgroundColor: 'var(--bg-elevated)',
                                color: 'var(--fg-secondary)',
                              }}
                            >
                              <span className="truncate">{wb.title}</span>
                              <span
                                className="text-[10px] shrink-0 font-mono-code"
                                style={{ color: 'var(--brass)' }}
                              >
                                {reasonLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {contextPreview.blockedWorldbook.length > 0 && (
                      <p className="text-[10px]" style={{ color: 'var(--danger)' }}>
                        已按信息边界拦截 {contextPreview.blockedWorldbook.length} 条未解锁受限资料
                      </p>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t flex flex-col gap-2" style={{ borderColor: 'var(--border-brass)' }}>
                  <button
                    type="button"
                    onClick={() => setShowSourceToggle((v) => !v)}
                    className="w-full py-2 text-xs rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                  >
                    <Code2 size={13} />
                    <span>{showSourceToggle ? '隐藏面板源码按钮' : '显示面板 HTML/SVG 源码按钮'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerTab(null);
                      onEditCharacter();
                    }}
                    className="w-full py-2 text-xs rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                  >
                    <Edit3 size={13} />
                    <span>编辑当前角色卡</span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
      {/* 收藏图片选择分组弹窗 */}
      {favoritePicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(10, 4, 7, 0.72)' }}
          onClick={() => setFavoritePicker(null)}
        >
          <div
            className="w-full max-w-[340px] rounded-2xl border p-5 flex flex-col gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-brass)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
              选择收藏到的图库分组
            </h3>
            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
              {galleryAlbums.map((album) => (
                <button
                  key={album.id}
                  type="button"
                  onClick={() =>
                    handleSaveImageToAlbum(favoritePicker.img, favoritePicker.msgId, album.id)
                  }
                  className="w-full px-3.5 py-2.5 text-xs rounded-lg border text-left hover:opacity-85 cursor-pointer"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--fg-primary)',
                  }}
                >
                  {album.name}（{galleryItems.filter((g) => g.albumId === album.id).length}）
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setFavoritePicker(null)}
              className="py-1.5 text-xs rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
            >
              取消
            </button>
          </div>
        </div>
      )}

      {activeBranch &&
        (useEmbeddedPhone ? (
          <EmbeddedPhoneModal
            open={phoneOpen}
            onClose={() => setPhoneOpen(false)}
            characterId={character.id}
            characterName={character.name}
            panels={embeddedPhone.panels}
            initialPanelId={embeddedPhoneInitialId}
            styleConfig={styleConfig}
            bridgeContext={{
              characterName: character.name,
              characterAvatar: character.avatarUrl,
              userName,
              messages: activeBranch.messages.map((m) => ({
                id: m.id,
                role: m.role,
                content: m.content,
              })),
            }}
            onSwitchToBuiltin={() => setPhoneModeOverride('builtin')}
          />
        ) : (
          <MiniPhoneModal
            open={phoneOpen}
            onClose={() => setPhoneOpen(false)}
            character={character}
            activeBranch={activeBranch}
            userName={userName}
            userAvatarUrl={userAvatarUrl}
            worldbook={worldbook}
            galleryItems={galleryItems}
            streaming={streaming}
            styleConfig={styleConfig}
            apiEndpoints={apiEndpoints}
            modelConfig={modelConfig}
            onSendOnlineMessage={handleSendOnlineMessage}
            onSendTheaterPrompt={handleSendTheaterPrompt}
            onPatchBranch={patchActiveBranch}
            onUpdatePhoneTheme={(nextTheme) => onChangeStyle({ phoneTheme: nextTheme })}
            onUpdateCharacterCast={onUpdateCharacterCast}
            launchTarget={phoneLaunchTarget}
            hasEmbeddedPhone={embeddedPhone.hasEmbeddedPhone}
            onSwitchToEmbeddedPhone={() => setPhoneModeOverride('embedded')}
          />
        ))}
    </div>
  );
}
