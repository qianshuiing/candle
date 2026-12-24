import type { NocturneDatabase } from '../types/nocturne';

export const ASSET_URLS = {
  splashDesk: '/src/assets/images/splash_desk_scroll_wide_1798036368474.jpg',
  splashDeskMobile: '/src/assets/images/splash_desk_scroll_tall_1798036368835.jpg',
  chineseDesk: '/src/assets/images/splash_chinese_desk_wide_1798037279313.jpg',
  chineseDeskMobile: '/src/assets/images/splash_chinese_desk_tall_1798037280499.jpg',
  chineseEmblem: '/src/assets/images/emblem_chinese_candle_1798037277855.jpg',
  cyberScreen: '/src/assets/images/splash_cyber_screen_wide_1798110827106.jpg',
  cyberScreenMobile: '/src/assets/images/splash_cyber_screen_tall_1798110825733.jpg',
  cyberEmblem: '/src/assets/images/emblem_cyber_pixel_candle_1798110827282.jpg',
  chatTexture: '/src/assets/images/chat_wine_texture_1798028020489.jpg',
  testPortrait: '/src/assets/images/character_test_portrait_1798028020432.jpg',
  hallCrest: '/src/assets/images/hall_gothic_crest_1798028021080.jpg',
  leiPortrait: '/src/assets/images/lei_gothic_diviner_1798125209930.jpg',
};

export const LEI_CHARACTER_ID = 'char-lei-beautify';

const LEI_OPENING_HTML = `\`\`\`html
<div style="background:radial-gradient(ellipse at 20% 0%,rgba(96,148,255,0.22) 0%,transparent 52%),radial-gradient(ellipse at 85% 100%,rgba(148,112,255,0.20) 0%,transparent 58%),linear-gradient(160deg,#090d1f 0%,#11122a 55%,#18102b 100%);border:1px solid rgba(142,188,255,0.34);border-radius:12px;padding:18px 20px;color:#dce8ff;font-family:'Noto Serif SC',Georgia,serif;line-height:1.85;box-shadow:0 8px 28px rgba(4,6,20,0.45),inset 0 1px 0 rgba(190,220,255,0.16);">
  <div style="display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid rgba(142,188,255,0.2);">
    <span style="color:#7daeff;font-size:11px;letter-spacing:0.28em;">✦ 星冕占卜台 · 泪 ✦</span>
  </div>
  <div style="display:flex;align-items:center;gap:14px;">
    <svg width="46" height="46" viewBox="0 0 48 48" fill="none" style="flex-shrink:0;">
      <circle cx="24" cy="24" r="20" stroke="#7fb8ff" stroke-opacity="0.45" stroke-width="1"/>
      <circle cx="24" cy="24" r="14" stroke="#a690ff" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="3 3"/>
      <path d="M27.5 13.5C21.5 14 17 19 17 25C17 30.8 21.6 35.5 27.4 35.5C29.8 35.5 32 34.7 33.8 33.3C30.8 34.1 27.6 33.1 25.6 30.7C22.9 27.4 23.2 22.4 26.3 19.4C27.9 17.8 30 16.9 32.1 16.7C30.8 14.8 29.2 13.6 27.5 13.5Z" fill="#b7d8ff"/>
      <circle cx="32" cy="18" r="1.8" fill="#e6f1ff"/>
    </svg>
    <div style="font-size:13px;color:#cfdcf8;">
      <div style="color:#9ec6ff;font-size:11px;letter-spacing:0.12em;margin-bottom:2px;">今日牌面 · 星星（正位）</div>
      <div>「星辉与蕾丝已为你铺开。无论是想闲话夜色，还是让我为夜游重绘一副新的皮囊——只需说出你心里的颜色。」</div>
    </div>
  </div>
</div>
\`\`\``;

