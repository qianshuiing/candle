import type {
  CharacterCard,
  PhoneAppModuleId,
  PhoneDetectedRegexTrigger,
  PhoneDetectionReport,
  PhoneMappedApp,
  WorldbookEntry,
} from '../types/nocturne';

interface AppRuleDef {
  id: PhoneAppModuleId;
  label: string;
  description: string;
  isNewBuiltin?: boolean;
  keywords: string[];
}

const BUILTIN_APP_RULES: AppRuleDef[] = [
  {
    id: 'contacts',
    label: '通讯录 / 群聊',
    description: '单聊、多角色群聊、表情包、送礼与转账，并与线下主线同步',
    keywords: [
      '通讯录',
      '联系人',
      '群聊',
      '私聊',
      '聊天室',
      '微信',
      'qq',
      '短信',
      '消息列表',
      '私信',
      'line',
      'wechat',
    ],
  },
  {
    id: 'moments',
    label: '圈子 / 朋友圈',
    description: '支持角色与好友发动态、点赞、评论与 AI 互动',
    keywords: ['朋友圈', '圈子', '动态', '空间', 'moments', '说说', '点赞', '好友圈'],
  },
  {
    id: 'shop',
    label: '好物商城 / 外卖',
    description: '购买商品存入礼盒并赠送给指定角色，支持自定义上架',
    keywords: ['商城', '购物', '商店', '淘宝', '美团', '外卖', '下单', '商品', '购买', 'shop', 'mall'],
  },
  {
    id: 'wallet',
    label: '钱包 / 账单',
    description: '管理小手机余额、快速充值、自动记录转账与购物收支流水',
    isNewBuiltin: true,
    keywords: ['钱包', '余额', '账单', '流水', '零钱', '充值', '转账', '红包', '支付', 'wallet', 'bank'],
  },
  {
    id: 'forum',
    label: '论坛 / 微博',
    description: '支持分版块发帖、热搜话题、AI 刷帖与路人/角色评论互动',
    isNewBuiltin: true,
    keywords: ['论坛', '微博', '贴吧', '热搜', '匿名', '树洞', '表白墙', '超话', 'forum', 'weibo', 'twitter', 'x动态', '帖子'],
  },
  {
    id: 'schedule',
    label: '日程 / 提醒',
    description: '记录约会、行程与提醒，并可一键发送至主对话提醒角色',
    isNewBuiltin: true,
    keywords: ['日程', '日历', '待办', '提醒', '行程', '约会', '闹钟', '计划表', 'schedule', 'calendar', 'todo'],
  },
  {
    id: 'memo',
    label: '备忘录 / 日记',
    description: '支持分支记忆实时互通与独立条目标记清单',
    isNewBuiltin: true,
    keywords: ['备忘录', '记事本', '笔记', '日记', '便签', '线索', 'memo', 'notes', 'diary'],
  },
  {
    id: 'companion',
    label: '陪伴 / 小剧场',
    description: '收藏并一键发起睡前夜话、互动小剧场与日常陪伴场景',
    keywords: ['小剧场', '陪伴', '电话', '语音', '连麦', '通话', '闹钟哄睡', '互动剧场'],
  },
  {
    id: 'theme',
    label: '手机美化',
    description: '自定义顶部标题、壁纸风格、强调色、圆角与透明模糊度',
    keywords: ['壁纸', '手机主题', '手机美化', '状态栏', '皮肤', '桌面美化'],
  },
];

