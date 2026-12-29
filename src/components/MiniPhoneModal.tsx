import {
  ArrowLeft,
  ArrowRightLeft,
  Battery,
  BookText,
  Gift,
  Grid2x2,
  Heart,
  Images,
  Maximize2,
  MessageCircle,
  Minimize2,
  Palette,
  Plus,
  Send,
  ShoppingBag,
  Signal,
  Smile,
  Sparkles,
  Trash2,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ApiEndpointProfile,
  CastMember,
  CharacterCard,
  ChatBranch,
  ChatMessage,
  GalleryItem,
  GlobalStyleConfig,
  ModelConfig,
  PhoneAction,
  PhoneGroup,
  PhoneMomentPost,
  PhoneOwnedGift,
  PhoneShopCategory,
  PhoneShopItem,
  PhoneTheaterCategory,
  PhoneTheaterScene,
  PhoneThemeConfig,
  WorldbookEntry,
} from '../types/nocturne';
import {
  generateCharacterMoment,
  generateMomentReactions,
  recognizeCastAndGroups,
  summarizeOnlineMessages,
} from '../utils/phoneAi';
import {
  buildSyncedPhoneMessages,
  DEFAULT_PHONE_THEME,
  DEFAULT_SHOP_ITEMS,
  DEFAULT_THEATER_SCENES,
  PHONE_STICKERS,
  resolvePhoneBackground,
} from '../utils/phoneSync';
import { formatTimeShort, generateId } from '../utils/storage';
import {
  PhoneAppsHub,
  PhoneForumApp,
  PhoneMemoApp,
  PhoneScheduleApp,
  PhoneWalletApp,
  type PhoneSubAppTarget,
} from './PhoneExtraApps';

type PhoneDockTab = 'contacts' | 'moments' | 'shop' | 'apps' | 'theme';
type PhoneOverlayTool = 'none' | 'memo' | 'gallery' | 'companion' | 'wallet' | 'forum' | 'schedule';

interface MiniPhoneModalProps {
  open: boolean;
  onClose: () => void;
  character: CharacterCard;
  activeBranch: ChatBranch;
  userName: string;
  userAvatarUrl?: string;
  worldbook: WorldbookEntry[];
  galleryItems: GalleryItem[];
  streaming: boolean;
  styleConfig: GlobalStyleConfig;
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  onSendOnlineMessage: (params: {
    text: string;
    threadId: string;
    threadName: string;
    members?: string[];
    isGroup?: boolean;
    phoneAction?: PhoneAction;
    extraSystemNote?: string;
  }) => Promise<void>;
  onSendTheaterPrompt: (scene: PhoneTheaterScene) => Promise<void>;
  onPatchBranch: (patch: Partial<ChatBranch>) => void;
  onUpdatePhoneTheme: (next: PhoneThemeConfig) => void;
  onUpdateCharacterCast: (castMembers: CastMember[], phoneGroups: PhoneGroup[]) => void;
  launchTarget?: {
    tab: PhoneDockTab;
    overlay?: PhoneOverlayTool;
    seq: number;
  } | null;
  hasEmbeddedPhone?: boolean;
  onSwitchToEmbeddedPhone?: () => void;
}

const SHOP_CATEGORIES: Array<'全部' | PhoneShopCategory> = [
  '全部',
  '饮品',
  '美食',
  '鲜花',
  '礼物',
  '日常',
  '特别',
];

const ACCENT_SWATCHES = ['#c9a26b', '#d97a96', '#73c2fb', '#8b7cf6', '#6eb89f', '#e07a5f'];