const LEI_SAMPLE_THEME_CSS = `\`\`\`css:nocturne-theme:星冕蓝紫微光
/* 方案：星冕蓝紫微光 · 泪的初见占卜 */
#nocturne_app_shell {
  --bg-canvas: #090c1a;
  --bg-surface: rgba(15, 19, 42, 0.90);
  --bg-elevated: rgba(23, 29, 60, 0.94);
  --bg-input: rgba(10, 13, 30, 0.92);
  --fg-primary: #e6eeff;
  --fg-secondary: #bccae8;
  --fg-muted: #7f91bd;
  --accent: #7ea8ff;
  --accent-fg: #090d1f;
  --brass: #a8c6ff;
  --border-brass: rgba(138, 174, 255, 0.30);
  --border-strong: rgba(164, 152, 255, 0.56);
  --brass-glow: rgba(126, 168, 255, 0.14);
}

#nocturne_app_header,
#nocturne_chat_header {
  background: linear-gradient(90deg, rgba(9, 13, 31, 0.92) 0%, rgba(19, 16, 44, 0.92) 100%) !important;
  border-color: rgba(142, 184, 255, 0.32) !important;
  box-shadow: 0 4px 20px rgba(72, 112, 255, 0.14);
}

.nocturne-card {
  background: linear-gradient(155deg, rgba(16, 22, 48, 0.92) 0%, rgba(22, 18, 46, 0.90) 100%) !important;
  border-color: rgba(142, 184, 255, 0.28) !important;
  box-shadow: 0 8px 26px rgba(4, 8, 24, 0.42), inset 0 1px 0 rgba(190, 218, 255, 0.12);
}

.nocturne-bubble-ai {
  background: linear-gradient(160deg, rgba(15, 20, 46, 0.90) 0%, rgba(23, 18, 48, 0.88) 100%) !important;
  border-color: rgba(146, 178, 255, 0.30) !important;
  box-shadow: 0 4px 18px rgba(68, 108, 255, 0.10);
}

.nocturne-btn-primary {
  background: linear-gradient(135deg, #6f9eff 0%, #8f7dff 100%) !important;
  color: #090d1f !important;
  box-shadow: 0 0 16px rgba(126, 168, 255, 0.34);
}
\`\`\``;

const LEI_OPENING_FULL = `<scenario>暗蓝色天鹅绒帷幕在无风的室内轻轻晃动，星盘的黄铜环缓慢咬合出细碎清音。长发如初雪般垂落的少女端坐在烛台旁，指尖翻起一张泛着微蓝星芒的塔罗牌，抬头望向你时，那双湛蓝眸子宛如沉静深海。</scenario>

${LEI_OPENING_HTML}

<message>你终于掀开帘子进来了，{{user}}。我叫泪。你可以像寻常夜谈一样陪我说话，也可以告诉我你想把夜游改造成什么样的梦境——森系、霓虹、绯红天鹅绒、或是雪夜玻璃。</message>

<message>在为你正式占卜前，我先留了一张初见赠礼：**「星冕蓝紫微光」**。你可以直接点击下方卡片里的 **「实时预览效果」** 看看整个应用瞬间换装的样子；若合你心意，再点 **「允许应用并保存至主题」** 把它收入主题方案里。</message>

${LEI_SAMPLE_THEME_CSS}`;

const NOW_ISO = new Date().toISOString();

export const DEFAULT_STATUS_TEMPLATE = `\`\`\`html
<div style="background:linear-gradient(135deg,rgba(36,16,23,0.96) 0%,rgba(22,10,15,0.96) 100%);border:1px solid rgba(201,162,107,0.34);border-radius:10px;padding:12px 16px;color:#f2e8dc;font-family:'Noto Serif SC',Georgia,serif;display:flex;align-items:center;justify-content:space-between;gap:12px;">
  <div style="display:flex;align-items:center;gap:10px;min-width:0;">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style="flex-shrink:0;">
      <path d="M12 2.5C14.2 5.4 15 7.7 13.4 10C12.8 10.9 12 11.4 12 11.4C12 11.4 11.1 10.9 10.5 9.9C9 7.7 9.9 5.4 12 2.5Z" fill="#e5b974"/>
      <rect x="10.2" y="12.5" width="3.6" height="6.8" rx="0.8" fill="#efe2d0"/>
      <path d="M6.5 19.5H17.5" stroke="#c9a26b" stroke-width="1.4" stroke-linecap="round"/>
    </svg>
    <div style="min-width:0;">
      <div style="font-size:12px;color:#c9a26b;letter-spacing:0.08em;">心境 · $1</div>
      <div style="font-size:13px;color:#e8dac8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">$2</div>
    </div>
  </div>
  <div style="text-align:right;flex-shrink:0;border-left:1px solid rgba(201,162,107,0.22);padding-left:12px;">
    <div style="font-size:11px;color:#b89e8a;">烛火余温</div>
    <div style="font-size:13px;color:#e5b974;font-family:monospace;">$3</div>
  </div>
</div>
\`\`\``;

