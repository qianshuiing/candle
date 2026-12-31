import { createDefaultDatabase } from '../data/defaults';
import type { NocturneDatabase } from '../types/nocturne';
import { idbGetDatabase, idbSetDatabase } from './idb';
import { normalizeMusicPlayerState } from './musicStore';

const STORAGE_KEY = 'nocturne_atelier_db_v1';
const MIRROR_LIMIT_BYTES = 3.5 * 1024 * 1024;

export interface BrowserStorageEstimate {
  usageBytes: number;
  quotaBytes: number;
  persisted: boolean;
  supported: boolean;
}

export interface PayloadBreakdown {
  totalBytes: number;
  imageBytes: number;
  messagesBytes: number;
  otherBytes: number;
}

export function loadDatabase(): NocturneDatabase {
  const fallback = createDefaultDatabase();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<NocturneDatabase>;
    return mergeWithDefaults(parsed, fallback);
  } catch {
    return fallback;
  }
}

export async function loadDatabaseFromIndexedDB(): Promise<{
  db: NocturneDatabase;
  source: 'indexeddb' | 'migrated-local' | 'default';
}> {
  const fallback = createDefaultDatabase();
  const idbRaw = await idbGetDatabase<Partial<NocturneDatabase>>();
  if (idbRaw && typeof idbRaw === 'object') {
    return {
      db: mergeWithDefaults(idbRaw, fallback),
      source: 'indexeddb',
    };
  }
  try {
    const localRaw = window.localStorage.getItem(STORAGE_KEY);
    if (localRaw) {
      const parsed = JSON.parse(localRaw) as Partial<NocturneDatabase>;
      const migrated = mergeWithDefaults(parsed, fallback);
      await idbSetDatabase(migrated);
      return { db: migrated, source: 'migrated-local' };
    }
  } catch {
    // 忽略旧缓存损坏
  }
  return { db: fallback, source: 'default' };
}

export async function saveDatabaseToIndexedDB(db: NocturneDatabase): Promise<boolean> {
  const idbOk = await idbSetDatabase(db);
  // 若体积安全，额外维护一份 localStorage 轻量镜像以便首帧瞬时渲染
  try {
    const serialized = JSON.stringify(db);
    if (new Blob([serialized]).size <= MIRROR_LIMIT_BYTES) {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // IndexedDB 已接管主存储，忽略 localStorage 配额异常
  }
  return idbOk;
}

export async function getBrowserStorageEstimate(): Promise<BrowserStorageEstimate> {
  try {
    const supported = Boolean(navigator.storage && typeof navigator.storage.estimate === 'function');
    if (!supported) {
      return { usageBytes: 0, quotaBytes: 0, persisted: false, supported: false };
    }
    const [est, persisted] = await Promise.all([
      navigator.storage.estimate(),
      typeof navigator.storage.persisted === 'function'
        ? navigator.storage.persisted().catch(() => false)
        : Promise.resolve(false),
    ]);
    return {
      usageBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
      persisted: Boolean(persisted),
      supported: true,
    };
  } catch {
    return { usageBytes: 0, quotaBytes: 0, persisted: false, supported: false };
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
    return false;
  } catch {
    return false;
  }
}

export function estimatePayloadBreakdown(db: NocturneDatabase): PayloadBreakdown {
  const encoder = new TextEncoder();
  const totalBytes = encoder.encode(JSON.stringify(db)).byteLength;
  let imageBytes = 0;
  for (const c of db.characters) {
    if (c.avatarUrl?.startsWith('data:')) {
      imageBytes += encoder.encode(c.avatarUrl).byteLength;
    }
  }
  if (db.styleConfig.bgImageUrl?.startsWith('data:')) {
    imageBytes += encoder.encode(db.styleConfig.bgImageUrl).byteLength;
  }
  if (db.styleConfig.splashBgImageUrl?.startsWith('data:')) {
    imageBytes += encoder.encode(db.styleConfig.splashBgImageUrl).byteLength;
  }
  if (db.profile.signatureDataUrl?.startsWith('data:')) {
    imageBytes += encoder.encode(db.profile.signatureDataUrl).byteLength;
  }
  const messagesBytes = encoder.encode(JSON.stringify(db.sessions)).byteLength;
  const otherBytes = Math.max(0, totalBytes - imageBytes - messagesBytes);
  return { totalBytes, imageBytes, messagesBytes, otherBytes };
}

export function saveDatabase(db: NocturneDatabase): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}