const EXTRA_SUBAPP_RULES: Array<{ label: string; keywords: string[] }> = [
  { label: '邮件 / 邮箱', keywords: ['邮箱', '邮件', '收件箱', 'email', 'mail'] },
  { label: '地图 / 导航', keywords: ['地图', '定位', '导航', '打车', '滴滴', '坐标', 'map', 'gps'] },
  { label: '音乐 / 播放器', keywords: ['音乐', '歌单', '播放器', '网易云', '听歌', 'music', 'spotify'] },
  { label: '直播 / 打赏', keywords: ['直播', '主播', '弹幕', '打赏', 'livestream'] },
  { label: '股市 / 理财', keywords: ['股票', '股市', '基金', '理财', '证券', '涨跌'] },
  { label: '快递 / 物流', keywords: ['快递', '物流', '取件码', '包裹', '配送中'] },
  { label: '外卖骑手追踪', keywords: ['骑手', '已接单', '预计送达', '取餐'] },
  { label: '游戏厅 / 小游戏', keywords: ['小游戏', '游戏厅', '抽卡', '扭蛋', '棋牌', 'arcade'] },
  { label: '浏览器 / 搜索', keywords: ['浏览器', '搜索记录', '历史记录', 'browser'] },
  { label: '视频 / 短视频', keywords: ['短视频', '抖音', 'b站', '视频app', 'tiktok'] },
  { label: '健康 / 生理期 / 步数', keywords: ['步数', '心率', '健康监测', '生理期', '睡眠监测'] },
  { label: '小说 / 阅读器', keywords: ['阅读器', '书架', '电子书', '同人文'] },
  { label: '任务 / 成就 / 签到', keywords: ['每日签到', '任务面板', '成就系统', '好感任务'] },
];

