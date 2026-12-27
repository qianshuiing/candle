import type {
  ChatMessage,
  PhoneAction,
  PhoneShopItem,
  PhoneTheaterScene,
  PhoneThemeConfig,
} from '../types/nocturne';

const PHONE_CUE_BRACKET_RE =
  /[（(【\[]\s*(?:回复(?:消息|微信|短信|TA)?|回(?:复)?消息|发(?:送)?(?:消息|微信|短信)|手机(?:回复|消息|发信)|微信|短信)\s*[：:]\s*([^）)】\]\n]{1,280})\s*[）)】\]]/g;

const PHONE_CUE_LINE_RE =
  /^\s*(?:回复(?:消息|微信|短信)|回消息|发(?:送)?(?:消息|微信|短信)|手机(?:回复|消息))\s*[：:]\s*(.+?)\s*$/gm;

const PHONE_TAG_EXTRACT_RE =
  /<(?:wechat|sms|phone|qq)(?:\s[^>]*)?>([\s\S]{1,800}?)<\/(?:wechat|sms|phone|qq)>/gi;

/**
 * 从普通（线下）聊天室消息中识别用户/角色通过手机发送或回复的线上消息片段，
 * 例如：（回复消息：知道了吗？）、[发微信：我快到了]、短信：晚点见，以及酒馆 <wechat>/<sms>/<phone> 块。
 */
export function extractPhoneCues(rawText: string): string[] {
  if (!rawText) return [];
  const results: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (val: string) => {
    const cleaned = val
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 260);
    if (!cleaned || seen.has(cleaned)) return;
    seen.add(cleaned);
    results.push(cleaned);
  };

  PHONE_CUE_BRACKET_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PHONE_CUE_BRACKET_RE.exec(rawText)) !== null) {
    if (m[1]) pushUnique(m[1]);
  }

  PHONE_TAG_EXTRACT_RE.lastIndex = 0;
  while ((m = PHONE_TAG_EXTRACT_RE.exec(rawText)) !== null) {
    const inner = (m[1] || '').trim();
    if (!inner || /<(?:div|style|script|section)\b/i.test(inner)) continue;
    const lines = inner
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 6);
    for (const line of lines) {
      pushUnique(line);
    }
  }

  if (results.length === 0) {
    PHONE_CUE_LINE_RE.lastIndex = 0;
    while ((m = PHONE_CUE_LINE_RE.exec(rawText)) !== null) {
      if (m[1]) pushUnique(m[1]);
    }
  }

  return results;
}

export interface SyncedPhoneMessage {
  id: string;
  sourceMsgId: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  origin: 'online' | 'offline-cue';
  threadId: string;
  phoneAction?: PhoneAction;
}

/**
 * 从同一条分支对话记录中提取「小手机」线上聊天视图：
 * 1. 所有 channel === 'online' 的消息（可按 threadId 筛选单聊/群聊）；
 * 2. 所有线下消息里出现的（回复消息：...）等手机片段自动同步进「main」单聊。
 */
export function buildSyncedPhoneMessages(
  messages: ChatMessage[],
  threadId?: string
): SyncedPhoneMessage[] {
  const list: SyncedPhoneMessage[] = [];
  for (const msg of messages) {
    if (msg.channel === 'online') {
      const msgThread = msg.phoneThreadId || 'main';
      if (threadId && msgThread !== threadId) continue;
      const cleaned = msg.content.trim();
      if (!cleaned && !msg.phoneAction) continue;
      list.push({
        id: msg.id,
        sourceMsgId: msg.id,
        role: msg.role,
        text: cleaned,
        timestamp: msg.timestamp,
        origin: 'online',
        threadId: msgThread,
        phoneAction: msg.phoneAction,
      });
    } else if (!threadId || threadId === 'main') {
      const cues = extractPhoneCues(msg.content);
      cues.forEach((cue, idx) => {
        list.push({
          id: `${msg.id}-cue-${idx}`,
          sourceMsgId: msg.id,
          role: msg.role,
          text: cue,
          timestamp: msg.timestamp,
          origin: 'offline-cue',
          threadId: 'main',
        });
      });
    }
  }
  return list;
}

export interface PhoneSticker {
  id: string;
  emoji: string;
  label: string;
}

export const PHONE_STICKERS: PhoneSticker[] = [
  { id: 'stk-hug', emoji: '🫂', label: '抱抱' },
  { id: 'stk-heart', emoji: '🫶', label: '比心' },
  { id: 'stk-night', emoji: '🌙', label: '晚安' },
  { id: 'stk-milk', emoji: '🧋', label: '喝奶茶' },
  { id: 'stk-pat', emoji: '🥹', label: '求摸头' },
  { id: 'stk-angry', emoji: '😤', label: '哼' },
  { id: 'stk-happy', emoji: '✨', label: '敲开心' },
  { id: 'stk-miss', emoji: '💭', label: '想你了' },
  { id: 'stk-ok', emoji: '👌', label: '收到' },
  { id: 'stk-peek', emoji: '👀', label: '暗中观察' },
  { id: 'stk-cheer', emoji: '🔥', label: '加油' },
  { id: 'stk-sleep', emoji: '😴', label: '困困' },
];

