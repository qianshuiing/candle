import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  PenLine,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  DEFAULT_LETTER_TEMPLATE,
  DEFAULT_OPENING_SVG,
  DEFAULT_STATUS_TEMPLATE,
} from '../data/defaults';
import type {
  ApiEndpointProfile,
  CastMember,
  CharacterCard,
  ModelConfig,
  PhoneDetectionReport,
  PhoneGroup,
  RegexRule,
  ThemeMode,
  WorldbookBook,
  WorldbookEntry,
} from '../types/nocturne';
import { detectPhoneFeatures } from '../utils/phoneDetector';
import { PhoneDetectionBanner } from './PhoneExtraApps';
import { composeOpeningContent } from '../utils/parser';
import { recognizeCastAndGroups } from '../utils/phoneAi';
import { generateId } from '../utils/storage';
import { RichMessageView } from './RichMessageView';

interface CharacterEditorViewProps {
  initialCard: CharacterCard | null;
  worldbook: WorldbookEntry[];
  worldbookBooks: WorldbookBook[];
  globalRegexRules: RegexRule[];
  userName: string;
  theme: ThemeMode;
  apiEndpoints: ApiEndpointProfile[];
  modelConfig: ModelConfig;
  onBack: () => void;
  onSave: (card: CharacterCard, openChatAfter: boolean) => void;
}

