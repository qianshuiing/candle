import { DEFAULT_WORLDBOOK_SYSTEM_RULE } from '../data/defaults';
import type {
  ChatPreset,
  PresetEntry,
  RegexGroup,
  RegexRule,
  WorldbookBook,
  WorldbookEntry,
} from '../types/nocturne';
import { generateId } from './storage';

/* ==================== 1. 世界书（酒馆 Lorebook / World Info <-> 夜游书册） ==================== */

export function exportWorldbookToTavern(book: WorldbookBook, entries: WorldbookEntry[]) {
  const entriesObj: Record<string, Record<string, unknown>> = {};
  entries.forEach((e, idx) => {
    entriesObj[String(idx)] = {
      uid: idx,
      key: e.keywords,
      keysecondary: [],
      comment: e.title,
      content: e.content,
      constant: e.constant,
      selective: !e.constant,
      selectiveLogic: 0,
      order: e.priority,
      position: 0,
      disable: !e.enabled,
      excludeRecursion: false,
      probability: 100,
      useProbability: true,
      extensions: {
        nocturne_book_name: book.name,
        nocturne_book_desc: book.description,
        nocturne_category: e.category,
        nocturne_status: e.status || 'fact',
        nocturne_unlocked: e.unlocked !== false,
        nocturne_scope_hint: e.scopeHint || '',
        nocturne_unlock_condition: e.unlockCondition || '',
      },
    };
  });
  return {
    name: book.name,
    description: book.description,
    entries: entriesObj,
  };
}

export function exportAllWorldbooksToBundle(books: WorldbookBook[], entries: WorldbookEntry[]) {
  return {
    format: 'nocturne-worldbooks-bundle-v2',
    exportedAt: new Date().toISOString(),
    books,
    entries,
  };
}

export function exportAllWorldbooksToTavern(books: WorldbookBook[], entries: WorldbookEntry[]) {
  const bookById = new Map(books.map((b) => [b.id, b]));
  const entriesObj: Record<string, Record<string, unknown>> = {};
  let uid = 0;

  // 按书册顺序导出，同时保留未匹配书册的游离条目
  const orderedEntries: WorldbookEntry[] = [];
  for (const book of books) {
    orderedEntries.push(...entries.filter((e) => e.bookId === book.id));
  }
  const seenIds = new Set(orderedEntries.map((e) => e.id));
  for (const e of entries) {
    if (!seenIds.has(e.id)) orderedEntries.push(e);
  }

  for (const e of orderedEntries) {
    const book = e.bookId ? bookById.get(e.bookId) : undefined;
    entriesObj[String(uid)] = {
      uid,
      key: e.keywords,
      keysecondary: [],
      comment: e.title,
      content: e.content,
      constant: e.constant,
      selective: !e.constant,
      selectiveLogic: 0,
      order: e.priority,
      position: 0,
      disable: !e.enabled || (book ? !book.enabled : false),
      excludeRecursion: false,
      probability: 100,
      useProbability: true,
      extensions: {
        nocturne_book_name: book?.name || '未分组世界书',
        nocturne_book_desc: book?.description || '',
        nocturne_category: e.category,
        nocturne_status: e.status || 'fact',
        nocturne_unlocked: e.unlocked !== false,
        nocturne_scope_hint: e.scopeHint || '',
        nocturne_unlock_condition: e.unlockCondition || '',
      },
    };
    uid += 1;
  }

  return {
    name: `夜游世界书全量合集（${books.length}册）`,
    description: `由夜游 NOCTURNE 导出的 Tavern World Info 全量兼容文件（共 ${books.length} 册 / ${orderedEntries.length} 条）。`,
    entries: entriesObj,
  };
}

export function importWorldbookFromJson(raw: unknown): {
  book: WorldbookBook;
  entries: WorldbookEntry[];
  formatLabel: string;
} {
  const multi = importWorldbooksFromJson(raw);
  if (!multi.books[0]) {
    throw new Error('未识别到有效的世界书数据。');
  }
  return {
    book: multi.books[0],
    entries: multi.entries.filter((e) => e.bookId === multi.books[0].id),
    formatLabel: multi.formatLabel,
  };
}