export const DEFAULT_SHOP_ITEMS: PhoneShopItem[] = [
  {
    id: 'shop-milktea',
    name: '烤奶珍珠奶茶',
    category: '饮品',
    price: 22,
    description: '三分糖去冰，刚好暖手，适合边散步边喝。',
    icon: '🧋',
  },
  {
    id: 'shop-coffee',
    name: '手冲耶加雪菲',
    category: '饮品',
    price: 38,
    description: '带一点柑橘与花香，陪 TA 熬过漫长夜晚。',
    icon: '☕',
  },
  {
    id: 'shop-cake',
    name: '草莓海盐千层',
    category: '美食',
    price: 46,
    description: '新鲜奶油与微咸海盐，吃完心情会变好。',
    icon: '🍰',
  },
  {
    id: 'shop-ramen',
    name: '深夜豚骨拉面',
    category: '美食',
    price: 42,
    description: '热腾腾的外卖宵夜，加一份溏心蛋。',
    icon: '🍜',
  },
  {
    id: 'shop-rose',
    name: '复古酒红玫瑰',
    category: '鲜花',
    price: 128,
    description: '丝绒包装纸配手写卡片，只送给特别的人。',
    icon: '🌹',
  },
  {
    id: 'shop-tulip',
    name: '白色郁金香花束',
    category: '鲜花',
    price: 96,
    description: '干净克制的香气，放在窗台刚好。',
    icon: '🌷',
  },
  {
    id: 'shop-candle',
    name: '雪松琥珀香薰蜡烛',
    category: '礼物',
    price: 168,
    description: '木质调与微弱暖光，让夜晚安静下来。',
    icon: '🕯️',
  },
  {
    id: 'shop-scarf',
    name: '羊绒格纹围巾',
    category: '礼物',
    price: 298,
    description: '柔软保暖，替你挡住晚风。',
    icon: '🧣',
  },
  {
    id: 'shop-bandaid',
    name: '可爱创可贴与热敷贴',
    category: '日常',
    price: 29,
    description: '随手备着的小关怀，提醒 TA 照顾好自己。',
    icon: '🩹',
  },
  {
    id: 'shop-umbrella',
    name: '透明长柄雨伞',
    category: '日常',
    price: 55,
    description: '下雨天也不必淋湿肩膀。',
    icon: '☂️',
  },
  {
    id: 'shop-ticket',
    name: '深夜电影双人票',
    category: '特别',
    price: 131,
    description: '约好这个周末一起去看老电影重映。',
    icon: '🎟️',
  },
  {
    id: 'shop-ring',
    name: '刻字银质对戒',
    category: '特别',
    price: 520,
    description: '低调细腻的素圈，内侧留着你们的暗号。',
    icon: '💍',
  },
];

export const DEFAULT_THEATER_SCENES: PhoneTheaterScene[] = [
  {
    id: 'th-midnight-call',
    title: '睡前小剧场 · 晚安夜话',
    category: '深夜',
    prompt:
      '【小剧场 · 深夜陪伴】窗外雨声细碎，现在已是深夜。请你和我在安静的睡前聊一会儿天，分享一件今天微不足道却让你想起我的小事，最后轻轻道声晚安。',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'th-rainy-umbrella',
    title: '雨天同撑一把伞',
    category: '甜蜜',
    prompt:
      '【小剧场 · 雨天共行】突然下起阵雨，我们只好共撑一把不算大的伞往回走。肩膀偶尔轻碰，请描写此时的氛围与你自然的反应。',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'th-cooking-noodles',
    title: '厨房深夜煮宵夜',
    category: '日常',
    prompt:
      '【小剧场 · 深夜宵夜】饿了决定一起煮一锅简单的宵夜。我在旁边帮忙打下手，请写出温暖又烟火气十足的互动。',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'th-truth-dare',
    title: '线上真心话快问快答',
    category: '互动',
    prompt:
      '【小剧场 · 真心话】我们来玩一局线上真心话：请你先坦白一个平时不太会直说的小习惯或想法，然后再反问我一个你一直好奇的问题。',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const DEFAULT_PHONE_THEME: PhoneThemeConfig = {
  title: '小手机',
  bgStyle: 'auto',
  wallpaperUrl: '',
  accentColor: '',
  bubbleRadius: 16,
  opacity: 0.96,
  blurPx: 14,
  fontScale: 1,
};

export function resolvePhoneBackground(theme: PhoneThemeConfig, isDark: boolean): string {
  switch (theme.bgStyle) {
    case 'midnight':
      return 'linear-gradient(165deg, rgba(10,14,38,0.96) 0%, rgba(28,16,52,0.96) 100%)';
    case 'sakura':
      return isDark
        ? 'linear-gradient(165deg, rgba(42,22,36,0.96) 0%, rgba(28,16,32,0.96) 100%)'
        : 'linear-gradient(165deg, rgba(255,244,248,0.97) 0%, rgba(248,232,240,0.97) 100%)';
    case 'jade':
      return isDark
        ? 'linear-gradient(165deg, rgba(12,28,24,0.96) 0%, rgba(10,20,24,0.96) 100%)'
        : 'linear-gradient(165deg, rgba(242,250,246,0.97) 0%, rgba(228,243,236,0.97) 100%)';
    case 'linen':
      return isDark
        ? 'linear-gradient(165deg, rgba(34,26,20,0.96) 0%, rgba(22,16,14,0.96) 100%)'
        : 'linear-gradient(165deg, rgba(250,244,234,0.98) 0%, rgba(242,232,216,0.98) 100%)';
    case 'auto':
    case 'custom':
    default:
      return 'var(--bg-surface)';
  }
}

export function formatPhoneActionSummary(action: PhoneAction): string {
  if (action.type === 'gift') {
    return `${action.emoji || '🎁'} 送出礼物「${action.title}」${action.detail ? `（留言：${action.detail}）` : ''}`;
  }
  if (action.type === 'transfer') {
    return `💸 转账 ¥${action.amount ?? 0}${action.detail ? `（备注：${action.detail}）` : ''}`;
  }
  return `${action.emoji || '✨'} [表情包：${action.title}]`;
}