const DISPLAY_TAG_CANDIDATES: Array<{ label: string; regex: RegExp }> = [
  { label: '<phone>...</phone>', regex: /<\s*\/?\s*phone[\s>]/i },
  { label: '<sms>...</sms>', regex: /<\s*\/?\s*sms[\s>]/i },
  { label: '<wechat>...</wechat>', regex: /<\s*\/?\s*wechat[\s>]/i },
  { label: '<chat>...</chat>', regex: /<\s*\/?\s*chat[\s>]/i },
  { label: '<message>...</message>', regex: /<\s*\/?\s*message[\s>]/i },
  { label: '<moments>...</moments>', regex: /<\s*\/?\s*moments?[\s>]/i },
  { label: '<forum>...</forum>', regex: /<\s*\/?\s*forum[\s>]/i },
  { label: '<weibo>...</weibo>', regex: /<\s*\/?\s*weibo[\s>]/i },
  { label: '<status>...</status>', regex: /<\s*\/?\s*(?:status|statusbox|hud)[\s>]/i },
  { label: '[微信：... / 短信：...]', regex: /[[（(【]\s*(?:微信|短信|手机|私信|朋友圈|论坛)\s*[：:]/i },
  { label: '内嵌 HTML/CSS 卡片', regex: /<(?:div|section|style|table)\b[^>]*>[\s\S]{0,600}<\/(?:div|section|style|table)>/i },
];

function classifyRegexRule(
  name: string,
  pattern: string,
  replacement: string
): PhoneDetectedRegexTrigger['category'] | null {
  const combined = `${name}\n${pattern}\n${replacement}`.toLowerCase();
  const hasVisualHtml =
    /<(?:div|span|section|style|svg|table|header|main|article|p)\b/i.test(replacement);
  const mentionsMoments = /朋友圈|圈子|moment|动态|点赞|评论/.test(combined);
  const mentionsForum = /论坛|微博|热搜|贴吧|forum|weibo|树洞/.test(combined);
  const mentionsChat = /微信|短信|聊天|手机|私信|sms|wechat|chat|message|phone|qq/.test(combined);
  const mentionsStatus = /状态栏|好感|体力|钱包|余额|日程|备忘|status|hud|wallet/.test(combined);

  if (mentionsMoments) return '朋友圈/动态';
  if (mentionsForum) return '论坛/微博';
  if (mentionsChat) return '聊天/短信';
  if (mentionsStatus) return '状态/小手机';
  if (hasVisualHtml) return '样式/美化';
  return null;
}

/**
 * 确定性扫描角色卡与关联/内嵌世界书中的「展示型小手机」与「交互型小手机」特征
 */
export function detectPhoneFeatures(
  card: Pick<
    CharacterCard,
    | 'name'
    | 'description'
    | 'persona'
    | 'openingMessage'
    | 'openingGreetings'
    | 'outputProtocol'
    | 'memoryNotes'
    | 'regexRules'
  >,
  worldbookEntries: WorldbookEntry[] = []
): PhoneDetectionReport {
  const corpusParts = [
    card.description || '',
    card.persona || '',
    card.openingMessage || '',
    ...(card.openingGreetings || []),
    card.outputProtocol || '',
    card.memoryNotes || '',
    ...worldbookEntries.map((e) => `${e.title}\n${e.keywords.join(' ')}\n${e.content}`),
    ...(card.regexRules || []).map((r) => `${r.name}\n${r.pattern}\n${r.replacement}`),
  ];
  const fullText = corpusParts.join('\n').toLowerCase();

  // 1. 识别展示型正则规则与触发标签格式
  const displayTriggers: PhoneDetectedRegexTrigger[] = [];
  for (const rule of card.regexRules || []) {
    const category = classifyRegexRule(rule.name, rule.pattern, rule.replacement);
    if (!category) continue;
    displayTriggers.push({
      ruleName: rule.name || '未命名正则',
      pattern: rule.pattern.slice(0, 140),
      scope: rule.scope,
      category,
      enabled: rule.enabled,
    });
  }

  const detectedTagFormats: string[] = [];
  const tagCorpus = [
    card.openingMessage || '',
    ...(card.openingGreetings || []),
    card.outputProtocol || '',
    ...(card.regexRules || []).map((r) => `${r.pattern}\n${r.replacement}`),
    ...worldbookEntries.map((e) => e.content),
  ].join('\n');

  for (const cand of DISPLAY_TAG_CANDIDATES) {
    if (cand.regex.test(tagCorpus)) {
      detectedTagFormats.push(cand.label);
    }
  }

  const hasDisplayPhone =
    displayTriggers.length > 0 ||
    detectedTagFormats.some((t) => t !== '内嵌 HTML/CSS 卡片');

  // 2. 识别交互型子应用并映射到夜游内置「小手机」
  const mappedApps: PhoneMappedApp[] = [];
  for (const rule of BUILTIN_APP_RULES) {
    const matched = rule.keywords.filter((kw) => fullText.includes(kw.toLowerCase()));
    if (matched.length > 0) {
      mappedApps.push({
        id: rule.id,
        label: rule.label,
        matchedKeywords: Array.from(new Set(matched)).slice(0, 4),
        description: rule.description,
        isNewBuiltin: rule.isNewBuiltin,
      });
    }
  }

  // 3. 识别目前内置小手机之外的额外子应用（供用户了解并按需补做）
  const extraUnrecognizedApps: string[] = [];
  for (const extra of EXTRA_SUBAPP_RULES) {
    const hit = extra.keywords.some((kw) => fullText.includes(kw.toLowerCase()));
    if (hit) {
      extraUnrecognizedApps.push(extra.label);
    }
  }

  const hasStrongPhoneKeyword =
    /小手机|智能手机|手机系统|手机界面|phone\s*app|mobile\s*ui|手机端/.test(fullText);
  const hasInteractivePhone = mappedApps.length >= 2 || hasStrongPhoneKeyword;

  const mode: PhoneDetectionReport['mode'] =
    hasDisplayPhone && hasInteractivePhone
      ? 'hybrid'
      : hasInteractivePhone
      ? 'interactive'
      : hasDisplayPhone
      ? 'display'
      : 'none';

  let summary = '未在当前角色卡中检测到明显的小手机或手机正则结构。';
  if (mode === 'hybrid') {
    summary = `检测到混合型小手机：包含 ${displayTriggers.length} 条展示正则/触发格式，已自动映射 ${mappedApps.length} 个内置小手机应用${extraUnrecognizedApps.length > 0 ? `，另有 ${extraUnrecognizedApps.length} 个扩展子应用可按需补做` : ''}。`;
  } else if (mode === 'interactive') {
    summary = `检测到交互型小手机设定：已自动映射 ${mappedApps.length} 个内置小手机应用${extraUnrecognizedApps.length > 0 ? `，另有 ${extraUnrecognizedApps.length} 个扩展子应用可按需补做` : ''}。`;
  } else if (mode === 'display') {
    summary = `检测到展示型小手机：识别到 ${displayTriggers.length} 条相关正则规则与 ${detectedTagFormats.length} 类触发格式，可直接安全渲染。`;
  }

  return {
    mode,
    hasDisplayPhone,
    hasInteractivePhone,
    displayTriggers,
    detectedTagFormats,
    mappedApps,
    extraUnrecognizedApps,
    summary,
    detectedAt: new Date().toISOString(),
  };
}