export function getStorageByteSize(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || '';
    return new Blob([raw]).size;
  } catch {
    return 0;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeSessions(
  rawSessions: unknown,
  fallback: NocturneDatabase
): NocturneDatabase['sessions'] {
  if (!rawSessions || typeof rawSessions !== 'object' || Array.isArray(rawSessions)) {
    return fallback.sessions;
  }
  const result: NocturneDatabase['sessions'] = {};
  const entries = Object.entries(rawSessions as Record<string, unknown>);
  for (const [charId, val] of entries) {
    if (!val || typeof val !== 'object') continue;
    const obj = val as Record<string, unknown>;
    if (Array.isArray(obj.branches) && obj.branches.length > 0) {
      const branches = obj.branches.filter(Boolean) as NocturneDatabase['sessions'][string]['branches'];
      const activeId =
        typeof obj.activeBranchId === 'string' && branches.some((b) => b.id === obj.activeBranchId)
          ? obj.activeBranchId
          : branches[0].id;
      result[charId] = {
        characterId: charId,
        activeBranchId: activeId,
        branches,
        updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
      };
    } else if (Array.isArray(obj.messages)) {
      const now = typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString();
      const branchId = `branch-main-${charId}`;
      result[charId] = {
        characterId: charId,
        activeBranchId: branchId,
        updatedAt: now,
        branches: [
          {
            id: branchId,
            name: '主线档案',
            messages: obj.messages as NocturneDatabase['sessions'][string]['branches'][number]['messages'],
            memoryNotes: '',
            maskId: fallback.profile.activeMaskId,
            presetId: fallback.profile.activePresetId,
            createdAt: now,
            updatedAt: now,
          },
        ],
      };
    }
  }
  return Object.keys(result).length > 0 ? result : fallback.sessions;
}

function mergeWithDefaults(
  input: Partial<NocturneDatabase>,
  fallback: NocturneDatabase
): NocturneDatabase {
  const apiEndpoints =
    Array.isArray(input.apiEndpoints) && input.apiEndpoints.length > 0
      ? input.apiEndpoints
      : fallback.apiEndpoints;

  const hasBuiltin = apiEndpoints.some((e) => e.providerType === 'builtin-gemini');
  const rawEndpoints = hasBuiltin
    ? apiEndpoints
    : [...fallback.apiEndpoints, ...apiEndpoints];
  const validFormats = new Set(['auto', 'openai', 'anthropic', 'gemini-native']);
  const validConnModes = new Set(['auto', 'proxy', 'direct']);
  const normalizedEndpoints = rawEndpoints.map((ep) => ({
    ...ep,
    apiFormat:
      ep.apiFormat && validFormats.has(ep.apiFormat) ? ep.apiFormat : ('auto' as const),
    connectionMode:
      ep.connectionMode && validConnModes.has(ep.connectionMode)
        ? ep.connectionMode
        : ('auto' as const),
    antiBlankRetry: ep.antiBlankRetry !== false,
    enablePromptCache: ep.enablePromptCache !== false,
    temperature:
      typeof ep.temperature === 'number' && Number.isFinite(ep.temperature)
        ? Math.min(2, Math.max(0, ep.temperature))
        : undefined,
    maxTokens:
      typeof ep.maxTokens === 'number' && Number.isFinite(ep.maxTokens) && ep.maxTokens > 0
        ? Math.min(32768, Math.round(ep.maxTokens))
        : undefined,
  }));

  const worldbookBooks =
    Array.isArray(input.worldbookBooks) && input.worldbookBooks.length > 0
      ? input.worldbookBooks
      : fallback.worldbookBooks;
  const validBookIds = new Set(worldbookBooks.map((b) => b.id));
  const defaultBookId = worldbookBooks[0]?.id || 'wb-book-nocturne';

  const rawWorldbook = Array.isArray(input.worldbook) ? input.worldbook : fallback.worldbook;
  const normalizedWorldbook = rawWorldbook.map((entry) => ({
    ...entry,
    bookId: entry.bookId && validBookIds.has(entry.bookId) ? entry.bookId : defaultBookId,
    status: entry.status || 'fact',
    unlocked: typeof entry.unlocked === 'boolean' ? entry.unlocked : true,
    scopeHint: typeof entry.scopeHint === 'string' ? entry.scopeHint : '',
    unlockCondition: typeof entry.unlockCondition === 'string' ? entry.unlockCondition : '',
    referencedIds: Array.isArray(entry.referencedIds) ? entry.referencedIds : [],
  }));

  const mergedModelConfig = {
    ...fallback.modelConfig,
    ...(input.modelConfig && typeof input.modelConfig === 'object' ? input.modelConfig : {}),
  };

  const defaultBindings = fallback.modelConfig.apiBindings!;
  const rawBindings = mergedModelConfig.apiBindings;
  const normalizedBindings = {
    chat: rawBindings?.chat?.endpointId
      ? rawBindings.chat
      : {
          endpointId: mergedModelConfig.activeEndpointId || defaultBindings.chat.endpointId,
          modelId: mergedModelConfig.activeModelId || defaultBindings.chat.modelId,
        },
    image: rawBindings?.image || defaultBindings.image,
    voice: rawBindings?.voice || defaultBindings.voice,
    memory: rawBindings?.memory?.endpointId
      ? rawBindings.memory
      : defaultBindings.memory,
  };

  const regexGroups =
    Array.isArray(input.regexGroups) && input.regexGroups.length > 0
      ? input.regexGroups
      : fallback.regexGroups;
  const validRgIds = new Set(regexGroups.map((g) => g.id));
  const defaultRgId = regexGroups[0]?.id || 'rg-default';
  const normalizedRegexRules = (
    Array.isArray(input.regexRules) ? input.regexRules : fallback.regexRules
  ).map((r) => ({
    ...r,
    groupId: r.groupId && validRgIds.has(r.groupId) ? r.groupId : defaultRgId,
  }));

  const normalizedPresets = (
    Array.isArray(input.presets) && input.presets.length > 0
      ? input.presets
      : fallback.presets
  ).map((p) => ({
    ...p,
    entries: Array.isArray(p.entries) ? p.entries : [],
  }));

  const imagePresets =
    Array.isArray(input.imagePresets) && input.imagePresets.length > 0
      ? input.imagePresets
      : fallback.imagePresets;
  const galleryAlbums =
    Array.isArray(input.galleryAlbums) && input.galleryAlbums.length > 0
      ? input.galleryAlbums
      : fallback.galleryAlbums;
  const galleryItems = Array.isArray(input.galleryItems) ? input.galleryItems : [];
  const voiceProfiles =
    Array.isArray(input.voiceProfiles) && input.voiceProfiles.length > 0
      ? input.voiceProfiles
      : fallback.voiceProfiles;

  const rawChars = Array.isArray(input.characters) ? input.characters : fallback.characters;
  const baseChars = rawChars.filter((c) => c.id !== 'char-sera-test');
  const leiDismissed = Boolean(input.profile?.leiDismissed);
  const defaultLeiChar = fallback.characters.find((c) => c.id === 'char-lei-beautify');
  const shouldInjectLei =
    Boolean(defaultLeiChar) &&
    !leiDismissed &&
    !baseChars.some((c) => c.id === 'char-lei-beautify');
  const mergedCharacters = shouldInjectLei && defaultLeiChar
    ? [defaultLeiChar, ...baseChars]
    : baseChars;
  const mergedSessions = { ...normalizeSessions(input.sessions, fallback) };
  delete mergedSessions['char-sera-test'];
  if (shouldInjectLei && fallback.sessions['char-lei-beautify'] && !mergedSessions['char-lei-beautify']) {
    mergedSessions['char-lei-beautify'] = fallback.sessions['char-lei-beautify'];
  }

  return {
    version: typeof input.version === 'number' ? input.version : fallback.version,
    profile: {
      ...fallback.profile,
      ...(input.profile && typeof input.profile === 'object' ? input.profile : {}),
    },
    characters: mergedCharacters,
    sessions: mergedSessions,
    worldbookBooks,
    worldbook: normalizedWorldbook,
    masks:
      Array.isArray(input.masks) && input.masks.length > 0 ? input.masks : fallback.masks,
    presets: normalizedPresets,
    regexGroups,
    regexRules: normalizedRegexRules,
    styleConfig: (() => {
      const mergedStyle = {
        ...fallback.styleConfig,
        ...(input.styleConfig && typeof input.styleConfig === 'object' ? input.styleConfig : {}),
      };
      const rawBinding = mergedStyle.avatarFrameBinding;
      if (rawBinding && typeof rawBinding === 'object' && typeof rawBinding.url === 'string') {
        const trimmed = rawBinding.url.trim();
        const isSafeRel =
          (trimmed.startsWith('/api/image-bed/files/') || trimmed.startsWith('/assets/')) &&
          !trimmed.includes('..');
        let safeUrl = '';
        if (isSafeRel) {
          safeUrl = trimmed;
        } else {
          try {
            const parsed = new URL(trimmed);
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
              safeUrl = parsed.toString();
            }
          } catch {
            safeUrl = '';
          }
        }
        const clamp = (val: unknown, min: number, max: number, def: number) =>
          typeof val === 'number' && Number.isFinite(val) ? Math.min(max, Math.max(min, val)) : def;
        const src =
          rawBinding.sourceType === 'upload' ||
          rawBinding.sourceType === 'external' ||
          rawBinding.sourceType === 'builtin'
            ? rawBinding.sourceType
            : 'external';
        mergedStyle.avatarFrameBinding = safeUrl
          ? {
              enabled: Boolean(rawBinding.enabled),
              url: safeUrl,
              title: typeof rawBinding.title === 'string' && rawBinding.title.trim() ? rawBinding.title.trim().slice(0, 60) : '自定义头像框',
              sourceType: src,
              insetPercent: clamp(rawBinding.insetPercent, -45, 5, -20),
              offsetYPercent: clamp(rawBinding.offsetYPercent, -25, 25, 0),
              opacity: clamp(rawBinding.opacity, 0.2, 1, 1),
              applyToUser: rawBinding.applyToUser !== false,
              applyToChar: rawBinding.applyToChar !== false,
              updatedAt:
                typeof rawBinding.updatedAt === 'string' && rawBinding.updatedAt
                  ? rawBinding.updatedAt
                  : new Date().toISOString(),
            }
          : undefined;
      } else {
        mergedStyle.avatarFrameBinding = undefined;
      }
      if (Array.isArray(mergedStyle.globalCssSchemes)) {
        mergedStyle.globalCssSchemes = mergedStyle.globalCssSchemes.filter(
          (s) => s && s.id !== 'gcss-dragon-remake-ink'
        );
      }
      if (mergedStyle.activeGlobalCssSchemeId === 'gcss-dragon-remake-ink') {
        mergedStyle.activeGlobalCssSchemeId = '';
      }
      return mergedStyle;
    })(),
    modelConfig: {
      ...mergedModelConfig,
      apiBindings: normalizedBindings,
    },
    apiEndpoints: normalizedEndpoints,
    contextConfig: {
      ...fallback.contextConfig,
      ...(input.contextConfig && typeof input.contextConfig === 'object' ? input.contextConfig : {}),
    },
    imagePresets,
    activeImagePresetId:
      typeof input.activeImagePresetId === 'string' &&
      imagePresets.some((p) => p.id === input.activeImagePresetId)
        ? input.activeImagePresetId
        : imagePresets[0]?.id || '',
    galleryAlbums,
    galleryItems,
    imageBedItems: Array.isArray(input.imageBedItems)
      ? input.imageBedItems
          .filter((item) => item && typeof item === 'object' && typeof item.url === 'string')
          .map((item, idx) => {
            const rawUrl = item.url.trim();
            const isSafeRelative = rawUrl.startsWith('/api/image-bed/files/') || rawUrl.startsWith('/assets/');
            let safeUrl = '';
            if (isSafeRelative && !rawUrl.includes('..')) {
              safeUrl = rawUrl;
            } else {
              try {
                const parsed = new URL(rawUrl);
                if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                  safeUrl = parsed.toString();
                }
              } catch {
                safeUrl = '';
              }
            }
            const allowedTags = new Set(['头像框', '背景', '输入框角饰', '卡片贴纸', '其他']);
            return {
              id: typeof item.id === 'string' && item.id.trim() ? item.id : `ib-import-${idx}`,
              title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : '未命名图片',
              url: safeUrl,
              tag: (typeof item.tag === 'string' && allowedTags.has(item.tag) ? item.tag : '其他') as
                | '头像框'
                | '背景'
                | '输入框角饰'
                | '卡片贴纸'
                | '其他',
              source: item.source === 'upload' ? ('upload' as const) : ('external' as const),
              mimeType: typeof item.mimeType === 'string' ? item.mimeType : undefined,
              sizeBytes: typeof item.sizeBytes === 'number' && Number.isFinite(item.sizeBytes) ? item.sizeBytes : undefined,
              createdAt:
                typeof item.createdAt === 'string' && item.createdAt
                  ? item.createdAt
                  : new Date().toISOString(),
            };
          })
          .filter((item) => Boolean(item.url))
      : fallback.imageBedItems || [],
    voiceProfiles,
    activeVoiceProfileId:
      typeof input.activeVoiceProfileId === 'string' &&
      voiceProfiles.some((v) => v.id === input.activeVoiceProfileId)
        ? input.activeVoiceProfileId
        : voiceProfiles[0]?.id || '',
    readAloudFullText: Boolean(input.readAloudFullText),
    quickCommands: Array.isArray(input.quickCommands)
      ? input.quickCommands
          .filter((item) => item && typeof item === 'object')
          .map((item, idx) => ({
            id: typeof item.id === 'string' && item.id.trim() ? item.id : `qc-import-${idx}`,
            label: typeof item.label === 'string' ? item.label : '快捷指令',
            kind: item.kind === 'explained' ? 'explained' : 'direct',
            trigger: typeof item.trigger === 'string' ? item.trigger : '',
            prompt: typeof item.prompt === 'string' ? item.prompt : '',
            pinnedToBar: Boolean(item.pinnedToBar),
            updatedAt:
              typeof item.updatedAt === 'string' && item.updatedAt
                ? item.updatedAt
                : new Date().toISOString(),
          }))
      : fallback.quickCommands,
    musicPlayer: normalizeMusicPlayerState(input.musicPlayer),
  };
}

export function validateImportedDatabase(rawJson: string): {
  ok: true;
  data: NocturneDatabase;
} | {
  ok: false;
  error: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: '导入文件格式不正确：根节点必须为 JSON 对象。' };
    }
    const obj = parsed as Partial<NocturneDatabase>;
    if (
      !Array.isArray(obj.characters) &&
      !Array.isArray(obj.worldbook) &&
      !Array.isArray(obj.worldbookBooks) &&
      !Array.isArray(obj.masks) &&
      !Array.isArray(obj.presets) &&
      !Array.isArray(obj.regexRules)
    ) {
      return {
        ok: false,
        error: '未识别到有效的夜游 NOCTURNE 存档字段，请确认选择的是正确的备份文件。',
      };
    }
    const merged = mergeWithDefaults(obj, createDefaultDatabase());
    return { ok: true, data: merged };
  } catch (err) {
    return {
      ok: false,
      error: `JSON 解析失败：${err instanceof Error ? err.message : '文件可能已损坏'}`,
    };
  }
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatTimeShort(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDateShort(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
}