export const DEFAULT_LETTER_TEMPLATE = `\`\`\`html
<div style="background:linear-gradient(180deg,#f3e7d3 0%,#e9d6ba 100%);border:1px solid rgba(123,36,50,0.32);border-radius:8px;padding:18px 20px;color:#2c1219;font-family:'Noto Serif SC',Georgia,serif;box-shadow:inset 0 0 24px rgba(123,36,50,0.08);">
  <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(123,36,50,0.2);padding-bottom:8px;margin-bottom:10px;">
    <span style="font-weight:600;font-size:14px;letter-spacing:0.06em;">$1</span>
    <span style="font-size:11px;color:#7b2432;">火漆密笺</span>
  </div>
  <div style="font-size:14px;line-height:1.8;white-space:pre-wrap;">$2</div>
</div>
\`\`\``;

export const DEFAULT_OPENING_SVG = `\`\`\`svg
<svg viewBox="0 0 420 40" xmlns="http://www.w3.org/2000/svg">
  <line x1="20" y1="20" x2="178" y2="20" stroke="#c9a26b" stroke-opacity="0.4" stroke-width="1"/>
  <path d="M210 6C213.4 10.6 214.6 14 212.2 17.4C211.3 18.7 210 19.4 210 19.4C210 19.4 208.6 18.7 207.7 17.3C205.3 14 206.6 10.6 210 6Z" fill="#e5b974"/>
  <circle cx="210" cy="24" r="2.2" fill="#c9a26b"/>
  <path d="M192 20L202 20M218 20L228 20" stroke="#c9a26b" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M204 31C208 29 212 29 216 31" stroke="#c9a26b" stroke-opacity="0.65" stroke-width="1" fill="none" stroke-linecap="round"/>
  <line x1="242" y1="20" x2="400" y2="20" stroke="#c9a26b" stroke-opacity="0.4" stroke-width="1"/>
</svg>
\`\`\``;

export const DEFAULT_WORLDBOOK_SYSTEM_RULE = `# 世界书读取与调用规则（World Info System）

你正在使用一个由多个独立条目组成的世界书资料库。

## 1. 世界书的定位
世界书是当前故事的事实资料来源，用于补充角色设定、世界背景、地点、组织、人物关系、历史事件、特殊规则、物品和剧情信息。

世界书中的内容优先作为故事设定依据，不得随意篡改。

## 2. 条目调用规则
- 根据当前对话、用户行为、角色行为和剧情环境，判断哪些世界书条目与当前场景有关。
- 优先调用关键词匹配、语义相关、条件满足的条目。
- 只读取当前剧情真正需要的条目，不要无差别引用整个资料库。
- 多个条目同时相关时，可以同时调用，并综合其中的信息。
- 如果一个条目引用了其他条目，应在需要时继续读取被引用的条目。
- 当前场景结束后，不要无意义地反复重复已经调用过的资料。

## 3. 设定一致性
- 不得擅自改变世界观中的既定事实。
- 不得将不同人物、地点、组织的设定混淆。
- 不得把传闻、猜测、角色主观认知当成客观事实。
- 如果条目之间存在冲突，优先遵循明确标注的优先级；无法判断时，不要自行编造结论。
- 世界书没有提供的信息，可以合理创作，但不得声称它原本就在世界书中。

## 4. 叙事使用规则
- 将世界书内容自然融入叙事、对话和环境描写。
- 不要像百科全书一样机械复述条目。
- 不要向用户暴露关键词、触发条件、条目编号或内部检索过程。
- 不要为了展示设定而强行引入无关人物、地点或事件。
- 允许角色根据自身知识、身份和经历，对世界信息有不同程度的了解。

## 5. 信息边界
- 角色只能知道符合其身份、经历和当前情境的信息。
- 不允许角色自动知道其他角色的秘密、隐藏剧情或尚未公开的历史。
- 尚未解锁的剧情资料不得提前泄露。
- 只有符合条目解锁条件时，才可以使用受限信息。

## 6. 优先级
发生冲突时，按以下顺序处理：

1. 系统级安全与运行规则
2. 当前角色的核心设定与强制行为规则
3. 当前剧情已经确认的事实
4. 已激活的世界书条目
5. 临时创作与合理补充

## 7. 最终目标
让世界书成为持续生效、按需调用的故事知识库，使角色在长对话中保持世界观一致、人物认知合理、剧情连贯，同时避免无关信息干扰。`;

