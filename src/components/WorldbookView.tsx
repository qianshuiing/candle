import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FolderInput,
  GripVertical,
  Link2,
  Lock,
  LockOpen,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_WORLDBOOK_SYSTEM_RULE } from '../data/defaults';
import { reorderArrayById, useLongPressReorder } from '../hooks/useLongPressReorder';
import type {
  WorldbookBook,
  WorldbookEntry,
  WorldbookEntryStatus,
} from '../types/nocturne';
import { matchWorldbookEntriesDetailed } from '../utils/parser';
import { downloadJsonFile, generateId } from '../utils/storage';
import {
  exportAllWorldbooksToBundle,
  exportAllWorldbooksToTavern,
  exportWorldbookToTavern,
  importWorldbooksFromJson,
} from '../utils/tavernAssets';

interface WorldbookViewProps {
  books: WorldbookBook[];
  entries: WorldbookEntry[];
  onBack: () => void;
  onChange: (books: WorldbookBook[], entries: WorldbookEntry[]) => void;
}

const STATUS_META: Record<
  WorldbookEntryStatus,
  { label: string; color: string; hint: string }
> = {
  fact: {
    label: '既定事实',
    color: 'var(--success)',
    hint: '客观世界观设定，角色与叙事需严格遵守',
  },
  rumor: {
    label: '传闻猜测',
    color: 'var(--brass)',
    hint: '民间流言或主观认知，不得当作客观事实',
  },
  restricted: {
    label: '受限资料',
    color: 'var(--danger)',
    hint: '未解锁前将被引擎拦截，严防提前剧透',
  },
};