export function MiniPhoneModal({
  open,
  onClose,
  character,
  activeBranch,
  userName,
  userAvatarUrl,
  worldbook,
  galleryItems,
  streaming,
  styleConfig,
  apiEndpoints,
  modelConfig,
  onSendOnlineMessage,
  onSendTheaterPrompt,
  onPatchBranch,
  onUpdatePhoneTheme,
  onUpdateCharacterCast,
  launchTarget,
  hasEmbeddedPhone = false,
  onSwitchToEmbeddedPhone,
}: MiniPhoneModalProps) {
  const [dockTab, setDockTab] = useState<PhoneDockTab>('contacts');
  const [overlayTool, setOverlayTool] = useState<PhoneOverlayTool>('none');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!launchTarget) return;
    setDockTab(launchTarget.tab);
    setOverlayTool(launchTarget.overlay ?? 'none');
    setChatTool('none');
  }, [launchTarget?.seq]);

  // 聊天输入与工具条
  const [draft, setDraft] = useState('');
  const [chatTool, setChatTool] = useState<'none' | 'sticker' | 'gift' | 'transfer'>('none');
  const [transferAmount, setTransferAmount] = useState('52');
  const [transferNote, setTransferNote] = useState('');
  const [giftNote, setGiftNote] = useState('');
  const [showOfflineContext, setShowOfflineContext] = useState(false);

  // 线上摘要
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [phoneNotice, setPhoneNotice] = useState('');

  // 通讯录 AI 识别
  const [castBusy, setCastBusy] = useState(false);

  // 朋友圈
  const [momentDraft, setMomentDraft] = useState('');
  const [momentImgDraft, setMomentImgDraft] = useState('');
  const [momentBusy, setMomentBusy] = useState(false);
  const [commentTargetId, setCommentTargetId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [reactingPostId, setReactingPostId] = useState<string | null>(null);

  // 购物
  const [shopCat, setShopCat] = useState<'全部' | PhoneShopCategory>('全部');
  const [showInventory, setShowInventory] = useState(false);
  const [showAddGood, setShowAddGood] = useState(false);
  const [newGoodName, setNewGoodName] = useState('');
  const [newGoodPrice, setNewGoodPrice] = useState('39');
  const [newGoodCat, setNewGoodCat] = useState<PhoneShopCategory>('礼物');
  const [newGoodDesc, setNewGoodDesc] = useState('');
  const [newGoodIcon, setNewGoodIcon] = useState('🎁');
  const [pendingGiftItem, setPendingGiftItem] = useState<PhoneOwnedGift | null>(null);

  // 陪伴小剧场
  const [showAddTheater, setShowAddTheater] = useState(false);
  const [newTheaterTitle, setNewTheaterTitle] = useState('');
  const [newTheaterCat, setNewTheaterCat] = useState<PhoneTheaterCategory>('日常');
  const [newTheaterPrompt, setNewTheaterPrompt] = useState('');

  // 相册大图预览
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [clockText, setClockText] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const tick = () => {
      const now = new Date();
      setClockText(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    };
    tick();
    const timer = window.setInterval(tick, 30000);
    return () => window.clearInterval(timer);
  }, [open]);

  const messages = activeBranch.messages || [];
  const castMembers = Array.isArray(character.castMembers) ? character.castMembers : [];
  const phoneGroups = Array.isArray(character.phoneGroups) ? character.phoneGroups : [];
  const balance = typeof activeBranch.phoneBalance === 'number' ? activeBranch.phoneBalance : 1000;
  const transactions = Array.isArray(activeBranch.phoneTransactions) ? activeBranch.phoneTransactions : [];
  const forumPosts = Array.isArray(activeBranch.phoneForumPosts) ? activeBranch.phoneForumPosts : [];
  const schedules = Array.isArray(activeBranch.phoneSchedules) ? activeBranch.phoneSchedules : [];
  const memoNotes = Array.isArray(activeBranch.phoneMemoNotes) ? activeBranch.phoneMemoNotes : [];
  const moments = Array.isArray(activeBranch.phoneMoments) ? activeBranch.phoneMoments : [];
  const inventory = Array.isArray(activeBranch.phoneInventory) ? activeBranch.phoneInventory : [];
  const customGoods = Array.isArray(activeBranch.phoneCustomGoods) ? activeBranch.phoneCustomGoods : [];
  const theaters =
    Array.isArray(activeBranch.phoneTheaters) && activeBranch.phoneTheaters.length > 0
      ? activeBranch.phoneTheaters
      : DEFAULT_THEATER_SCENES;

  const phoneTheme: PhoneThemeConfig = {
    ...DEFAULT_PHONE_THEME,
    ...(styleConfig.phoneTheme || {}),
  };

  // 构建通讯录会话列表（主角单聊 + 主要角色单聊 + 群聊）
  const contactThreads = useMemo(() => {
    const mainMsgs = buildSyncedPhoneMessages(messages, 'main');
    const items: Array<{
      id: string;
      name: string;
      subtitle: string;
      avatarUrl?: string;
      isGroup: boolean;
      members: string[];
      lastText: string;
      lastTime: string;
      count: number;
    }> = [
      {
        id: 'main',
        name: character.name,
        subtitle: character.subtitle || '主线联系人',
        avatarUrl: character.avatarUrl,
        isGroup: false,
        members: [character.name],
        lastText: mainMsgs[mainMsgs.length - 1]?.phoneAction
          ? mainMsgs[mainMsgs.length - 1].phoneAction!.title
          : mainMsgs[mainMsgs.length - 1]?.text || '点击开始线上私聊',
        lastTime: mainMsgs[mainMsgs.length - 1]?.timestamp || '',
        count: mainMsgs.length,
      },
    ];

    for (const cm of castMembers) {
      const tMsgs = buildSyncedPhoneMessages(messages, cm.id);
      items.push({
        id: cm.id,
        name: cm.name,
        subtitle: cm.relationship || cm.roleTitle || '主要角色',
        avatarUrl: cm.avatarUrl,
        isGroup: false,
        members: [cm.name],
        lastText: tMsgs[tMsgs.length - 1]?.phoneAction
          ? tMsgs[tMsgs.length - 1].phoneAction!.title
          : tMsgs[tMsgs.length - 1]?.text || '暂无私聊消息',
        lastTime: tMsgs[tMsgs.length - 1]?.timestamp || '',
        count: tMsgs.length,
      });
    }

    for (const grp of phoneGroups) {
      const gId = `group:${grp.id}`;
      const gMsgs = buildSyncedPhoneMessages(messages, gId);
      const memberNames = grp.memberIds
        .map((id) => (id === 'main' ? character.name : castMembers.find((c) => c.id === id)?.name))
        .filter((v): v is string => Boolean(v));
      items.push({
        id: gId,
        name: grp.name,
        subtitle: `${memberNames.length + 1}人 · 含${userName}`,
        isGroup: true,
        members: memberNames.length > 0 ? memberNames : [character.name],
        lastText: gMsgs[gMsgs.length - 1]?.phoneAction
          ? gMsgs[gMsgs.length - 1].phoneAction!.title
          : gMsgs[gMsgs.length - 1]?.text || grp.description || '点击进入群聊',
        lastTime: gMsgs[gMsgs.length - 1]?.timestamp || '',
        count: gMsgs.length,
      });
    }

    return items;
  }, [messages, character, castMembers, phoneGroups, userName]);

  const activeThread = useMemo(
    () => (activeThreadId ? contactThreads.find((t) => t.id === activeThreadId) || null : null),
    [activeThreadId, contactThreads]
  );

  const threadMessages = useMemo(
    () => (activeThread ? buildSyncedPhoneMessages(messages, activeThread.id) : []),
    [messages, activeThread]
  );

  const allOnlineMessages = useMemo(
    () => messages.filter((m) => m.channel === 'online'),
    [messages]
  );

  const phonePhotos = useMemo(() => {
    const fromMsgs = messages.flatMap((m) =>
      (m.generatedImages || []).map((img) => ({
        id: img.id,
        url: img.url,
        label: img.presetName || '剧情配图',
      }))
    );
    const fromGallery = galleryItems
      .filter((g) => !g.charId || g.charId === character.id)
      .map((g) => ({ id: g.id, url: g.url, label: g.presetName || '收藏配图' }));
    const seen = new Set<string>();
    return [...fromMsgs, ...fromGallery].filter((p) => {
      if (seen.has(p.url)) return false;
      seen.add(p.url);
      return true;
    });
  }, [messages, galleryItems, character.id]);

  const allShopGoods = useMemo(
    () => [...customGoods, ...DEFAULT_SHOP_ITEMS],
    [customGoods]
  );

  const filteredGoods = useMemo(
    () =>
      shopCat === '全部'
        ? allShopGoods
        : allShopGoods.filter((g) => g.category === shopCat),
    [allShopGoods, shopCat]
  );

  const ungiftedInventory = useMemo(
    () => inventory.filter((g) => !g.giftedTo),
    [inventory]
  );

  const recentOfflineMsgs = useMemo(
    () =>
      messages
        .filter((m) => m.channel !== 'online')
        .slice(-4)
        .map((m) => ({
          id: m.id,
          role: m.role,
          text: m.content
            .replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 120),
          timestamp: m.timestamp,
        }))
        .filter((m) => m.text),
    [messages]
  );

  useEffect(() => {
    if (open && dockTab === 'contacts' && activeThread) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, dockTab, activeThread, threadMessages.length, streaming]);

  if (!open) return null;

  const isCyber = styleConfig.themeStyle === 'cyber';
  const isDark = styleConfig.theme === 'dark';
  const phoneAccent = phoneTheme.accentColor || 'var(--accent)';
  const bubbleRadius = phoneTheme.bubbleRadius ?? 16;

  const flashNotice = (msg: string) => {
    setPhoneNotice(msg);
  };

  const handleGenerateSummary = async () => {
    setSummaryOpen(true);
    setSummaryBusy(true);
    try {
      const summary = await summarizeOnlineMessages({
        apiEndpoints,
        modelConfig,
        character,
        userName,
        onlineMessages: allOnlineMessages,
        recentOfflineMessages: messages.filter((m) => m.channel !== 'online'),
      });
      onPatchBranch({ phoneOnlineSummary: summary });
      flashNotice('已生成最新线上聊天摘要。');
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : '摘要生成失败，请检查模型配置。');
    } finally {
      setSummaryBusy(false);
    }
  };

  const handleSyncSummaryToMemory = () => {
    const s = (activeBranch.phoneOnlineSummary || '').trim();
    if (!s) return;
    const stamp = formatTimeShort(new Date().toISOString());
    const nextNotes = activeBranch.memoryNotes
      ? `${activeBranch.memoryNotes}\n[线上手机摘要 ${stamp}] ${s}`
      : `[线上手机摘要 ${stamp}] ${s}`;
    onPatchBranch({ memoryNotes: nextNotes });
    flashNotice('已将线上摘要同步写入当前分支的线下记忆。');
  };

  const handleAiRecognizeCast = async () => {
    setCastBusy(true);
    flashNotice('正在根据世界书与设定识别主要角色和群聊…');
    try {
      const enabledIds = new Set(character.boundWorldbookBookIds || []);
      const disabledIds = new Set(character.disabledWorldbookEntryIds || []);
      const relevant = worldbook.filter(
        (e) => e.bookId && enabledIds.has(e.bookId) && !disabledIds.has(e.id)
      );
      const res = await recognizeCastAndGroups({
        apiEndpoints,
        modelConfig,
        cardName: character.name,
        persona: character.persona,
        description: character.description,
        worldbookEntries: relevant.length > 0 ? relevant : worldbook.slice(0, 15),
        userName,
      });
      const existingCastNames = new Set(castMembers.map((c) => c.name));
      const mergedCast = [
        ...castMembers,
        ...res.castMembers.filter((c) => !existingCastNames.has(c.name)),
      ];
      const existingGrpNames = new Set(phoneGroups.map((g) => g.name));
      const mergedGroups = [
        ...phoneGroups,
        ...res.phoneGroups.filter((g) => !existingGrpNames.has(g.name)),
      ];
      onUpdateCharacterCast(mergedCast, mergedGroups);
      flashNotice(`已识别新增 ${res.castMembers.length} 位角色、${res.phoneGroups.length} 个群聊。`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : '识别失败，请稍后重试。');
    } finally {
      setCastBusy(false);
    }
  };

  const buildThreadExtraNote = (thread: NonNullable<typeof activeThread>) => {
    if (thread.isGroup) {
      return `当前是群聊「${thread.name}」，群成员有：${thread.members.join('、')} 以及用户「${userName}」。请让群里的相关角色以「角色名：内容」格式自然接话互动（1-3 条简短群聊发言），不要跳出人设。`;
    }
    if (thread.id !== 'main') {
      const cm = castMembers.find((c) => c.id === thread.id);
      if (cm) {
        return `当前正在与主要角色「${cm.name}」（${cm.relationship || cm.roleTitle || ''}）单聊。其设定为：${cm.persona || '贴合世界书与当前剧情'}。请完全以「${cm.name}」的口吻在手机上回复。`;
      }
    }
    return undefined;
  };

  const handleSendText = async () => {
    if (!activeThread || streaming) return;
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    setChatTool('none');
    await onSendOnlineMessage({
      text,
      threadId: activeThread.id,
      threadName: activeThread.name,
      members: activeThread.members,
      isGroup: activeThread.isGroup,
      extraSystemNote: buildThreadExtraNote(activeThread),
    });
  };

  const handleSendSticker = async (emoji: string, label: string) => {
    if (!activeThread || streaming) return;
    setChatTool('none');
    await onSendOnlineMessage({
      text: `[表情包：${label}]`,
      threadId: activeThread.id,
      threadName: activeThread.name,
      members: activeThread.members,
      isGroup: activeThread.isGroup,
      phoneAction: { type: 'sticker', title: label, emoji },
      extraSystemNote: buildThreadExtraNote(activeThread),
    });
  };

  const handleSendTransfer = async () => {
    if (!activeThread || streaming) return;
    const amt = Math.max(1, Math.round(Number(transferAmount) || 0));
    if (amt <= 0) return;
    if (amt > balance) {
      flashNotice('余额不足，可前往「购物」页快速充值。');
      return;
    }
    const remark = transferNote.trim();
    onPatchBranch({
      phoneBalance: balance - amt,
      phoneTransactions: [
        {
          id: generateId('tx'),
          type: 'transfer' as const,
          title: `转账给 ${activeThread.name}`,
          amount: amt,
          note: remark || undefined,
          counterparty: activeThread.name,
          timestamp: new Date().toISOString(),
        },
        ...transactions,
      ].slice(0, 80),
    });
    setTransferNote('');
    setChatTool('none');
    await onSendOnlineMessage({
      text: `向你转账 ¥${amt}${remark ? `（${remark}）` : ''}`,
      threadId: activeThread.id,
      threadName: activeThread.name,
      members: activeThread.members,
      isGroup: activeThread.isGroup,
      phoneAction: {
        type: 'transfer',
        title: `¥${amt}`,
        amount: amt,
        detail: remark || undefined,
      },
      extraSystemNote: buildThreadExtraNote(activeThread),
    });
  };

  const handleSendGift = async (gift: PhoneOwnedGift) => {
    if (!activeThread || streaming) return;
    const note = giftNote.trim();
    onPatchBranch({
      phoneInventory: inventory.map((g) =>
        g.id === gift.id ? { ...g, giftedTo: activeThread.name, note: note || g.note } : g
      ),
    });
    setGiftNote('');
    setPendingGiftItem(null);
    setChatTool('none');
    await onSendOnlineMessage({
      text: `送出了礼物「${gift.itemName}」${note ? `：${note}` : ''}`,
      threadId: activeThread.id,
      threadName: activeThread.name,
      members: activeThread.members,
      isGroup: activeThread.isGroup,
      phoneAction: {
        type: 'gift',
        title: gift.itemName,
        emoji: gift.icon,
        detail: note || undefined,
      },
      extraSystemNote: buildThreadExtraNote(activeThread),
    });
  };

  // 购物相关
  const handleBuyItem = (item: PhoneShopItem) => {
    if (item.price > balance) {
      flashNotice('余额不足，可点击右上角「+充值」补充金额。');
      return;
    }
    const owned: PhoneOwnedGift = {
      id: generateId('gift'),
      itemName: item.name,
      category: item.category,
      price: item.price,
      icon: item.icon,
      purchasedAt: new Date().toISOString(),
    };
    onPatchBranch({
      phoneBalance: balance - item.price,
      phoneInventory: [owned, ...inventory],
      phoneTransactions: [
        {
          id: generateId('tx'),
          type: 'purchase' as const,
          title: `购买 ${item.icon} ${item.name}`,
          amount: item.price,
          note: item.category,
          timestamp: new Date().toISOString(),
        },
        ...transactions,
      ].slice(0, 80),
    });
    flashNotice(`已购买「${item.name}」，已放入礼盒并记入钱包账单。`);
  };

  const handleMentionInChat = (text: string) => {
    setOverlayTool('none');
    setDockTab('contacts');
    setActiveThreadId('main');
    setDraft(text);
    flashNotice('已填入与主角的聊天输入框，确认后即可发送。');
  };

  const handleAddCustomGood = () => {
    const gname = newGoodName.trim();
    if (!gname) return;
    const price = Math.max(0, Math.round(Number(newGoodPrice) || 0));
    const item: PhoneShopItem = {
      id: generateId('good'),
      name: gname.slice(0, 24),
      category: newGoodCat,
      price,
      description: newGoodDesc.trim() || '自定义选购心意好物',
      icon: newGoodIcon.trim() || '🎁',
      isCustom: true,
    };
    onPatchBranch({ phoneCustomGoods: [item, ...customGoods] });
    setNewGoodName('');
    setNewGoodDesc('');
    setShowAddGood(false);
    flashNotice(`已上架自定义商品「${item.name}」。`);
  };

  // 朋友圈相关
  const handlePublishUserMoment = () => {
    const text = momentDraft.trim();
    if (!text) return;
    const post: PhoneMomentPost = {
      id: generateId('mom'),
      authorName: userName,
      authorAvatar: userAvatarUrl,
      authorRole: 'user',
      content: text,
      imageUrl: momentImgDraft.trim() || undefined,
      likes: [],
      comments: [],
      timestamp: new Date().toISOString(),
    };
    onPatchBranch({ phoneMoments: [post, ...moments] });
    setMomentDraft('');
    setMomentImgDraft('');
    flashNotice('已发布朋友圈，点击「AI 互动」让 TA 和好友们来点赞评论。');
  };

  const handleAiNewMoment = async () => {
    setMomentBusy(true);
    try {
      const pool: Array<CastMember | undefined> = [undefined, ...castMembers];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const post = await generateCharacterMoment({
        apiEndpoints,
        modelConfig,
        character,
        userName,
        recentMessages: messages,
        authorOverride: pick,
      });
      onPatchBranch({ phoneMoments: [post, ...moments] });
      flashNotice(`${post.authorName} 发布了一条新动态。`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : '生成动态失败，请稍后重试。');
    } finally {
      setMomentBusy(false);
    }
  };

  const handleToggleLike = (postId: string) => {
    onPatchBranch({
      phoneMoments: moments.map((p) => {
        if (p.id !== postId) return p;
        const has = p.likes.includes(userName);
        return {
          ...p,
          likes: has ? p.likes.filter((n) => n !== userName) : [...p.likes, userName],
        };
      }),
    });
  };

  const handleAddComment = (postId: string) => {
    const text = commentDraft.trim();
    if (!text) return;
    onPatchBranch({
      phoneMoments: moments.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: generateId('cmt'),
                  authorName: userName,
                  authorRole: 'user',
                  content: text,
                  timestamp: new Date().toISOString(),
                },
              ],
            }
          : p
      ),
    });
    setCommentDraft('');
    setCommentTargetId(null);
  };

  const handleAiReactMoment = async (post: PhoneMomentPost) => {
    setReactingPostId(post.id);
    try {
      const res = await generateMomentReactions({
        apiEndpoints,
        modelConfig,
        character,
        userName,
        post,
      });
      const now = new Date().toISOString();
      onPatchBranch({
        phoneMoments: moments.map((p) => {
          if (p.id !== post.id) return p;
          const mergedLikes = Array.from(new Set([...p.likes, ...res.likes]));
          const addedComments = res.comments.map((c) => ({
            id: generateId('cmt'),
            authorName: c.authorName,
            authorRole: c.authorName === character.name ? ('char' as const) : ('friend' as const),
            content: c.content,
            timestamp: now,
          }));
          return {
            ...p,
            likes: mergedLikes,
            comments: [...p.comments, ...addedComments],
          };
        }),
      });
      flashNotice('圈子好友已完成点赞与评论互动。');
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : '互动失败，请稍后重试。');
    } finally {
      setReactingPostId(null);
    }
  };

  // 小剧场相关
  const handleAddTheater = () => {
    const title = newTheaterTitle.trim();
    const prompt = newTheaterPrompt.trim();
    if (!title || !prompt) return;
    const scene: PhoneTheaterScene = {
      id: generateId('th'),
      title: title.slice(0, 28),
      category: newTheaterCat,
      prompt,
      createdAt: new Date().toISOString(),
    };
    onPatchBranch({ phoneTheaters: [scene, ...theaters] });
    setNewTheaterTitle('');
    setNewTheaterPrompt('');
    setShowAddTheater(false);
    flashNotice(`已添加陪伴小剧场「${scene.title}」。`);
  };

  const handleDeleteTheater = (id: string) => {
    onPatchBranch({ phoneTheaters: theaters.filter((t) => t.id !== id) });
  };

  const renderPhoneActionCard = (action: PhoneAction, isUser: boolean) => {
    if (action.type === 'sticker') {
      return (
        <div
          className="px-3.5 py-2.5 flex flex-col items-center gap-1 border"
          style={{
            borderRadius: `${bubbleRadius}px`,
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-brass)',
          }}
        >
          <span className="text-3xl leading-none">{action.emoji || '✨'}</span>
          <span className="text-[10px]" style={{ color: 'var(--fg-muted)' }}>
            {action.title}
          </span>
        </div>
      );
    }
    if (action.type === 'transfer') {
      return (
        <div
          className="min-w-[170px] px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5"
          style={{
            background: isUser
              ? 'linear-gradient(135deg, #d9822b 0%, #c05621 100%)'
              : 'linear-gradient(135deg, #b86f22 0%, #8f4716 100%)',
            borderColor: 'rgba(255,220,165,0.45)',
            color: '#fff8ed',
          }}
        >
          <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <ArrowRightLeft size={15} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold font-mono-code">¥ {action.amount ?? 0}</p>
            <p className="text-[10px] opacity-90 truncate">
              {action.detail || '转账给你'}
            </p>
          </div>
        </div>
      );
    }
    return (
      <div
        className="min-w-[170px] px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5"
        style={{
          background:
            'linear-gradient(135deg, rgba(201,105,130,0.92) 0%, rgba(145,58,82,0.95) 100%)',
          borderColor: 'rgba(255,210,224,0.45)',
          color: '#fff5f7',
        }}
      >
        <span className="text-2xl leading-none shrink-0">{action.emoji || '🎁'}</span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold truncate">{action.title}</p>
          <p className="text-[10px] opacity-90 truncate">
            {action.detail || '送出一份心意礼物'}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end p-2 sm:p-5 pointer-events-none">
      {/* 仅手机端给轻量点击收起遮罩；桌面端悬浮窗允许边看线下主对话边操作小手机 */}
      <div
        className="sm:hidden fixed inset-0 bg-black/45 pointer-events-auto"
        onClick={onClose}
      />

      {/* 拟真智能手机悬浮窗外壳 */}
      <div
        id="nocturne_mini_phone"
        role="dialog"
        aria-label={phoneTheme.title || '小手机'}
        className={`nocturne-phone-shell pointer-events-auto relative flex flex-col overflow-hidden border-[2.5px] sm:border-[3px] rounded-[30px] sm:rounded-[34px] shadow-2xl animate-fade-rise transition-all duration-200 ${
          expanded
            ? 'w-full max-w-[430px] h-[88dvh] sm:h-[760px]'
            : 'w-full max-w-[382px] sm:max-w-[368px] h-[84dvh] sm:h-[654px]'
        } max-h-[90dvh]`}
        style={{
          background: resolvePhoneBackground(phoneTheme, isDark),
          opacity: Math.max(0.78, Math.min(1, phoneTheme.opacity ?? 0.96)),
          borderColor: isCyber && isDark ? 'rgba(139, 124, 246, 0.72)' : 'var(--border-strong)',
          boxShadow:
            isCyber && isDark
              ? '0 24px 60px rgba(0,0,0,0.68), 0 0 28px rgba(115, 194, 251, 0.28)'
              : '0 24px 60px rgba(0,0,0,0.42)',
          fontSize: `${Math.round(13 * (phoneTheme.fontScale || 1))}px`,
        }}
      >
        {/* 自定义壁纸层与自适应可读性遮罩 */}
        {phoneTheme.bgStyle === 'custom' && phoneTheme.wallpaperUrl && (
          <>
            <img
              src={phoneTheme.wallpaperUrl}
              alt="手机壁纸"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-[center_20%] pointer-events-none select-none"
              style={{
                filter: `blur(${phoneTheme.blurPx ?? 0}px)`,
                opacity: isDark ? 0.34 : 0.42,
              }}
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: isDark
                  ? 'linear-gradient(180deg, rgba(16,12,20,0.68) 0%, rgba(16,12,20,0.48) 45%, rgba(14,10,18,0.78) 100%)'
                  : 'linear-gradient(180deg, rgba(252,248,242,0.72) 0%, rgba(252,248,242,0.48) 45%, rgba(250,244,236,0.82) 100%)',
              }}
            />
          </>
        )}

        {/* 顶部状态栏与灵动岛 */}
        <div
          className="relative z-10 px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-mono-code tabular-nums shrink-0 backdrop-blur-md"
          style={{
            backgroundColor: isDark ? 'rgba(12, 9, 16, 0.34)' : 'rgba(255, 252, 247, 0.56)',
            color: 'var(--fg-secondary)',
          }}
        >
          <span>{clockText}</span>
          <span
            className="absolute left-1/2 -translate-x-1/2 top-2 w-16 h-4 rounded-full"
            style={{ backgroundColor: isDark ? 'rgba(4,4,8,0.88)' : 'rgba(26,20,22,0.82)' }}
          />
          <div className="flex items-center gap-1">
            <Signal size={11} />
            <Wifi size={11} />
            <Battery size={12} />
          </div>
        </div>

        {/* 顶部 App 标题栏 */}
        <div
          className="nocturne-phone-header relative z-10 px-2.5 sm:px-3 py-1.5 sm:py-2 border-b flex items-center justify-between gap-2 shrink-0 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-brass)',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {overlayTool !== 'none' ? (
              <button
                type="button"
                aria-label="返回应用中心"
                onClick={() => setOverlayTool('none')}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation transition-transform"
                style={{ color: phoneAccent }}
              >
                <ArrowLeft size={16} />
              </button>
            ) : dockTab === 'contacts' && activeThread ? (
              <button
                type="button"
                aria-label="返回通讯录"
                onClick={() => {
                  setActiveThreadId(null);
                  setChatTool('none');
                  setShowOfflineContext(false);
                }}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation transition-transform"
                style={{ color: phoneAccent }}
              >
                <ArrowLeft size={16} />
              </button>
            ) : null}

            <div className="min-w-0">
              <p className="text-xs font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
                {overlayTool === 'memo'
                  ? '备忘录'
                  : overlayTool === 'gallery'
                  ? `相册（${phonePhotos.length}）`
                  : overlayTool === 'wallet'
                  ? '钱包与账单'
                  : overlayTool === 'forum'
                  ? '论坛 / 微博'
                  : overlayTool === 'schedule'
                  ? '日程提醒'
                  : overlayTool === 'companion'
                  ? '陪伴小剧场'
                  : dockTab === 'contacts'
                  ? activeThread
                    ? activeThread.name
                    : `${phoneTheme.title || '小手机'} · 通讯录`
                  : dockTab === 'moments'
                  ? '圈子'
                  : dockTab === 'shop'
                  ? '好物商城'
                  : dockTab === 'apps'
                  ? '应用中心'
                  : '小手机美化'}
              </p>
              {overlayTool === 'none' && dockTab === 'contacts' && activeThread && (
                <p className="text-[10px] truncate" style={{ color: 'var(--success)' }}>
                  {activeThread.isGroup
                    ? `群聊 · ${activeThread.members.join('、')}、${userName}`
                    : '线上实时互通 · 同步主对话'}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {hasEmbeddedPhone && onSwitchToEmbeddedPhone && (
              <button
                type="button"
                onClick={onSwitchToEmbeddedPhone}
                title="切回角色卡自带小手机"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-medium cursor-pointer whitespace-nowrap active:scale-95 touch-manipulation transition-transform"
                style={{
                  borderColor: phoneAccent,
                  backgroundColor: 'var(--brass-glow)',
                  color: phoneAccent,
                }}
              >
                <ArrowRightLeft size={10} />
                <span>角色卡</span>
              </button>
            )}

            {/* 一键查看线上聊天摘要 */}
            {overlayTool === 'none' && dockTab === 'contacts' && (
              <button
                type="button"
                onClick={() => {
                  if (summaryOpen) setSummaryOpen(false);
                  else if (activeBranch.phoneOnlineSummary) setSummaryOpen(true);
                  else void handleGenerateSummary();
                }}
                title="一键查看线上聊天记录摘要"
                className="px-2 py-0.5 rounded-full border text-[10px] cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: summaryOpen ? phoneAccent : 'var(--border-brass)',
                  backgroundColor: summaryOpen ? 'var(--brass-glow)' : 'transparent',
                  color: summaryOpen ? phoneAccent : 'var(--brass)',
                }}
              >
                摘要
              </button>
            )}

            {/* 便捷工具：备忘与相册 */}
            {overlayTool === 'none' && dockTab === 'contacts' && !activeThread && (
              <>
                <button
                  type="button"
                  onClick={() => setOverlayTool('memo')}
                  title="备忘录（同步剧情记忆）"
                  aria-label="备忘录"
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation transition-transform"
                  style={{ color: 'var(--fg-secondary)' }}
                >
                  <BookText size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setOverlayTool('gallery')}
                  title="相册"
                  aria-label="相册"
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation transition-transform"
                  style={{ color: 'var(--fg-secondary)' }}
                >
                  <Images size={15} />
                </button>
              </>
            )}

            {overlayTool === 'none' && dockTab === 'contacts' && activeThread && (
              <button
                type="button"
                onClick={() => setShowOfflineContext((v) => !v)}
                className="px-2 py-1 rounded-full border text-[10px] cursor-pointer active:scale-95 touch-manipulation transition-transform whitespace-nowrap"
                style={{
                  borderColor: showOfflineContext ? phoneAccent : 'var(--border-brass)',
                  color: showOfflineContext ? phoneAccent : 'var(--fg-muted)',
                }}
                title="对照查看最近线下剧情"
              >
                线下
              </button>
            )}

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? '收窄悬浮窗' : '放大悬浮窗'}
              aria-label={expanded ? '收窄悬浮窗' : '放大悬浮窗'}
              className="hidden sm:inline-flex min-w-[32px] min-h-[32px] items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 transition-transform"
              style={{ color: 'var(--fg-muted)' }}
            >
              {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="收起小手机"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl cursor-pointer hover:opacity-80 active:scale-95 touch-manipulation transition-transform"
              style={{ color: 'var(--fg-muted)' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 轻提示条 */}
        {phoneNotice && (
          <div
            className="relative z-10 px-3 py-1.5 text-[10px] border-b flex items-center justify-between gap-2 shrink-0"
            style={{
              backgroundColor: 'var(--brass-glow)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
            }}
          >
            <span className="truncate">{phoneNotice}</span>
            <button
              type="button"
              onClick={() => setPhoneNotice('')}
              className="underline cursor-pointer shrink-0"
              style={{ color: phoneAccent }}
            >
              知道了
            </button>
          </div>
        )}

        {/* 线上聊天摘要折叠卡片 */}
        {summaryOpen && overlayTool === 'none' && dockTab === 'contacts' && (
          <div
            className="relative z-10 px-3 py-2.5 border-b flex flex-col gap-2 shrink-0 text-[11px]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: phoneAccent,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium flex items-center gap-1" style={{ color: 'var(--brass)' }}>
                <Sparkles size={12} />
                <span>线上聊天记录摘要</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={summaryBusy}
                  onClick={() => void handleGenerateSummary()}
                  className="underline text-[10px] cursor-pointer disabled:opacity-50"
                  style={{ color: phoneAccent }}
                >
                  {summaryBusy ? '生成中…' : '刷新摘要'}
                </button>
                <button
                  type="button"
                  onClick={() => setSummaryOpen(false)}
                  className="text-[10px] cursor-pointer"
                  style={{ color: 'var(--fg-muted)' }}
                >
                  收起
                </button>
              </div>
            </div>
            <p className="leading-relaxed whitespace-pre-wrap max-h-28 overflow-y-auto" style={{ color: 'var(--fg-secondary)' }}>
              {summaryBusy
                ? '正在整理线上消息与线下主线的关联要点…'
                : activeBranch.phoneOnlineSummary || '暂无线上一键摘要，点击「刷新摘要」生成。'}
            </p>
            {activeBranch.phoneOnlineSummary && !summaryBusy && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSyncSummaryToMemory}
                  className="px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer"
                  style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                >
                  写入线下主对话记忆
                </button>
              </div>
            )}
          </div>
        )}

        {/* 主屏幕内容区 */}
        <div className="relative z-10 flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-2.5">
          {/* ====== 备忘录工具 ====== */}
          {overlayTool === 'memo' && (
            <PhoneMemoApp
              activeBranch={activeBranch}
              phoneAccent={phoneAccent}
              onPatchBranch={onPatchBranch}
            />
          )}

          {/* ====== 钱包账单 ====== */}
          {overlayTool === 'wallet' && (
            <PhoneWalletApp
              balance={balance}
              transactions={transactions}
              phoneAccent={phoneAccent}
              onPatchBranch={onPatchBranch}
              onNotice={flashNotice}
            />
          )}

          {/* ====== 论坛 / 微博 ====== */}
          {overlayTool === 'forum' && (
            <PhoneForumApp
              character={character}
              activeBranch={activeBranch}
              userName={userName}
              worldbook={worldbook}
              apiEndpoints={apiEndpoints}
              modelConfig={modelConfig}
              phoneAccent={phoneAccent}
              onPatchBranch={onPatchBranch}
              onMentionInChat={handleMentionInChat}
              onNotice={flashNotice}
            />
          )}

          {/* ====== 日程提醒 ====== */}
          {overlayTool === 'schedule' && (
            <PhoneScheduleApp
              schedules={schedules}
              phoneAccent={phoneAccent}
              onPatchBranch={onPatchBranch}
              onMentionInChat={handleMentionInChat}
              onNotice={flashNotice}
            />
          )}

          {/* ====== 相册工具 ====== */}
          {overlayTool === 'gallery' && (
            phonePhotos.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-8">
                <Images size={26} style={{ color: 'var(--brass)', opacity: 0.7 }} />
                <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  暂无照片，在聊天回复下方点击「生图」即可收藏于此。
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {phonePhotos.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreviewUrl(p.url)}
                    className="aspect-square rounded-lg overflow-hidden border cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)' }}
                  >
                    <img src={p.url} alt={p.label} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )
          )}

          {/* ====== TAB 1: 通讯录列表 ====== */}
          {overlayTool === 'none' && dockTab === 'contacts' && !activeThread && (
            <>
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                  单聊 {1 + castMembers.length} · 群聊 {phoneGroups.length}
                </span>
                <button
                  type="button"
                  disabled={castBusy}
                  onClick={() => void handleAiRecognizeCast()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] cursor-pointer disabled:opacity-50"
                  style={{
                    borderColor: phoneAccent,
                    backgroundColor: 'var(--brass-glow)',
                    color: 'var(--brass)',
                  }}
                >
                  <Sparkles size={10} />
                  <span>{castBusy ? '识别中…' : 'AI 识别角色与群聊'}</span>
                </button>
              </div>

              {/* 刚购买的待赠送提醒 */}
              {pendingGiftItem && (
                <div
                  className="px-3 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-2"
                  style={{
                    borderColor: phoneAccent,
                    backgroundColor: 'var(--brass-glow)',
                    color: 'var(--fg-primary)',
                  }}
                >
                  <span className="truncate">
                    请选择联系人赠送「{pendingGiftItem.icon} {pendingGiftItem.itemName}」
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingGiftItem(null)}
                    className="text-[10px] underline shrink-0 cursor-pointer"
                    style={{ color: phoneAccent }}
                  >
                    取消
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                {contactThreads.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveThreadId(t.id);
                      if (pendingGiftItem) setChatTool('gift');
                    }}
                    className="nocturne-phone-card w-full text-left px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 transition-all hover:opacity-92 active:scale-[0.99] touch-manipulation cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: pendingGiftItem ? phoneAccent : 'var(--border-brass)',
                    }}
                  >
                    {t.isGroup ? (
                      <span
                        className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                        style={{
                          borderColor: phoneAccent,
                          backgroundColor: 'var(--brass-glow)',
                          color: phoneAccent,
                        }}
                      >
                        <Users size={18} />
                      </span>
                    ) : t.avatarUrl ? (
                      <img
                        src={t.avatarUrl}
                        alt={t.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-xl object-cover object-top border shrink-0"
                        style={{ borderColor: 'var(--border-brass)' }}
                      />
                    ) : (
                      <span
                        className="w-10 h-10 rounded-xl border flex items-center justify-center font-display text-sm shrink-0"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--brass)',
                        }}
                      >
                        {t.name.slice(0, 1)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
                          {t.name}
                        </p>
                        {t.lastTime && (
                          <span className="text-[9px] font-mono-code shrink-0" style={{ color: 'var(--fg-muted)' }}>
                            {formatTimeShort(t.lastTime)}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] truncate mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                        {t.lastText}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* ====== TAB 1: 具体单聊 / 群聊窗口 ====== */}
          {overlayTool === 'none' && dockTab === 'contacts' && activeThread && (
            <>
              {showOfflineContext && recentOfflineMsgs.length > 0 && (
                <div
                  className="rounded-xl border p-2.5 flex flex-col gap-1 text-[10px]"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-brass)',
                  }}
                >
                  <p className="font-medium" style={{ color: 'var(--brass)' }}>
                    线下主线近期片段（{activeBranch.name}）
                  </p>
                  {recentOfflineMsgs.map((rm) => (
                    <p key={rm.id} className="leading-snug line-clamp-2" style={{ color: 'var(--fg-muted)' }}>
                      <span style={{ color: 'var(--fg-secondary)' }}>
                        {rm.role === 'user' ? userName : character.name}：
                      </span>
                      {rm.text}
                    </p>
                  ))}
                </div>
              )}

              {threadMessages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-6 gap-2">
                  <MessageCircle size={26} style={{ color: 'var(--brass)', opacity: 0.7 }} />
                  <p className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                    开始与 {activeThread.name} 线上聊天
                  </p>
                  <p className="text-[10px] leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                    消息与主聊天室实时共享同一时间线；可发表情包、送礼、转账。
                  </p>
                </div>
              ) : (
                threadMessages.map((pm) => {
                  const isUser = pm.role === 'user';
                  return (
                    <div
                      key={pm.id}
                      className={`flex items-end gap-1.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      {isUser ? (
                        userAvatarUrl ? (
                          <img
                            src={userAvatarUrl}
                            alt={userName}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover border shrink-0"
                            style={{ borderColor: 'var(--border-brass)' }}
                          />
                        ) : (
                          <span
                            className="w-6 h-6 rounded-full border flex items-center justify-center text-[10px] shrink-0"
                            style={{
                              borderColor: 'var(--border-brass)',
                              backgroundColor: 'var(--bg-elevated)',
                              color: 'var(--brass)',
                            }}
                          >
                            {userName.slice(0, 1)}
                          </span>
                        )
                      ) : activeThread.avatarUrl ? (
                        <img
                          src={activeThread.avatarUrl}
                          alt={activeThread.name}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-full object-cover object-top border shrink-0"
                          style={{ borderColor: 'var(--border-brass)' }}
                        />
                      ) : (
                        <span
                          className="w-6 h-6 rounded-full border flex items-center justify-center text-[10px] shrink-0"
                          style={{
                            borderColor: 'var(--border-brass)',
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--brass)',
                          }}
                        >
                          {activeThread.name.slice(0, 1)}
                        </span>
                      )}

                      <div className={`max-w-[78%] flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                        {pm.phoneAction ? (
                          renderPhoneActionCard(pm.phoneAction, isUser)
                        ) : (
                          <div
                            className={`${
                              isUser ? 'nocturne-phone-bubble-user' : 'nocturne-phone-bubble-ai'
                            } px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words border`}
                            style={
                              isUser
                                ? {
                                    borderRadius: `${bubbleRadius}px`,
                                    borderBottomRightRadius: '6px',
                                    backgroundColor: phoneAccent,
                                    color: 'var(--accent-fg)',
                                    borderColor: 'transparent',
                                  }
                                : {
                                    borderRadius: `${bubbleRadius}px`,
                                    borderBottomLeftRadius: '6px',
                                    backgroundColor: 'var(--bg-elevated)',
                                    color: 'var(--fg-primary)',
                                    borderColor: 'var(--border-brass)',
                                  }
                            }
                          >
                            {pm.text}
                          </div>
                        )}
                        <span className="text-[9px] mt-0.5 px-1 font-mono-code" style={{ color: 'var(--fg-muted)' }}>
                          {formatTimeShort(pm.timestamp)}
                          {pm.origin === 'offline-cue' ? ' · 同步自线下' : ''}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}

              {streaming && (
                <p className="text-[11px] px-2 italic" style={{ color: 'var(--fg-muted)' }}>
                  对方正在输入…
                </p>
              )}
              <div ref={endRef} />
            </>
          )}

          {/* ====== TAB 2: 圈子（朋友圈） ====== */}
          {overlayTool === 'none' && dockTab === 'moments' && (
            <div className="flex flex-col gap-3">
              {/* 发布框 */}
              <div
                className="rounded-2xl border p-3 flex flex-col gap-2"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-brass)',
                }}
              >
                <textarea
                  rows={2}
                  value={momentDraft}
                  onChange={(e) => setMomentDraft(e.target.value)}
                  placeholder="发一条朋友圈，分享此刻的心情或剧情…"
                  className="w-full rounded-xl border px-2.5 py-1.5 text-xs outline-none resize-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={momentImgDraft}
                    onChange={(e) => setMomentImgDraft(e.target.value)}
                    placeholder="配图链接（可选）"
                    className="flex-1 min-w-0 rounded-lg border px-2 py-1 text-[10px] outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handlePublishUserMoment}
                    disabled={!momentDraft.trim()}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer disabled:opacity-45 shrink-0"
                    style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                  >
                    发布
                  </button>
                </div>
                <button
                  type="button"
                  disabled={momentBusy}
                  onClick={() => void handleAiNewMoment()}
                  className="w-full py-1.5 rounded-lg border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  style={{
                    borderColor: 'var(--border-brass)',
                    color: 'var(--brass)',
                  }}
                >
                  <Sparkles size={11} />
                  <span>{momentBusy ? '生成中…' : '让 TA / 圈子好友发一条'}</span>
                </button>
              </div>

              {moments.length === 0 ? (
                <p className="text-center text-xs py-6" style={{ color: 'var(--fg-muted)' }}>
                  圈子还很安静，先发一条动态或让 TA 更新一条吧。
                </p>
              ) : (
                moments.map((post) => {
                  const userLiked = post.likes.includes(userName);
                  return (
                    <div
                      key={post.id}
                      className="rounded-2xl border p-3 flex flex-col gap-2"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-brass)',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        {post.authorAvatar ? (
                          <img
                            src={post.authorAvatar}
                            alt={post.authorName}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-lg object-cover border shrink-0"
                            style={{ borderColor: 'var(--border-brass)' }}
                          />
                        ) : (
                          <span
                            className="w-7 h-7 rounded-lg border flex items-center justify-center text-xs font-display shrink-0"
                            style={{
                              borderColor: 'var(--border-brass)',
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--brass)',
                            }}
                          >
                            {post.authorName.slice(0, 1)}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
                            {post.authorName}
                          </p>
                          <p className="text-[9px] font-mono-code" style={{ color: 'var(--fg-muted)' }}>
                            {formatTimeShort(post.timestamp)}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--fg-primary)' }}>
                        {post.content}
                      </p>

                      {post.imageUrl && (
                        <img
                          src={post.imageUrl}
                          alt="动态配图"
                          referrerPolicy="no-referrer"
                          onClick={() => setPreviewUrl(post.imageUrl!)}
                          className="w-full max-h-44 object-cover rounded-xl border cursor-pointer"
                          style={{ borderColor: 'var(--border-brass)' }}
                        />
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleLike(post.id)}
                            className="inline-flex items-center gap-1 cursor-pointer"
                            style={{ color: userLiked ? 'var(--accent)' : 'var(--fg-muted)' }}
                          >
                            <Heart size={12} fill={userLiked ? 'currentColor' : 'none'} />
                            <span>{userLiked ? '已赞' : '点赞'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCommentTargetId(commentTargetId === post.id ? null : post.id)
                            }
                            className="inline-flex items-center gap-1 cursor-pointer"
                            style={{ color: 'var(--fg-muted)' }}
                          >
                            <MessageCircle size={12} />
                            <span>评论</span>
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={reactingPostId === post.id}
                          onClick={() => void handleAiReactMoment(post)}
                          className="inline-flex items-center gap-1 text-[10px] underline cursor-pointer disabled:opacity-50"
                          style={{ color: 'var(--brass)' }}
                        >
                          <Sparkles size={10} />
                          <span>{reactingPostId === post.id ? '互动中…' : '好友互动'}</span>
                        </button>
                      </div>

                      {(post.likes.length > 0 || post.comments.length > 0) && (
                        <div
                          className="rounded-xl p-2 flex flex-col gap-1 text-[10px]"
                          style={{ backgroundColor: 'var(--bg-surface)' }}
                        >
                          {post.likes.length > 0 && (
                            <p style={{ color: 'var(--brass)' }}>
                              ♥ {post.likes.join('、')}
                            </p>
                          )}
                          {post.comments.map((c) => (
                            <p key={c.id} className="leading-snug" style={{ color: 'var(--fg-secondary)' }}>
                              <span className="font-semibold" style={{ color: 'var(--fg-primary)' }}>
                                {c.authorName}：
                              </span>
                              {c.content}
                            </p>
                          ))}
                        </div>
                      )}

                      {commentTargetId === post.id && (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={commentDraft}
                            onChange={(e) => setCommentDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddComment(post.id);
                              }
                            }}
                            placeholder="写下评论…"
                            className="flex-1 min-w-0 rounded-lg border px-2 py-1 text-[11px] outline-none"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-brass)',
                              color: 'var(--fg-primary)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleAddComment(post.id)}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-medium cursor-pointer"
                            style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                          >
                            发送
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ====== TAB 3: 购物（淘宝 / 美团风格商城） ====== */}
          {overlayTool === 'none' && dockTab === 'shop' && (
            <div className="flex flex-col gap-2.5">
              {/* 钱包栏与切换 */}
              <div
                className="rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-brass)',
                }}
              >
                <div>
                  <p className="text-[10px]" style={{ color: 'var(--fg-muted)' }}>
                    小手机钱包余额
                  </p>
                  <p className="text-base font-semibold font-mono-code" style={{ color: 'var(--brass)' }}>
                    ¥ {balance}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onPatchBranch({
                        phoneBalance: balance + 500,
                        phoneTransactions: [
                          {
                            id: generateId('tx'),
                            type: 'topup' as const,
                            title: '快速充值 ¥500',
                            amount: 500,
                            timestamp: new Date().toISOString(),
                          },
                          ...transactions,
                        ].slice(0, 80),
                      });
                      flashNotice('已充值 ¥500 并记入钱包账单。');
                    }}
                    className="px-2 py-1 rounded-lg border text-[10px] cursor-pointer"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                  >
                    +¥500
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInventory((v) => !v)}
                    className="px-2 py-1 rounded-lg text-[10px] font-medium cursor-pointer"
                    style={{
                      backgroundColor: showInventory ? phoneAccent : 'var(--brass-glow)',
                      color: showInventory ? 'var(--accent-fg)' : 'var(--brass)',
                    }}
                  >
                    礼盒 ({ungiftedInventory.length})
                  </button>
                </div>
              </div>

              {showInventory ? (
                <div className="flex flex-col gap-2">
                  {ungiftedInventory.length === 0 ? (
                    <p className="text-center text-xs py-6" style={{ color: 'var(--fg-muted)' }}>
                      礼盒是空的，去商城挑选一样心意礼物吧。
                    </p>
                  ) : (
                    ungiftedInventory.map((g) => (
                      <div
                        key={g.id}
                        className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-brass)',
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xl shrink-0">{g.icon}</span>
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate" style={{ color: 'var(--fg-primary)' }}>
                              {g.itemName}
                            </p>
                            <p className="text-[10px] font-mono-code" style={{ color: 'var(--fg-muted)' }}>
                              ¥{g.price} · {g.category}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingGiftItem(g);
                            setDockTab('contacts');
                            setActiveThreadId(null);
                            setShowInventory(false);
                          }}
                          className="px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer shrink-0"
                          style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                        >
                          去送礼
                        </button>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {SHOP_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setShopCat(cat)}
                          className="px-2 py-0.5 rounded-full border text-[10px] whitespace-nowrap shrink-0 cursor-pointer"
                          style={{
                            borderColor: shopCat === cat ? phoneAccent : 'var(--border-brass)',
                            backgroundColor: shopCat === cat ? 'var(--brass-glow)' : 'transparent',
                            color: shopCat === cat ? phoneAccent : 'var(--fg-muted)',
                          }}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddGood((v) => !v)}
                      className="p-1 rounded-lg border shrink-0 cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                      title="上架自定义商品"
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  {showAddGood && (
                    <div
                      className="rounded-xl border p-2.5 flex flex-col gap-2 text-[11px]"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: phoneAccent }}
                    >
                      <div className="grid grid-cols-4 gap-1.5">
                        <input
                          type="text"
                          value={newGoodIcon}
                          onChange={(e) => setNewGoodIcon(e.target.value)}
                          placeholder="图标"
                          className="col-span-1 px-2 py-1 rounded border text-center outline-none"
                          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                        />
                        <input
                          type="text"
                          value={newGoodName}
                          onChange={(e) => setNewGoodName(e.target.value)}
                          placeholder="商品名（想买什么都能填）"
                          className="col-span-3 px-2 py-1 rounded border outline-none"
                          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="number"
                          value={newGoodPrice}
                          onChange={(e) => setNewGoodPrice(e.target.value)}
                          placeholder="价格"
                          className="px-2 py-1 rounded border outline-none"
                          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                        />
                        <select
                          value={newGoodCat}
                          onChange={(e) => setNewGoodCat(e.target.value as PhoneShopCategory)}
                          className="px-2 py-1 rounded border outline-none"
                          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                        >
                          {SHOP_CATEGORIES.filter((c) => c !== '全部').map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="text"
                        value={newGoodDesc}
                        onChange={(e) => setNewGoodDesc(e.target.value)}
                        placeholder="商品描述（可选）"
                        className="px-2 py-1 rounded border outline-none"
                        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowAddGood(false)}
                          className="px-2 py-1 rounded border text-[10px] cursor-pointer"
                          style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={handleAddCustomGood}
                          className="px-2.5 py-1 rounded text-[10px] font-medium cursor-pointer"
                          style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                        >
                          上架
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {filteredGoods.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border p-2.5 flex flex-col justify-between gap-2"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-brass)',
                        }}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-xl leading-none">{item.icon}</span>
                            <span className="text-[10px] font-mono-code font-semibold" style={{ color: 'var(--brass)' }}>
                              ¥{item.price}
                            </span>
                          </div>
                          <p className="text-[11px] font-medium mt-1.5 leading-snug" style={{ color: 'var(--fg-primary)' }}>
                            {item.name}
                          </p>
                          <p className="text-[10px] mt-0.5 line-clamp-2 leading-tight" style={{ color: 'var(--fg-muted)' }}>
                            {item.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleBuyItem(item)}
                          className="w-full py-1 rounded-lg text-[10px] font-medium cursor-pointer"
                          style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                        >
                          购买放入礼盒
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ====== TAB 4: 应用中心（含识别报告 & 扩展子应用） ====== */}
          {overlayTool === 'none' && dockTab === 'apps' && (
            <PhoneAppsHub
              phoneAccent={phoneAccent}
              balance={balance}
              forumCount={forumPosts.length}
              schedulePendingCount={schedules.filter((s) => !s.done).length}
              memoCount={memoNotes.length}
              photoCount={phonePhotos.length}
              theaterCount={theaters.length}
              report={character.phoneDetection}
              onOpenApp={(target: PhoneSubAppTarget) => setOverlayTool(target)}
            />
          )}

          {/* ====== 陪伴（小剧场） ====== */}
          {overlayTool === 'companion' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                  点击小剧场即可与 {character.name} 开启陪伴互动
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddTheater((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] cursor-pointer shrink-0"
                  style={{ borderColor: phoneAccent, color: 'var(--brass)' }}
                >
                  <Plus size={11} />
                  <span>新增剧场</span>
                </button>
              </div>

              {showAddTheater && (
                <div
                  className="rounded-xl border p-2.5 flex flex-col gap-2"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: phoneAccent }}
                >
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      value={newTheaterTitle}
                      onChange={(e) => setNewTheaterTitle(e.target.value)}
                      placeholder="小剧场标题"
                      className="col-span-2 px-2 py-1 rounded border text-xs outline-none"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                    />
                    <select
                      value={newTheaterCat}
                      onChange={(e) => setNewTheaterCat(e.target.value as PhoneTheaterCategory)}
                      className="px-1.5 py-1 rounded border text-[11px] outline-none"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                    >
                      {(['日常', '甜蜜', '互动', '深夜', '自定义'] as PhoneTheaterCategory[]).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    value={newTheaterPrompt}
                    onChange={(e) => setNewTheaterPrompt(e.target.value)}
                    placeholder="填写小剧场开场设定与想触发的陪伴氛围…"
                    className="w-full px-2 py-1.5 rounded border text-xs outline-none resize-none"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAddTheater(false)}
                      className="px-2 py-1 rounded border text-[10px] cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={handleAddTheater}
                      className="px-2.5 py-1 rounded text-[10px] font-medium cursor-pointer"
                      style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                    >
                      保存剧场
                    </button>
                  </div>
                </div>
              )}

              {theaters.map((scene) => (
                <div
                  key={scene.id}
                  className="rounded-2xl border p-3 flex flex-col gap-2"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-brass)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold" style={{ color: 'var(--fg-primary)' }}>
                        {scene.title}
                      </p>
                      <span
                        className="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] border"
                        style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                      >
                        {scene.category}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTheater(scene.id)}
                      className="p-1 cursor-pointer"
                      style={{ color: 'var(--fg-muted)' }}
                      title="移除此剧场"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: 'var(--fg-muted)' }}>
                    {scene.prompt}
                  </p>
                  <button
                    type="button"
                    disabled={streaming}
                    onClick={() => {
                      void onSendTheaterPrompt(scene);
                      flashNotice(`已开启小剧场「${scene.title}」，已在主对话同步演绎。`);
                    }}
                    className="w-full py-1.5 rounded-xl text-[11px] font-medium cursor-pointer disabled:opacity-45"
                    style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                  >
                    立即开启此小剧场
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* ====== TAB 5: 小手机基础美化 ====== */}
          {overlayTool === 'none' && dockTab === 'theme' && (
            <div className="flex flex-col gap-3 text-xs">
              <div
                className="rounded-2xl border p-3 flex flex-col gap-2.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-brass)' }}
              >
                <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-secondary)' }}>
                  <span>手机顶部标题</span>
                  <input
                    type="text"
                    maxLength={16}
                    value={phoneTheme.title}
                    onChange={(e) => onUpdatePhoneTheme({ ...phoneTheme, title: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                  />
                </label>

                <div>
                  <span className="block text-[11px] mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                    壁纸风格
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'auto', label: '跟随主题' },
                        { id: 'midnight', label: '星夜蓝紫' },
                        { id: 'sakura', label: '樱雪雾粉' },
                        { id: 'jade', label: '青玉竹影' },
                        { id: 'linen', label: '暖笺米白' },
                        { id: 'custom', label: '自定义图' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdatePhoneTheme({ ...phoneTheme, bgStyle: opt.id })}
                        className="py-1.5 rounded-lg border text-[10px] cursor-pointer"
                        style={{
                          borderColor: phoneTheme.bgStyle === opt.id ? phoneAccent : 'var(--border-brass)',
                          backgroundColor: phoneTheme.bgStyle === opt.id ? 'var(--brass-glow)' : 'transparent',
                          color: phoneTheme.bgStyle === opt.id ? phoneAccent : 'var(--fg-secondary)',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {phoneTheme.bgStyle === 'custom' && (
                  <div className="flex flex-col gap-2">
                    <input
                      type="text"
                      value={phoneTheme.wallpaperUrl}
                      onChange={(e) => onUpdatePhoneTheme({ ...phoneTheme, wallpaperUrl: e.target.value })}
                      placeholder="粘贴壁纸图片链接 https://..."
                      className="px-2.5 py-2 sm:py-1.5 rounded-lg border text-sm sm:text-[11px] outline-none"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                    />
                    <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-secondary)' }}>
                      <span>壁纸虚化：{phoneTheme.blurPx ?? 0}px</span>
                      <input
                        type="range"
                        min={0}
                        max={16}
                        value={phoneTheme.blurPx ?? 0}
                        onChange={(e) =>
                          onUpdatePhoneTheme({ ...phoneTheme, blurPx: Number(e.target.value) })
                        }
                        className="accent-[var(--accent)]"
                      />
                    </label>
                  </div>
                )}

                <div>
                  <span className="block text-[11px] mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                    强调色
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {ACCENT_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => onUpdatePhoneTheme({ ...phoneTheme, accentColor: c })}
                        className="w-6 h-6 rounded-full border-2 cursor-pointer"
                        style={{
                          backgroundColor: c,
                          borderColor: phoneTheme.accentColor === c ? '#fff' : 'transparent',
                        }}
                        title={c}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => onUpdatePhoneTheme({ ...phoneTheme, accentColor: '' })}
                      className="text-[10px] underline cursor-pointer"
                      style={{ color: 'var(--fg-muted)' }}
                    >
                      默认
                    </button>
                  </div>
                </div>

                <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-secondary)' }}>
                  <span>气泡圆角：{phoneTheme.bubbleRadius}px</span>
                  <input
                    type="range"
                    min={6}
                    max={24}
                    value={phoneTheme.bubbleRadius}
                    onChange={(e) =>
                      onUpdatePhoneTheme({ ...phoneTheme, bubbleRadius: Number(e.target.value) })
                    }
                    className="accent-[var(--accent)]"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-secondary)' }}>
                  <span>机身透明度：{Math.round((phoneTheme.opacity ?? 0.96) * 100)}%</span>
                  <input
                    type="range"
                    min={78}
                    max={100}
                    value={Math.round((phoneTheme.opacity ?? 0.96) * 100)}
                    onChange={(e) =>
                      onUpdatePhoneTheme({ ...phoneTheme, opacity: Number(e.target.value) / 100 })
                    }
                    className="accent-[var(--accent)]"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--fg-secondary)' }}>
                  <span>字号缩放：{Math.round((phoneTheme.fontScale ?? 1) * 100)}%</span>
                  <input
                    type="range"
                    min={85}
                    max={120}
                    value={Math.round((phoneTheme.fontScale ?? 1) * 100)}
                    onChange={(e) =>
                      onUpdatePhoneTheme({ ...phoneTheme, fontScale: Number(e.target.value) / 100 })
                    }
                    className="accent-[var(--accent)]"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => onUpdatePhoneTheme(DEFAULT_PHONE_THEME)}
                  className="w-full py-1.5 rounded-lg border text-[11px] cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
                >
                  恢复默认美化
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 聊天子工具展开区（表情包 / 送礼 / 转账） */}
        {overlayTool === 'none' && dockTab === 'contacts' && activeThread && chatTool !== 'none' && (
          <div
            className="relative z-10 px-3 py-2.5 border-t shrink-0 max-h-48 overflow-y-auto"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-brass)' }}
          >
            {chatTool === 'sticker' && (
              <div className="grid grid-cols-4 gap-2">
                {PHONE_STICKERS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={streaming}
                    onClick={() => void handleSendSticker(s.emoji, s.label)}
                    className="p-2 rounded-xl border flex flex-col items-center gap-0.5 cursor-pointer hover:opacity-85 disabled:opacity-45"
                    style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    <span className="text-xl leading-none">{s.emoji}</span>
                    <span className="text-[9px]" style={{ color: 'var(--fg-muted)' }}>
                      {s.label}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {chatTool === 'gift' && (
              <div className="flex flex-col gap-2">
                <input
                  type="text"
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder="写一句送礼小留言（可选）"
                  className="w-full rounded-lg border px-2.5 py-1 text-[11px] outline-none"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                />
                {ungiftedInventory.length === 0 ? (
                  <div className="text-center py-2 flex flex-col items-center gap-1.5">
                    <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                      礼盒暂无礼物，先去商城挑选吧。
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setChatTool('none');
                        setDockTab('shop');
                      }}
                      className="px-3 py-1 rounded-full text-[10px] font-medium cursor-pointer"
                      style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                    >
                      前往购物商城
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {ungiftedInventory.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        disabled={streaming}
                        onClick={() => void handleSendGift(g)}
                        className="p-2 rounded-xl border flex items-center gap-2 text-left cursor-pointer disabled:opacity-45"
                        style={{
                          borderColor:
                            pendingGiftItem?.id === g.id ? phoneAccent : 'var(--border-brass)',
                          backgroundColor: 'var(--bg-surface)',
                        }}
                      >
                        <span className="text-lg shrink-0">{g.icon}</span>
                        <span className="text-[11px] truncate" style={{ color: 'var(--fg-primary)' }}>
                          {g.itemName}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {chatTool === 'transfer' && (
              <div className="flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--fg-muted)' }}>
                  <span>当前钱包余额：¥ {balance}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setChatTool('none');
                      setDockTab('shop');
                    }}
                    className="underline cursor-pointer"
                    style={{ color: phoneAccent }}
                  >
                    去充值
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    placeholder="金额"
                    className="w-24 rounded-lg border px-2 py-1.5 text-xs font-mono-code outline-none"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                  />
                  <input
                    type="text"
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    placeholder="转账备注（如：奶茶钱）"
                    className="flex-1 min-w-0 rounded-lg border px-2 py-1.5 text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}
                  />
                  <button
                    type="button"
                    disabled={streaming}
                    onClick={() => void handleSendTransfer()}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer shrink-0 disabled:opacity-45"
                    style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
                  >
                    转出
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 单聊/群聊输入栏（含表情包 / 送礼 / 转账按钮） */}
        {overlayTool === 'none' && dockTab === 'contacts' && activeThread && (
          <div
            className="relative z-10 px-2 py-2 border-t flex items-center gap-1 shrink-0 backdrop-blur-md"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-brass)' }}
          >
            <button
              type="button"
              onClick={() => setChatTool(chatTool === 'sticker' ? 'none' : 'sticker')}
              title="发表情包"
              aria-label="发表情包"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl cursor-pointer shrink-0 active:scale-95 touch-manipulation transition-transform"
              style={{ color: chatTool === 'sticker' ? phoneAccent : 'var(--fg-secondary)' }}
            >
              <Smile size={17} />
            </button>
            <button
              type="button"
              onClick={() => setChatTool(chatTool === 'gift' ? 'none' : 'gift')}
              title="送礼"
              aria-label="送礼"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl cursor-pointer shrink-0 active:scale-95 touch-manipulation transition-transform"
              style={{ color: chatTool === 'gift' ? phoneAccent : 'var(--fg-secondary)' }}
            >
              <Gift size={17} />
            </button>
            <button
              type="button"
              onClick={() => setChatTool(chatTool === 'transfer' ? 'none' : 'transfer')}
              title="转账"
              aria-label="转账"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl cursor-pointer shrink-0 active:scale-95 touch-manipulation transition-transform"
              style={{ color: chatTool === 'transfer' ? phoneAccent : 'var(--fg-secondary)' }}
            >
              <ArrowRightLeft size={16} />
            </button>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendText();
                }
              }}
              placeholder={`发消息给 ${activeThread.name}…`}
              className="flex-1 min-w-0 rounded-full border px-3 py-1.5 text-base sm:text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
            <button
              type="button"
              disabled={!draft.trim() || streaming}
              onClick={() => void handleSendText()}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full cursor-pointer disabled:opacity-40 shrink-0 active:scale-95 touch-manipulation transition-transform"
              style={{ backgroundColor: phoneAccent, color: 'var(--accent-fg)' }}
              aria-label="发送线上消息"
            >
              <Send size={14} />
            </button>
          </div>
        )}

        {/* 底部 5 键手机 Dock */}
        <div
          className="nocturne-phone-dock relative z-10 px-1.5 py-1.5 sm:py-2 border-t grid grid-cols-5 gap-1 shrink-0 backdrop-blur-md"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-brass)' }}
        >
          {(
            [
              { id: 'contacts', label: '通讯', icon: <MessageCircle size={16} /> },
              { id: 'moments', label: '圈子', icon: <Heart size={16} /> },
              { id: 'shop', label: '购物', icon: <ShoppingBag size={16} /> },
              { id: 'apps', label: '应用', icon: <Grid2x2 size={16} /> },
              { id: 'theme', label: '美化', icon: <Palette size={16} /> },
            ] as const
          ).map((item) => {
            const active = overlayTool === 'none' && dockTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setOverlayTool('none');
                  setDockTab(item.id);
                  setChatTool('none');
                }}
                className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] py-1 rounded-xl cursor-pointer transition-all active:scale-95 touch-manipulation"
                style={{
                  color: active ? phoneAccent : 'var(--fg-muted)',
                  backgroundColor: active ? 'var(--brass-glow)' : 'transparent',
                }}
              >
                {item.icon}
                <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Home 指示条（适配底部安全区） */}
        <div
          className="relative z-10 pt-1 pb-[max(8px,env(safe-area-inset-bottom))] flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <span className="w-24 h-1 rounded-full opacity-40" style={{ backgroundColor: 'var(--fg-muted)' }} />
        </div>
      </div>

      {/* 图片预览 */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 pointer-events-auto"
          style={{ backgroundColor: 'rgba(6,4,8,0.86)' }}
          onClick={() => setPreviewUrl(null)}
        >
          <img
            src={previewUrl}
            alt="预览"
            className="max-w-full max-h-[82dvh] rounded-2xl border shadow-2xl object-contain"
            style={{ borderColor: 'var(--border-brass)' }}
          />
        </div>
      )}
    </div>
  );
}