export function importWorldbooksFromJson(
  raw: unknown,
  fallbackName = '导入世界书'
): {
  books: WorldbookBook[];
  entries: WorldbookEntry[];
  formatLabel: string;
} {
  const now = new Date().toISOString();

  // 数组形态：可能是多本世界书对象数组，或纯 Tavern 条目数组
  if (Array.isArray(raw)) {
    const looksLikeBookArray = raw.some(
      (item) =>
        item &&
        typeof item === 'object' &&
        ('book' in (item as Record<string, unknown>) ||
          'entries' in (item as Record<string, unknown>))
    );
    if (looksLikeBookArray) {
      const books: WorldbookBook[] = [];
      const entries: WorldbookEntry[] = [];
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue;
        const parsed = importWorldbooksFromJson(item, fallbackName);
        books.push(...parsed.books);
        entries.push(...parsed.entries);
      }
      if (books.length === 0) throw new Error('数组中未识别到有效的世界书对象。');
      return { books, entries, formatLabel: `批量世界书（${books.length}册）` };
    }
    return importWorldbooksFromJson({ name: fallbackName, entries: raw }, fallbackName);
  }

  if (!raw || typeof raw !== 'object') {
    throw new Error('JSON 根节点必须为对象或数组。');
  }
  const obj = raw as Record<string, unknown>;

  // 1. 夜游全量包格式：{ books: [...], entries: [...] }
  if (Array.isArray(obj.books) && Array.isArray(obj.entries)) {
    const bookIdMap = new Map<string, string>();
    const books: WorldbookBook[] = obj.books
      .filter((b): b is Record<string, unknown> => Boolean(b) && typeof b === 'object')
      .map((b, idx) => {
        const oldId = typeof b.id === 'string' ? b.id : `old-${idx}`;
        const newId = generateId('wb-book');
        bookIdMap.set(oldId, newId);
        return {
          id: newId,
          name: String(b.name || `导入世界书 ${idx + 1}`),
          description: String(b.description || ''),
          systemRule: String(b.systemRule || DEFAULT_WORLDBOOK_SYSTEM_RULE),
          enabled: b.enabled !== false,
          updatedAt: now,
        };
      });

    if (books.length === 0) {
      throw new Error('全量世界书包中未包含任何书册。');
    }

    const entryIdMap = new Map<string, string>();
    for (const r of obj.entries) {
      if (r && typeof r === 'object' && typeof (r as Record<string, unknown>).id === 'string') {
        entryIdMap.set(String((r as Record<string, unknown>).id), generateId('wb'));
      }
    }

    const entries: WorldbookEntry[] = obj.entries
      .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
      .map((r) => {
        const oldId = typeof r.id === 'string' ? r.id : '';
        const oldBookId = typeof r.bookId === 'string' ? r.bookId : '';
        const oldRefs = Array.isArray(r.referencedIds) ? r.referencedIds : [];
        return {
          id: entryIdMap.get(oldId) || generateId('wb'),
          bookId: bookIdMap.get(oldBookId) || books[0].id,
          title: String(r.title || '未命名条目'),
          category: String(r.category || '公共资料'),
          keywords: Array.isArray(r.keywords) ? r.keywords.map(String) : [],
          constant: Boolean(r.constant),
          priority: Number.isFinite(Number(r.priority)) ? Number(r.priority) : 50,
          status: r.status === 'rumor' || r.status === 'restricted' ? r.status : 'fact',
          unlocked: r.unlocked !== false,
          scopeHint: typeof r.scopeHint === 'string' ? r.scopeHint : '',
          unlockCondition: typeof r.unlockCondition === 'string' ? r.unlockCondition : '',
          referencedIds: oldRefs
            .map((rid) => entryIdMap.get(String(rid)))
            .filter(Boolean) as string[],
          content: String(r.content || ''),
          enabled: r.enabled !== false,
          updatedAt: now,
        };
      });

    return { books, entries, formatLabel: '夜游全量世界书包' };
  }

  // 2. 夜游原生单本格式：{ book, entries }
  if (obj.book && typeof obj.book === 'object' && Array.isArray(obj.entries)) {
    const rawBook = obj.book as Record<string, unknown>;
    const newBookId = generateId('wb-book');
    const book: WorldbookBook = {
      id: newBookId,
      name: String(rawBook.name || fallbackName),
      description: String(rawBook.description || ''),
      systemRule: String(rawBook.systemRule || DEFAULT_WORLDBOOK_SYSTEM_RULE),
      enabled: rawBook.enabled !== false,
      updatedAt: now,
    };
    const idMap = new Map<string, string>();
    for (const rawEntry of obj.entries) {
      if (rawEntry && typeof rawEntry === 'object' && typeof (rawEntry as Record<string, unknown>).id === 'string') {
        idMap.set(String((rawEntry as Record<string, unknown>).id), generateId('wb'));
      }
    }
    const entries: WorldbookEntry[] = obj.entries
      .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
      .map((r) => {
        const oldId = typeof r.id === 'string' ? r.id : '';
        const oldRefs = Array.isArray(r.referencedIds) ? r.referencedIds : [];
        return {
          id: idMap.get(oldId) || generateId('wb'),
          bookId: newBookId,
          title: String(r.title || '未命名条目'),
          category: String(r.category || '公共资料'),
          keywords: Array.isArray(r.keywords) ? r.keywords.map(String) : [],
          constant: Boolean(r.constant),
          priority: Number.isFinite(Number(r.priority)) ? Number(r.priority) : 50,
          status: r.status === 'rumor' || r.status === 'restricted' ? r.status : 'fact',
          unlocked: r.unlocked !== false,
          scopeHint: typeof r.scopeHint === 'string' ? r.scopeHint : '',
          unlockCondition: typeof r.unlockCondition === 'string' ? r.unlockCondition : '',
          referencedIds: oldRefs
            .map((rid) => idMap.get(String(rid)))
            .filter(Boolean) as string[],
          content: String(r.content || ''),
          enabled: r.enabled !== false,
          updatedAt: now,
        };
      });
    return { books: [book], entries, formatLabel: '夜游世界书' };
  }

  // 3. 酒馆 Lorebook / World Info JSON（entries 为对象字典或数组）
  const rawList: unknown[] = Array.isArray(obj.entries)
    ? obj.entries
    : obj.entries && typeof obj.entries === 'object'
    ? Object.values(obj.entries as Record<string, unknown>)
    : [];

  if (rawList.length === 0) {
    throw new Error('未识别到有效的世界书条目（entries）。');
  }

  const validRecords = rawList.filter(
    (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object'
  );

  // 检测是否带有夜游全量导出的所属书册标记，若存在多个不同书名则自动拆回多本世界书
  const bookNamesSet = new Set<string>();
  for (const rec of validRecords) {
    const ext =
      rec.extensions && typeof rec.extensions === 'object'
        ? (rec.extensions as Record<string, unknown>)
        : {};
    if (typeof ext.nocturne_book_name === 'string' && ext.nocturne_book_name.trim()) {
      bookNamesSet.add(ext.nocturne_book_name.trim());
    }
  }
  const shouldSplitByBookName = bookNamesSet.size > 1;
  const bookMapByName = new Map<string, WorldbookBook>();
  const defaultBookName =
    typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : fallbackName;

  const ensureBook = (name: string, desc: string): WorldbookBook => {
    const existing = bookMapByName.get(name);
    if (existing) return existing;
    const created: WorldbookBook = {
      id: generateId('wb-book'),
      name,
      description: desc || '从酒馆 JSON 导入。',
      systemRule: DEFAULT_WORLDBOOK_SYSTEM_RULE,
      enabled: true,
      updatedAt: now,
    };
    bookMapByName.set(name, created);
    return created;
  };

  const entries: WorldbookEntry[] = validRecords.map((rec, idx) => {
    const k1 = Array.isArray(rec.key) ? rec.key : Array.isArray(rec.keys) ? rec.keys : [];
    const k2 = Array.isArray(rec.keysecondary)
      ? rec.keysecondary
      : Array.isArray(rec.secondary_keys)
      ? rec.secondary_keys
      : [];
    const keywords = Array.from(
      new Set([...k1, ...k2].map((k) => String(k || '').trim()).filter(Boolean))
    );
    const ext =
      rec.extensions && typeof rec.extensions === 'object'
        ? (rec.extensions as Record<string, unknown>)
        : {};
    const title =
      (typeof rec.comment === 'string' && rec.comment.trim()) ||
      (typeof rec.name === 'string' && rec.name.trim()) ||
      keywords[0] ||
      `酒馆条目 ${idx + 1}`;
    const rawOrder = Number(rec.priority ?? rec.order ?? rec.insertion_order ?? 50);
    const priority = Number.isFinite(rawOrder)
      ? Math.max(0, Math.min(100, Math.round(rawOrder > 100 ? rawOrder / 10 : rawOrder)))
      : 50;
    const status =
      ext.nocturne_status === 'rumor' || ext.nocturne_status === 'restricted'
        ? ext.nocturne_status
        : 'fact';

    const targetBook = shouldSplitByBookName
      ? ensureBook(
          (typeof ext.nocturne_book_name === 'string' && ext.nocturne_book_name.trim()) ||
            '酒馆导入世界书',
          typeof ext.nocturne_book_desc === 'string' ? ext.nocturne_book_desc : ''
        )
      : ensureBook(
          defaultBookName,
          typeof obj.description === 'string' && obj.description.trim()
            ? obj.description.trim()
            : `从酒馆 JSON 导入（共 ${validRecords.length} 条）。`
        );

    return {
      id: generateId('wb'),
      bookId: targetBook.id,
      title,
      category:
        typeof ext.nocturne_category === 'string' && ext.nocturne_category.trim()
          ? ext.nocturne_category.trim()
          : '酒馆导入',
      keywords,
      constant: Boolean(rec.constant),
      priority,
      status,
      unlocked: ext.nocturne_unlocked !== false,
      scopeHint: typeof ext.nocturne_scope_hint === 'string' ? ext.nocturne_scope_hint : '',
      unlockCondition:
        typeof ext.nocturne_unlock_condition === 'string' ? ext.nocturne_unlock_condition : '',
      referencedIds: [],
      content: typeof rec.content === 'string' ? rec.content : '',
      enabled: rec.disable !== true && rec.enabled !== false,
      updatedAt: now,
    };
  });

  const books = Array.from(bookMapByName.values());
  return {
    books,
    entries,
    formatLabel: shouldSplitByBookName
      ? `酒馆全量 World Info（自动拆分为 ${books.length} 册）`
      : '酒馆 World Info',
  };
}