export function WorldbookView({ books, entries, onBack, onChange }: WorldbookViewProps) {
  const [activeBookId, setActiveBookId] = useState<string>('');
  const [bookTab, setBookTab] = useState<'entries' | 'rule'>('entries');
  const [selectedEntryId, setSelectedEntryId] = useState<string>('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'constant' | 'rumor' | 'restricted' | 'disabled'>('all');
  const [testInput, setTestInput] = useState('今晚推门走进夜游馆，看见黄铜烛台的火光摇曳。');
  const [showTestPanel, setShowTestPanel] = useState(false);
  const [keywordDraft, setKeywordDraft] = useState('');
  const [refQuery, setRefQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [savedFlash, setSavedFlash] = useState(false);
  const [confirmDeleteBookId, setConfirmDeleteBookId] = useState<string>('');
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  const flashSaved = () => {
    setSavedFlash(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedFlash(false), 1400);
  };

  const activeBook = books.find((b) => b.id === activeBookId) || null;

  const bookEntries = useMemo(() => {
    if (!activeBook) return [];
    return entries.filter((e) => e.bookId === activeBook.id);
  }, [entries, activeBook]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookEntries.filter((e) => {
      if (statusFilter === 'constant' && !e.constant) return false;
      if (statusFilter === 'rumor' && e.status !== 'rumor') return false;
      if (statusFilter === 'restricted' && e.status !== 'restricted') return false;
      if (statusFilter === 'disabled' && e.enabled) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.keywords.some((k) => k.toLowerCase().includes(q)) ||
        e.content.toLowerCase().includes(q) ||
        (e.scopeHint || '').toLowerCase().includes(q)
      );
    });
  }, [bookEntries, query, statusFilter]);

  const selectedEntry = bookEntries.find((e) => e.id === selectedEntryId) || null;

  // 在当前书册视角下，也跑全局引用匹配测试（让跨书引用和受限拦截都能实时反馈）
  const testResult = useMemo(() => {
    return matchWorldbookEntriesDetailed(entries, testInput, undefined, books);
  }, [entries, testInput, books]);

  const categorySuggestions = useMemo(() => {
    const preset = ['场景背景', '人物档案', '组织势力', '世界规则', '物品器物', '剧情秘密'];
    const set = new Set<string>(preset);
    for (const e of entries) {
      if (e.category.trim()) set.add(e.category.trim());
    }
    return Array.from(set);
  }, [entries]);

  const openBook = (book: WorldbookBook) => {
    setActiveBookId(book.id);
    setBookTab('entries');
    setQuery('');
    setRefQuery('');
    setKeywordDraft('');
    setStatusFilter('all');
    setSelectedEntryId('');
    setConfirmDeleteBookId('');
    setConfirmDeleteEntryId('');
    setNotice('');
  };

  const handleCreateBook = () => {
    const now = new Date().toISOString();
    const newBook: WorldbookBook = {
      id: generateId('wb-book'),
      name: `新世界书 · ${books.length + 1}`,
      description: '一组独立的背景资料与设定规则，可在内添加多个条目并自定义总说明。',
      systemRule: DEFAULT_WORLDBOOK_SYSTEM_RULE,
      enabled: true,
      updatedAt: now,
    };
    onChange([newBook, ...books], entries);
    openBook(newBook);
  };

  const updateBook = (bookId: string, patch: Partial<WorldbookBook>) => {
    const now = new Date().toISOString();
    onChange(
      books.map((b) => (b.id === bookId ? { ...b, ...patch, updatedAt: now } : b)),
      entries
    );
    flashSaved();
  };

  const handleDeleteBook = (bookId: string) => {
    const nextBooks = books.filter((b) => b.id !== bookId);
    const nextEntries = entries.filter((e) => e.bookId !== bookId);
    onChange(nextBooks, nextEntries);
    setConfirmDeleteBookId('');
    setActiveBookId('');
    setSelectedEntryId('');
    setNotice('已删除该世界书及其下属条目。');
  };

  const handleExportBook = (book: WorldbookBook) => {
    const items = entries.filter((e) => e.bookId === book.id);
    downloadJsonFile(`nocturne-worldbook-${book.name}.json`, {
      format: 'nocturne-worldbook-v2',
      book,
      entries: items,
    });
    setNotice(`已导出夜游世界书「${book.name}」（共 ${items.length} 条）。`);
  };

  const handleExportTavernBook = (book: WorldbookBook) => {
    const items = entries.filter((e) => e.bookId === book.id);
    downloadJsonFile(
      `tavern-worldinfo-${book.name}.json`,
      exportWorldbookToTavern(book, items)
    );
    setNotice(`已导出酒馆 World Info「${book.name}」（共 ${items.length} 条）。`);
  };

  const handleDuplicateBook = (book: WorldbookBook) => {
    const now = new Date().toISOString();
    const newBookId = generateId('wb-book');
    const copiedBook: WorldbookBook = {
      ...book,
      id: newBookId,
      name: `${book.name}（副本）`,
      updatedAt: now,
    };
    const sourceItems = entries.filter((e) => e.bookId === book.id);
    const idMap = new Map<string, string>();
    for (const item of sourceItems) idMap.set(item.id, generateId('wb'));
    const copiedItems: WorldbookEntry[] = sourceItems.map((item) => ({
      ...item,
      id: idMap.get(item.id)!,
      bookId: newBookId,
      referencedIds: (item.referencedIds || []).map((rid) => idMap.get(rid) || rid),
      updatedAt: now,
    }));
    onChange([copiedBook, ...books], [...copiedItems, ...entries]);
    setNotice(`已复制书册「${copiedBook.name}」（含 ${copiedItems.length} 条）。`);
  };

  const handleDuplicateEntry = (entry: WorldbookEntry) => {
    const now = new Date().toISOString();
    const copied: WorldbookEntry = {
      ...entry,
      id: generateId('wb'),
      title: `${entry.title}（副本）`,
      updatedAt: now,
    };
    onChange(books, [copied, ...entries]);
    setSelectedEntryId(copied.id);
    setNotice(`已复制条目「${copied.title}」。`);
  };

  const handleExportAllBundle = () => {
    if (books.length === 0) return;
    downloadJsonFile(
      `nocturne-worldbooks-all-${books.length}.json`,
      exportAllWorldbooksToBundle(books, entries)
    );
    setNotice(`已全量导出 ${books.length} 册世界书（共 ${entries.length} 条，夜游原生 JSON）。`);
  };

  const handleExportAllTavern = () => {
    if (books.length === 0) return;
    downloadJsonFile(
      `tavern-worldinfo-all-${books.length}.json`,
      exportAllWorldbooksToTavern(books, entries)
    );
    setNotice(`已全量导出 ${books.length} 册世界书（共 ${entries.length} 条，Tavern 兼容 JSON）。`);
  };

  const handleImportBooks = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const importedBooks: WorldbookBook[] = [];
    const importedEntries: WorldbookEntry[] = [];
    const labels = new Set<string>();
    const errors: string[] = [];

    for (const file of files) {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as unknown;
        const fallbackName = file.name.replace(/\.json$/i, '') || '导入世界书';
        const res = importWorldbooksFromJson(parsed, fallbackName);
        importedBooks.push(...res.books);
        importedEntries.push(...res.entries);
        labels.add(res.formatLabel);
      } catch (err) {
        errors.push(
          `${file.name}：${err instanceof Error ? err.message : 'JSON 解析失败'}`
        );
      }
    }

    if (importedBooks.length > 0) {
      onChange([...importedBooks, ...books], [...importedEntries, ...entries]);
      const summary = `已导入 ${Array.from(labels).join(' / ')}：新增 ${importedBooks.length} 册、共 ${importedEntries.length} 条。`;
      setNotice(errors.length > 0 ? `${summary}（部分失败：${errors.join('；')}）` : summary);
    } else if (errors.length > 0) {
      setNotice(`导入失败：${errors.join('；')}`);
    }
    e.target.value = '';
  };

  const handleAddEntry = (position: 'start' | 'end' = 'start') => {
    if (!activeBook) return;
    const now = new Date().toISOString();
    const created: WorldbookEntry = {
      id: generateId('wb'),
      bookId: activeBook.id,
      title: position === 'end' ? `新设定条目 ${bookEntries.length + 1}` : '新设定条目',
      category: '背景资料',
      keywords: ['关键词'],
      constant: false,
      priority: 50,
      status: 'fact',
      unlocked: true,
      scopeHint: '',
      unlockCondition: '',
      referencedIds: [],
      content: '在此填写世界观事实、地点风物、组织规矩或人物关系。',
      enabled: true,
      updatedAt: now,
    };
    const nextEntries = position === 'end' ? [...entries, created] : [created, ...entries];
    onChange(books, nextEntries);
    setSelectedEntryId(created.id);
    setConfirmDeleteEntryId('');
    setKeywordDraft('');
    setBookTab('entries');
  };

  const canReorderEntries =
    Boolean(activeBook) && !query.trim() && statusFilter === 'all' && filteredEntries.length > 1;

  const entryReorder = useLongPressReorder({
    enabled: canReorderEntries,
    onReorder: (fromId, toId, position) => {
      const next = reorderArrayById(entries, fromId, toId, position);
      if (next !== entries) {
        onChange(books, next);
        flashSaved();
      }
    },
  });

  const updateEntryById = (entryId: string, patch: Partial<WorldbookEntry>) => {
    const now = new Date().toISOString();
    onChange(
      books,
      entries.map((e) => (e.id === entryId ? { ...e, ...patch, updatedAt: now } : e))
    );
    flashSaved();
  };

  const updateSelectedEntry = (patch: Partial<WorldbookEntry>) => {
    if (!selectedEntry) return;
    updateEntryById(selectedEntry.id, patch);
  };

  const handleBulkToggleEnabled = (targetEnabled: boolean) => {
    if (filteredEntries.length === 0) return;
    const targetIds = new Set(filteredEntries.map((e) => e.id));
    const now = new Date().toISOString();
    onChange(
      books,
      entries.map((e) =>
        targetIds.has(e.id) ? { ...e, enabled: targetEnabled, updatedAt: now } : e
      )
    );
    flashSaved();
    setNotice(
      `已${targetEnabled ? '启用' : '停用'}当前筛选的 ${filteredEntries.length} 条条目。`
    );
  };

  const handleAddKeywordsFromText = (raw: string) => {
    if (!selectedEntry) return;
    const incoming = raw
      .split(/[，,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    const merged = Array.from(new Set([...selectedEntry.keywords, ...incoming]));
    updateSelectedEntry({ keywords: merged });
    setKeywordDraft('');
  };

  const handleRemoveKeyword = (kw: string) => {
    if (!selectedEntry) return;
    updateSelectedEntry({
      keywords: selectedEntry.keywords.filter((item) => item !== kw),
    });
  };

  const handleMoveEntryToBook = (entryId: string, targetBookId: string) => {
    if (!targetBookId || targetBookId === activeBook?.id) return;
    const targetBook = books.find((b) => b.id === targetBookId);
    updateEntryById(entryId, { bookId: targetBookId });
    const nextInCurrent = entries.find(
      (e) => e.bookId === activeBook?.id && e.id !== entryId
    );
    setSelectedEntryId(nextInCurrent?.id || '');
    setNotice(`已将条目移动至「${targetBook?.name || '目标书册'}」。`);
  };

  const handleDeleteEntry = (id: string) => {
    const nextEntries = entries
      .filter((e) => e.id !== id)
      .map((e) => ({
        ...e,
        referencedIds: (e.referencedIds || []).filter((rid) => rid !== id),
      }));
    onChange(books, nextEntries);
    setConfirmDeleteEntryId('');
    if (selectedEntryId === id) {
      const nextInBook = nextEntries.find((e) => e.bookId === activeBook?.id);
      setSelectedEntryId(nextInBook?.id || '');
    }
    setNotice('已删除该条目。');
  };

  const toggleReferencedId = (targetId: string) => {
    if (!selectedEntry) return;
    const current = selectedEntry.referencedIds || [];
    const next = current.includes(targetId)
      ? current.filter((id) => id !== targetId)
      : [...current, targetId];
    updateSelectedEntry({ referencedIds: next });
  };

  // ==================== 视图一：书册卡片总览 ====================
  if (!activeBook) {
    const totalEnabledEntries = entries.filter((e) => {
      const b = books.find((bk) => bk.id === e.bookId);
      return e.enabled && (b ? b.enabled : true);
    }).length;

    return (
      <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-6 py-7 sm:py-10 animate-fade-rise">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1
              className="font-display text-2xl sm:text-3xl font-semibold"
              style={{ color: 'var(--fg-primary)' }}
            >
              世界书
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--fg-secondary)' }}>
              每册世界书包含一份「读取与调用总说明」与多个独立条目 · 当前 {books.length} 册 /{' '}
              {totalEnabledEntries} 条生效
            </p>
          </div>

          <div
            className="nocturne-tab-group inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              multiple
              onChange={(e) => void handleImportBooks(e)}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--fg-primary)',
              }}
              title="支持一次导入多个 JSON：夜游单本/全量包、Tavern World Info 单本/合集"
            >
              <Upload size={13} />
              <span>导入 JSON（单本/全量）</span>
            </button>
            {books.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportAllTavern}
                  className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border whitespace-nowrap shrink-0 cursor-pointer"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--brass)',
                  }}
                  title="将全部世界书合并导出为 Tavern World Info 兼容 JSON"
                >
                  <Download size={13} />
                  <span>全量酒馆 JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportAllBundle}
                  className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border whitespace-nowrap shrink-0 cursor-pointer"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--fg-secondary)',
                  }}
                  title="将全部世界书无损导出为夜游原生 JSON 合集"
                >
                  <Download size={13} />
                  <span>全量夜游 JSON</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleCreateBook}
              className="nocturne-tab-btn nocturne-tab-btn-active inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus size={14} />
              <span>新建世界书</span>
            </button>
          </div>
        </div>

        {notice && (
          <div
            className="mb-5 px-4 py-2.5 rounded-lg text-xs border flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-brass)',
              color: 'var(--fg-secondary)',
            }}
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="underline cursor-pointer"
              style={{ color: 'var(--brass)' }}
            >
              关闭
            </button>
          </div>
        )}

        {books.length === 0 ? (
          <div className="nocturne-panel rounded-xl p-12 text-center">
            <BookOpen size={28} className="mx-auto mb-3 opacity-60" style={{ color: 'var(--brass)' }} />
            <p className="text-sm mb-4" style={{ color: 'var(--fg-secondary)' }}>
              还没有创建任何世界书书册，点击右上角「新建世界书」开始。
            </p>
            <button
              type="button"
              onClick={handleCreateBook}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus size={14} />
              <span>新建第一册世界书</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {books.map((book) => {
              const items = entries.filter((e) => e.bookId === book.id);
              const enabledCount = items.filter((e) => e.enabled).length;
              const constantCount = items.filter((e) => e.enabled && e.constant).length;
              const restrictedLockedCount = items.filter(
                (e) => e.enabled && e.status === 'restricted' && !e.unlocked
              ).length;

              return (
                <div
                  key={book.id}
                  className="group nocturne-panel nocturne-card nocturne-feature-card relative overflow-hidden rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="nocturne-feature-card-icon w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'var(--brass-glow)',
                          color: 'var(--brass)',
                          border: '1px solid var(--border-brass)',
                        }}
                      >
                        <BookOpen size={18} />
                      </div>
                      <div className="min-w-0">
                        <h2
                          className="font-display text-lg font-semibold truncate"
                          style={{ color: 'var(--fg-primary)' }}
                        >
                          {book.name}
                        </h2>
                        <p className="text-xs mt-0.5 font-mono-code" style={{ color: 'var(--fg-muted)' }}>
                          {enabledCount}/{items.length} 条启用
                          {constantCount > 0 ? ` · ${constantCount} 常驻` : ''}
                          {restrictedLockedCount > 0 ? ` · ${restrictedLockedCount} 未解锁` : ''}
                        </p>
                      </div>
                    </div>

                    <label
                      className="inline-flex items-center gap-1.5 text-[11px] shrink-0 cursor-pointer"
                      style={{ color: book.enabled ? 'var(--success)' : 'var(--fg-muted)' }}
                    >
                      <input
                        type="checkbox"
                        checked={book.enabled}
                        onChange={(e) => updateBook(book.id, { enabled: e.target.checked })}
                        className="accent-[#c9a26b] w-3.5 h-3.5"
                      />
                      <span>{book.enabled ? '启用中' : '已停用'}</span>
                    </label>
                  </div>

                  <p className="text-sm leading-relaxed line-clamp-2" style={{ color: 'var(--fg-secondary)' }}>
                    {book.description || '点击进入编辑总说明与下属条目。'}
                  </p>

                  <div
                    className="pt-3.5 border-t flex items-center justify-between gap-3"
                    style={{ borderColor: 'var(--border-brass)' }}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--fg-muted)' }}>
                      <ScrollText size={13} style={{ color: 'var(--brass)' }} />
                      <span>{book.systemRule.trim() ? '已配置总说明规则' : '未填写总说明'}</span>
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDuplicateBook(book)}
                        title="复制书册"
                        className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: 'var(--fg-secondary)' }}
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportTavernBook(book)}
                        title="导出单本酒馆 World Info JSON"
                        className="px-2 py-1 text-[11px] rounded border inline-flex items-center gap-1 cursor-pointer"
                        style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                      >
                        <Download size={11} />
                        <span>酒馆</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportBook(book)}
                        title="导出单本夜游原生 JSON"
                        className="px-2 py-1 text-[11px] rounded border inline-flex items-center gap-1 cursor-pointer"
                        style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                      >
                        <Download size={11} />
                        <span>夜游</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openBook(book)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                      >
                        <span>进入书册</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ==================== 视图二：书册详情（总说明 + 条目列表） ====================
  return (
    <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 py-7 sm:py-10 animate-fade-rise">
      {/* 页头 */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              setActiveBookId('');
              setConfirmDeleteBookId('');
            }}
            className="inline-flex items-center gap-1.5 text-xs mb-2 hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--brass)' }}
          >
            <ArrowLeft size={14} />
            <span>返回书册总览</span>
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={activeBook.name}
              onChange={(e) => updateBook(activeBook.id, { name: e.target.value })}
              className="font-display text-2xl sm:text-3xl font-semibold bg-transparent border-b border-transparent focus:border-[var(--brass)] outline-none min-w-0 max-w-full"
              style={{ color: 'var(--fg-primary)' }}
              aria-label="书册名称"
            />
            <label
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border cursor-pointer"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-surface)',
                color: activeBook.enabled ? 'var(--success)' : 'var(--fg-muted)',
              }}
            >
              <input
                type="checkbox"
                checked={activeBook.enabled}
                onChange={(e) => updateBook(activeBook.id, { enabled: e.target.checked })}
                className="accent-[#c9a26b]"
              />
              <span>{activeBook.enabled ? '整册启用' : '整册停用'}</span>
            </label>
            {savedFlash && (
              <span
                className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--success)',
                  border: '1px solid var(--border-brass)',
                }}
              >
                <Check size={11} />
                <span>已自动保存</span>
              </span>
            )}
          </div>
          <input
            type="text"
            value={activeBook.description}
            onChange={(e) => updateBook(activeBook.id, { description: e.target.value })}
            placeholder="补充这册世界书的简短简介..."
            className="w-full max-w-2xl text-sm mt-1.5 bg-transparent border-b border-transparent focus:border-[var(--border-brass)] outline-none"
            style={{ color: 'var(--fg-secondary)' }}
          />
        </div>

        <div
          className="nocturne-tab-group inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border shrink-0"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
        >
          <button
            type="button"
            onClick={() => handleDuplicateBook(activeBook)}
            className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border cursor-pointer"
            style={{
              borderColor: 'var(--border-brass)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--fg-secondary)',
            }}
          >
            <Copy size={13} />
            <span>复制</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportTavernBook(activeBook)}
            className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border cursor-pointer"
            style={{
              borderColor: 'var(--border-brass)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--brass)',
            }}
          >
            <Download size={13} />
            <span>酒馆导出</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportBook(activeBook)}
            className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border cursor-pointer"
            style={{
              borderColor: 'var(--border-brass)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--fg-secondary)',
            }}
          >
            <Download size={13} />
            <span>夜游导出</span>
          </button>

          {confirmDeleteBookId === activeBook.id ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleDeleteBook(activeBook.id)}
                className="nocturne-tab-btn px-3 py-2 text-xs rounded-md cursor-pointer"
                style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
              >
                确认删除
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteBookId('')}
                className="nocturne-tab-btn px-2.5 py-2 text-xs rounded-md border cursor-pointer"
                style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
              >
                取消
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteBookId(activeBook.id)}
              className="nocturne-tab-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border cursor-pointer"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--danger)',
              }}
            >
              <Trash2 size={13} />
              <span>删册</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleAddEntry('start')}
            className="nocturne-tab-btn nocturne-tab-btn-active inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus size={14} />
            <span>新增条目</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className="mb-5 px-4 py-2.5 rounded-lg text-xs border flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-brass)',
            color: 'var(--fg-secondary)',
          }}
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="underline cursor-pointer"
            style={{ color: 'var(--brass)' }}
          >
            关闭
          </button>
        </div>
      )}

      {/* 切换栏：条目管理 / 总说明 */}
      <div
        className="nocturne-tab-group inline-flex flex-wrap items-center gap-1 p-1 rounded-lg border mb-6"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
      >
        <button
          type="button"
          onClick={() => setBookTab('entries')}
          className={`nocturne-tab-btn ${
            bookTab === 'entries' ? 'nocturne-tab-btn-active ' : ''
          }inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-md transition-colors cursor-pointer`}
          style={{
            backgroundColor: bookTab === 'entries' ? 'var(--bg-elevated)' : 'transparent',
            color: bookTab === 'entries' ? 'var(--fg-primary)' : 'var(--fg-muted)',
          }}
        >
          <BookOpen size={13} />
          <span>条目列表（{bookEntries.length}）</span>
        </button>
        <button
          type="button"
          onClick={() => setBookTab('rule')}
          className={`nocturne-tab-btn ${
            bookTab === 'rule' ? 'nocturne-tab-btn-active ' : ''
          }inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-md transition-colors cursor-pointer`}
          style={{
            backgroundColor: bookTab === 'rule' ? 'var(--bg-elevated)' : 'transparent',
            color: bookTab === 'rule' ? 'var(--fg-primary)' : 'var(--fg-muted)',
          }}
        >
          <ScrollText size={13} />
          <span>总说明（读取与调用规则）</span>
        </button>
      </div>

      {/* 子视图 A：总说明 */}
      {bookTab === 'rule' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-4">
            <div
              className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
              style={{ borderColor: 'var(--border-brass)' }}
            >
              <div>
                <h2
                  className="font-display text-base font-semibold"
                  style={{ color: 'var(--fg-primary)' }}
                >
                  总说明（World Info System）
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  当本册任意条目在对话中被激活时，此总说明将一并注入给模型作为读取与叙事守则
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateBook(activeBook.id, { systemRule: DEFAULT_WORLDBOOK_SYSTEM_RULE });
                  setNotice('已恢复默认的七条世界书读取与调用规则。');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                style={{
                  borderColor: 'var(--border-brass)',
                  color: 'var(--brass)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                <RotateCcw size={12} />
                <span>恢复默认规则</span>
              </button>
            </div>

            <textarea
              rows={20}
              value={activeBook.systemRule}
              onChange={(e) => updateBook(activeBook.id, { systemRule: e.target.value })}
              className="w-full px-4 py-3 text-xs sm:text-sm leading-relaxed font-mono-code rounded-lg border outline-none resize-y"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-brass)',
                color: 'var(--fg-primary)',
              }}
            />
          </div>

          <div className="lg:col-span-4 flex flex-col gap-4">
            <div className="nocturne-panel rounded-xl p-5 flex flex-col gap-3">
              <h3 className="font-display text-sm font-semibold" style={{ color: 'var(--brass)' }}>
                冲突裁决优先级
              </h3>
              <ol className="flex flex-col gap-2 text-xs leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                {[
                  '1. 系统级安全与运行规则',
                  '2. 当前角色的核心设定与强制行为规则',
                  '3. 当前剧情已经确认的事实',
                  '4. 已激活的世界书条目',
                  '5. 临时创作与合理补充',
                ].map((line) => (
                  <li
                    key={line}
                    className="px-3 py-2 rounded-lg border"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-brass)',
                    }}
                  >
                    {line}
                  </li>
                ))}
              </ol>
            </div>

            <div className="nocturne-panel rounded-xl p-5 flex flex-col gap-2 text-xs leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
              <h3 className="font-display text-sm font-semibold mb-1" style={{ color: 'var(--brass)' }}>
                调用引擎已内置能力
              </h3>
              <p>• 按需读取：仅在常驻或关键词命中时才注入，避免整本硬塞。</p>
              <p>• 关联引用：条目 A 命中后，会自动连带读取其引用的有效条目。</p>
              <p>• 信息边界：标为「受限资料」且未解锁的条目会被直接拦截，严防剧透。</p>
              <p>• 事实/传闻区分：提示词中自动标注条目性质与知晓范围。</p>
            </div>
          </div>
        </div>
      ) : (
        /* 子视图 B：条目管理与实时调用测试 */
        <>
          {/* 可折叠实时调用测试条 */}
          <div className="nocturne-panel rounded-xl mb-5 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTestPanel((v) => !v)}
              className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-xs font-medium" style={{ color: 'var(--brass)' }}>
                  调用测试模拟器
                </span>
                <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                  当前模拟命中 {testResult.matched.length} 条
                  {testResult.blockedRestricted.length > 0
                    ? ` · 拦截受限 ${testResult.blockedRestricted.length} 条`
                    : ''}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] shrink-0" style={{ color: 'var(--fg-secondary)' }}>
                <span>{showTestPanel ? '收起' : '展开测试'}</span>
                {showTestPanel ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </span>
            </button>
            {showTestPanel && (
              <div className="px-4 sm:px-5 pb-4 pt-1 border-t" style={{ borderColor: 'var(--border-brass)' }}>
                <input
                  type="text"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder="输入一段模拟对话文本，查看按需命中、引用连带与受限拦截情况..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg outline-none border mt-2"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
                <div className="mt-2.5 flex flex-col gap-1 text-xs" style={{ color: 'var(--fg-muted)' }}>
                  <p>
                    命中生效 {testResult.matched.length} 条：
                    {testResult.matched.length > 0
                      ? testResult.matched
                          .map((m) => {
                            const r = testResult.reasons[m.id];
                            const tag =
                              r?.reason === 'constant'
                                ? '常驻'
                                : r?.reason === 'referenced'
                                ? `引用自「${r.referencedByTitle}」`
                                : `关键词:${r?.matchedKeywords?.join('/')}`;
                            return `「${m.title}」(${tag})`;
                          })
                          .join(' · ')
                      : '无匹配条目'}
                  </p>
                  {testResult.blockedRestricted.length > 0 && (
                    <p style={{ color: 'var(--danger)' }}>
                      已拦截未解锁受限条目 {testResult.blockedRestricted.length} 条：
                      {testResult.blockedRestricted.map((b) => `「${b.title}」`).join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {/* 筛选与批量操作工具栏 */}
            <div className="flex flex-col gap-2">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--fg-muted)' }}
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="筛选标题、分类、关键词或知晓范围"
                  className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: '全部' },
                      { id: 'constant', label: '常驻' },
                      { id: 'rumor', label: '传闻' },
                      { id: 'restricted', label: '受限' },
                      { id: 'disabled', label: '已停用' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className="px-2.5 py-1 text-[11px] rounded-md border cursor-pointer"
                      style={{
                        borderColor:
                          statusFilter === f.id ? 'var(--accent)' : 'var(--border-brass)',
                        backgroundColor:
                          statusFilter === f.id ? 'var(--bg-elevated)' : 'transparent',
                        color:
                          statusFilter === f.id ? 'var(--fg-primary)' : 'var(--fg-muted)',
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  {selectedEntry && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEntryId('');
                        setConfirmDeleteEntryId('');
                      }}
                      className="px-2 py-0.5 rounded border hover:opacity-85 cursor-pointer"
                      style={{ borderColor: 'var(--border-brass)', color: 'var(--brass)' }}
                    >
                      收起当前
                    </button>
                  )}
                  {filteredEntries.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleBulkToggleEnabled(true)}
                        className="px-2 py-0.5 rounded border hover:opacity-85 cursor-pointer"
                        style={{ borderColor: 'var(--border-brass)', color: 'var(--success)' }}
                      >
                        全开
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkToggleEnabled(false)}
                        className="px-2 py-0.5 rounded border hover:opacity-85 cursor-pointer"
                        style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
                      >
                        全关
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {filteredEntries.length > 0 && (
              <p className="text-[11px] px-1" style={{ color: 'var(--fg-muted)' }}>
                点击条目即可直接展开修改
                {filteredEntries.length > 1
                  ? canReorderEntries
                    ? ' · 长按条目或拖动左侧手柄可移动调整顺序'
                    : ' · 清空搜索与筛选后可长按拖拽调整顺序'
                  : ''}
              </p>
            )}

            <datalist id="nocturne-wb-categories">
              {categorySuggestions.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>

            {filteredEntries.length === 0 ? (
              <div className="nocturne-panel rounded-xl p-8 text-center">
                <BookOpen
                  size={22}
                  className="mx-auto mb-2 opacity-50"
                  style={{ color: 'var(--brass)' }}
                />
                <p className="text-xs" style={{ color: 'var(--fg-secondary)' }}>
                  当前筛选下暂无条目
                </p>
              </div>
            ) : (
              <div ref={entryReorder.containerRef} className="flex flex-col gap-3">
                {filteredEntries.map((entry) => {
                  const isExpanded = entry.id === selectedEntryId;
                  const reason = testResult.reasons[entry.id];
                  const blocked = testResult.blockedRestricted.some((b) => b.id === entry.id);
                  const st = entry.status || 'fact';
                  const stMeta = STATUS_META[st];
                  const isDraggingThis = entryReorder.draggingId === entry.id;
                  const isOverBefore =
                    entryReorder.isDragging &&
                    entryReorder.overId === entry.id &&
                    entryReorder.draggingId !== entry.id &&
                    entryReorder.dropPosition === 'before';
                  const isOverAfter =
                    entryReorder.isDragging &&
                    entryReorder.overId === entry.id &&
                    entryReorder.draggingId !== entry.id &&
                    entryReorder.dropPosition === 'after';

                  return (
                    <div key={entry.id} data-reorder-id={entry.id} className="relative">
                      {isOverBefore && (
                        <div
                          className="absolute -top-1.5 left-2 right-2 h-0.5 rounded-full pointer-events-none z-10"
                          style={{ backgroundColor: 'var(--accent)' }}
                        />
                      )}
                      <div
                        className={`rounded-xl border transition-all overflow-hidden ${
                          isDraggingThis ? 'scale-[1.01] shadow-xl z-20 relative' : ''
                        }`}
                        style={{
                          backgroundColor: isExpanded ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                          borderColor: isDraggingThis
                            ? 'var(--brass)'
                            : isExpanded
                            ? 'var(--accent)'
                            : 'var(--border-brass)',
                          opacity: isDraggingThis ? 0.94 : entry.enabled || isExpanded ? 1 : 0.72,
                          boxShadow: isDraggingThis
                            ? '0 10px 28px rgba(0,0,0,0.34)'
                            : undefined,
                        }}
                      >
                        {/* 折叠/展开头部 */}
                        <div
                          onPointerDown={(e) => entryReorder.startLongPress(entry.id, e)}
                          onClick={() => {
                            if (entryReorder.shouldSuppressClick()) return;
                            setConfirmDeleteEntryId('');
                            setKeywordDraft('');
                            setRefQuery('');
                            setSelectedEntryId((prev) => (prev === entry.id ? '' : entry.id));
                          }}
                          role="button"
                          tabIndex={0}
                          aria-expanded={isExpanded}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setConfirmDeleteEntryId('');
                              setKeywordDraft('');
                              setSelectedEntryId((prev) => (prev === entry.id ? '' : entry.id));
                            }
                          }}
                          className="text-left p-4 cursor-pointer select-none"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                              {canReorderEntries && (
                                <span
                                  data-drag-handle="true"
                                  className="mt-0.5 -ml-1 p-0.5 rounded touch-none cursor-grab active:cursor-grabbing opacity-55 hover:opacity-100 shrink-0"
                                  style={{ color: 'var(--fg-muted)' }}
                                  title="按住拖动调整顺序"
                                >
                                  <GripVertical size={13} />
                                </span>
                              )}
                              <input
                                type="checkbox"
                                checked={entry.enabled}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  updateEntryById(entry.id, { enabled: e.target.checked })
                                }
                                className="accent-[#c9a26b] mt-0.5 w-3.5 h-3.5 shrink-0 cursor-pointer"
                                title={entry.enabled ? '点击停用此条目' : '点击启用此条目'}
                                aria-label={`切换条目 ${entry.title} 启用状态`}
                              />
                              <h3
                                className="font-display text-sm font-semibold inline-flex items-center gap-1.5 min-w-0 break-words"
                                style={{ color: 'var(--fg-primary)' }}
                              >
                                {st === 'restricted' &&
                                  (entry.unlocked ? (
                                    <LockOpen size={12} className="shrink-0" style={{ color: 'var(--success)' }} />
                                  ) : (
                                    <Lock size={12} className="shrink-0" style={{ color: 'var(--danger)' }} />
                                  ))}
                                <span className="truncate">{entry.title}</span>
                              </h3>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className="text-[11px] whitespace-nowrap"
                                style={{
                                  color: !entry.enabled || !activeBook.enabled
                                    ? 'var(--fg-muted)'
                                    : blocked
                                    ? 'var(--danger)'
                                    : reason
                                    ? 'var(--success)'
                                    : 'var(--fg-muted)',
                                }}
                              >
                                {!activeBook.enabled
                                  ? '书册停用'
                                  : !entry.enabled
                                  ? '已停用'
                                  : blocked
                                  ? '未解锁拦截'
                                  : reason
                                  ? reason.reason === 'referenced'
                                    ? '引用命中'
                                    : '已命中'
                                  : entry.constant
                                  ? '常驻'
                                  : '待触发'}
                              </span>
                              <span style={{ color: 'var(--fg-muted)' }}>
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-1 pl-5">
                            <p
                              className="text-[11px] font-mono-code truncate"
                              style={{ color: 'var(--fg-muted)' }}
                            >
                              <span style={{ color: stMeta.color }}>{stMeta.label}</span>
                              {' · '}
                              {entry.category} · 权重 {entry.priority}
                              {(entry.referencedIds?.length || 0) > 0
                                ? ` · 引用 ${entry.referencedIds!.length}`
                                : ''}
                            </p>
                            {st === 'restricted' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateEntryById(entry.id, { unlocked: !entry.unlocked });
                                }}
                                className="text-[10px] px-1.5 py-0.5 rounded border shrink-0 cursor-pointer"
                                style={{
                                  borderColor: entry.unlocked ? 'var(--success)' : 'var(--danger)',
                                  color: entry.unlocked ? 'var(--success)' : 'var(--danger)',
                                }}
                              >
                                {entry.unlocked ? '锁定' : '解锁'}
                              </button>
                            )}
                          </div>

                          {!isExpanded && (
                            <p
                              className="text-xs mt-2 pl-5 line-clamp-2"
                              style={{ color: 'var(--fg-secondary)' }}
                            >
                              {entry.content}
                            </p>
                          )}
                        </div>

                        {/* 就地展开的完整编辑区 */}
                        {isExpanded && (
                          <div
                            data-no-drag="true"
                            className="px-4 sm:px-5 pb-5 pt-4 border-t flex flex-col gap-4 select-text"
                            style={{
                              borderColor: 'var(--border-brass)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {books.length > 1 && (
                                  <label
                                    className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md border"
                                    style={{
                                      borderColor: 'var(--border-brass)',
                                      backgroundColor: 'var(--bg-elevated)',
                                      color: 'var(--fg-secondary)',
                                    }}
                                    title="将此条目移动到其他世界书"
                                  >
                                    <FolderInput size={11} style={{ color: 'var(--brass)' }} />
                                    <select
                                      value={entry.bookId}
                                      onChange={(e) =>
                                        handleMoveEntryToBook(entry.id, e.target.value)
                                      }
                                      className="bg-transparent outline-none cursor-pointer max-w-[140px] truncate"
                                      aria-label="移动到其他书册"
                                    >
                                      {books.map((bk) => (
                                        <option key={bk.id} value={bk.id} style={{ color: '#111' }}>
                                          {bk.name}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                )}
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateEntry(entry)}
                                  className="inline-flex items-center gap-1 text-xs cursor-pointer hover:opacity-80"
                                  style={{ color: 'var(--brass)' }}
                                >
                                  <Copy size={13} />
                                  <span>复制条目</span>
                                </button>
                                {confirmDeleteEntryId === entry.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteEntry(entry.id)}
                                      className="px-2.5 py-1 text-[11px] rounded-md cursor-pointer"
                                      style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
                                    >
                                      确认删除
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteEntryId('')}
                                      className="px-2 py-1 text-[11px] rounded-md border cursor-pointer"
                                      style={{
                                        borderColor: 'var(--border-brass)',
                                        color: 'var(--fg-secondary)',
                                      }}
                                    >
                                      取消
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteEntryId(entry.id)}
                                    className="inline-flex items-center gap-1 text-xs cursor-pointer hover:opacity-80"
                                    style={{ color: 'var(--danger)' }}
                                  >
                                    <Trash2 size={13} />
                                    <span>删除</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                                  条目标题
                                </label>
                                <input
                                  type="text"
                                  value={entry.title}
                                  onChange={(e) =>
                                    updateEntryById(entry.id, { title: e.target.value })
                                  }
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
                                  分类（地点/人物/规则/组织/物品等）
                                </label>
                                <input
                                  type="text"
                                  list="nocturne-wb-categories"
                                  value={entry.category}
                                  onChange={(e) =>
                                    updateEntryById(entry.id, { category: e.target.value })
                                  }
                                  className="w-full px-3 py-2 text-sm rounded-lg border outline-none"
                                  style={{
                                    backgroundColor: 'var(--bg-input)',
                                    borderColor: 'var(--border-brass)',
                                    color: 'var(--fg-primary)',
                                  }}
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                              <div>
                                <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                                  条目性质
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                  {(['fact', 'rumor', 'restricted'] as const).map((itemSt) => {
                                    const activeSt = (entry.status || 'fact') === itemSt;
                                    return (
                                      <button
                                        key={itemSt}
                                        type="button"
                                        onClick={() => updateEntryById(entry.id, { status: itemSt })}
                                        className="px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                                        style={{
                                          borderColor: activeSt
                                            ? STATUS_META[itemSt].color
                                            : 'var(--border-brass)',
                                          backgroundColor: activeSt
                                            ? 'var(--bg-elevated)'
                                            : 'transparent',
                                          color: activeSt
                                            ? STATUS_META[itemSt].color
                                            : 'var(--fg-secondary)',
                                        }}
                                      >
                                        {STATUS_META[itemSt].label}
                                      </button>
                                    );
                                  })}
                                </div>
                                <p className="text-[11px] mt-1.5" style={{ color: 'var(--fg-muted)' }}>
                                  {STATUS_META[entry.status || 'fact'].hint}
                                </p>
                              </div>

                              {entry.status === 'restricted' && (
                                <div className="pt-5">
                                  <label
                                    className="inline-flex items-center gap-2 text-xs px-3 py-2 rounded-lg border cursor-pointer"
                                    style={{
                                      borderColor: entry.unlocked
                                        ? 'var(--success)'
                                        : 'var(--danger)',
                                      backgroundColor: 'var(--bg-elevated)',
                                      color: entry.unlocked ? 'var(--success)' : 'var(--danger)',
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={Boolean(entry.unlocked)}
                                      onChange={(e) =>
                                        updateEntryById(entry.id, { unlocked: e.target.checked })
                                      }
                                      className="accent-[#c9a26b]"
                                    />
                                    <span>
                                      {entry.unlocked
                                        ? '已解锁（允许被剧情调用）'
                                        : '未解锁（引擎拦截，禁止泄露）'}
                                    </span>
                                  </label>
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                              <div className="sm:col-span-2">
                                <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                                  触发关键词（回车或逗号添加，点击 × 移除）
                                </label>
                                <div
                                  className="w-full px-2.5 py-2 rounded-lg border flex flex-wrap items-center gap-1.5"
                                  style={{
                                    backgroundColor: 'var(--bg-input)',
                                    borderColor: 'var(--border-brass)',
                                  }}
                                >
                                  {entry.keywords.map((kw) => (
                                    <span
                                      key={kw}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs border"
                                      style={{
                                        backgroundColor: 'var(--bg-elevated)',
                                        borderColor: 'var(--border-brass)',
                                        color: 'var(--fg-primary)',
                                      }}
                                    >
                                      <span>{kw}</span>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveKeyword(kw)}
                                        className="opacity-70 hover:opacity-100 cursor-pointer"
                                        aria-label={`移除关键词 ${kw}`}
                                      >
                                        <X size={11} />
                                      </button>
                                    </span>
                                  ))}
                                  <input
                                    type="text"
                                    value={keywordDraft}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (/[，,]/.test(val)) {
                                        handleAddKeywordsFromText(val);
                                      } else {
                                        setKeywordDraft(val);
                                      }
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddKeywordsFromText(keywordDraft);
                                      } else if (
                                        e.key === 'Backspace' &&
                                        !keywordDraft &&
                                        entry.keywords.length > 0
                                      ) {
                                        handleRemoveKeyword(
                                          entry.keywords[entry.keywords.length - 1]
                                        );
                                      }
                                    }}
                                    onBlur={() => {
                                      if (keywordDraft.trim()) handleAddKeywordsFromText(keywordDraft);
                                    }}
                                    placeholder="输入关键词按回车..."
                                    className="flex-1 min-w-[120px] bg-transparent outline-none text-xs py-0.5"
                                    style={{ color: 'var(--fg-primary)' }}
                                  />
                                </div>
                              </div>
                              <div>
                                <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                                  优先级（0–100）
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={entry.priority}
                                  onChange={(e) =>
                                    updateEntryById(entry.id, {
                                      priority: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                                    })
                                  }
                                  className="w-full px-3 py-2 text-sm rounded-lg border outline-none font-mono-code"
                                  style={{
                                    backgroundColor: 'var(--bg-input)',
                                    borderColor: 'var(--border-brass)',
                                    color: 'var(--fg-primary)',
                                  }}
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                                  知晓范围 / 信息边界
                                </label>
                                <input
                                  type="text"
                                  value={entry.scopeHint || ''}
                                  onChange={(e) =>
                                    updateEntryById(entry.id, { scopeHint: e.target.value })
                                  }
                                  placeholder="例：公开常识 / 仅内部成员知晓"
                                  className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
                                  style={{
                                    backgroundColor: 'var(--bg-input)',
                                    borderColor: 'var(--border-brass)',
                                    color: 'var(--fg-primary)',
                                  }}
                                />
                              </div>
                              <div>
                                <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                                  解锁/调用条件备注
                                </label>
                                <input
                                  type="text"
                                  value={entry.unlockCondition || ''}
                                  onChange={(e) =>
                                    updateEntryById(entry.id, { unlockCondition: e.target.value })
                                  }
                                  placeholder="例：好感达到信任或打开暗阁后"
                                  className="w-full px-3 py-2 text-xs rounded-lg border outline-none"
                                  style={{
                                    backgroundColor: 'var(--bg-input)',
                                    borderColor: 'var(--border-brass)',
                                    color: 'var(--fg-primary)',
                                  }}
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-6 py-1">
                              <label
                                className="inline-flex items-center gap-2 text-xs cursor-pointer"
                                style={{ color: 'var(--fg-primary)' }}
                              >
                                <input
                                  type="checkbox"
                                  checked={entry.enabled}
                                  onChange={(e) =>
                                    updateEntryById(entry.id, { enabled: e.target.checked })
                                  }
                                  className="accent-[#c9a26b] w-4 h-4"
                                />
                                <span>启用此条目</span>
                              </label>
                              <label
                                className="inline-flex items-center gap-2 text-xs cursor-pointer"
                                style={{ color: 'var(--fg-primary)' }}
                              >
                                <input
                                  type="checkbox"
                                  checked={entry.constant}
                                  onChange={(e) =>
                                    updateEntryById(entry.id, { constant: e.target.checked })
                                  }
                                  className="accent-[#c9a26b] w-4 h-4"
                                />
                                <span>常驻注入（无需关键词）</span>
                              </label>
                            </div>

                            <div>
                              <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                                设定正文
                              </label>
                              <textarea
                                rows={7}
                                value={entry.content}
                                onChange={(e) =>
                                  updateEntryById(entry.id, { content: e.target.value })
                                }
                                className="w-full px-3.5 py-2.5 text-sm leading-relaxed rounded-lg border outline-none resize-y"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--border-brass)',
                                  color: 'var(--fg-primary)',
                                }}
                              />
                            </div>

                            <div className="pt-3 border-t" style={{ borderColor: 'var(--border-brass)' }}>
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--brass)' }}>
                                  <Link2 size={13} />
                                  <span>引用关联条目（命中时自动连带读取）</span>
                                </div>
                                {entries.length > 6 && (
                                  <input
                                    type="text"
                                    value={refQuery}
                                    onChange={(e) => setRefQuery(e.target.value)}
                                    placeholder="搜索可引用条目..."
                                    className="px-2.5 py-1 text-[11px] rounded-md border outline-none w-40"
                                    style={{
                                      backgroundColor: 'var(--bg-input)',
                                      borderColor: 'var(--border-brass)',
                                      color: 'var(--fg-primary)',
                                    }}
                                  />
                                )}
                              </div>
                              {entries.filter((e) => e.id !== entry.id).length === 0 ? (
                                <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                                  暂无其他可引用条目，添加更多条目后可在此建立联动关系。
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-1">
                                  {entries
                                    .filter((e) => e.id !== entry.id)
                                    .filter((other) => {
                                      const rq = refQuery.trim().toLowerCase();
                                      if (!rq) return true;
                                      const otherBook = books.find((b) => b.id === other.bookId);
                                      return (
                                        other.title.toLowerCase().includes(rq) ||
                                        (otherBook?.name || '').toLowerCase().includes(rq)
                                      );
                                    })
                                    .map((other) => {
                                      const checked = (entry.referencedIds || []).includes(
                                        other.id
                                      );
                                      const otherBook = books.find((b) => b.id === other.bookId);
                                      return (
                                        <label
                                          key={other.id}
                                          className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-lg border cursor-pointer"
                                          style={{
                                            borderColor: checked
                                              ? 'var(--accent)'
                                              : 'var(--border-brass)',
                                            backgroundColor: checked
                                              ? 'var(--bg-elevated)'
                                              : 'transparent',
                                            color: 'var(--fg-secondary)',
                                          }}
                                        >
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleReferencedId(other.id)}
                                            className="accent-[#c9a26b]"
                                          />
                                          <span>
                                            {other.title}
                                            {otherBook && otherBook.id !== activeBook.id
                                              ? `（${otherBook.name}）`
                                              : ''}
                                          </span>
                                        </label>
                                      );
                                    })}
                                </div>
                              )}
                            </div>

                            <div className="flex justify-end pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEntryId('');
                                  setConfirmDeleteEntryId('');
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border cursor-pointer hover:opacity-85"
                                style={{
                                  borderColor: 'var(--border-brass)',
                                  color: 'var(--brass)',
                                  backgroundColor: 'var(--bg-elevated)',
                                }}
                              >
                                <ChevronUp size={13} />
                                <span>收起条目</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                      {isOverAfter && (
                        <div
                          className="absolute -bottom-1.5 left-2 right-2 h-0.5 rounded-full pointer-events-none z-10"
                          style={{ backgroundColor: 'var(--accent)' }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* 末尾快捷新增条目按钮 */}
            <button
              type="button"
              onClick={() => handleAddEntry('end')}
              className="w-full py-3 rounded-xl border border-dashed flex items-center justify-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-90 cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--brass)',
              }}
            >
              <Plus size={14} />
              <span>在末尾新增条目</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
