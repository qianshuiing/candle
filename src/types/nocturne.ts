export type AppRoute = 'splash' | 'library' | 'chat' | 'create' | 'worldbook' | 'settings' | 'profile';

export type SettingsTab =
  | 'hub'
  | 'model'
  | 'context'
  | 'masks'
  | 'presets'
  | 'regex'
  | 'database'
  | 'styles'
  | 'imagebed';

export type ThemeMode = 'dark' | 'light';

export type MoodTag = '倾诉' | '治愈' | '悬疑' | '浪漫' | '轻松' | '沉浸';

export interface UserProfile {
  signed: boolean;
  signatureName: string;
  signatureDataUrl: string;
  avatarUrl?: string;
  signedAt: string;
  activeMaskId: string;
  activePresetId: string;
  leiDismissed?: boolean;
}

export interface RegexGroup {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  updatedAt: string;
}

export interface RegexRule {
  id: string;
  groupId?: string;
  name: string;
  pattern: string;
  flags: string;
  replacement: string;
  scope: 'display' | 'prompt';
  enabled: boolean;
  description?: string;
  trimStrings?: string[];
}

export interface CastMember {
  id: string;
  name: string;
  roleTitle?: string;
  avatarUrl?: string;
  persona: string;
  relationship?: string;
}

export interface PhoneGroup {
  id: string;
  name: string;
  memberIds: string[];
  description?: string;
}

export interface EmbeddedPhonePluginRecord {
  id: string;
  title: string;
  html: string;
  source: 'extension' | 'tavern-helper';
  kind?: 'html' | 'script';
  scriptKey?: string;
  sizeBytes?: number;
  buttonNames?: string[];
}