/* ==================== 2. 预设（酒馆 Chat Completion Preset <-> 夜游预设组） ==================== */

export function exportPresetToTavern(preset: ChatPreset) {
  const entries = preset.entries || [];
  const prompts: Array<Record<string, unknown>> = [];

  if (preset.systemPrompt.trim()) {
    prompts.push({
      identifier: 'main',
      name: `${preset.name} · 主提示词`,
      system_prompt: true,
      enabled: true,
      marker: false,
      role: 'system',
      content: preset.systemPrompt,
      injection_position: 0,
      injection_depth: 4,
    });
  }
  if (preset.styleGuide.trim()) {
    prompts.push({
      identifier: 'nocturne_style',
      name: '文风与情绪指导',
      system_prompt: false,
      enabled: true,
      marker: false,
      role: 'system',
      content: preset.styleGuide,
      injection_position: 0,
      injection_depth: 4,
    });
  }
  if (preset.formatGuide.trim()) {
    prompts.push({
      identifier: 'nocturne_format',
      name: '输出格式规范',
      system_prompt: false,
      enabled: true,
      marker: false,
      role: 'system',
      content: preset.formatGuide,
      injection_position: 0,
      injection_depth: 4,
    });
  }
  entries.forEach((e, idx) => {
    prompts.push({
      identifier: e.id || `custom_${idx}`,
      name: e.name,
      system_prompt: false,
      enabled: e.enabled,
      marker: false,
      role: e.role,
      content: e.content,
      injection_position: 0,
      injection_depth: 4,
    });
  });

  return {
    name: preset.name,
    description: preset.description,
    prompts,
    prompt_order: [
      {
        character_id: 100001,
        order: prompts.map((p) => ({
          identifier: p.identifier,
          enabled: p.enabled !== false,
        })),
      },
    ],
  };
}

