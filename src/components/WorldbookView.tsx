import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Copy,
  Download,
  Link2,
  Lock,
  LockOpen,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { DEFAULT_WORLDBOOK_SYSTEM_RULE } from '../data/defaults';
import type {
  WorldbookBook,
  WorldbookEntry,
  WorldbookEntryStatus,
} from '../types/nocturne';
import { matchWorldbookEntriesDetailed } from '../utils/parser';
import { downloadJsonFile, generateId } from '../utils/storage';
import { exportWorldbookToTavern, importWorldbookFromJson } from '../utils/tavernAssets';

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
  const [notice, setNotice] = useState('');
  const [confirmDeleteBookId, setConfirmDeleteBookId] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const openBook = (book: WorldbookBook) => {
    setActiveBookId(book.id);
    setBookTab('entries');
    setQuery('');
    setStatusFilter('all');
    const first = entries.find((e) => e.bookId === book.id);
    setSelectedEntryId(first?.id || '');
    setConfirmDeleteBookId('');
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

  const handleImportBook = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const { book: importedBook, entries: importedEntries, formatLabel } =
          importWorldbookFromJson(parsed);
        onChange([importedBook, ...books], [...importedEntries, ...entries]);
        setNotice(
          `已导入 ${formatLabel}「${importedBook.name}」（共 ${importedEntries.length} 条）。`
        );
      } catch (err) {
        setNotice(
          `导入失败：${err instanceof Error ? err.message : 'JSON 解析失败，请确认文件未损坏。'}`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddEntry = () => {
    if (!activeBook) return;
    const now = new Date().toISOString();
    const created: WorldbookEntry = {
      id: generateId('wb'),
      bookId: activeBook.id,
      title: '新设定条目',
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
    onChange(books, [created, ...entries]);
    setSelectedEntryId(created.id);
    setBookTab('entries');
  };

  const updateSelectedEntry = (patch: Partial<WorldbookEntry>) => {
    if (!selectedEntry) return;
    const now = new Date().toISOString();
    onChange(
      books,
      entries.map((e) =>
        e.id === selectedEntry.id ? { ...e, ...patch, updatedAt: now } : e
      )
    );
  };

  const handleDeleteEntry = (id: string) => {
    const nextEntries = entries
      .filter((e) => e.id !== id)
      .map((e) => ({
        ...e,
        referencedIds: (e.referencedIds || []).filter((rid) => rid !== id),
      }));
    onChange(books, nextEntries);
    if (selectedEntryId === id) {
      const nextInBook = nextEntries.find((e) => e.bookId === activeBook?.id);
      setSelectedEntryId(nextInBook?.id || '');
    }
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

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportBook}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="nocturne-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg border whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                borderColor: 'var(--border-brass)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--fg-primary)',
              }}
            >
              <Upload size={13} />
              <span>导入书册（酒馆/夜游）</span>
            </button>
            <button
              type="button"
              onClick={handleCreateBook}
              className="nocturne-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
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
                  className="group nocturne-panel nocturne-card rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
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
                        title="导出酒馆 World Info JSON"
                        className="px-2 py-1 text-[11px] rounded border inline-flex items-center gap-1 cursor-pointer"
                        style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
                      >
                        <Download size={11} />
                        <span>酒馆</span>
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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleDuplicateBook(activeBook)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border cursor-pointer"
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
                className="px-3 py-2 text-xs rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
              >
                确认删除
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteBookId('')}
                className="px-2.5 py-2 text-xs rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
              >
                取消
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteBookId(activeBook.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border cursor-pointer"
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
            onClick={handleAddEntry}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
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
        className="inline-flex items-center gap-1 p-1 rounded-lg border mb-6"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
      >
        <button
          type="button"
          onClick={() => setBookTab('entries')}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-md transition-colors cursor-pointer"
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
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-md transition-colors cursor-pointer"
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
          {/* 实时调用测试条 */}
          <div className="nocturne-panel rounded-xl p-4 sm:p-5 mb-6">
            <label className="block text-xs mb-2" style={{ color: 'var(--brass)' }}>
              调用测试（模拟对话文本，查看按需命中、引用连带与受限拦截情况）
            </label>
            <input
              type="text"
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              placeholder="输入一段测试对话..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg outline-none border"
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            {/* 左侧条目卡片列表 */}
            <div className="lg:col-span-5 flex flex-col gap-3">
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
              </div>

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
                filteredEntries.map((entry) => {
                  const active = entry.id === selectedEntryId;
                  const reason = testResult.reasons[entry.id];
                  const blocked = testResult.blockedRestricted.some((b) => b.id === entry.id);
                  const st = entry.status || 'fact';
                  const stMeta = STATUS_META[st];

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedEntryId(entry.id)}
                      className="text-left rounded-xl p-4 border transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-brass)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className="font-display text-sm font-semibold inline-flex items-center gap-1.5"
                          style={{ color: 'var(--fg-primary)' }}
                        >
                          {st === 'restricted' &&
                            (entry.unlocked ? (
                              <LockOpen size={12} style={{ color: 'var(--success)' }} />
                            ) : (
                              <Lock size={12} style={{ color: 'var(--danger)' }} />
                            ))}
                          <span>{entry.title}</span>
                        </h3>
                        <span
                          className="text-[11px] whitespace-nowrap shrink-0"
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
                      </div>

                      <p
                        className="text-[11px] mt-1 font-mono-code"
                        style={{ color: 'var(--fg-muted)' }}
                      >
                        <span style={{ color: stMeta.color }}>{stMeta.label}</span>
                        {' · '}
                        {entry.category} · 权重 {entry.priority}
                        {(entry.referencedIds?.length || 0) > 0
                          ? ` · 引用 ${entry.referencedIds!.length}`
                          : ''}
                      </p>

                      <p
                        className="text-xs mt-2 line-clamp-2"
                        style={{ color: 'var(--fg-secondary)' }}
                      >
                        {entry.content}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {/* 右侧条目编辑器 */}
            <div className="lg:col-span-7">
              {selectedEntry ? (
                <div className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-4">
                  <div
                    className="flex items-center justify-between gap-3 pb-3 border-b"
                    style={{ borderColor: 'var(--border-brass)' }}
                  >
                    <span
                      className="font-display text-base font-semibold"
                      style={{ color: 'var(--fg-primary)' }}
                    >
                      编辑条目
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleDuplicateEntry(selectedEntry)}
                        className="inline-flex items-center gap-1 text-xs cursor-pointer hover:opacity-80"
                        style={{ color: 'var(--brass)' }}
                      >
                        <Copy size={13} />
                        <span>复制条目</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(selectedEntry.id)}
                        className="inline-flex items-center gap-1 text-xs cursor-pointer hover:opacity-80"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 size={13} />
                        <span>删除</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                        条目标题
                      </label>
                      <input
                        type="text"
                        value={selectedEntry.title}
                        onChange={(e) => updateSelectedEntry({ title: e.target.value })}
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
                        value={selectedEntry.category}
                        onChange={(e) => updateSelectedEntry({ category: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border outline-none"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-brass)',
                          color: 'var(--fg-primary)',
                        }}
                      />
                    </div>
                  </div>

                  {/* 条目性质 & 解锁 */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                    <div>
                      <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                        条目性质
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {(['fact', 'rumor', 'restricted'] as const).map((st) => {
                          const active = (selectedEntry.status || 'fact') === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => updateSelectedEntry({ status: st })}
                              className="px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                              style={{
                                borderColor: active
                                  ? STATUS_META[st].color
                                  : 'var(--border-brass)',
                                backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                                color: active ? STATUS_META[st].color : 'var(--fg-secondary)',
                              }}
                            >
                              {STATUS_META[st].label}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] mt-1.5" style={{ color: 'var(--fg-muted)' }}>
                        {STATUS_META[selectedEntry.status || 'fact'].hint}
                      </p>
                    </div>

                    {selectedEntry.status === 'restricted' && (
                      <div className="pt-5">
                        <label
                          className="inline-flex items-center gap-2 text-xs px-3 py-2 rounded-lg border cursor-pointer"
                          style={{
                            borderColor: selectedEntry.unlocked
                              ? 'var(--success)'
                              : 'var(--danger)',
                            backgroundColor: 'var(--bg-elevated)',
                            color: selectedEntry.unlocked ? 'var(--success)' : 'var(--danger)',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(selectedEntry.unlocked)}
                            onChange={(e) =>
                              updateSelectedEntry({ unlocked: e.target.checked })
                            }
                            className="accent-[#c9a26b]"
                          />
                          <span>
                            {selectedEntry.unlocked
                              ? '已解锁（允许被剧情调用）'
                              : '未解锁（引擎拦截，禁止泄露）'}
                          </span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* 关键词与权重 */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <div className="sm:col-span-2">
                      <label className="block text-xs mb-1.5" style={{ color: 'var(--fg-secondary)' }}>
                        触发关键词（逗号分隔）
                      </label>
                      <input
                        type="text"
                        value={selectedEntry.keywords.join(', ')}
                        onChange={(e) =>
                          updateSelectedEntry({
                            keywords: e.target.value
                              .split(/[，,]+/)
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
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
                        优先级（0–100）
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={selectedEntry.priority}
                        onChange={(e) =>
                          updateSelectedEntry({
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
                        value={selectedEntry.scopeHint || ''}
                        onChange={(e) => updateSelectedEntry({ scopeHint: e.target.value })}
                        placeholder="例：公开常识 / 仅守烛人知晓"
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
                        value={selectedEntry.unlockCondition || ''}
                        onChange={(e) =>
                          updateSelectedEntry({ unlockCondition: e.target.value })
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
                        checked={selectedEntry.enabled}
                        onChange={(e) => updateSelectedEntry({ enabled: e.target.checked })}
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
                        checked={selectedEntry.constant}
                        onChange={(e) => updateSelectedEntry({ constant: e.target.checked })}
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
                      value={selectedEntry.content}
                      onChange={(e) => updateSelectedEntry({ content: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm leading-relaxed rounded-lg border outline-none resize-y"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                  </div>

                  {/* 引用其他条目（支持连带读取） */}
                  <div className="pt-3 border-t" style={{ borderColor: 'var(--border-brass)' }}>
                    <div className="flex items-center gap-1.5 text-xs mb-2" style={{ color: 'var(--brass)' }}>
                      <Link2 size={13} />
                      <span>引用关联条目（此条命中时自动连带读取）</span>
                    </div>
                    {entries.filter((e) => e.id !== selectedEntry.id).length === 0 ? (
                      <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        暂无其他可引用条目，添加更多条目后可在此建立联动关系。
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {entries
                          .filter((e) => e.id !== selectedEntry.id)
                          .map((other) => {
                            const checked = (selectedEntry.referencedIds || []).includes(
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
                </div>
              ) : (
                <div className="nocturne-panel rounded-xl p-10 text-center">
                  <p className="text-sm" style={{ color: 'var(--fg-secondary)' }}>
                    选择左侧条目进行编辑，或点击右上角「新增条目」。
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