export interface CharacterCard {
  id: string;
  name: string;
  subtitle: string;
  avatarUrl: string;
  avatarPopout3d?: boolean;
  description: string;
  persona: string;
  emotionStrategy: string;
  openingMessage: string;
  globalBeautify?: string;
  openingGreetings?: string[];
  outputProtocol: string;
  tags: string[];
  boundWorldbookIds: string[];
  boundWorldbookBookIds?: string[];
  disabledWorldbookEntryIds?: string[];
  castMembers?: CastMember[];
  phoneGroups?: PhoneGroup[];
  phoneDetection?: PhoneDetectionReport;
  embeddedPhonePlugins?: EmbeddedPhonePluginRecord[];
  regexRules: RegexRule[];
  memoryNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PhoneDetectedRegexTrigger {
  ruleName: string;
  pattern: string;
  scope: 'display' | 'prompt';
  category: '聊天/短信' | '朋友圈/动态' | '论坛/微博' | '状态/小手机' | '样式/美化';
  enabled: boolean;
}

export type PhoneAppModuleId =
  | 'contacts'
  | 'moments'
  | 'shop'
  | 'wallet'
  | 'forum'
  | 'schedule'
  | 'memo'
  | 'companion'
  | 'theme';

export interface PhoneMappedApp {
  id: PhoneAppModuleId;
  label: string;
  matchedKeywords: string[];
  description: string;
  isNewBuiltin?: boolean;
}

export interface PhoneDetectionReport {
  mode: 'none' | 'display' | 'interactive' | 'hybrid';
  hasDisplayPhone: boolean;
  hasInteractivePhone: boolean;
  displayTriggers: PhoneDetectedRegexTrigger[];
  detectedTagFormats: string[];
  mappedApps: PhoneMappedApp[];
  extraUnrecognizedApps: string[];
  summary: string;
  detectedAt: string;
}

export interface GeneratedChatImage {
  id: string;
  url: string;
  prompt: string;
  negativePrompt?: string;
  presetName?: string;
  createdAt: string;
}

export interface PhoneAction {
  type: 'gift' | 'transfer' | 'sticker';
  title: string;
  detail?: string;
  amount?: number;
  emoji?: string;
}

export interface PhoneMomentComment {
  id: string;
  authorName: string;
  authorRole: 'user' | 'char' | 'friend';
  content: string;
  timestamp: string;
}

export interface PhoneMomentPost {
  id: string;
  authorName: string;
  authorAvatar?: string;
  authorRole: 'user' | 'char' | 'friend';
  content: string;
  imageUrl?: string;
  likes: string[];
  comments: PhoneMomentComment[];
  timestamp: string;
}

export type PhoneShopCategory = '美食' | '饮品' | '鲜花' | '礼物' | '日常' | '特别';

export interface PhoneShopItem {
  id: string;
  name: string;
  category: PhoneShopCategory;
  price: number;
  description: string;
  icon: string;
  isCustom?: boolean;
}

export interface PhoneOwnedGift {
  id: string;
  itemName: string;
  category: PhoneShopCategory;
  price: number;
  icon: string;
  note?: string;
  purchasedAt: string;
  giftedTo?: string;
}

export type PhoneTheaterCategory = '日常' | '甜蜜' | '互动' | '深夜' | '自定义';

export interface PhoneTheaterScene {
  id: string;
  title: string;
  prompt: string;
  category: PhoneTheaterCategory;
  createdAt: string;
}

export interface PhoneThemeConfig {
  title: string;
  bgStyle: 'auto' | 'midnight' | 'sakura' | 'jade' | 'linen' | 'custom';
  wallpaperUrl: string;
  accentColor: string;
  bubbleRadius: number;
  opacity: number;
  blurPx: number;
  fontScale: number;
}

export interface PhoneTransaction {
  id: string;
  type: 'topup' | 'purchase' | 'transfer' | 'income' | 'expense';
  title: string;
  amount: number;
  note?: string;
  counterparty?: string;
  timestamp: string;
}

export interface PhoneForumComment {
  id: string;
  authorName: string;
  content: string;
  timestamp: string;
}

export interface PhoneForumPost {
  id: string;
  board: string;
  title: string;
  content: string;
  authorName: string;
  authorRole: 'user' | 'char' | 'npc';
  likes: number;
  likedByUser?: boolean;
  comments: PhoneForumComment[];
  timestamp: string;
}

export interface PhoneScheduleItem {
  id: string;
  title: string;
  dateText: string;
  timeText: string;
  location?: string;
  note?: string;
  done: boolean;
  createdAt: string;
}

export interface PhoneMemoItem {
  id: string;
  title: string;
  content: string;
  pinned?: boolean;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  channel?: 'offline' | 'online';
  phoneThreadId?: string;
  phoneThreadName?: string;
  phoneAction?: PhoneAction;
  aiPromptOverride?: string;
  thoughtContent?: string;
  thinkingDurationMs?: number;
  modelLabel?: string;
  mood?: MoodTag;
  timestamp: string;
  alternatives?: string[];
  activeAlternativeIndex?: number;
  memorySnapshot?: string;
  longTermMemorySnapshot?: string;
  generatedImages?: GeneratedChatImage[];
}

export interface ChatBranch {
  id: string;
  name: string;
  messages: ChatMessage[];
  memoryNotes: string;
  longTermMemory?: string;
  maskId: string;
  presetId: string;
  phoneBalance?: number;
  phoneTransactions?: PhoneTransaction[];
  phoneMoments?: PhoneMomentPost[];
  phoneForumPosts?: PhoneForumPost[];
  phoneSchedules?: PhoneScheduleItem[];
  phoneMemoNotes?: PhoneMemoItem[];
  phoneInventory?: PhoneOwnedGift[];
  phoneCustomGoods?: PhoneShopItem[];
  phoneTheaters?: PhoneTheaterScene[];
  phoneOnlineSummary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSession {
  characterId: string;
  activeBranchId: string;
  branches: ChatBranch[];
  updatedAt: string;
}

export type WorldbookEntryStatus = 'fact' | 'rumor' | 'restricted';

export interface WorldbookBook {
  id: string;
  name: string;
  description: string;
  systemRule: string;
  enabled: boolean;
  updatedAt: string;
}

export interface WorldbookEntry {
  id: string;
  bookId?: string;
  title: string;
  category: string;
  keywords: string[];
  constant: boolean;
  priority: number;
  status?: WorldbookEntryStatus;
  unlocked?: boolean;
  scopeHint?: string;
  unlockCondition?: string;
  referencedIds?: string[];
  content: string;
  enabled: boolean;
  updatedAt: string;
}

export interface UserMask {
  id: string;
  name: string;
  callName: string;
  identity: string;
  preferences: string;
  boundaries: string;
}

export interface PresetEntry {
  id: string;
  name: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  enabled: boolean;
  order: number;
}

export interface ChatPreset {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  styleGuide: string;
  formatGuide: string;
  entries?: PresetEntry[];
}

export interface ImagePromptPreset {
  id: string;
  name: string;
  positive: string;
  negative: string;
  aspectRatio: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
}

export interface GalleryAlbum {
  id: string;
  name: string;
  createdAt: string;
}

export interface GalleryItem {
  id: string;
  albumId: string;
  url: string;
  prompt: string;
  negativePrompt?: string;
  presetName?: string;
  charId?: string;
  charName?: string;
  sourceMsgId?: string;
  createdAt: string;
}

export type ImageBedTag = '头像框' | '悬浮装饰' | '背景' | '输入框角饰' | '卡片贴纸' | '其他';

export interface ImageBedItem {
  id: string;
  title: string;
  url: string;
  tag: ImageBedTag;
  source: 'upload' | 'external';
  mimeType?: string;
  sizeBytes?: number;
  createdAt: string;
}

export interface AvatarFrameBinding {
  enabled: boolean;
  url: string;
  title: string;
  sourceType: 'upload' | 'external' | 'builtin';
  insetPercent: number;
  offsetYPercent: number;
  opacity: number;
  applyToUser: boolean;
  applyToChar: boolean;
  updatedAt: string;
}

export interface VoiceProfile {
  id: string;
  name: string;
  voiceId: string;
  styleHint: string;
  speed: number;
}

export type QuickCommandKind = 'direct' | 'explained';

export interface QuickCommand {
  id: string;
  label: string;
  kind: QuickCommandKind;
  trigger?: string;
  prompt: string;
  pinnedToBar: boolean;
  updatedAt: string;
}

export type SplashCardStyle = 'parchment' | 'velvet' | 'glass';
export type SplashPresetId = 'red-thread' | 'heart-bloom' | 'white-butterfly' | 'none';
export type ThemeStyle = 'gothic' | 'chinese' | 'cyber';

export interface GlobalCssScheme {
  id: string;
  name: string;
  css: string;
  source?: 'lei' | 'featured' | 'custom';
  summary?: string;
  previewImageUrl?: string;
  bgImageUrl?: string;
  overlayOpacity?: number;
  themeMode?: ThemeMode;
  updatedAt: string;
}

export interface GlobalStyleConfig {
  theme: ThemeMode;
  themeStyle?: ThemeStyle;
  fontSize: number;
  lineHeight: number;
  spacing: number;
  bubbleRadius: number;
  overlayOpacity: number;
  bgImageUrl: string;
  customCss: string;
  chatBgBlur?: number;
  chatBgBrightness?: number;
  splashBgImageUrl?: string;
  splashOverlayOpacity?: number;
  splashBgBlur?: number;
  splashBgBrightness?: number;
  splashCardStyle?: SplashCardStyle;
  splashCustomCss?: string;
  splashPreset?: SplashPresetId;
  globalCssSchemes?: GlobalCssScheme[];
  activeGlobalCssSchemeId?: string;
  phoneTheme?: PhoneThemeConfig;
  avatarFrameBinding?: AvatarFrameBinding;
}

export type ApiPurpose = 'chat' | 'image' | 'voice' | 'memory';

export interface ApiPurposeBinding {
  endpointId: string;
  modelId: string;
}

export type ApiEndpointFormat = 'auto' | 'openai' | 'anthropic' | 'gemini-native';
export type ApiConnectionMode = 'auto' | 'proxy' | 'direct';

export interface ApiEndpointProfile {
  id: string;
  name: string;
  providerType: 'builtin-gemini' | 'openai-compatible';
  apiFormat?: ApiEndpointFormat;
  connectionMode?: ApiConnectionMode;
  baseUrl: string;
  authToken: string;
  models: string[];
  favoriteModels: string[];
  purposes?: ApiPurpose[];
  antiBlankRetry?: boolean;
  enablePromptCache?: boolean;
  temperature?: number;
  maxTokens?: number;
  lastTestedAt?: string;
  lastTestOk?: boolean;
  lastTestMessage?: string;
}

export interface ActiveModelRef {
  endpointId: string;
  modelId: string;
}

export interface ContextLabConfig {
  maxHistoryTurns: number;
  tokenBudget: number;
  maxWorldbookEntries: number;
  dedupeWhitespace: boolean;
  includeGlobalMemory: boolean;
}

export interface ModelConfig {
  model: 'gemini-helium' | 'gemini-3.5-flash-lite';
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  streamEnabled: boolean;
  responseLengthHint: string;
  activeEndpointId: string;
  activeModelId: string;
  apiBindings?: Record<ApiPurpose, ApiPurposeBinding>;
}

export type MusicTrackSource = 'url' | 'upload';

export interface MusicTrack {
  id: string;
  title: string;
  artist?: string;
  source: MusicTrackSource;
  url?: string;
  coverUrl?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  createdAt: string;
}

export type MusicFloatPreset = 'glass' | 'vinyl' | 'pill' | 'parchment' | 'cyber';

export interface MusicFloatTheme {
  preset: MusicFloatPreset;
  accentColor: string;
  opacity: number;
  blurPx: number;
  radiusPx: number;
  scale: number;
  spinCover: boolean;
  showProgressBar: boolean;
  showTitle: boolean;
  customCss: string;
}

export interface MusicPlayerState {
  tracks: MusicTrack[];
  activeTrackId: string;
  volume: number;
  loopMode: 'all' | 'one' | 'off';
  floatEnabled: boolean;
  floatMinimized: boolean;
  floatPos: { x: number; y: number } | null;
  floatTheme: MusicFloatTheme;
}

export interface NocturneDatabase {
  version: number;
  profile: UserProfile;
  characters: CharacterCard[];
  sessions: Record<string, ChatSession>;
  worldbookBooks: WorldbookBook[];
  worldbook: WorldbookEntry[];
  masks: UserMask[];
  presets: ChatPreset[];
  regexGroups: RegexGroup[];
  regexRules: RegexRule[];
  styleConfig: GlobalStyleConfig;
  modelConfig: ModelConfig;
  apiEndpoints: ApiEndpointProfile[];
  contextConfig: ContextLabConfig;
  imagePresets: ImagePromptPreset[];
  activeImagePresetId: string;
  galleryAlbums: GalleryAlbum[];
  galleryItems: GalleryItem[];
  imageBedItems?: ImageBedItem[];
  voiceProfiles: VoiceProfile[];
  activeVoiceProfileId: string;
  readAloudFullText: boolean;
  quickCommands: QuickCommand[];
  musicPlayer?: MusicPlayerState;
}

export type ParsedSegment =
  | { type: 'text'; content: string }
  | { type: 'message'; content: string }
  | { type: 'scenario'; content: string }
  | { type: 'system'; content: string }
  | { type: 'phone'; tag: string; content: string }
  | { type: 'html'; content: string }
  | { type: 'svg'; content: string };