export function importPresetFromJson(raw: unknown): {
  preset: ChatPreset;
  formatLabel: string;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('JSON 根节点必须为对象。');
  }
  const obj = raw as Record<string, unknown>;

  // 夜游原生预设
  if (typeof obj.systemPrompt === 'string' || typeof obj.formatGuide === 'string') {
    const rawEntries = Array.isArray(obj.entries) ? obj.entries : [];
    const entries: PresetEntry[] = rawEntries
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item, idx) => ({
        id: generateId('pe'),
        name: String(item.name || `条目 ${idx + 1}`),
        role:
          item.role === 'user' || item.role === 'assistant' ? item.role : 'system',
        content: typeof item.content === 'string' ? item.content : '',
        enabled: item.enabled !== false,
        order: Number.isFinite(Number(item.order)) ? Number(item.order) : (idx + 1) * 10,
      }));
    return {
      preset: {
        id: generateId('preset'),
        name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : '导入预设',
        description: typeof obj.description === 'string' ? obj.description : '',
        systemPrompt: typeof obj.systemPrompt === 'string' ? obj.systemPrompt : '',
        styleGuide: typeof obj.styleGuide === 'string' ? obj.styleGuide : '',
        formatGuide: typeof obj.formatGuide === 'string' ? obj.formatGuide : '',
        entries,
      },
      formatLabel: '夜游预设',
    };
  }

  // 酒馆 Chat Completion 预设（prompts 数组）
  if (Array.isArray(obj.prompts)) {
    const orderMap = new Map<string, { idx: number; enabled?: boolean }>();
    if (Array.isArray(obj.prompt_order)) {
      const targetOrder =
        (obj.prompt_order.find(
          (po: unknown) =>
            po && typeof po === 'object' && Array.isArray((po as Record<string, unknown>).order)
        ) as { order?: Array<{ identifier?: string; enabled?: boolean }> } | undefined)?.order || [];
      targetOrder.forEach((item, idx) => {
        if (item?.identifier) orderMap.set(item.identifier, { idx, enabled: item.enabled });
      });
    }

    const entries: PresetEntry[] = obj.prompts
      .filter((p): p is Record<string, unknown> => Boolean(p) && typeof p === 'object')
      .filter((p) => !p.marker)
      .map((p, idx): PresetEntry => {
        const idStr = typeof p.identifier === 'string' ? p.identifier : '';
        const ord = orderMap.get(idStr);
        const enabled = ord?.enabled !== undefined ? ord.enabled : p.enabled !== false;
        const role: PresetEntry['role'] =
          p.role === 'user' || p.role === 'assistant' ? p.role : 'system';
        return {
          id: generateId('pe'),
          name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `提示词 ${idx + 1}`,
          role,
          content: typeof p.content === 'string' ? p.content : '',
          enabled,
          order: ord ? (ord.idx + 1) * 10 : (idx + 1) * 10,
        };
      })
      .sort((a, b) => a.order - b.order);

    return {
      preset: {
        id: generateId('preset'),
        name:
          typeof obj.name === 'string' && obj.name.trim()
            ? obj.name.trim()
            : '酒馆导入预设',
        description:
          typeof obj.description === 'string' && obj.description.trim()
            ? obj.description.trim()
            : `从酒馆预设导入（共 ${entries.length} 条提示词）。`,
        systemPrompt: '',
        styleGuide: '',
        formatGuide: '',
        entries,
      },
      formatLabel: '酒馆预设',
    };
  }

  throw new Error('未识别到有效的夜游或酒馆预设 JSON 结构。');
}