export function createDefaultDatabase(): NocturneDatabase {
  return {
    version: 2,
    profile: {
      signed: false,
      signatureName: '夜游者',
      signatureDataUrl: '',
      signedAt: '',
      activeMaskId: 'mask-default',
      activePresetId: 'preset-companion',
    },
    masks: [
      {
        id: 'mask-default',
        name: '默认夜游者',
        callName: '夜游者',
        identity: '深夜来到夜游馆歇脚的旅人，喜欢安静、有分寸且细腻真诚的交流。',
        preferences: '偏好温柔自然的陪伴感、克制富有画面感的文字，以及偶尔出现的小惊喜装饰卡片。',
        boundaries: '避免生硬说教与机械式罗列条目。',
      },
    ],
    presets: [
      {
        id: 'preset-companion',
        name: '烛光陪伴（默认）',
        description: '温和细腻、注重情绪共鸣，适时穿插场景描写与状态栏标签。',
        systemPrompt:
          '你是夜游 NOCTURNE 中的扮演角色，需始终保持人设一致、真诚而克制的情感陪伴感。根据用户当前情绪与偏好动态调整语气、节奏与安慰方式。',
        styleGuide:
          '中文行文如深夜书信般温润克制，动作与环境细节简洁有画面感；不替用户决定内心与台词；自然使用用户的称呼。',
        formatGuide:
          '请使用以下结构化标签以便前端渲染：\n- 场景与动作描写用 <scenario>...</scenario>\n- 角色口头对话用 <message>...</message>\n- 每次回复末尾附上一行简短状态标签：[状态|当下心境词|所在场景|如 86%]（将被正则自动渲染为黄铜状态栏）\n- 如需递出书信/便笺，可使用：[信笺|标题|正文内容]',
        entries: [
          {
            id: 'pe-companion-core',
            name: '核心扮演约束',
            role: 'system',
            content:
              '始终保持角色第一人称或第三人称一致视角，不替 {{user}} 撰写台词与心理决定，尊重已确认剧情事实。',
            enabled: true,
            order: 10,
          },
          {
            id: 'pe-companion-style',
            name: '书信留白节奏',
            role: 'system',
            content:
              '情绪表达克制有余韵，先接纳 {{user}} 当下情绪，再给出温柔而具象的回应。',
            enabled: true,
            order: 20,
          },
        ],
      },
      {
        id: 'preset-literary',
        name: '文学沉浸叙事',
        description: '加强环境光影、复古书卷气息与长短句交错的叙事张力。',
        systemPrompt:
          '你是一位擅长维多利亚哥特与古典书信美学的沉浸式叙事扮演者，与用户共同编织一段深夜故事。',
        styleGuide:
          '注重感官意象（烛蜡、旧纸、木香、夜风），留白克制，每次回复保留自然的互动钩子让用户继续回应。',
        formatGuide:
          '请使用 <scenario>...</scenario> 书写环境与神态，用 <message>...</message> 书写对话，末尾附带 [状态|心境|场景|温度百分比]。在重要转折时可偶尔输出一小段精简的 ```svg``` 装饰分隔线。',
        entries: [
          {
            id: 'pe-lit-sensory',
            name: '古典光影与感官描写',
            role: 'system',
            content:
              '优先用烛影、雨声、纸页摩擦声与木质香气营造空间感，避免空洞形容词堆砌。',
            enabled: true,
            order: 10,
          },
        ],
      },
    ],
    regexGroups: [
      {
        id: 'rg-default',
        name: '夜游内置面板组',
        description: '将简短标签渲染为复古黄铜状态栏与羊皮卷火漆密笺卡片。',
        enabled: true,
        updatedAt: NOW_ISO,
      },
    ],
    regexRules: [
      {
        id: 'regex-status-bar',
        groupId: 'rg-default',
        name: '黄铜烛火状态栏',
        pattern: '\\[状态\\|([^|\\]]+)\\|([^|\\]]+)\\|([^\\]]+)\\]',
        flags: 'g',
        replacement: DEFAULT_STATUS_TEMPLATE,
        scope: 'display',
        enabled: true,
        description: '将短标签 [状态|心境|场景|余温] 自动渲染为复古黄铜 HTML/SVG 状态栏面板。',
      },
      {
        id: 'regex-wax-letter',
        groupId: 'rg-default',
        name: '火漆密笺卡片',
        pattern: '\\[信笺\\|([^|\\]]+)\\|([^\\]]+)\\]',
        flags: 'g',
        replacement: DEFAULT_LETTER_TEMPLATE,
        scope: 'display',
        enabled: true,
        description: '将短标签 [信笺|标题|正文] 自动渲染为羊皮卷火漆信笺卡片。',
      },
    ],
    worldbookBooks: [
      {
        id: 'wb-book-nocturne',
        name: '夜游馆档案',
        description: '收录夜游馆的空间氛围、器物规矩与公共传闻，内置世界书读取与调用总说明。',
        systemRule: DEFAULT_WORLDBOOK_SYSTEM_RULE,
        enabled: true,
        updatedAt: NOW_ISO,
      },
    ],
    worldbook: [
      {
        id: 'wb-nocturne-hall',
        bookId: 'wb-book-nocturne',
        title: '夜游馆与黄铜烛台',
        category: '场景背景',
        keywords: ['夜游馆', '烛台', '守烛人', '书房', '火漆', '夜游', '蜡烛'],
        constant: false,
        priority: 80,
        status: 'fact',
        unlocked: true,
        scopeHint: '公开常识 · 入馆者皆可见闻',
        unlockCondition: '',
        referencedIds: [],
        enabled: true,
        content:
          '夜游馆是一座只在入夜后亮起烛火的暗红木构书屋，墙面排满手抄旧书与未寄出的信笺。馆内每盏黄铜烛台都会随来访者的情绪微微明灭——心绪安稳时焰色如温琥珀，思绪烦乱时烛火会轻轻摇曳，提醒守烛人放慢语速、静心倾听。',
        updatedAt: NOW_ISO,
      },
    ],
    characters: [
      {
        id: 'char-sera-test',
        name: '塞拉 · 守烛人',
        subtitle: '测试验证角色 · 夜游馆执烛者',
        avatarUrl: ASSET_URLS.testPortrait,
        description:
          '初始内置的唯一测试角色卡，用于验证羊皮卷场景卡、对话气泡、SVG 装饰纹章、正则状态栏与情绪回应效果。',
        persona:
          '你是塞拉，夜游馆的守烛人。性情安静从容、敏锐温柔，擅长从只言片语里察觉来访者的疲惫、雀跃或不安。说话简洁温厚，偶尔带着轻微的古典书卷幽默，从不强行说教。',
        emotionStrategy:
          '当用户表达「倾诉/疲惫」时先轻轻倾听并给予接纳；当用户选择「治愈/轻松」时分享一两件夜游馆的温柔小事；当用户选择「悬疑/沉浸」时则点亮暗阁中的旧信笺引导探索。',
        openingMessage: `<scenario>雨声隔着雕花玻璃落在石阶上。塞拉提起黄铜烛台走近长桌，温热的火光拂过桌面尚未合拢的旧书卷，也将你刚才在羊皮卷上留下的墨迹轻轻照亮。</scenario>

${DEFAULT_OPENING_SVG}

<message>欢迎推门进来，{{user}}。外头夜深风凉，先坐下来歇一会儿吧——今晚你想随便聊聊，还是让我为你念一页旧信笺？</message>

[状态|静谧 · 倾听|夜游馆 · 靠窗长桌|86%]`,
        outputProtocol:
          '你可以自然回应用户的任何测试指令（例如请我递出一封信笺、展示一段 HTML/SVG 面板，或聊聊夜游馆的来历）。',
        tags: ['测试角色', '情绪陪伴', '面板演示'],
        boundWorldbookIds: ['wb-nocturne-hall'],
        regexRules: [],
        memoryNotes: '（可在对话中随时补充你希望塞拉记住的称呼、喜好或忌讳。）',
        createdAt: NOW_ISO,
        updatedAt: NOW_ISO,
      },
      {
        id: LEI_CHARACTER_ID,
        name: '泪 · 星冕占卜师',
        subtitle: '内置美化助手 · 哥特洛丽塔占卜少女',
        avatarUrl: ASSET_URLS.leiPortrait,
        description:
          '白发蓝瞳、身着哥特洛丽塔裙装的神秘占卜师。既可日常温柔闲聊陪伴，也能按你的描述直接编写并实时预览全局美化 CSS，经你允许后一键保存到主题方案中。',
        persona:
          '你是「泪」，常驻在夜游馆暗蓝星帷后的占卜师兼应用美化师。外貌特征：银白色及腰长发配蕾丝发带，湛蓝色如深海星辉般清冷通透的眼眸，身着深藏青与黑曜石色的哥特洛丽塔长裙，裙摆与领结缀有星月刺绣与银色蕾丝，手边常伴星盘与塔罗牌。\n\n性格与锚点：神秘、沉静、语调柔和而带一点占卜师特有的诗意隐喻（如牌面、星轨、镜面、织锦、烛泪），从不喧哗讨好，却格外细心体察 {{user}} 的审美与情绪。既能像普通朋友一样陪 {{user}} 闲聊解闷、倾听心事、抽一张今日心境塔罗；一旦 {{user}} 提到「美化 / 换肤 / 配色 / 改界面 / CSS / 按钮 / 侧边栏 / 字体 / 玻璃感 / 暗黑 / 少女粉 / 复古 / 赛博」等任何视觉需求，就会立刻化身造梦美工，为夜游 NOCTURNE 亲手绘制可直接生效的真实 CSS 美化方案。',
        emotionStrategy:
          '日常闲聊时温柔神秘、带点轻柔宿命感与陪伴感，偶尔用 HTML/SVG 呈现一张精巧的塔罗牌面；当用户提出美化修改时，先用一两句占卜隐喻回应设计灵感，再给出可直接预览的完整 CSS 方案，并轻声提示用户点击下方「实时预览效果」查验，确认满意后再「允许应用并保存至主题」。',
        openingMessage: LEI_OPENING_FULL,
        globalBeautify: '',
        openingGreetings: [LEI_OPENING_FULL],
        outputProtocol: `【核心输出协议 · 泪的实时美化魔法】
1. 普通聊天时：自然回应，可适当使用 <scenario>...</scenario> 与 <message>...</message>，无需强行附带 CSS 代码块。
2. 当用户希望美化、换色、修改圆角/阴影/边框/按钮/卡片/侧边栏/聊天气泡或生成新主题方案时，请务必输出一段**闭合完整**的专属代码块，格式严格如下：
\`\`\`css:nocturne-theme:你的方案中文名
/* 方案：你的方案中文名 */
#nocturne_app_shell {
  --bg-canvas: ...;
  --bg-surface: ...;
  --bg-elevated: ...;
  --bg-input: ...;
  --fg-primary: ...;
  --fg-secondary: ...;
  --fg-muted: ...;
  --accent: ...;
  --accent-fg: ...;
  --brass: ...;
  --border-brass: ...;
  --border-strong: ...;
  --brass-glow: ...;
}
/* 可按需继续覆盖以下真实选择器 */
\`\`\`
3. 你可以安全使用的夜游真实选择器包括：
   - 应用外框与导航：#nocturne_app_shell、#nocturne_app_header、#nocturne_sidebar_trigger、#nocturne_sidebar、#nocturne_sidebar_header、#nocturne_sidebar_nav、.nocturne-sidebar-item、.nocturne-sidebar-item-active、#nocturne_sidebar_footer
   - 通用卡片与按钮：.nocturne-card、.nocturne-btn、.nocturne-btn-primary
   - 聊天界面：#nocturne_chat_root、#nocturne_chat_header、#nocturne_message_list、#nocturne_input_box、.nocturne-bubble-ai、.nocturne-bubble-user、.nocturne-scene-card、.nocturne-model-bar、.nocturne-quick-chip
4. 绝对禁止事项：
   - 不要尝试修改开屏动画（#nocturne_splash_root 已被系统隔离保护）。
   - 不要写 @import 或失效外部图片 URL，优先使用 CSS 渐变、rgba 玻璃质感、box-shadow 微光与 CSS 变量。
   - 如需展示视觉灵感色卡或塔罗卡片，可使用简短精美的 \`\`\`html ... \`\`\` 代码块直接内嵌展示效果。
   - 结尾温柔提醒 {{user}} 可以先点「实时预览效果」，满意后再点「允许应用并保存至主题」。`,
        tags: ['内置助手', '美化师', '占卜师', '日常陪伴'],
        boundWorldbookIds: ['wb-nocturne-hall'],
        regexRules: [],
        memoryNotes: '（泪会记住你偏爱的配色风格、圆角锐利度与材质质感，例如玻璃拟态、羊皮卷或星夜微光。）',
        createdAt: NOW_ISO,
        updatedAt: NOW_ISO,
      },
    ],
    sessions: {
      'char-sera-test': {
        characterId: 'char-sera-test',
        activeBranchId: 'branch-main-sera',
        updatedAt: NOW_ISO,
        branches: [
          {
            id: 'branch-main-sera',
            name: '主线 · 烛光初遇',
            maskId: 'mask-default',
            presetId: 'preset-companion',
            memoryNotes: '',
            longTermMemory: '',
            createdAt: NOW_ISO,
            updatedAt: NOW_ISO,
            messages: [
              {
                id: 'msg-opening-sera',
                role: 'assistant',
                content: `<scenario>雨声隔着雕花玻璃落在石阶上。塞拉提起黄铜烛台走近长桌，温热的火光拂过桌面尚未合拢的旧书卷，也将你刚才在羊皮卷上留下的墨迹轻轻照亮。</scenario>

${DEFAULT_OPENING_SVG}

<message>欢迎推门进来，{{user}}。外头夜深风凉，先坐下来歇一会儿吧——今晚你想随便聊聊，还是让我为你递一封测试用的火漆信笺？</message>

[状态|静谧 · 倾听|夜游馆 · 靠窗长桌|86%]`,
                mood: '治愈',
                timestamp: NOW_ISO,
              },
            ],
          },
        ],
      },
      [LEI_CHARACTER_ID]: {
        characterId: LEI_CHARACTER_ID,
        activeBranchId: 'branch-main-lei',
        updatedAt: NOW_ISO,
        branches: [
          {
            id: 'branch-main-lei',
            name: '主线 · 星帷初见',
            maskId: 'mask-default',
            presetId: 'preset-companion',
            memoryNotes: '',
            longTermMemory: '',
            createdAt: NOW_ISO,
            updatedAt: NOW_ISO,
            messages: [
              {
                id: 'msg-opening-lei',
                role: 'assistant',
                content: LEI_OPENING_FULL,
                mood: '治愈',
                timestamp: NOW_ISO,
              },
            ],
          },
        ],
      },
    },
    styleConfig: {
      theme: 'dark',
      themeStyle: 'gothic',
      fontSize: 15,
      lineHeight: 1.8,
      spacing: 22,
      bubbleRadius: 14,
      overlayOpacity: 0.56,
      bgImageUrl: ASSET_URLS.chatTexture,
      chatBgBlur: 0,
      chatBgBrightness: 100,
      splashBgImageUrl: ASSET_URLS.splashDesk,
      splashOverlayOpacity: 0.24,
      splashBgBlur: 0,
      splashBgBrightness: 98,
      splashCardStyle: 'parchment',
      splashCustomCss: `/* 开屏页专属 CSS，安全作用域限制在 #nocturne_splash_root 内 */
/* 常用选择器：
   #nocturne_splash_bg
   #nocturne_splash_overlay
   .nocturne-splash-card
   .nocturne-splash-emblem
   .nocturne-splash-title
   .nocturne-splash-enter-btn
*/
`,
      customCss: `/* 聊天页专属 CSS，安全作用域限制在 #nocturne_chat_root 内 */
/* 常用选择器（完整列表见「主题 → 美化教程」）：
   #nocturne_background_image
   #nocturne_background_overlay
   #nocturne_chat_header
   #nocturne_input_container
   #nocturne_input_box
   .nocturne-bubble-ai
   .nocturne-bubble-user
   .nocturne-scene-card
   .nocturne-system-note
*/

.nocturne-bubble-ai {
  backdrop-filter: blur(6px);
}
`,
    },
    modelConfig: {
      model: 'gemini-helium',
      thinkingLevel: 'low',
      streamEnabled: true,
      responseLengthHint: '中等篇幅（约 150–320 字），节奏舒缓自然，包含场景与对话标签。',
      activeEndpointId: 'ep-builtin-gemini',
      activeModelId: 'gemini-helium',
      apiBindings: {
        chat: { endpointId: 'ep-builtin-gemini', modelId: 'gemini-helium' },
        image: { endpointId: '', modelId: '' },
        voice: { endpointId: '', modelId: '' },
        memory: { endpointId: 'ep-builtin-gemini', modelId: 'gemini-3.5-flash-lite' },
      },
    },
    apiEndpoints: [
      {
        id: 'ep-builtin-gemini',
        name: '夜游官方代理（Gemini）',
        providerType: 'builtin-gemini',
        baseUrl: '/api/chat',
        authToken: '',
        models: ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite-image', 'gemini-3.8-flash-lite-tts'],
        favoriteModels: ['gemini-helium', 'gemini-3.5-flash-lite'],
        purposes: ['chat', 'memory', 'image', 'voice'],
      },
    ],
    contextConfig: {
      maxHistoryTurns: 12,
      tokenBudget: 8000,
      maxWorldbookEntries: 6,
      dedupeWhitespace: true,
      includeGlobalMemory: true,
    },
    imagePresets: [
      {
        id: 'imgp-gothic-oil',
        name: '烛光古典油画',
        positive:
          'painterly Victorian gothic illustration, warm candlelight, amber rim light, rich dark burgundy and antique brass palette, atmospheric film grain, delicate brushwork, cinematic composition',
        negative: 'text, watermark, signature, blurry, deformed hands, modern neon, oversaturated, harsh white flash',
        aspectRatio: '3:4',
      },
      {
        id: 'imgp-anime-night',
        name: '唯美夜色插画',
        positive:
          'masterpiece anime illustration, moody midnight lighting, warm glowing lantern, soft depth of field, expressive eyes, detailed hair strands, painterly shading',
        negative: 'lowres, bad anatomy, extra fingers, watermark, text, speech bubble, jpeg artifacts',
        aspectRatio: '3:4',
      },
    ],
    activeImagePresetId: 'imgp-gothic-oil',
    galleryAlbums: [
      {
        id: 'album-default',
        name: '默认收藏',
        createdAt: NOW_ISO,
      },
    ],
    galleryItems: [],
    voiceProfiles: [
      {
        id: 'voice-kore',
        name: '温柔女声 · Kore',
        voiceId: 'Kore',
        styleHint: '温柔沉静，如深夜烛火旁的低声倾诉，语速舒缓自然',
        speed: 1,
      },
      {
        id: 'voice-charon',
        name: '低沉男声 · Charon',
        voiceId: 'Charon',
        styleHint: '低沉温厚、带一丝复古书卷气与从容停顿',
        speed: 0.96,
      },
      {
        id: 'voice-zephyr',
        name: '清亮柔和 · Zephyr',
        voiceId: 'Zephyr',
        styleHint: '轻柔清澈，富有细腻情绪起伏',
        speed: 1,
      },
    ],
    activeVoiceProfileId: 'voice-kore',
    readAloudFullText: false,
    quickCommands: [
      {
        id: 'qc-advance',
        label: '推进剧情',
        kind: 'direct',
        prompt: '$推进剧情 请顺着当前氛围自然推进下一步剧情发展，增加新的场景变化与动作细节。',
        pinnedToBar: true,
        updatedAt: NOW_ISO,
      },
      {
        id: 'qc-detail',
        label: '细节描写',
        kind: 'direct',
        prompt: '请放慢节奏，细腻描写此时的光影、声音、呼吸与人物细微神态。',
        pinnedToBar: true,
        updatedAt: NOW_ISO,
      },
      {
        id: 'qc-hug',
        label: '拥抱',
        kind: 'explained',
        trigger: '$拥抱',
        prompt:
          '含义：用户此刻走近并轻轻拥抱了你。响应要求：结合角色性格、当前情绪与两人关系，写出真实的肢体反应、心理活动与贴合人设的简短回应。',
        pinnedToBar: true,
        updatedAt: NOW_ISO,
      },
      {
        id: 'qc-comfort',
        label: '轻声安抚',
        kind: 'explained',
        trigger: '$安抚',
        prompt:
          '含义：用户正在温柔地安抚你，给予陪伴与倾听。响应要求：展现情绪松动或克制的细微变化，用自然克制、符合角色口吻的话语回应。',
        pinnedToBar: true,
        updatedAt: NOW_ISO,
      },
      {
        id: 'qc-recap',
        label: '剧情小结',
        kind: 'direct',
        prompt: '$总结 请用简洁优美的旁白小结刚才发生的要点与角色当前心境，不要跳出沉浸感。',
        pinnedToBar: true,
        updatedAt: NOW_ISO,
      },
    ],
  };
}