export function CharacterEditorView({
  initialCard,
  worldbook,
  worldbookBooks,
  globalRegexRules,
  userName,
  theme,
  apiEndpoints,
  modelConfig,
  onBack,
  onSave,
}: CharacterEditorViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const isEditing = Boolean(initialCard);

  const [name, setName] = useState(initialCard?.name || '');
  const [subtitle, setSubtitle] = useState(initialCard?.subtitle || '');
  const [avatarUrl, setAvatarUrl] = useState(initialCard?.avatarUrl || '');
  const [avatarPopout3d, setAvatarPopout3d] = useState(Boolean(initialCard?.avatarPopout3d));
  const [description, setDescription] = useState(initialCard?.description || '');
  const [persona, setPersona] = useState(initialCard?.persona || '');
  const [emotionStrategy, setEmotionStrategy] = useState(
    initialCard?.emotionStrategy ||
      '当用户倾诉疲惫时放慢语速、温柔倾听；当用户情绪轻松时适度幽默互动。'
  );
  // 全局美化：复用现有开场白模板/样式层（旧版角色卡自动迁入此处，支持可选 {{content}} 占位符）
  const [globalBeautify, setGlobalBeautify] = useState<string>(() => {
    if (typeof initialCard?.globalBeautify === 'string') {
      return initialCard.globalBeautify;
    }
    if (initialCard?.openingMessage) {
      return initialCard.openingMessage;
    }
    return `<scenario>夜风轻拂窗棂，桌上的黄铜烛台缓缓亮起微光。</scenario>\n\n${DEFAULT_OPENING_SVG}\n\n[状态|平静 · 期待|夜游馆|80%]`;
  });

  // 独立多页开场白（支持新增多条并翻页切换）
  const [openingGreetings, setOpeningGreetings] = useState<string[]>(() => {
    if (Array.isArray(initialCard?.openingGreetings) && initialCard.openingGreetings.length > 0) {
      return initialCard.openingGreetings;
    }
    if (!initialCard) {
      return ['<message>你好，{{user}}。今晚过得怎么样？</message>'];
    }
    return [];
  });
  const [activeGreetingIdx, setActiveGreetingIdx] = useState<number>(0);

  const safeGreetingIdx =
    openingGreetings.length > 0
      ? Math.min(Math.max(0, activeGreetingIdx), openingGreetings.length - 1)
      : 0;
  const currentGreeting = openingGreetings[safeGreetingIdx] ?? '';

  const updateCurrentGreeting = (val: string) => {
    setOpeningGreetings((prev) => prev.map((g, i) => (i === safeGreetingIdx ? val : g)));
  };

  const addOpeningGreeting = (initialText = '') => {
    setOpeningGreetings((prev) => {
      const next = [...prev, initialText];
      setActiveGreetingIdx(next.length - 1);
      return next;
    });
  };

  const duplicateCurrentGreeting = () => {
    if (openingGreetings.length === 0) return;
    setOpeningGreetings((prev) => {
      const next = [...prev];
      next.splice(safeGreetingIdx + 1, 0, prev[safeGreetingIdx]);
      setActiveGreetingIdx(safeGreetingIdx + 1);
      return next;
    });
  };

  const removeCurrentGreeting = () => {
    if (openingGreetings.length === 0) return;
    setOpeningGreetings((prev) => {
      const next = prev.filter((_, i) => i !== safeGreetingIdx);
      setActiveGreetingIdx(Math.max(0, Math.min(safeGreetingIdx, next.length - 1)));
      return next;
    });
  };

  const previewCombinedOpening = composeOpeningContent(globalBeautify, currentGreeting);
  const [outputProtocol, setOutputProtocol] = useState(initialCard?.outputProtocol || '');
  const [tagsText, setTagsText] = useState(initialCard?.tags.join(', ') || '');
  const [memoryNotes, setMemoryNotes] = useState(initialCard?.memoryNotes || '');
  // 整本世界书关联状态（兼容旧版仅保存 boundWorldbookIds 的角色卡）
  const [boundBookIds, setBoundBookIds] = useState<string[]>(() => {
    if (Array.isArray(initialCard?.boundWorldbookBookIds) && initialCard.boundWorldbookBookIds.length > 0) {
      return initialCard.boundWorldbookBookIds;
    }
    if (Array.isArray(initialCard?.boundWorldbookIds) && initialCard.boundWorldbookIds.length > 0) {
      const legacySet = new Set(initialCard.boundWorldbookIds);
      const bookIdSet = new Set<string>();
      for (const entry of worldbook) {
        if (legacySet.has(entry.id) && entry.bookId) {
          bookIdSet.add(entry.bookId);
        }
      }
      return Array.from(bookIdSet);
    }
    return [];
  });
  const [disabledEntryIds, setDisabledEntryIds] = useState<string[]>(() => {
    if (Array.isArray(initialCard?.disabledWorldbookEntryIds)) {
      return initialCard.disabledWorldbookEntryIds;
    }
    if (
      (!initialCard?.boundWorldbookBookIds || initialCard.boundWorldbookBookIds.length === 0) &&
      Array.isArray(initialCard?.boundWorldbookIds) &&
      initialCard.boundWorldbookIds.length > 0
    ) {
      const legacySet = new Set(initialCard.boundWorldbookIds);
      const derivedBookIds = new Set<string>();
      for (const entry of worldbook) {
        if (legacySet.has(entry.id) && entry.bookId) derivedBookIds.add(entry.bookId);
      }
      return worldbook
        .filter((entry) => entry.bookId && derivedBookIds.has(entry.bookId) && !legacySet.has(entry.id))
        .map((entry) => entry.id);
    }
    return [];
  });
  const [showBookPicker, setShowBookPicker] = useState(false);
  const [pickerSelectedBookIds, setPickerSelectedBookIds] = useState<string[]>([]);
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [regexRules, setRegexRules] = useState<RegexRule[]>(initialCard?.regexRules || []);
  const [castMembers, setCastMembers] = useState<CastMember[]>(
    Array.isArray(initialCard?.castMembers) ? initialCard.castMembers : []
  );
  const [phoneGroups, setPhoneGroups] = useState<PhoneGroup[]>(
    Array.isArray(initialCard?.phoneGroups) ? initialCard.phoneGroups : []
  );
  const [castRecognizing, setCastRecognizing] = useState(false);
  const [castNotice, setCastNotice] = useState('');
  const [phoneDetection, setPhoneDetection] = useState<PhoneDetectionReport | undefined>(
    initialCard?.phoneDetection
  );

  const [mobileMode, setMobileMode] = useState<'edit' | 'preview'>('edit');
  const [error, setError] = useState('');

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setError('图片文件建议小于 1.5MB，以便顺利保存在浏览器本地。');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const openBookPicker = () => {
    setPickerSelectedBookIds([]);
    setShowBookPicker(true);
  };

  const togglePickerBook = (bookId: string) => {
    setPickerSelectedBookIds((prev) =>
      prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId]
    );
  };

  const confirmAddBooks = () => {
    if (pickerSelectedBookIds.length === 0) {
      setShowBookPicker(false);
      return;
    }
    setBoundBookIds((prev) => Array.from(new Set([...prev, ...pickerSelectedBookIds])));
    // 新整本加入的世界书默认全部条目开启（移除遗留的关闭记录）
    const newlyAddedSet = new Set(pickerSelectedBookIds);
    setDisabledEntryIds((prev) => {
      const prevSet = new Set(prev);
      for (const entry of worldbook) {
        if (entry.bookId && newlyAddedSet.has(entry.bookId)) {
          prevSet.delete(entry.id);
        }
      }
      return Array.from(prevSet);
    });
    setShowBookPicker(false);
    setPickerSelectedBookIds([]);
  };

  const removeBoundBook = (bookId: string) => {
    setBoundBookIds((prev) => prev.filter((id) => id !== bookId));
    if (activeBookId === bookId) setActiveBookId(null);
  };

  const toggleEntryForCharacter = (entryId: string) => {
    setDisabledEntryIds((prev) =>
      prev.includes(entryId) ? prev.filter((id) => id !== entryId) : [...prev, entryId]
    );
  };

  const setAllBookEntriesEnabled = (bookId: string, enabled: boolean) => {
    const bookEntryIds = worldbook.filter((wb) => wb.bookId === bookId).map((wb) => wb.id);
    const idSet = new Set(bookEntryIds);
    setDisabledEntryIds((prev) => {
      const cleaned = prev.filter((id) => !idSet.has(id));
      return enabled ? cleaned : Array.from(new Set([...cleaned, ...bookEntryIds]));
    });
  };

  const addLocalRegex = () => {
    setRegexRules((prev) => [
      ...prev,
      {
        id: generateId('cregex'),
        name: '角色专属面板',
        pattern: '\\[日记\\|([^\\]]+)\\]',
        flags: 'g',
        replacement:
          '```html\n<div style="border:1px solid var(--n-border);border-radius:8px;padding:12px 14px;background:rgba(201,162,107,0.08);color:var(--n-fg);font-size:13px;">手记：$1</div>\n```',
        scope: 'display',
        enabled: true,
      },
    ]);
  };

  const updateLocalRegex = (id: string, patch: Partial<RegexRule>) => {
    setRegexRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeLocalRegex = (id: string) => {
    setRegexRules((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSubmit = (openChatAfter: boolean) => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('请先填写角色名称。');
      return;
    }
    if (!persona.trim()) {
      setError('请至少填写一段角色人设描述，方便 AI 保持性格一致。');
      return;
    }
    setError('');
    const now = new Date().toISOString();
    const cleanedGreetings = openingGreetings.map((g) => g.trim()).filter(Boolean);
    const cleanedGlobal = globalBeautify.trim();
    const primaryCombined =
      cleanedGreetings.length > 0
        ? composeOpeningContent(cleanedGlobal, cleanedGreetings[0])
        : cleanedGlobal;

    const card: CharacterCard = {
      id: initialCard?.id || generateId('char'),
      name: trimmedName,
      subtitle: subtitle.trim(),
      avatarUrl: avatarUrl.trim(),
      avatarPopout3d,
      description: description.trim(),
      persona: persona.trim(),
      emotionStrategy: emotionStrategy.trim(),
      openingMessage: primaryCombined,
      globalBeautify: cleanedGlobal,
      openingGreetings: cleanedGreetings,
      outputProtocol: outputProtocol.trim(),
      tags: tagsText
        .split(/[，,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
      // 同步输出兼容旧版的已启用条目 ID 列表
      boundWorldbookIds: worldbook
        .filter(
          (wb) =>
            wb.bookId &&
            boundBookIds.includes(wb.bookId) &&
            !disabledEntryIds.includes(wb.id)
        )
        .map((wb) => wb.id),
      boundWorldbookBookIds: boundBookIds,
      disabledWorldbookEntryIds: disabledEntryIds,
      castMembers,
      phoneGroups,
      phoneDetection,
      regexRules,
      memoryNotes: memoryNotes.trim(),
      createdAt: initialCard?.createdAt || now,
      updatedAt: now,
    };
    onSave(card, openChatAfter);
  };

  const combinedRules = [...globalRegexRules, ...regexRules];

  return (
    <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 py-7 sm:py-10 animate-fade-rise">
      {/* 页头 */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs mb-2 hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--brass)' }}
          >
            <ArrowLeft size={14} />
            <span>返回</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold" style={{ color: 'var(--fg-primary)' }}>
            {isEditing ? `编辑角色 · ${initialCard?.name}` : '创建角色卡'}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--fg-secondary)' }}>
            支持自由嵌入 HTML / SVG 面板、语义标签与专属正则规则
          </p>
        </div>

        <div
          className="nocturne-tab-group inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
        >
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-md border whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-primary)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <Save size={14} />
            <span>保存至资料库</span>
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            className="nocturne-tab-btn nocturne-tab-btn-active inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Save size={14} />
            <span>保存并开聊</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          className="mb-5 px-4 py-2.5 rounded-lg text-xs border"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--danger)',
            color: 'var(--danger)',
          }}
        >
          {error}
        </div>
      )}

      {/* 手机端 编辑/预览 切换 */}
      <div className="nocturne-tab-group flex lg:hidden items-center gap-1 p-1 rounded-lg mb-5 border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}>
        <button
          type="button"
          onClick={() => setMobileMode('edit')}
          className={`nocturne-tab-btn ${
            mobileMode === 'edit' ? 'nocturne-tab-btn-active ' : ''
          }flex-1 py-2 text-xs rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer`}
          style={{
            backgroundColor: mobileMode === 'edit' ? 'var(--bg-elevated)' : 'transparent',
            color: mobileMode === 'edit' ? 'var(--fg-primary)' : 'var(--fg-muted)',
          }}
        >
          <PenLine size={13} />
          <span>编辑卡片</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMode('preview')}
          className={`nocturne-tab-btn ${
            mobileMode === 'preview' ? 'nocturne-tab-btn-active ' : ''
          }flex-1 py-2 text-xs rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer`}
          style={{
            backgroundColor: mobileMode === 'preview' ? 'var(--bg-elevated)' : 'transparent',
            color: mobileMode === 'preview' ? 'var(--fg-primary)' : 'var(--fg-muted)',
          }}
        >
          <Eye size={13} />
          <span>开场白预览</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 左侧表单区 */}
        <div className={`lg:col-span-7 flex flex-col gap-5 ${mobileMode === 'preview' ? 'hidden lg:flex' : 'flex'}`}>
          {/* 基础档案 */}
          <section className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-display text-base font-semibold pb-2 border-b" style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}>
              基础档案
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                  角色名称 *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：林晚 / 艾略特"
                  className="w-full px-3 py-2 text-sm rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>
              <div>
                <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                  一句话头衔
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="例如：旧书店夜间店主"
                  className="w-full px-3 py-2 text-sm rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                封面图片（可粘贴链接或本地上传）
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://... 或点击右侧上传"
                  className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-3 py-2 text-xs rounded-lg border inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  style={{
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-secondary)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  <Upload size={13} />
                  <span>上传</span>
                </button>
              </div>
              <label className="inline-flex items-center gap-2 mt-2 text-[11px] cursor-pointer select-none" style={{ color: 'var(--fg-secondary)' }}>
                <input
                  type="checkbox"
                  checked={avatarPopout3d}
                  onChange={(e) => setAvatarPopout3d(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>开启「立体破框」显示（适合透明底 PNG 立绘，像立体头像框一样探出边框并带轮廓投影）</span>
              </label>
            </div>

            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                资料库简介
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="简短介绍角色气质与互动看点"
                className="w-full px-3 py-2 text-sm rounded-lg border outline-none resize-y"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
            </div>

            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                分类关键词（逗号分隔）
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="温柔, 慢热, 书卷气"
                className="w-full px-3 py-2 text-sm rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
            </div>
          </section>

          {/* 人设与情绪 */}
          <section className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-display text-base font-semibold pb-2 border-b" style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}>
              人设与情绪互动
            </h2>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                核心人设提示词 *
              </label>
              <textarea
                rows={5}
                value={persona}
                onChange={(e) => setPersona(e.target.value)}
                placeholder="描述性格、说话方式、经历、与用户的关系..."
                className="w-full px-3 py-2 text-sm leading-relaxed rounded-lg border outline-none resize-y"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                情绪适配策略
              </label>
              <textarea
                rows={3}
                value={emotionStrategy}
                onChange={(e) => setEmotionStrategy(e.target.value)}
                placeholder="面对用户不同情绪（倾诉、治愈、悬疑、轻松）时的回应原则"
                className="w-full px-3 py-2 text-sm leading-relaxed rounded-lg border outline-none resize-y"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                专属输出补充说明（可选）
              </label>
              <textarea
                rows={2}
                value={outputProtocol}
                onChange={(e) => setOutputProtocol(e.target.value)}
                placeholder="例如：每次对话附带 [状态|心境|地点|余温] 标签"
                className="w-full px-3 py-2 text-sm rounded-lg border outline-none resize-y"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                长期记忆备注
              </label>
              <textarea
                rows={2}
                value={memoryNotes}
                onChange={(e) => setMemoryNotes(e.target.value)}
                placeholder="记录希望角色永远记住的重要偏好或约定"
                className="w-full px-3 py-2 text-sm rounded-lg border outline-none resize-y"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
            </div>
          </section>

          {/* 全局美化（原开场白区域，支持 HTML / SVG / 语义标签 / {{content}}） */}
          <section className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-brass)' }}>
              <div>
                <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
                  全局美化（可预览效果）
                </h2>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  支持 HTML / SVG / CSS / 语义标签；写入 <code className="font-mono-code">{'{{content}}'}</code> 可自动包裹每页开场白。
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setGlobalBeautify((prev) => `${prev}\n\n<scenario>在此填写场景描写</scenario>`)
                  }
                  className="px-2 py-1 text-[11px] rounded border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  + 场景卡
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGlobalBeautify((prev) => `${prev}\n\n${DEFAULT_OPENING_SVG}`)
                  }
                  className="px-2 py-1 text-[11px] rounded border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  + SVG分隔
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGlobalBeautify((prev) => `${prev}\n\n[状态|平静|窗边|82%]`)
                  }
                  className="px-2 py-1 text-[11px] rounded border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  + 状态标签
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGlobalBeautify((prev) => `${prev}\n\n[信笺|夜深寄语|记得早点休息，烛火会一直等你。]`)
                  }
                  className="px-2 py-1 text-[11px] rounded border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  + 密笺标签
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGlobalBeautify(
                      (prev) => `${prev}\n\n${DEFAULT_STATUS_TEMPLATE.replace('$1', '微光').replace('$2', '书房').replace('$3', '90%')}`
                    )
                  }
                  className="px-2 py-1 text-[11px] rounded border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  + HTML面板
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGlobalBeautify(
                      (prev) => `${prev}\n\n${DEFAULT_LETTER_TEMPLATE.replace('$1', '致今夜').replace('$2', '愿你心绪安宁。')}`
                    )
                  }
                  className="px-2 py-1 text-[11px] rounded border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                >
                  + 信笺HTML
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGlobalBeautify((prev) =>
                      prev.includes('{{content}}') ? prev : `${prev}\n\n{{content}}`
                    )
                  }
                  className="px-2 py-1 text-[11px] rounded border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                >
                  + 正文占位
                </button>
              </div>
            </div>
            <textarea
              rows={8}
              value={globalBeautify}
              onChange={(e) => setGlobalBeautify(e.target.value)}
              placeholder="在此粘贴全局美化 HTML / SVG / 风格装饰（留空则仅显示下方开场白）"
              className="w-full px-3.5 py-2.5 text-xs leading-relaxed font-mono-code rounded-lg border outline-none resize-y"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
          </section>

          {/* 独立多页开场白（联动全局美化实时预览，聊天时可翻页选择并继续剧情） */}
          <section className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-brass)' }}>
              <div>
                <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
                  开场白（可添加多个 · 翻页切换）
                </h2>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  将与上方「全局美化」一起在右侧实时预览；聊天中翻页选定后，AI 会顺着该段开场白继续剧情。
                </p>
              </div>
              <button
                type="button"
                onClick={() => addOpeningGreeting('<message>新的开场剧情……</message>')}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer hover:opacity-90"
                style={{
                  borderColor: 'var(--border-brass)',
                  backgroundColor: 'var(--brass-glow)',
                  color: 'var(--brass)',
                }}
              >
                <Plus size={13} />
                <span>新增开场白</span>
              </button>
            </div>

            {openingGreetings.length === 0 ? (
              <div
                className="rounded-lg border border-dashed p-5 text-center flex flex-col items-center gap-2.5"
                style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  尚未添加独立开场白，当前仅展示上方「全局美化」内容。
                </p>
                <button
                  type="button"
                  onClick={() => addOpeningGreeting('<message>你好，{{user}}。故事由此开始。</message>')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                >
                  <Plus size={12} />
                  <span>添加第一段开场白</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border font-mono-code text-xs"
                    style={{
                      borderColor: 'var(--border-brass)',
                      backgroundColor: 'var(--bg-elevated)',
                      color: 'var(--brass)',
                    }}
                  >
                    <button
                      type="button"
                      disabled={openingGreetings.length <= 1}
                      onClick={() =>
                        setActiveGreetingIdx(
                          (safeGreetingIdx - 1 + openingGreetings.length) % openingGreetings.length
                        )
                      }
                      aria-label="上一页开场白"
                      className="p-0.5 hover:opacity-75 cursor-pointer disabled:opacity-35"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span>
                      第 {safeGreetingIdx + 1} / {openingGreetings.length} 页
                    </span>
                    <button
                      type="button"
                      disabled={openingGreetings.length <= 1}
                      onClick={() =>
                        setActiveGreetingIdx((safeGreetingIdx + 1) % openingGreetings.length)
                      }
                      aria-label="下一页开场白"
                      className="p-0.5 hover:opacity-75 cursor-pointer disabled:opacity-35"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={duplicateCurrentGreeting}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded border cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                    >
                      <Copy size={11} />
                      <span>复制本页</span>
                    </button>
                    <button
                      type="button"
                      onClick={removeCurrentGreeting}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded border cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--danger)' }}
                    >
                      <Trash2 size={11} />
                      <span>删除本页</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={8}
                  value={currentGreeting}
                  onChange={(e) => updateCurrentGreeting(e.target.value)}
                  placeholder="编写当前页开场白（支持 Markdown、HTML 卡片、SVG 与 {{user}} / {{char}}）"
                  className="w-full px-3.5 py-2.5 text-xs leading-relaxed font-mono-code rounded-lg border outline-none resize-y"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </>
            )}
          </section>

          {/* 关联世界书与专属正则 */}
          <section className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-display text-base font-semibold pb-2 border-b" style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-primary)' }}>
              关联世界书与专属正则
            </h2>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p className="text-xs" style={{ color: 'var(--fg-secondary)' }}>
                  整本关联世界书（已关联 {boundBookIds.length} 本；不关联时按全局启用规则匹配）
                </p>
                <button
                  type="button"
                  onClick={openBookPicker}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer hover:opacity-90"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--brass-glow)',
                    color: 'var(--brass)',
                  }}
                >
                  <Plus size={13} />
                  <span>添加世界书</span>
                </button>
              </div>

              {boundBookIds.length === 0 ? (
                <div
                  className="rounded-lg border border-dashed p-4 text-center flex flex-col items-center gap-2"
                  style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                    {worldbookBooks.length === 0
                      ? '暂无可用世界书，请先前往「世界书」创建或导入。'
                      : '尚未关联任何世界书，点击「添加世界书」可一次多选并整本关联。'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {boundBookIds.map((bookId) => {
                    const book = worldbookBooks.find((b) => b.id === bookId);
                    if (!book) return null;
                    const items = worldbook.filter((wb) => wb.bookId === book.id);
                    const onCount = items.filter(
                      (wb) => !disabledEntryIds.includes(wb.id)
                    ).length;
                    return (
                      <div
                        key={book.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveBookId(book.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveBookId(book.id);
                          }
                        }}
                        className="group rounded-xl border px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors hover:opacity-95"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border"
                            style={{
                              backgroundColor: 'var(--brass-glow)',
                              borderColor: 'var(--border-brass)',
                              color: 'var(--brass)',
                            }}
                          >
                            <BookOpen size={16} />
                          </span>
                          <div className="min-w-0">
                            <p
                              className="text-sm font-medium truncate"
                              style={{ color: 'var(--fg-primary)' }}
                            >
                              {book.name}
                            </p>
                            <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--fg-muted)' }}>
                              已开启 {onCount} / {items.length} 条 · 点击管理条目开关
                              {!book.enabled ? ' · 整册全局停用' : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <ArrowRight
                            size={14}
                            style={{ color: 'var(--brass)' }}
                            className="transition-transform group-hover:translate-x-0.5"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeBoundBook(book.id);
                            }}
                            title="移除此世界书关联"
                            aria-label={`移除 ${book.name}`}
                            className="p-1.5 rounded-md border cursor-pointer hover:opacity-85"
                            style={{
                              borderColor: 'var(--border-brass)',
                              color: 'var(--danger)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 主要角色与群聊（可选：大世界/多角色卡适用，单人卡可留空） */}
            <div className="pt-4 border-t flex flex-col gap-3" style={{ borderColor: 'var(--border-brass)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3
                    className="text-sm font-medium flex items-center gap-1.5"
                    style={{ color: 'var(--fg-primary)' }}
                  >
                    <Users size={15} style={{ color: 'var(--brass)' }} />
                    <span>主要角色与群聊（大世界卡可选）</span>
                  </h3>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                    单人卡无需填写；多角色卡可在此添加角色与群聊，小手机「通讯录」和「圈子」会自动同步使用。
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={castRecognizing}
                    onClick={async () => {
                      if (!name.trim()) {
                        setCastNotice('请先填写主角名称后再进行 AI 识别。');
                        return;
                      }
                      setCastRecognizing(true);
                      setCastNotice('正在结合人设与关联世界书识别主要角色和群聊…');
                      try {
                        const relevantEntries = worldbook.filter(
                          (wb) =>
                            wb.bookId &&
                            boundBookIds.includes(wb.bookId) &&
                            !disabledEntryIds.includes(wb.id)
                        );
                        const result = await recognizeCastAndGroups({
                          apiEndpoints,
                          modelConfig,
                          cardName: name.trim(),
                          persona: persona.trim(),
                          description: description.trim(),
                          worldbookEntries:
                            relevantEntries.length > 0 ? relevantEntries : worldbook.slice(0, 15),
                          userName,
                        });
                        setCastMembers((prev) => {
                          const existingNames = new Set(prev.map((c) => c.name));
                          return [
                            ...prev,
                            ...result.castMembers.filter((c) => !existingNames.has(c.name)),
                          ];
                        });
                        setPhoneGroups((prev) => {
                          const existingNames = new Set(prev.map((g) => g.name));
                          return [
                            ...prev,
                            ...result.phoneGroups.filter((g) => !existingNames.has(g.name)),
                          ];
                        });
                        setCastNotice(
                          `识别完成：新增 ${result.castMembers.length} 位主要角色、${result.phoneGroups.length} 个群聊。`
                        );
                      } catch (err) {
                        setCastNotice(
                          err instanceof Error ? err.message : '识别失败，请检查模型接口配置。'
                        );
                      } finally {
                        setCastRecognizing(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-lg border cursor-pointer disabled:opacity-60"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--brass-glow)',
                      color: 'var(--brass)',
                    }}
                  >
                    <Sparkles size={12} />
                    <span>{castRecognizing ? '识别中…' : 'AI 从世界书识别'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setCastMembers((prev) => [
                        ...prev,
                        {
                          id: generateId('cast'),
                          name: `角色 ${prev.length + 1}`,
                          roleTitle: '',
                          relationship: '',
                          persona: '',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-lg border cursor-pointer"
                    style={{
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-secondary)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <Plus size={12} />
                    <span>添加角色</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPhoneGroups((prev) => [
                        ...prev,
                        {
                          id: generateId('grp'),
                          name: `群聊 ${prev.length + 1}`,
                          memberIds: ['main', ...castMembers.slice(0, 3).map((c) => c.id)],
                          description: '',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-lg border cursor-pointer"
                    style={{
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-secondary)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <Plus size={12} />
                    <span>添加群聊</span>
                  </button>
                </div>
              </div>

              {castNotice && (
                <div
                  className="px-3 py-2 rounded-lg text-[11px] border flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-secondary)',
                  }}
                >
                  <span>{castNotice}</span>
                  <button
                    type="button"
                    onClick={() => setCastNotice('')}
                    className="underline cursor-pointer shrink-0"
                    style={{ color: 'var(--brass)' }}
                  >
                    关闭
                  </button>
                </div>
              )}

              {/* 主要角色列表 */}
              {castMembers.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-medium" style={{ color: 'var(--brass)' }}>
                    主要角色（{castMembers.length}）
                  </span>
                  {castMembers.map((member) => {
                    const patchMember = (patch: Partial<CastMember>) =>
                      setCastMembers((prev) =>
                        prev.map((m) => (m.id === member.id ? { ...m, ...patch } : m))
                      );
                    return (
                      <div
                        key={member.id}
                        className="rounded-lg border p-3 flex flex-col gap-2"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={member.name}
                            onChange={(e) => patchMember({ name: e.target.value })}
                            placeholder="角色名"
                            className="px-2.5 py-1.5 text-xs rounded border outline-none"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-brass)',
                              color: 'var(--fg-primary)',
                            }}
                          />
                          <input
                            type="text"
                            value={member.roleTitle || ''}
                            onChange={(e) => patchMember({ roleTitle: e.target.value })}
                            placeholder="身份 / 头衔"
                            className="px-2.5 py-1.5 text-xs rounded border outline-none"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-brass)',
                              color: 'var(--fg-primary)',
                            }}
                          />
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={member.relationship || ''}
                              onChange={(e) => patchMember({ relationship: e.target.value })}
                              placeholder="关系（如：同门/挚友）"
                              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border outline-none"
                              style={{
                                backgroundColor: 'var(--bg-input)',
                                borderColor: 'var(--border-brass)',
                                color: 'var(--fg-primary)',
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setCastMembers((prev) => prev.filter((m) => m.id !== member.id));
                                setPhoneGroups((prev) =>
                                  prev.map((g) => ({
                                    ...g,
                                    memberIds: g.memberIds.filter((id) => id !== member.id),
                                  }))
                                );
                              }}
                              className="p-1.5 rounded border cursor-pointer shrink-0"
                              style={{ borderColor: 'var(--border-brass)', color: 'var(--danger)' }}
                              title="删除角色"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          value={member.persona}
                          onChange={(e) => patchMember({ persona: e.target.value })}
                          placeholder="简短性格、说话口吻或线上聊天特点"
                          className="w-full px-2.5 py-1.5 text-xs rounded border outline-none resize-y"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-brass)',
                            color: 'var(--fg-primary)',
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 预设群聊列表 */}
              {phoneGroups.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-medium" style={{ color: 'var(--brass)' }}>
                    小手机群聊（{phoneGroups.length}）· 默认均包含用户「{userName}」
                  </span>
                  {phoneGroups.map((grp) => {
                    const patchGroup = (patch: Partial<PhoneGroup>) =>
                      setPhoneGroups((prev) =>
                        prev.map((g) => (g.id === grp.id ? { ...g, ...patch } : g))
                      );
                    const toggleMember = (mid: string) => {
                      const has = grp.memberIds.includes(mid);
                      patchGroup({
                        memberIds: has
                          ? grp.memberIds.filter((id) => id !== mid)
                          : [...grp.memberIds, mid],
                      });
                    };
                    const selectableMembers = [
                      { id: 'main', name: name.trim() || '主角' },
                      ...castMembers.map((m) => ({ id: m.id, name: m.name })),
                    ];
                    return (
                      <div
                        key={grp.id}
                        className="rounded-lg border p-3 flex flex-col gap-2"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={grp.name}
                            onChange={(e) => patchGroup({ name: e.target.value })}
                            placeholder="群聊名称"
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border outline-none"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-brass)',
                              color: 'var(--fg-primary)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPhoneGroups((prev) => prev.filter((g) => g.id !== grp.id))
                            }
                            className="p-1.5 rounded border cursor-pointer shrink-0"
                            style={{ borderColor: 'var(--border-brass)', color: 'var(--danger)' }}
                            title="删除群聊"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {selectableMembers.map((sm) => {
                            const selected = grp.memberIds.includes(sm.id);
                            return (
                              <button
                                key={sm.id}
                                type="button"
                                onClick={() => toggleMember(sm.id)}
                                className="px-2 py-0.5 rounded-full border text-[11px] cursor-pointer"
                                style={{
                                  borderColor: selected ? 'var(--accent)' : 'var(--border-brass)',
                                  backgroundColor: selected ? 'var(--brass-glow)' : 'transparent',
                                  color: selected ? 'var(--accent)' : 'var(--fg-muted)',
                                }}
                              >
                                {selected ? '✓ ' : ''}
                                {sm.name}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          value={grp.description || ''}
                          onChange={(e) => patchGroup({ description: e.target.value })}
                          placeholder="群聊氛围或用途说明（可选）"
                          className="w-full px-2.5 py-1 text-xs rounded border outline-none"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-brass)',
                            color: 'var(--fg-primary)',
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 小手机结构与正则识别（展示型 + 交互型映射） */}
            <div className="pt-4 border-t flex flex-col gap-2" style={{ borderColor: 'var(--border-brass)' }}>
              {phoneDetection ? (
                <PhoneDetectionBanner
                  report={phoneDetection}
                  onRescan={() => {
                    const boundEntries = worldbook.filter(
                      (wb) =>
                        wb.bookId &&
                        boundBookIds.includes(wb.bookId) &&
                        !disabledEntryIds.includes(wb.id)
                    );
                    const next = detectPhoneFeatures(
                      {
                        name: name.trim(),
                        description: description.trim(),
                        persona: persona.trim(),
                        openingMessage: openingGreetings[0] || '',
                        openingGreetings,
                        outputProtocol: outputProtocol.trim(),
                        memoryNotes: memoryNotes.trim(),
                        regexRules,
                      },
                      boundEntries
                    );
                    setPhoneDetection(next);
                  }}
                />
              ) : (
                <div
                  className="rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-brass)' }}
                >
                  <div>
                    <p className="font-medium" style={{ color: 'var(--fg-primary)' }}>
                      小手机结构与正则自动识别
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                      一键扫描人设、开场白、正则与关联世界书，自动识别展示型正则与交互型子应用映射。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const boundEntries = worldbook.filter(
                        (wb) =>
                          wb.bookId &&
                          boundBookIds.includes(wb.bookId) &&
                          !disabledEntryIds.includes(wb.id)
                      );
                      const next = detectPhoneFeatures(
                        {
                          name: name.trim(),
                          description: description.trim(),
                          persona: persona.trim(),
                          openingMessage: openingGreetings[0] || '',
                          openingGreetings,
                          outputProtocol: outputProtocol.trim(),
                          memoryNotes: memoryNotes.trim(),
                          regexRules,
                        },
                        boundEntries
                      );
                      setPhoneDetection(next);
                    }}
                    className="px-3 py-1.5 rounded-lg border text-[11px] cursor-pointer shrink-0"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--brass-glow)',
                      color: 'var(--brass)',
                    }}
                  >
                    立即扫描识别
                  </button>
                </div>
              )}
            </div>

            <div className="pt-2 border-t" style={{ borderColor: 'var(--border-brass)' }}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs" style={{ color: 'var(--fg-secondary)' }}>
                  角色专属正则规则（{regexRules.length} 条）
                </span>
                <button
                  type="button"
                  onClick={addLocalRegex}
                  className="inline-flex items-center gap-1 text-xs cursor-pointer"
                  style={{ color: 'var(--brass)' }}
                >
                  <Plus size={13} />
                  <span>添加规则</span>
                </button>
              </div>
              {regexRules.map((rule) => (
                <div
                  key={rule.id}
                  className="p-3 rounded-lg border mb-2.5 flex flex-col gap-2"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => updateLocalRegex(rule.id, { enabled: e.target.checked })}
                      className="accent-[#c9a26b]"
                    />
                    <input
                      type="text"
                      value={rule.name}
                      onChange={(e) => updateLocalRegex(rule.id, { name: e.target.value })}
                      className="flex-1 px-2 py-1 text-xs rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => removeLocalRegex(rule.id)}
                      className="p-1 cursor-pointer"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={rule.pattern}
                    onChange={(e) => updateLocalRegex(rule.id, { pattern: e.target.value })}
                    placeholder="正则表达式"
                    className="w-full px-2 py-1 text-xs font-mono-code rounded border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                  <textarea
                    rows={3}
                    value={rule.replacement}
                    onChange={(e) => updateLocalRegex(rule.id, { replacement: e.target.value })}
                    placeholder="替换为 HTML / SVG 模板"
                    className="w-full px-2 py-1 text-xs font-mono-code rounded border outline-none resize-y"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* 右侧实时预览区 */}
        <div
          id="nocturne_chat_root"
          className={`lg:col-span-5 lg:sticky lg:top-6 nocturne-panel rounded-xl p-5 sm:p-6 ${
            mobileMode === 'edit' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b" style={{ borderColor: 'var(--border-brass)' }}>
            <div>
              <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
                全局美化与开场白预览
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                已联动全局正则、角色正则与 HTML/SVG 安全沙盒渲染
              </p>
            </div>
            {openingGreetings.length > 1 && (
              <div
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-mono-code text-[11px] shrink-0"
                style={{
                  borderColor: 'var(--border-brass)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--brass)',
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setActiveGreetingIdx(
                      (safeGreetingIdx - 1 + openingGreetings.length) % openingGreetings.length
                    )
                  }
                  aria-label="预览上一页开场白"
                  className="p-0.5 hover:opacity-75 cursor-pointer"
                >
                  <ChevronLeft size={12} />
                </button>
                <span>
                  {safeGreetingIdx + 1} / {openingGreetings.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveGreetingIdx((safeGreetingIdx + 1) % openingGreetings.length)
                  }
                  aria-label="预览下一页开场白"
                  className="p-0.5 hover:opacity-75 cursor-pointer"
                >
                  <ChevronRight size={12} />
                </button>
              </div>
            )}
          </div>

          {/* 立体破框立绘 / 头像框预览 */}
          {(avatarUrl.trim() || avatarPopout3d) && (
            <div className="mb-5 pt-4">
              <div className={`mx-auto max-w-[260px] ${avatarPopout3d ? 'nocturne-frame-3d' : ''}`}>
                <div
                  className={`${
                    avatarPopout3d
                      ? 'nocturne-frame-3d-back pt-2 pb-3 px-4 flex flex-col items-center overflow-visible'
                      : 'rounded-2xl border p-3 flex items-center gap-3'
                  }`}
                  style={
                    avatarPopout3d
                      ? undefined
                      : {
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-brass)',
                        }
                  }
                >
                  {avatarUrl.trim() ? (
                    <img
                      src={avatarUrl.trim()}
                      alt={name || '角色立绘预览'}
                      referrerPolicy="no-referrer"
                      className={
                        avatarPopout3d
                          ? 'nocturne-frame-3d-cutout w-36 h-40 object-contain object-bottom'
                          : 'w-14 h-14 rounded-xl object-cover object-top border shrink-0 nocturne-avatar-3d'
                      }
                    />
                  ) : (
                    <div
                      className="nocturne-avatar-3d w-16 h-16 rounded-2xl flex items-center justify-center font-display text-2xl mb-2"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--brass)',
                      }}
                    >
                      {(name || '角').slice(0, 1)}
                    </div>
                  )}
                  <div className={avatarPopout3d ? 'text-center -mt-2 relative z-10' : 'min-w-0 flex-1'}>
                    <p className="font-display text-sm font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
                      {name || '新角色'}
                    </p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--fg-muted)' }}>
                      {subtitle || (avatarPopout3d ? '立体破框立绘预览 · 悬停微倾' : '平面头像预览')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <RichMessageView
            content={previewCombinedOpening}
            role="assistant"
            userName={userName}
            charName={name || '新角色'}
            regexRules={combinedRules}
            theme={theme}
            allowSourceToggle
          />
        </div>
      </div>

      {/* 弹窗 1：批量添加多本世界书 */}
      {showBookPicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          onClick={() => setShowBookPicker(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="添加关联世界书"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border overflow-hidden shadow-2xl flex flex-col max-h-[82vh]"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
          >
            <div
              className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
              style={{ borderColor: 'var(--border-brass)' }}
            >
              <div>
                <h3 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
                  添加关联世界书（可多选）
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  勾选多本后将整本关联，默认开启其中全部条目。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBookPicker(false)}
                className="p-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
              >
                <X size={15} />
              </button>
            </div>

            {worldbookBooks.length > 0 && (
              <div
                className="px-5 py-2.5 border-b flex items-center justify-between gap-2 text-xs shrink-0"
                style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <span style={{ color: 'var(--fg-secondary)' }}>
                  已选 {pickerSelectedBookIds.length} 本待添加
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const available = worldbookBooks
                        .filter((b) => !boundBookIds.includes(b.id))
                        .map((b) => b.id);
                      setPickerSelectedBookIds(available);
                    }}
                    className="underline cursor-pointer"
                    style={{ color: 'var(--brass)' }}
                  >
                    全选未关联
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerSelectedBookIds([])}
                    className="underline cursor-pointer"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    清空
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
              {worldbookBooks.length === 0 ? (
                <p className="text-xs text-center py-8" style={{ color: 'var(--fg-muted)' }}>
                  还没有世界书，请先前往「世界书」创建或导入。
                </p>
              ) : (
                worldbookBooks.map((book) => {
                  const alreadyBound = boundBookIds.includes(book.id);
                  const checked = alreadyBound || pickerSelectedBookIds.includes(book.id);
                  const count = worldbook.filter((wb) => wb.bookId === book.id).length;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      disabled={alreadyBound}
                      onClick={() => togglePickerBook(book.id)}
                      className="w-full text-left px-3.5 py-3 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default"
                      style={{
                        borderColor: checked ? 'var(--accent)' : 'var(--border-brass)',
                        backgroundColor: checked ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: checked ? 'var(--accent)' : 'var(--border-brass)',
                            backgroundColor: checked ? 'var(--accent)' : 'transparent',
                            color: 'var(--accent-fg)',
                          }}
                        >
                          {checked && <Check size={12} />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate" style={{ color: 'var(--fg-primary)' }}>
                            {book.name}
                          </p>
                          <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                            共 {count} 条{!book.enabled ? ' · 整册全局停用' : ''}
                          </p>
                        </div>
                      </div>
                      {alreadyBound && (
                        <span className="text-[11px] font-mono-code shrink-0" style={{ color: 'var(--brass)' }}>
                          已关联
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div
              className="px-5 py-3.5 border-t flex items-center justify-end gap-2.5 shrink-0"
              style={{ borderColor: 'var(--border-brass)' }}
            >
              <button
                type="button"
                onClick={() => setShowBookPicker(false)}
                className="px-4 py-2 text-xs rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
              >
                取消
              </button>
              <button
                type="button"
                onClick={confirmAddBooks}
                className="px-4 py-2 text-xs font-medium rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                确认添加{pickerSelectedBookIds.length > 0 ? `（${pickerSelectedBookIds.length} 本）` : ''}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 弹窗 2：点进某本已关联世界书开关单个条目 */}
      {activeBookId &&
        (() => {
          const book = worldbookBooks.find((b) => b.id === activeBookId);
          if (!book) return null;
          const items = worldbook.filter((wb) => wb.bookId === book.id);
          const onCount = items.filter((wb) => !disabledEntryIds.includes(wb.id)).length;
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
              onClick={() => setActiveBookId(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`${book.name} 条目开关`}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl rounded-2xl border overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
              >
                <div
                  className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
                  style={{ borderColor: 'var(--border-brass)' }}
                >
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold truncate" style={{ color: 'var(--fg-primary)' }}>
                      {book.name} · 条目开关
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                      已开启 {onCount} / {items.length} 条（此处开关仅影响当前角色，不改动世界书本体）
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveBookId(null)}
                    className="p-1.5 rounded-lg border cursor-pointer shrink-0"
                    style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                  >
                    <X size={15} />
                  </button>
                </div>

                {items.length > 0 && (
                  <div
                    className="px-5 py-2.5 border-b flex items-center justify-between gap-2 text-xs shrink-0"
                    style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <span style={{ color: 'var(--fg-secondary)' }}>快速操作</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setAllBookEntriesEnabled(book.id, true)}
                        className="underline cursor-pointer"
                        style={{ color: 'var(--brass)' }}
                      >
                        全部开启
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllBookEntriesEnabled(book.id, false)}
                        className="underline cursor-pointer"
                        style={{ color: 'var(--fg-muted)' }}
                      >
                        全部关闭
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
                  {items.length === 0 ? (
                    <p className="text-xs text-center py-8" style={{ color: 'var(--fg-muted)' }}>
                      这本世界书里暂时还没有条目。
                    </p>
                  ) : (
                    items.map((wb) => {
                      const isOn = !disabledEntryIds.includes(wb.id);
                      return (
                        <div
                          key={wb.id}
                          className="rounded-xl border px-4 py-3 flex items-center justify-between gap-3"
                          style={{
                            borderColor: isOn ? 'var(--border-brass)' : 'transparent',
                            backgroundColor: isOn ? 'var(--bg-elevated)' : 'var(--bg-input)',
                            opacity: isOn ? 1 : 0.68,
                          }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p
                                className="text-sm font-medium truncate"
                                style={{ color: 'var(--fg-primary)' }}
                              >
                                {wb.title}
                              </p>
                              {wb.constant && (
                                <span
                                  className="text-[10px] font-mono-code"
                                  style={{ color: 'var(--brass)' }}
                                >
                                  常驻
                                </span>
                              )}
                              {!wb.enabled && (
                                <span
                                  className="text-[10px] font-mono-code"
                                  style={{ color: 'var(--danger)' }}
                                >
                                  全局已停用
                                </span>
                              )}
                            </div>
                            <p
                              className="text-[11px] truncate mt-0.5"
                              style={{ color: 'var(--fg-muted)' }}
                            >
                              {wb.keywords.length > 0
                                ? `关键词：${wb.keywords.join(' / ')}`
                                : wb.content.slice(0, 60) || '暂无内容预览'}
                            </p>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={isOn}
                            aria-label={`${isOn ? '关闭' : '开启'} ${wb.title}`}
                            onClick={() => toggleEntryForCharacter(wb.id)}
                            className="relative w-11 h-6 rounded-full border transition-colors shrink-0 cursor-pointer"
                            style={{
                              borderColor: isOn ? 'var(--accent)' : 'var(--border-brass)',
                              backgroundColor: isOn ? 'var(--accent)' : 'var(--bg-surface)',
                            }}
                          >
                            <span
                              className="block w-4 h-4 rounded-full transition-transform"
                              style={{
                                backgroundColor: isOn ? 'var(--accent-fg)' : 'var(--fg-muted)',
                                transform: isOn ? 'translateX(22px)' : 'translateX(3px)',
                              }}
                            />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div
                  className="px-5 py-3.5 border-t flex items-center justify-end shrink-0"
                  style={{ borderColor: 'var(--border-brass)' }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveBookId(null)}
                    className="px-5 py-2 text-xs font-medium rounded-lg cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    完成
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