/* ==================== 3. 正则（酒馆 regex_scripts <-> 夜游正则组） ==================== */

function parseRegexLiteral(raw: string): { pattern: string; flags: string } {
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) {
    const lastSlash = trimmed.lastIndexOf('/');
    if (lastSlash > 0) {
      return {
        pattern: trimmed.slice(1, lastSlash),
        flags: trimmed.slice(lastSlash + 1) || 'g',
      };
    }
  }
  return { pattern: trimmed, flags: 'g' };
}

export function exportRegexGroupToTavern(group: RegexGroup, rules: RegexRule[]) {
  return rules.map((r) => ({
    id: r.id,
    scriptName: r.name,
    findRegex: `/${r.pattern}/${r.flags || 'g'}`,
    replaceString: r.replacement,
    trimStrings: [],
    placement: r.scope === 'prompt' ? [1] : [2],
    disabled: !r.enabled || !group.enabled,
    markdownOnly: r.scope === 'display',
    promptOnly: r.scope === 'prompt',
    runOnEdit: true,
    substituteRegex: 0,
  }));
}

export function importRegexGroupFromJson(raw: unknown, fallbackName = '酒馆导入正则组'): {
  group: RegexGroup;
  rules: RegexRule[];
  formatLabel: string;
} {
  const now = new Date().toISOString();
  const groupId = generateId('rg');

  // 夜游原生分组格式
  if (
    raw &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    (raw as Record<string, unknown>).group &&
    Array.isArray((raw as Record<string, unknown>).rules)
  ) {
    const obj = raw as { group: Record<string, unknown>; rules: unknown[] };
    const group: RegexGroup = {
      id: groupId,
      name: String(obj.group.name || '导入正则组'),
      description: String(obj.group.description || ''),
      enabled: obj.group.enabled !== false,
      updatedAt: now,
    };
    const rules: RegexRule[] = obj.rules
      .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
      .map((r, idx) => ({
        id: generateId('regex'),
        groupId,
        name: String(r.name || `正则 ${idx + 1}`),
        pattern: String(r.pattern || ''),
        flags: String(r.flags || 'g'),
        replacement: String(r.replacement || ''),
        scope: r.scope === 'prompt' ? 'prompt' : 'display',
        enabled: r.enabled !== false,
        description: typeof r.description === 'string' ? r.description : '',
      }));
    return { group, rules, formatLabel: '夜游正则组' };
  }

  // 酒馆 regex_scripts（数组或单对象）
  const rawList: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).regex_scripts)
    ? ((raw as Record<string, unknown>).regex_scripts as unknown[])
    : raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).findRegex === 'string'
    ? [raw]
    : [];

  if (rawList.length === 0) {
    throw new Error('未识别到有效的正则脚本 JSON（支持酒馆单条/批量 regex_scripts 或夜游正则组）。');
  }

  const rules: RegexRule[] = rawList
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((rec, idx) => {
      const { pattern, flags } = parseRegexLiteral(
        typeof rec.findRegex === 'string' ? rec.findRegex : String(rec.pattern || '')
      );
      const placement = Array.isArray(rec.placement) ? rec.placement.map(Number) : [];
      const scope: 'display' | 'prompt' =
        rec.promptOnly === true || (placement.length === 1 && placement[0] === 1)
          ? 'prompt'
          : 'display';
      return {
        id: generateId('regex'),
        groupId,
        name:
          (typeof rec.scriptName === 'string' && rec.scriptName.trim()) ||
          (typeof rec.name === 'string' && rec.name.trim()) ||
          `酒馆正则 ${idx + 1}`,
        pattern,
        flags,
        replacement:
          typeof rec.replaceString === 'string'
            ? rec.replaceString
            : typeof rec.replacement === 'string'
            ? rec.replacement
            : '',
        scope,
        enabled: rec.disabled !== true && rec.enabled !== false,
        description: '由酒馆正则 JSON 导入',
      };
    })
    .filter((r) => r.pattern.trim().length > 0);

  if (rules.length === 0) {
    throw new Error('正则文件中没有有效的匹配规则。');
  }

  return {
    group: {
      id: groupId,
      name:
        raw && typeof raw === 'object' && !Array.isArray(raw) && typeof (raw as Record<string, unknown>).name === 'string'
          ? String((raw as Record<string, unknown>).name).trim() || fallbackName
          : rules.length === 1
          ? `${rules[0].name}（酒馆导入）`
          : fallbackName,
      description: `从酒馆正则 JSON 导入（共 ${rules.length} 条）。`,
      enabled: true,
      updatedAt: now,
    },
    rules,
    formatLabel: '酒馆正则脚本',
  };
}
