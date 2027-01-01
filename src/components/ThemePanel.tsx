import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  Fingerprint,
  MessageSquare,
  Package,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import heartGreenVinesUrl from '../assets/images/heart_green_climbing_vines_1798804307839.jpg';
import silkPinkyHookUrl from '../assets/images/silk_pinky_hook_1798729431915.jpg';
import { ParticleFlower } from './ParticleFlower';
import { ASSET_URLS, createDefaultDatabase } from '../data/defaults';
import type {
  GlobalCssScheme,
  GlobalStyleConfig,
  SplashCardStyle,
  SplashPresetId,
} from '../types/nocturne';
import { scopeCustomCssToChat, scopeCustomCssToSplash } from '../utils/parser';
import { downloadJsonFile } from '../utils/storage';
import {
  buildChristmasGlobalCss,
  buildChristmasThemePatch,
  CHRISTMAS_ASSETS,
  CHRISTMAS_SCHEME_ID,
  CHRISTMAS_SCHEME_NAME,
} from '../utils/christmasTheme';
import {
  buildHalloweenGlobalCss,
  buildHalloweenThemePatch,
  HALLOWEEN_ASSETS,
  HALLOWEEN_SCHEME_ID,
  HALLOWEEN_SCHEME_NAME,
} from '../utils/halloweenTheme';
import {
  buildOceanGlobalCss,
  buildOceanThemePatch,
  OCEAN_ASSETS,
  OCEAN_SCHEME_ID,
  OCEAN_SCHEME_NAME,
} from '../utils/oceanTheme';
import { generateId } from '../utils/storage';
import { WaxEmblemSeal } from './WaxEmblemSeal';

interface ThemePanelProps {
  styleConfig: GlobalStyleConfig;
  onChange: (patch: Partial<GlobalStyleConfig>) => void;
  onReplaySplash: () => void;
  onOpenImageBed?: () => void;
}

type ThemeSubTab = 'chat' | 'global' | 'packs' | 'guide';

function extractCssSwatch(css: string): {
  canvas: string;
  accent: string;
  brass: string;
  fg: string;
} {
  const grab = (name: string, fallback: string) => {
    const match = css.match(new RegExp(`--${name}\\s*:\\s*([^;\\n}]+)`, 'i'));
    const value = match?.[1]?.trim();
    if (!value) return fallback;
    if (value.includes('gradient') || value.startsWith('#') || value.startsWith('rgb')) {
      return value;
    }
    return fallback;
  };
  return {
    canvas: grab('bg-canvas', 'linear-gradient(135deg, #24192a 0%, #3a2335 100%)'),
    accent: grab('accent', '#8f7dff'),
    brass: grab('brass', '#c9a26b'),
    fg: grab('fg-primary', '#f5ecf2'),
  };
}

function getSchemeSourceMeta(scheme: GlobalCssScheme): {
  label: string;
  bg: string;
  color: string;
  border: string;
} {
  if (scheme.source === 'lei') {
    return {
      label: '泪 · 定制',
      bg: 'rgba(133, 118, 255, 0.16)',
      color: '#a9b8ff',
      border: 'rgba(133, 118, 255, 0.42)',
    };
  }
  if (scheme.source === 'featured') {
    return {
      label: '精选',
      bg: 'rgba(200, 75, 104, 0.15)',
      color: '#d45372',
      border: 'rgba(200, 75, 104, 0.38)',
    };
  }
  return {
    label: '自建',
    bg: 'rgba(201, 162, 107, 0.14)',
    color: 'var(--brass)',
    border: 'var(--border-brass)',
  };
}

const CHAT_SNIPPETS: Array<{ label: string; css: string }> = [
  {
    label: '毛玻璃气泡',
    css: `\n/* 毛玻璃柔和气泡 */\n.nocturne-bubble-ai {\n  background: rgba(28, 15, 20, 0.62);\n  backdrop-filter: blur(12px);\n  border-color: rgba(201, 162, 107, 0.34);\n}\n`,
  },
  {
    label: '古金双边框',
    css: `\n/* 古金细框装饰 */\n.nocturne-scene-card {\n  border: 1px solid rgba(201, 162, 107, 0.48);\n  box-shadow: inset 0 0 0 3px rgba(201, 162, 107, 0.08);\n}\n`,
  },
  {
    label: '极简无框',
    css: `\n/* 极简无边框阅读风 */\n.nocturne-bubble-ai {\n  background: transparent;\n  border: none;\n  box-shadow: none;\n  padding-left: 0;\n  padding-right: 0;\n}\n`,
  },
  {
    label: '宽屏书信居中',
    css: `\n/* 限制正文宽度如书信纸 */\n#nocturne_message_list {\n  max-width: 680px;\n}\n`,
  },
  {
    label: '立体破框气泡',
    css: `\n/* User 与 AI 对话气泡立体浮雕玻璃质感 */\n.nocturne-bubble-ai,\n.nocturne-bubble-user {\n  position: relative;\n  backdrop-filter: blur(14px);\n  -webkit-backdrop-filter: blur(14px);\n  box-shadow:\n    0 14px 28px -16px rgba(0, 0, 0, 0.58),\n    0 0 0 1px rgba(255, 255, 255, 0.08),\n    inset 0 1.5px 0 rgba(255, 255, 255, 0.22),\n    inset 0 -8px 18px -12px rgba(0, 0, 0, 0.35);\n  transition: transform 0.22s ease, box-shadow 0.22s ease;\n}\n.nocturne-bubble-ai:hover,\n.nocturne-bubble-user:hover {\n  transform: translateY(-2px);\n  box-shadow:\n    0 20px 36px -16px rgba(0, 0, 0, 0.68),\n    0 0 18px -10px var(--brass-glow),\n    inset 0 1.5px 0 rgba(255, 255, 255, 0.3);\n}\n`,
  },
  {
    label: '立体玻璃输入框',
    css: `\n/* 底部输入框悬浮立体玻璃底座 */\n#nocturne_input_box {\n  border-radius: 20px;\n  backdrop-filter: blur(16px);\n  -webkit-backdrop-filter: blur(16px);\n  box-shadow:\n    0 18px 36px -16px rgba(0, 0, 0, 0.62),\n    inset 0 1.5px 0 rgba(255, 255, 255, 0.24),\n    inset 0 -6px 16px -10px rgba(0, 0, 0, 0.3);\n}\n#nocturne_input_box:focus-within {\n  transform: translateY(-1px);\n  box-shadow:\n    0 22px 42px -16px rgba(0, 0, 0, 0.7),\n    0 0 22px -8px var(--accent),\n    inset 0 1.5px 0 rgba(255, 255, 255, 0.32);\n}\n`,
  },
  {
    label: '纯 CSS 立体头像框',
    css: `\n/* 纯 CSS 渐变双环头像框（手机与桌面全尺寸自适应，不依赖贴图） */\n.nocturne-avatar-3d,\n.nocturne-chat-avatar,\n.nocturne-message-avatar {\n  border: 2px solid transparent !important;\n  background:\n    linear-gradient(var(--bg-elevated), var(--bg-elevated)) padding-box,\n    conic-gradient(from 35deg, var(--brass) 0deg, var(--accent) 110deg, #fff6e0 190deg, var(--brass) 280deg, var(--accent) 360deg) border-box !important;\n  box-shadow:\n    0 0 0 1.5px var(--brass-glow),\n    0 0 0 3px rgba(255, 255, 255, 0.14),\n    0 6px 16px -6px rgba(0, 0, 0, 0.52) !important;\n}\n.nocturne-avatar-cutout {\n  filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.52)) drop-shadow(0 0 8px var(--brass-glow));\n  transform: translateY(-4%) scale(1.1);\n}\n`,
  },
];

const SPLASH_SNIPPETS: Array<{ label: string; css: string }> = [
  {
    label: '金辉标题',
    css: `\n/* 标题柔和金光 */\n.nocturne-splash-title {\n  letter-spacing: 0.22em;\n  text-shadow: 0 0 18px rgba(229, 185, 116, 0.35);\n}\n`,
  },
  {
    label: '圆润玻璃卡',
    css: `\n/* 更圆润的签名卡片 */\n.nocturne-splash-card {\n  border-radius: 22px;\n  backdrop-filter: blur(14px);\n}\n`,
  },
  {
    label: '加大徽章',
    css: `\n/* 放大开屏徽章 */\n.nocturne-splash-emblem {\n  transform: scale(1.18);\n}\n`,
  },
];

const GLOBAL_SNIPPETS: Array<{ label: string; css: string }> = [
  {
    label: '流光侧边栏',
    css: `\n/* 折叠侧边栏渐变微光 */\n#nocturne_sidebar {\n  background: linear-gradient(165deg, rgba(12, 16, 44, 0.96), rgba(34, 16, 58, 0.96)) !important;\n  border-right: 1px solid rgba(115, 194, 251, 0.55) !important;\n  box-shadow: 0 0 36px rgba(139, 124, 246, 0.35) !important;\n}\n.nocturne-sidebar-item-active {\n  border-color: rgba(115, 194, 251, 0.65) !important;\n  box-shadow: 0 0 14px rgba(115, 194, 251, 0.25) !important;\n}\n`,
  },
  {
    label: '琉璃卡片',
    css: `\n/* 全站卡片与面板玻璃质感 */\n.nocturne-card,\n.nocturne-panel {\n  border-radius: 18px;\n  backdrop-filter: blur(14px);\n  -webkit-backdrop-filter: blur(14px);\n  box-shadow: 0 16px 40px -22px rgba(0, 0, 0, 0.55);\n}\n`,
  },
  {
    label: '圆润发光按键',
    css: `\n/* 全站主次按键自定义圆角与微光 */\n.nocturne-btn,\n.nocturne-btn-primary {\n  border-radius: 999px;\n  transition: transform 0.18s ease, box-shadow 0.18s ease;\n}\n.nocturne-btn-primary:hover {\n  transform: translateY(-1px);\n  box-shadow: 0 6px 20px -6px var(--accent);\n}\n`,
  },
  {
    label: '自定义变量色系',
    css: `\n/* 覆写全局主色（不会影响开屏动画） */\n:root {\n  --accent: #c9a26b;\n  --brass: #e5b974;\n  --border-brass: rgba(229, 185, 116, 0.3);\n}\n`,
  },
  {
    label: '立体破框立绘',
    css: `\n/* 透明底 PNG 立绘破框立体效果（可自由调探出高度、缩放与阴影色） */\n.nocturne-frame-3d {\n  perspective: 820px;\n}\n.nocturne-frame-3d-back {\n  border-radius: 22px;\n  backdrop-filter: blur(14px);\n  box-shadow:\n    0 20px 42px -18px rgba(0, 0, 0, 0.66),\n    inset 0 1.5px 0 rgba(255, 255, 255, 0.25);\n}\n.nocturne-frame-3d-cutout {\n  transform: translateY(-16%) scale(1.14);\n  filter:\n    drop-shadow(0 16px 20px rgba(0, 0, 0, 0.58))\n    drop-shadow(0 0 14px var(--brass-glow));\n}\n`,
  },
  {
    label: '立体浮雕侧边栏',
    css: `\n/* 侧边栏与底部用户头像立体景深 */\n#nocturne_sidebar {\n  box-shadow:\n    18px 0 48px -18px rgba(0, 0, 0, 0.7),\n    inset -1.5px 0 0 rgba(255, 255, 255, 0.16) !important;\n}\n.nocturne-sidebar-item,\n.nocturne-sidebar-item-active {\n  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 6px 14px -10px rgba(0, 0, 0, 0.45);\n}\n#nocturne_sidebar_footer .nocturne-avatar-3d {\n  transform: scale(1.06);\n  box-shadow:\n    0 8px 18px -6px rgba(0, 0, 0, 0.6),\n    0 0 0 2.5px var(--brass-glow),\n    inset 0 1px 0 rgba(255, 255, 255, 0.35);\n}\n`,
  },
];

interface SelectorGroup {
  scope: 'global' | 'chat' | 'splash';
  title: string;
  items: Array<{ selector: string; desc: string }>;
}

const SELECTOR_GROUPS: SelectorGroup[] = [
  {
    scope: 'global',
    title: '全站 · 顶栏与折叠侧边栏',
    items: [
      { selector: '#nocturne_app_shell', desc: '全站根容器（不含开屏动画，可覆写全站 CSS 变量）' },
      { selector: '#nocturne_app_header', desc: '顶部固定导航栏外壳' },
      { selector: '#nocturne_sidebar_trigger', desc: '左上角触发折叠侧边栏的图标按键' },
      { selector: '#nocturne_sidebar_backdrop', desc: '展开侧边栏时的全屏背景遮罩' },
      { selector: '#nocturne_sidebar', desc: '左侧折叠导航栏本体（背景、边框、发光、圆角）' },
      { selector: '#nocturne_sidebar_header', desc: '侧边栏顶部标题与收起按钮栏' },
      { selector: '#nocturne_sidebar_nav', desc: '侧边栏导航列表容器' },
      { selector: '.nocturne-sidebar-item', desc: '侧边栏单个菜单按键' },
      { selector: '.nocturne-sidebar-item-active', desc: '当前选中页面的侧边栏菜单按键' },
      { selector: '#nocturne_sidebar_footer', desc: '侧边栏底部署名区域' },
    ],
  },
  {
    scope: 'global',
    title: '全站 · 卡片与通用按键',
    items: [
      { selector: '.nocturne-card', desc: '资料库角色卡、世界书册卡、设置入口卡' },
      { selector: '.nocturne-panel', desc: '全站主要内容面板容器' },
      { selector: '.nocturne-frame-3d', desc: '透明立绘立体破框外层容器（带透视景深）' },
      { selector: '.nocturne-frame-3d-back', desc: '立体破框后方底板卡片（磨砂、边框、内高光）' },
      { selector: '.nocturne-frame-3d-cutout', desc: '探出边框的前景透明立绘层（轮廓 drop-shadow 与缩放）' },
      { selector: '.nocturne-avatar-3d', desc: '侧边栏/聊天中的立体头像框（支持悬停浮起）' },
      { selector: '.nocturne-btn', desc: '次级描边按键（导入、辅助操作等）' },
      { selector: '.nocturne-btn-primary', desc: '主要强调按键（新建角色、新建世界书等）' },
    ],
  },
  {
    scope: 'chat',
    title: '聊天 · 背景与舞台',
    items: [
      { selector: '#nocturne_background_image', desc: '聊天背景图片容器（可加模糊、暗角、缩放动画）' },
      { selector: '#nocturne_background_overlay', desc: '背景遮罩层（控制渐变与氛围色调）' },
      { selector: '#nocturne_message_list', desc: '消息列表居中容器（控制阅读最大宽度）' },
    ],
  },
  {
    scope: 'chat',
    title: '聊天 · 顶部栏',
    items: [
      { selector: '#nocturne_chat_header', desc: '聊天顶部栏外壳' },
      { selector: '.nocturne-chat-avatar', desc: '顶栏角色小头像' },
      { selector: '.nocturne-chat-title', desc: '顶栏角色名称' },
      { selector: '.nocturne-chat-subtitle', desc: '顶栏当前分支名' },
      { selector: '.nocturne-header-btn', desc: '右上角统一抽屉按钮' },
    ],
  },
  {
    scope: 'chat',
    title: '聊天 · 角色卡与消息气泡',
    items: [
      { selector: '.nocturne-intro-card', desc: '消息流顶部的角色介绍卡片' },
      { selector: '.nocturne-message-ai', desc: '单条 AI 回复整块容器' },
      { selector: '.nocturne-message-user', desc: '单条用户消息整块容器' },
      { selector: '.nocturne-message-avatar', desc: 'AI 回复元信息行的小头像' },
      { selector: '.nocturne-bubble-ai', desc: 'AI 角色回复气泡（含毛玻璃与左上方小圆角）' },
      { selector: '.nocturne-bubble-user', desc: '用户消息气泡（含右下方小圆角）' },
      { selector: '.nocturne-scene-card', desc: '场景描写卡片（<scenario>，带左侧黄铜饰条）' },
      { selector: '.nocturne-system-note', desc: '系统旁白条（<system>）' },
      { selector: '.nocturne-panel-frame', desc: 'HTML / SVG 沙盒面板外框' },
      { selector: '.nocturne-message-actions', desc: '消息下方操作与版本行' },
      { selector: '.nocturne-version-pager', desc: '重新生成的多版本切换条' },
    ],
  },
  {
    scope: 'chat',
    title: '聊天 · 模型栏与输入区',
    items: [
      { selector: '#nocturne_input_container', desc: '底部输入区外层底座' },
      { selector: '.nocturne-model-bar', desc: '输入框上方的模型与操作栏' },
      { selector: '.nocturne-model-btn', desc: '收藏模型选择按钮' },
      { selector: '#nocturne_input_box', desc: '输入框卡片外壳' },
      { selector: '.nocturne-textarea', desc: '文字输入文本域' },
      { selector: '.nocturne-send-btn', desc: '发送消息按钮' },
      { selector: '.nocturne-stop-btn', desc: '停止生成按钮' },
    ],
  },
  {
    scope: 'splash',
    title: '页面美化 · 签名入夜页',
    items: [
      { selector: '#nocturne_splash_bg', desc: '全屏第一视角桌面牛皮卷纸场景图' },
      { selector: '#nocturne_splash_overlay', desc: '页面美化桌面暗角遮罩层' },
      { selector: '.nocturne-splash-candle-glow', desc: '对齐烛焰位置的微光震颤光晕层' },
      { selector: '.nocturne-splash-skip', desc: '右上角「直接进入」按钮' },
      { selector: '.nocturne-splash-canvas-wrap', desc: '卷纸右下角直接落笔签字热区（无弹窗）' },
      { selector: '.nocturne-wax-seal', desc: '签字后自动落印的流泪烛焰红章' },
    ],
  },
];

export function ThemePanel({ styleConfig, onChange, onReplaySplash, onOpenImageBed }: ThemePanelProps) {
  const [subTab, setSubTab] = useState<ThemeSubTab>('chat');
  const [copiedKey, setCopiedKey] = useState('');
  const [globalNotice, setGlobalNotice] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteName, setPasteName] = useState('');
  const [pasteCode, setPasteCode] = useState('');
  const importCssInputRef = useRef<HTMLInputElement | null>(null);

  const previewScopedChatCss = useMemo(
    () => scopeCustomCssToChat(styleConfig.customCss),
    [styleConfig.customCss]
  );

  const previewScopedSplashCss = useMemo(
    () => scopeCustomCssToSplash(styleConfig.splashCustomCss || ''),
    [styleConfig.splashCustomCss]
  );

  const splashStyle: SplashCardStyle = styleConfig.splashCardStyle || 'parchment';
  const themeStyle =
    styleConfig.themeStyle === 'cyber'
      ? 'cyber'
      : styleConfig.themeStyle === 'chinese'
      ? 'chinese'
      : 'gothic';
  const isChineseStyle = themeStyle === 'chinese';
  const isCyberStyle = themeStyle === 'cyber';
  const rawSplashBg = styleConfig.splashBgImageUrl;
  const isKnownDefaultBg =
    !rawSplashBg ||
    rawSplashBg === '/src/assets/images/splash_parchment_desk_1798028019099.jpg' ||
    rawSplashBg === ASSET_URLS.splashDesk ||
    rawSplashBg === ASSET_URLS.chineseDesk ||
    rawSplashBg === ASSET_URLS.cyberScreen;
  const splashBg = isCyberStyle
    ? isKnownDefaultBg
      ? ASSET_URLS.cyberScreen
      : rawSplashBg
    : isChineseStyle
    ? isKnownDefaultBg
      ? ASSET_URLS.chineseDesk
      : rawSplashBg
    : isKnownDefaultBg
    ? ASSET_URLS.splashDesk
    : rawSplashBg;
  const splashOverlay = styleConfig.splashOverlayOpacity ?? 0.24;
  const splashBlur = styleConfig.splashBgBlur ?? 0;
  const splashBrightness = styleConfig.splashBgBrightness ?? 98;

  const chatBlur = styleConfig.chatBgBlur ?? 0;
  const chatBrightness = styleConfig.chatBgBrightness ?? 100;

  const copyText = (text: string, key: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(''), 1400);
    });
  };

  const globalSchemes: GlobalCssScheme[] = Array.isArray(styleConfig.globalCssSchemes)
    ? styleConfig.globalCssSchemes
    : [];
  const activeSchemeId = styleConfig.activeGlobalCssSchemeId || '';
  const activeScheme = globalSchemes.find((s) => s.id === activeSchemeId) || null;

  const handleCreateScheme = (initialCss = '', namePrefix = '美化方案') => {
    const scheme: GlobalCssScheme = {
      id: generateId('gcss'),
      name: `${namePrefix} ${globalSchemes.length + 1}`,
      css:
        initialCss ||
        `/* 作用于除开屏动画外的全站界面（含侧边栏、按键、卡片与聊天） */\n#nocturne_sidebar {\n  \n}\n.nocturne-card {\n  \n}\n`,
      source: 'custom',
      summary: '手动新建的全局美化方案',
      updatedAt: new Date().toISOString(),
    };
    onChange({
      globalCssSchemes: [scheme, ...globalSchemes],
      activeGlobalCssSchemeId: scheme.id,
    });
  };

  const handleDuplicateScheme = (scheme: GlobalCssScheme) => {
    const copy: GlobalCssScheme = {
      id: generateId('gcss'),
      name: `${scheme.name} 副本`.slice(0, 28),
      css: scheme.css,
      source: scheme.source || 'custom',
      summary: scheme.summary,
      previewImageUrl: scheme.previewImageUrl,
      bgImageUrl: scheme.bgImageUrl,
      overlayOpacity: scheme.overlayOpacity,
      themeMode: scheme.themeMode,
      updatedAt: new Date().toISOString(),
    };
    onChange({
      globalCssSchemes: [copy, ...globalSchemes],
      activeGlobalCssSchemeId: copy.id,
    });
  };

  const handleUpdateActiveScheme = (patch: Partial<Pick<GlobalCssScheme, 'name' | 'css'>>) => {
    if (!activeScheme) return;
    const now = new Date().toISOString();
    onChange({
      globalCssSchemes: globalSchemes.map((s) =>
        s.id === activeScheme.id ? { ...s, ...patch, updatedAt: now } : s
      ),
    });
  };

  const handleDeleteScheme = (id: string) => {
    const next = globalSchemes.filter((s) => s.id !== id);
    onChange({
      globalCssSchemes: next,
      activeGlobalCssSchemeId:
        activeSchemeId === id ? '' : activeSchemeId,
    });
  };

  const showGlobalNotice = (msg: string) => {
    setGlobalNotice(msg);
    window.setTimeout(() => {
      setGlobalNotice((curr) => (curr === msg ? '' : curr));
    }, 3200);
  };

  const downloadCssText = (filename: string, cssText: string) => {
    const blob = new Blob([cssText], { type: 'text/css;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const parseImportedGlobalPayload = (
    rawText: string,
    fallbackName: string
  ): { name: string; css: string; summary: string } | null => {
    const cleaned = rawText.replace(/^\uFEFF/, '').trim();
    if (!cleaned) return null;
    if (cleaned.startsWith('{')) {
      try {
        const parsed = JSON.parse(cleaned) as Record<string, unknown>;
        const css =
          typeof parsed.css === 'string'
            ? parsed.css
            : typeof parsed.customCss === 'string'
            ? parsed.customCss
            : '';
        if (!css.trim()) return null;
        const name =
          typeof parsed.name === 'string' && parsed.name.trim()
            ? parsed.name.trim().slice(0, 32)
            : fallbackName;
        const summary =
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim().slice(0, 80)
            : '外部导入的全局美化方案';
        return { name, css, summary };
      } catch {
        return null;
      }
    }
    return {
      name: fallbackName.slice(0, 32) || `导入方案 ${globalSchemes.length + 1}`,
      css: cleaned,
      summary: '外部导入的 CSS 美化方案',
    };
  };

  const saveAndApplyImportedScheme = (payload: {
    name: string;
    css: string;
    summary: string;
  }) => {
    const scheme: GlobalCssScheme = {
      id: generateId('gcss'),
      name: payload.name,
      css: payload.css,
      source: 'custom',
      summary: payload.summary,
      updatedAt: new Date().toISOString(),
    };
    onChange({
      globalCssSchemes: [scheme, ...globalSchemes],
      activeGlobalCssSchemeId: scheme.id,
    });
    setSubTab('global');
    showGlobalNotice(`已导入并应用「${scheme.name}」`);
  };

  const handleImportCssFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const baseName = file.name.replace(/\.(css|json|txt)$/i, '').trim() || `导入方案 ${globalSchemes.length + 1}`;
      const payload = parseImportedGlobalPayload(text, baseName);
      if (!payload) {
        showGlobalNotice('未识别到有效的 CSS 代码或 JSON 方案内容。');
        return;
      }
      saveAndApplyImportedScheme(payload);
    } catch {
      showGlobalNotice('读取文件失败，请重试或改用粘贴导入。');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyPastedScheme = () => {
    const fallbackName = pasteName.trim() || `导入方案 ${globalSchemes.length + 1}`;
    const payload = parseImportedGlobalPayload(pasteCode, fallbackName);
    if (!payload) {
      showGlobalNotice('请先粘贴有效的 CSS 代码或导出的 JSON 方案。');
      return;
    }
    saveAndApplyImportedScheme({
      ...payload,
      name: pasteName.trim() || payload.name,
    });
    setPasteName('');
    setPasteCode('');
    setPasteOpen(false);
  };

  const insertIntoEditor = (scope: 'global' | 'chat' | 'splash', snippet: string) => {
    if (scope === 'global') {
      if (activeScheme) {
        handleUpdateActiveScheme({ css: `${activeScheme.css || ''}${snippet}` });
      } else {
        handleCreateScheme(snippet.trim(), '全局方案');
      }
      setSubTab('global');
    } else if (scope === 'chat') {
      onChange({ customCss: `${styleConfig.customCss || ''}${snippet}` });
      setSubTab('chat');
    } else {
      onChange({ splashCustomCss: `${styleConfig.splashCustomCss || ''}${snippet}` });
      setSubTab('global');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 顶部：分类页签（全局风格切换统一归入「页面美化」） */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="relative inline-flex flex-col items-start max-w-full w-full sm:w-auto">
          {activeSchemeId === CHRISTMAS_SCHEME_ID && (
            <img
              src={CHRISTMAS_ASSETS.gingerbreadGarland}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="hidden sm:block pointer-events-none select-none h-7 w-auto object-contain ml-3 -mb-1.5 relative z-10 drop-shadow-[0_3px_6px_rgba(132,68,36,0.2)]"
            />
          )}
          {activeSchemeId === HALLOWEEN_SCHEME_ID && (
            <img
              src={HALLOWEEN_ASSETS.blackCats}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="hidden sm:block pointer-events-none select-none h-9 w-auto object-contain ml-3 -mb-2 relative z-10 drop-shadow-[0_4px_8px_rgba(52,30,96,0.3)]"
            />
          )}
          {activeSchemeId === OCEAN_SCHEME_ID && (
            <img
              src={OCEAN_ASSETS.bubble}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="hidden sm:block pointer-events-none select-none h-7 w-7 object-contain absolute -right-2 -top-3 z-10 drop-shadow-[0_3px_6px_rgba(29,144,176,0.28)]"
            />
          )}
          <div
            className="nocturne-tab-group grid grid-cols-2 sm:inline-flex sm:flex-wrap items-center gap-1.5 sm:gap-1 p-1.5 sm:p-1 rounded-xl sm:rounded-lg border max-w-full w-full sm:w-auto"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-brass)' }}
          >
            {(
              [
                { id: 'chat', label: '聊天页面', icon: <MessageSquare size={13} /> },
                { id: 'global', label: '全局美化', icon: <FileCode2 size={13} /> },
                {
                  id: 'packs',
                  label: '美化包',
                  icon: <Package size={13} />,
                },
                { id: 'guide', label: '美化教程与选择器', icon: <BookOpen size={13} /> },
              ] as const
            ).map((item) => {
              const packCount =
                item.id === 'packs'
                  ? globalSchemes.filter(
                      (s) =>
                        s.id !== CHRISTMAS_SCHEME_ID &&
                        s.id !== HALLOWEEN_SCHEME_ID &&
                        s.id !== OCEAN_SCHEME_ID
                    ).length + 3
                  : 0;
              const isActiveTab = subTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSubTab(item.id)}
                  className={`nocturne-tab-btn ${
                    isActiveTab ? 'nocturne-tab-btn-active ' : ''
                  }inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs rounded-md transition-colors cursor-pointer`}
                  style={{
                    backgroundColor: isActiveTab ? 'var(--bg-elevated)' : 'transparent',
                    color: isActiveTab ? 'var(--fg-primary)' : 'var(--fg-muted)',
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {packCount > 0 && (
                    <span
                      className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] leading-none"
                      style={{
                        backgroundColor:
                          isActiveTab ? 'var(--brass-glow)' : 'rgba(201, 162, 107, 0.14)',
                        color: isActiveTab ? 'var(--fg-primary)' : 'var(--fg-muted)',
                      }}
                    >
                      {packCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 子标签 2：美化包（专门收纳小助手「泪」定制与额外精选主题） */}
      {subTab === 'packs' && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 nocturne-panel rounded-xl px-4 py-3.5">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
                美化包收藏馆
              </h2>
              <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                专门收纳美化小助手「泪」为你定制的方案与精选限定主题，一键套用即可同步焕新全站与聊天室（不影响开屏签名动画）。
              </p>
            </div>
            {activeSchemeId && (
              <button
                type="button"
                onClick={() => {
                  const def = createDefaultDatabase().styleConfig;
                  onChange({
                    theme: def.theme,
                    bgImageUrl: def.bgImageUrl,
                    overlayOpacity: def.overlayOpacity,
                    chatBgBlur: def.chatBgBlur,
                    chatBgBrightness: def.chatBgBrightness,
                    activeGlobalCssSchemeId: '',
                  });
                }}
                className="nocturne-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border cursor-pointer shrink-0"
                style={{
                  borderColor: 'var(--border-brass)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--fg-secondary)',
                }}
              >
                <RotateCcw size={12} />
                <span>切回默认外观</span>
              </button>
            )}
          </div>

          {/* 单独区域：开屏动画（精巧手机 APP 图标大小，节省空间，支持切换创意与浏览） */}
          {(() => {
            const currentSplash: SplashPresetId = styleConfig.splashPreset || 'red-thread';
            const splashOptions: Array<{
              id: SplashPresetId;
              name: string;
              shortDesc: string;
            }> = [
              { id: 'red-thread', name: '红线玉手', shortDesc: '双生缠线 · 拉钩白蝶' },
              { id: 'heart-bloom', name: '心花绽放', shortDesc: '青藤攀心 · 疏花呼吸' },
              { id: 'white-butterfly', name: '白蝶梦径', shortDesc: '极简光蝶 · 粉尘心迹' },
              { id: 'none', name: '关闭开屏', shortDesc: '启动直达资料库' },
            ];
            const activeSplashMeta =
              splashOptions.find((o) => o.id === currentSplash) || splashOptions[0];

            return (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <Sparkles size={13} style={{ color: 'var(--brass)' }} />
                    <span className="text-xs font-medium" style={{ color: 'var(--fg-secondary)' }}>
                      开屏动画
                    </span>
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                    {activeSplashMeta.shortDesc}
                  </span>
                </div>

                <div
                  className="nocturne-panel rounded-2xl border p-3 sm:p-3.5 flex flex-col gap-3"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <div className="flex items-center gap-3">
                    {/* 手机 APP 图标大小的开屏缩略图 */}
                    <button
                      type="button"
                      onClick={onReplaySplash}
                      title="点击浏览开屏动画"
                      aria-label="浏览开屏动画"
                      className="w-14 h-14 rounded-2xl overflow-hidden border shrink-0 relative flex items-center justify-center cursor-pointer transition-transform duration-200 active:scale-95 hover:scale-[1.03]"
                      style={{
                        borderColor: 'rgba(220, 120, 148, 0.48)',
                        background:
                          currentSplash === 'none'
                            ? 'var(--bg-elevated)'
                            : 'radial-gradient(circle at 50% 45%, #3a1220 0%, #14060b 75%, #070205 100%)',
                        boxShadow:
                          currentSplash === 'none'
                            ? 'none'
                            : '0 6px 18px rgba(18, 4, 10, 0.34), inset 0 1px 0 rgba(255, 224, 232, 0.22)',
                      }}
                    >
                      {currentSplash === 'red-thread' && (
                        <img
                          src={silkPinkyHookUrl}
                          alt="红线玉手开屏图标"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover scale-110 select-none"
                        />
                      )}
                      {currentSplash === 'heart-bloom' && (
                        <span
                          className="relative h-full mx-auto block"
                          style={{ aspectRatio: '896 / 1200' }}
                        >
                          <img
                            src={heartGreenVinesUrl}
                            alt="心花绽放开屏图标"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain select-none"
                            style={{ mixBlendMode: 'screen' }}
                          />
                          {[
                            { id: 'tm-hero', sp: 'peony' as const, tint: 'crimson' as const, x: '55.6%', y: '62.6%', w: '26%', r: '8deg' },
                            { id: 'tm-ra', sp: 'peony' as const, tint: 'crimson' as const, x: '67.8%', y: '50.0%', w: '22%', r: '-12deg' },
                            { id: 'tm-lo', sp: 'peony' as const, tint: 'blush' as const, x: '22.2%', y: '60.6%', w: '20%', r: '-22deg' },
                            { id: 'tm-ml', sp: 'windmill' as const, tint: 'coral' as const, x: '47.6%', y: '70.8%', w: '19%', r: '14deg' },
                            { id: 'tm-ab', sp: 'bud' as const, tint: 'plum' as const, x: '52.6%', y: '83.4%', w: '14%', r: '18deg' },
                          ].map((fl) => (
                            <span
                              key={fl.id}
                              aria-hidden="true"
                              className="absolute pointer-events-none"
                              style={{
                                left: fl.x,
                                top: fl.y,
                                width: fl.w,
                                aspectRatio: '1 / 1',
                                transformOrigin: '50% 50%',
                                transform: `translate(-50%, -50%) rotate(${fl.r})`,
                              }}
                            >
                              <ParticleFlower
                                id={fl.id}
                                species={fl.sp}
                                tint={fl.tint}
                                delaySec={0}
                                mini
                              />
                            </span>
                          ))}
                        </span>
                      )}
                      {currentSplash === 'white-butterfly' && (
                        <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
                          <circle cx="24" cy="24" r="16" fill="rgba(255, 200, 220, 0.2)" />
                          <path
                            d="M24 23 C19 12, 8 10, 8 18 C8 25, 16 26, 23 25 Z M24 23 C29 12, 40 10, 40 18 C40 25, 32 26, 25 25 Z"
                            fill="#fff9fb"
                            opacity="0.95"
                          />
                          <path
                            d="M24 25 C17 27, 13 33, 16 37 C19 40, 22 34, 23.5 27 Z M24 25 C31 27, 35 33, 32 37 C29 40, 26 34, 24.5 27 Z"
                            fill="#ffeef4"
                            opacity="0.86"
                          />
                          <circle cx="14" cy="14" r="1.4" fill="#ffa8c4" />
                          <circle cx="34" cy="31" r="1.2" fill="#ffc2d6" />
                          <circle cx="31" cy="13" r="1.0" fill="#ffe0eb" />
                        </svg>
                      )}
                      {currentSplash === 'none' && (
                        <EyeOff size={20} style={{ color: 'var(--fg-muted)' }} />
                      )}
                    </button>

                    {/* 右侧精简信息与浏览按键 */}
                    <div className="min-w-0 flex-1 flex items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <p
                          className="text-sm font-semibold truncate"
                          style={{ color: 'var(--fg-primary)' }}
                        >
                          {activeSplashMeta.name}
                        </p>
                        <p
                          className="text-[11px] truncate mt-0.5"
                          style={{ color: 'var(--fg-muted)' }}
                        >
                          {currentSplash === 'none'
                            ? '已关闭自动开屏，点右侧仍可浏览'
                            : '点击图标或按键预览效果'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={onReplaySplash}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3.5 text-xs font-medium rounded-xl border shrink-0 cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90 active:scale-[0.98]"
                        style={{
                          backgroundColor: 'var(--accent)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent-fg)',
                        }}
                      >
                        <Eye size={13} />
                        <span>浏览</span>
                      </button>
                    </div>
                  </div>

                  {/* 创意切换条（手机端 2x2，桌面端单行四选一） */}
                  <div
                    className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-brass)',
                    }}
                  >
                    {splashOptions.map((opt) => {
                      const active = currentSplash === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChange({ splashPreset: opt.id })}
                          className="min-h-[36px] sm:min-h-[32px] px-2 text-xs font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap truncate"
                          style={{
                            backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                            color: active ? 'var(--fg-primary)' : 'var(--fg-muted)',
                            border: active
                              ? '1px solid var(--accent)'
                              : '1px solid transparent',
                          }}
                        >
                          {opt.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 精选内置美化包 */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <Sparkles size={13} style={{ color: 'var(--brass)' }} />
                <span className="text-xs font-medium" style={{ color: 'var(--fg-secondary)' }}>
                  精选限定美化包
                </span>
              </div>
              {onOpenImageBed && (
                <button
                  type="button"
                  onClick={onOpenImageBed}
                  className="nocturne-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-full border cursor-pointer"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--brass)',
                  }}
                >
                  <Sparkles size={11} />
                  <span>打开图床获取头像框 / 美化 URL</span>
                </button>
              )}
            </div>

            <div
              className="rounded-2xl border overflow-hidden relative nocturne-panel"
              style={{
                borderColor:
                  activeSchemeId === CHRISTMAS_SCHEME_ID
                    ? 'var(--accent)'
                    : 'rgba(220, 134, 156, 0.56)',
                backgroundColor: '#f8dce4',
                backgroundImage: `linear-gradient(95deg, rgba(255, 245, 248, 0.92) 0%, rgba(255, 232, 238, 0.72) 54%, rgba(255, 240, 236, 0.36) 100%), url("${CHRISTMAS_ASSETS.appleCardBg}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'right center',
              }}
            >
              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className="w-14 h-14 sm:w-[76px] sm:h-[76px] rounded-2xl bg-white/85 border shadow-sm p-1.5 shrink-0 flex items-center justify-center"
                    style={{ borderColor: 'rgba(220, 134, 156, 0.5)' }}
                  >
                    <img
                      src={CHRISTMAS_ASSETS.bittenApple}
                      alt="啃了中间的绯红圣诞平安果"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(184,50,84,0.28)] select-none transition-transform duration-300 hover:scale-105 hover:-rotate-3"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className="font-display text-sm sm:text-base font-semibold"
                        style={{ color: '#4b1d2b' }}
                      >
                        圣诞星雪 · 绯红粉雪限定主题
                      </h3>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium border"
                        style={{
                          backgroundColor: 'rgba(200, 66, 98, 0.14)',
                          borderColor: 'rgba(200, 66, 98, 0.38)',
                          color: '#a82e4e',
                        }}
                      >
                        精选
                      </span>
                      {activeSchemeId === CHRISTMAS_SCHEME_ID && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium"
                          style={{ backgroundColor: '#c84262', color: '#fff9fb' }}
                        >
                          <img
                            src={CHRISTMAS_ASSETS.gingerbreadPair}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-4 h-3.5 object-contain"
                          />
                          <span>使用中</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: '#7e394b' }}>
                      温柔粉红莓果色调！原色拐杖糖顶栏、暖红粉雪水彩侧边栏、原色榭寄生金铃输入框，搭配透明啃中平安果卡片与手拉手姜饼人按钮。
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      const exists = globalSchemes.some((s) => s.id === CHRISTMAS_SCHEME_ID);
                      if (!exists) {
                        const christmasScheme: GlobalCssScheme = {
                          id: CHRISTMAS_SCHEME_ID,
                          name: CHRISTMAS_SCHEME_NAME,
                          css: buildChristmasGlobalCss(),
                          source: 'featured',
                          summary:
                            '绯红粉雪配色、拐杖糖上导航栏、明亮侧边栏、原色榭寄生金铃输入框、透明啃中平安果与手拉手姜饼人按钮',
                          previewImageUrl: CHRISTMAS_ASSETS.bittenApple,
                          bgImageUrl: CHRISTMAS_ASSETS.chatBg,
                          overlayOpacity: 0.14,
                          themeMode: 'light',
                          updatedAt: new Date().toISOString(),
                        };
                        onChange({
                          globalCssSchemes: [christmasScheme, ...globalSchemes],
                          activeGlobalCssSchemeId: CHRISTMAS_SCHEME_ID,
                        });
                      } else {
                        onChange({ activeGlobalCssSchemeId: CHRISTMAS_SCHEME_ID });
                      }
                    }}
                    className="nocturne-btn inline-flex items-center justify-center gap-1 px-3 py-2 text-xs rounded-full border cursor-pointer"
                    style={{
                      borderColor: 'rgba(220, 134, 156, 0.52)',
                      backgroundColor: 'rgba(255, 255, 255, 0.88)',
                      color: '#7a223a',
                    }}
                  >
                    <Code2 size={12} />
                    <span>查看/编辑代码</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(buildChristmasThemePatch(styleConfig))}
                    className="nocturne-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full cursor-pointer shadow-md"
                    style={{
                      background: 'linear-gradient(135deg, #de5c7c 0%, #b83254 100%)',
                      color: '#fff9fb',
                    }}
                  >
                    <Sparkles size={13} />
                    <span>
                      {activeSchemeId === CHRISTMAS_SCHEME_ID ? '重新套用' : '套用此美化包'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 底部连体姜饼人装饰丝带 */}
              <div
                className="px-4 py-2 sm:py-1.5 border-t flex items-center justify-between gap-3"
                style={{
                  borderColor: 'rgba(220, 138, 160, 0.34)',
                  backgroundColor: 'rgba(255, 245, 248, 0.72)',
                }}
              >
                <span className="text-[11px] font-medium" style={{ color: '#a82e4e' }}>
                  含：粉红拐杖糖顶栏 · 榭寄生金铃输入框 · 透明啃中平安果 · 手拉手姜饼人
                </span>
                <img
                  src={CHRISTMAS_ASSETS.gingerbreadGarland}
                  alt="连着的姜饼人装饰"
                  referrerPolicy="no-referrer"
                  className="hidden sm:block h-9 w-auto object-contain drop-shadow-[0_3px_6px_rgba(164,58,86,0.18)] shrink-0"
                />
              </div>
            </div>

            {/* 万圣节限定美化包：星夜巫踪 · 幻梦万圣 */}
            <div
              className="rounded-2xl border overflow-hidden relative nocturne-panel"
              style={{
                borderColor:
                  activeSchemeId === HALLOWEEN_SCHEME_ID
                    ? 'var(--accent)'
                    : 'rgba(154, 122, 212, 0.56)',
                backgroundImage: `linear-gradient(95deg, rgba(250, 246, 255, 0.92) 0%, rgba(242, 234, 255, 0.66) 52%, rgba(255, 242, 224, 0.34) 100%), url("${HALLOWEEN_ASSETS.chatBg}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'right center',
              }}
            >
              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className="w-14 h-14 sm:w-[76px] sm:h-[76px] rounded-2xl bg-white/80 border shadow-sm p-1.5 shrink-0 flex items-center justify-center"
                    style={{ borderColor: 'rgba(154, 122, 212, 0.5)' }}
                  >
                    <img
                      src={HALLOWEEN_ASSETS.pumpkin}
                      alt="星夜巫踪可爱南瓜"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(78,48,132,0.28)] select-none transition-transform duration-300 hover:scale-105 hover:-rotate-3"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className="font-display text-sm sm:text-base font-semibold"
                        style={{ color: '#2f1d4e' }}
                      >
                        星夜巫踪 · 幻梦万圣限定主题
                      </h3>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium border"
                        style={{
                          backgroundColor: 'rgba(118, 84, 196, 0.14)',
                          borderColor: 'rgba(118, 84, 196, 0.38)',
                          color: '#5a38a4',
                        }}
                      >
                        精选
                      </span>
                      {activeSchemeId === HALLOWEEN_SCHEME_ID && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium"
                          style={{ backgroundColor: '#5f3ca8', color: '#fff8ee' }}
                        >
                          <img
                            src={HALLOWEEN_ASSETS.blackCats}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-5 h-3 object-contain"
                          />
                          <span>使用中</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: '#563c78' }}>
                      女巫星空扫帚顶栏、古堡小幽灵与萌蝙蝠背景、透明南瓜功能卡、可爱黑猫尖耳页签，搭配左侧蛛网蝴蝶与右侧吐丝小蜘蛛输入框。
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      const exists = globalSchemes.some((s) => s.id === HALLOWEEN_SCHEME_ID);
                      if (!exists) {
                        const halloweenScheme: GlobalCssScheme = {
                          id: HALLOWEEN_SCHEME_ID,
                          name: HALLOWEEN_SCHEME_NAME,
                          css: buildHalloweenGlobalCss(),
                          source: 'featured',
                          summary:
                            '女巫星空扫帚顶栏、古堡小幽灵蝙蝠、透明南瓜功能卡、可爱黑猫页签、蛛网蝴蝶与吐丝小蜘蛛输入框',
                          previewImageUrl: HALLOWEEN_ASSETS.pumpkin,
                          bgImageUrl: HALLOWEEN_ASSETS.chatBg,
                          overlayOpacity: 0.14,
                          themeMode: 'light',
                          updatedAt: new Date().toISOString(),
                        };
                        onChange({
                          globalCssSchemes: [halloweenScheme, ...globalSchemes],
                          activeGlobalCssSchemeId: HALLOWEEN_SCHEME_ID,
                        });
                      } else {
                        onChange({ activeGlobalCssSchemeId: HALLOWEEN_SCHEME_ID });
                      }
                    }}
                    className="nocturne-btn inline-flex items-center justify-center gap-1 px-3 py-2 text-xs rounded-full border cursor-pointer"
                    style={{
                      borderColor: 'rgba(184, 134, 53, 0.48)',
                      backgroundColor: 'rgba(255, 255, 255, 0.86)',
                      color: '#482d76',
                    }}
                  >
                    <Code2 size={12} />
                    <span>查看/编辑代码</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(buildHalloweenThemePatch(styleConfig))}
                    className="nocturne-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full cursor-pointer shadow-md"
                    style={{
                      background: 'linear-gradient(135deg, #8662d6 0%, #5838a4 100%)',
                      color: '#fff8ee',
                    }}
                  >
                    <Sparkles size={13} />
                    <span>
                      {activeSchemeId === HALLOWEEN_SCHEME_ID ? '重新套用' : '套用此美化包'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 底部可爱黑猫装饰丝带 */}
              <div
                className="px-4 py-2 sm:py-1.5 border-t flex items-center justify-between gap-3"
                style={{
                  borderColor: 'rgba(164, 134, 214, 0.34)',
                  backgroundColor: 'rgba(246, 240, 255, 0.66)',
                }}
              >
                <span className="text-[11px] font-medium" style={{ color: '#5c3c8c' }}>
                  含：女巫星空顶栏 · 蛛网蝴蝶与小蜘蛛输入框 · 南瓜功能卡 · 可爱黑猫页签
                </span>
                <img
                  src={HALLOWEEN_ASSETS.blackCats}
                  alt="可爱黑猫装饰"
                  referrerPolicy="no-referrer"
                  className="hidden sm:block h-9 w-auto object-contain drop-shadow-[0_3px_6px_rgba(52,30,96,0.22)] shrink-0"
                />
              </div>
            </div>

            {/* 海洋限定美化包：碧海汐梦 · 幻光人鱼 */}
            <div
              className="rounded-2xl border overflow-hidden relative nocturne-panel"
              style={{
                borderColor:
                  activeSchemeId === OCEAN_SCHEME_ID
                    ? 'var(--accent)'
                    : 'rgba(112, 198, 220, 0.56)',
                backgroundImage: `linear-gradient(95deg, rgba(246, 253, 255, 0.92) 0%, rgba(232, 249, 255, 0.66) 52%, rgba(226, 242, 255, 0.34) 100%), url("${OCEAN_ASSETS.chatBg}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'right center',
              }}
            >
              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className="w-14 h-14 sm:w-[76px] sm:h-[76px] rounded-2xl bg-white/80 border shadow-sm p-1.5 shrink-0 flex items-center justify-center"
                    style={{ borderColor: 'rgba(112, 198, 220, 0.5)' }}
                  >
                    <img
                      src={OCEAN_ASSETS.bubble}
                      alt="碧海汐梦虹彩水泡"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(29,144,176,0.26)] select-none transition-transform duration-300 hover:scale-105 hover:-rotate-3"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className="font-display text-sm sm:text-base font-semibold"
                        style={{ color: '#143f54' }}
                      >
                        碧海汐梦 · 幻光人鱼限定主题
                      </h3>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium border"
                        style={{
                          backgroundColor: 'rgba(29, 144, 176, 0.14)',
                          borderColor: 'rgba(29, 144, 176, 0.38)',
                          color: '#126e8c',
                        }}
                      >
                        精选
                      </span>
                      {activeSchemeId === OCEAN_SCHEME_ID && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium"
                          style={{ backgroundColor: '#1d90b0', color: '#f7feff' }}
                        >
                          <img
                            src={OCEAN_ASSETS.mermaid}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-5 h-3 object-contain"
                          />
                          <span>使用中</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: '#2e677e' }}>
                      翻涌碧蓝海浪顶栏、多种水母与气泡海洋背景、透明虹彩水泡功能卡、侧躺美人鱼页签按钮，搭配左侧珊瑚海草与右侧珍珠贝壳输入框。
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      const exists = globalSchemes.some((s) => s.id === OCEAN_SCHEME_ID);
                      if (!exists) {
                        const oceanScheme: GlobalCssScheme = {
                          id: OCEAN_SCHEME_ID,
                          name: OCEAN_SCHEME_NAME,
                          css: buildOceanGlobalCss(),
                          source: 'featured',
                          summary:
                            '翻涌海浪顶栏、多种水母气泡海洋、虹彩水泡功能卡、侧躺美人鱼按钮、左侧珊瑚海草与右侧珍珠贝壳输入框',
                          previewImageUrl: OCEAN_ASSETS.bubble,
                          bgImageUrl: OCEAN_ASSETS.chatBg,
                          overlayOpacity: 0.12,
                          themeMode: 'light',
                          updatedAt: new Date().toISOString(),
                        };
                        onChange({
                          globalCssSchemes: [oceanScheme, ...globalSchemes],
                          activeGlobalCssSchemeId: OCEAN_SCHEME_ID,
                        });
                      } else {
                        onChange({ activeGlobalCssSchemeId: OCEAN_SCHEME_ID });
                      }
                    }}
                    className="nocturne-btn inline-flex items-center justify-center gap-1 px-3 py-2 text-xs rounded-full border cursor-pointer"
                    style={{
                      borderColor: 'rgba(110, 196, 220, 0.56)',
                      backgroundColor: 'rgba(255, 255, 255, 0.88)',
                      color: '#15546e',
                    }}
                  >
                    <Code2 size={12} />
                    <span>查看/编辑代码</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(buildOceanThemePatch(styleConfig))}
                    className="nocturne-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full cursor-pointer shadow-md"
                    style={{
                      background: 'linear-gradient(135deg, #32a8c8 0%, #1d86ab 100%)',
                      color: '#f8feff',
                    }}
                  >
                    <Sparkles size={13} />
                    <span>
                      {activeSchemeId === OCEAN_SCHEME_ID ? '重新套用' : '套用此美化包'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 底部侧躺美人鱼装饰丝带 */}
              <div
                className="px-4 py-2 sm:py-1.5 border-t flex items-center justify-between gap-3"
                style={{
                  borderColor: 'rgba(124, 202, 224, 0.34)',
                  backgroundColor: 'rgba(242, 252, 255, 0.68)',
                }}
              >
                <span className="text-[11px] font-medium" style={{ color: '#1b6d88' }}>
                  含：海浪顶栏 · 珊瑚海草与珍珠贝壳输入框 · 虹彩水泡卡 · 侧躺美人鱼按钮
                </span>
                <img
                  src={OCEAN_ASSETS.mermaid}
                  alt="侧躺美人鱼装饰"
                  referrerPolicy="no-referrer"
                  className="hidden sm:block h-9 w-auto object-contain drop-shadow-[0_3px_6px_rgba(24,108,138,0.22)] shrink-0"
                />
              </div>
            </div>
          </div>

          {/* 小助手「泪」与自建美化包 */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <Package size={13} style={{ color: 'var(--brass)' }} />
                <span className="text-xs font-medium" style={{ color: 'var(--fg-secondary)' }}>
                  小助手「泪」与专属美化包（
                  {
                    globalSchemes.filter(
                      (s) =>
                        s.id !== CHRISTMAS_SCHEME_ID &&
                        s.id !== HALLOWEEN_SCHEME_ID &&
                        s.id !== OCEAN_SCHEME_ID
                    ).length
                  }
                  ）
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleCreateScheme('', '专属美化包');
                  setSubTab('global');
                }}
                className="nocturne-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-md border cursor-pointer"
                style={{
                  borderColor: 'var(--border-brass)',
                  color: 'var(--brass)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <Plus size={12} />
                <span>新建美化包</span>
              </button>
            </div>

            {(() => {
              const userPacks = globalSchemes.filter(
                (s) =>
                  s.id !== CHRISTMAS_SCHEME_ID &&
                  s.id !== HALLOWEEN_SCHEME_ID &&
                  s.id !== OCEAN_SCHEME_ID
              );
              if (userPacks.length === 0) {
                return (
                  <div
                    className="rounded-2xl border border-dashed p-8 text-center flex flex-col items-center gap-3 nocturne-panel"
                    style={{
                      borderColor: 'var(--border-brass)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center border"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--brass)',
                      }}
                    >
                      <Package size={18} />
                    </div>
                    <div className="max-w-md flex flex-col gap-1">
                      <p className="text-sm font-medium" style={{ color: 'var(--fg-primary)' }}>
                        还没有收藏的专属美化包
                      </p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                        前往聊天室找美化小助手「泪 · 星冕占卜师」描述想要的风格，点击回复卡片里的「允许应用并保存至美化包」，成品就会自动收录在这里。
                      </p>
                    </div>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {userPacks.map((scheme) => {
                    const isActive = scheme.id === activeSchemeId;
                    const meta = getSchemeSourceMeta(scheme);
                    const swatch = extractCssSwatch(scheme.css || '');
                    const updatedDate = scheme.updatedAt
                      ? new Date(scheme.updatedAt).toLocaleDateString('zh-CN')
                      : '';
                    return (
                      <div
                        key={scheme.id}
                        className="nocturne-panel nocturne-feature-card rounded-2xl border overflow-hidden flex flex-col transition-all"
                        style={{
                          borderColor: isActive ? 'var(--accent)' : 'var(--border-brass)',
                          backgroundColor: 'var(--bg-surface)',
                        }}
                      >
                        {/* 缩略预览区 */}
                        {scheme.previewImageUrl ? (
                          <div
                            className="h-28 relative overflow-hidden border-b"
                            style={{ borderColor: 'var(--border-brass)' }}
                          >
                            <img
                              src={scheme.previewImageUrl}
                              alt={scheme.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div
                            className="h-28 relative overflow-hidden border-b p-3 flex flex-col justify-between"
                            style={{
                              borderColor: 'var(--border-brass)',
                              background: swatch.canvas,
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-3 h-3 rounded-full border border-white/40"
                                  style={{ background: swatch.accent }}
                                />
                                <span
                                  className="w-3 h-3 rounded-full border border-white/40"
                                  style={{ background: swatch.brass }}
                                />
                              </div>
                              <span
                                className="px-2 py-0.5 rounded-full text-[10px] border backdrop-blur-sm"
                                style={{
                                  backgroundColor: meta.bg,
                                  color: meta.color,
                                  borderColor: meta.border,
                                }}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <div
                                className="h-3.5 w-3/5 rounded-full opacity-85"
                                style={{
                                  backgroundColor: 'rgba(255,255,255,0.22)',
                                  border: `1px solid ${swatch.brass}`,
                                }}
                              />
                              <div
                                className="h-3.5 w-2/5 rounded-full self-end opacity-90"
                                style={{ background: swatch.accent }}
                              />
                            </div>
                          </div>
                        )}

                        {/* 信息与操作 */}
                        <div className="p-4 flex flex-col gap-3 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3
                                  className="font-display text-sm font-semibold truncate"
                                  style={{ color: 'var(--fg-primary)' }}
                                >
                                  {scheme.name}
                                </h3>
                                {isActive && (
                                  <span
                                    className="px-1.5 py-0.5 rounded-full text-[10px] font-medium shrink-0"
                                    style={{
                                      backgroundColor: 'var(--accent)',
                                      color: 'var(--accent-fg)',
                                    }}
                                  >
                                    使用中
                                  </span>
                                )}
                              </div>
                              <p
                                className="text-xs mt-1 leading-relaxed line-clamp-2"
                                style={{ color: 'var(--fg-muted)' }}
                              >
                                {scheme.summary ||
                                  (scheme.source === 'lei'
                                    ? '由美化小助手「泪」定制生成并保存至美化包'
                                    : '自定义全站 CSS 美化方案')}
                                {updatedDate ? ` · ${updatedDate}` : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteScheme(scheme.id)}
                              title="删除美化包"
                              className="p-1.5 rounded-lg border cursor-pointer shrink-0 hover:opacity-80"
                              style={{
                                borderColor: 'var(--border-brass)',
                                color: 'var(--fg-muted)',
                                backgroundColor: 'var(--bg-elevated)',
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 mt-auto pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                const patch: Partial<GlobalStyleConfig> = {
                                  activeGlobalCssSchemeId: scheme.id,
                                };
                                if (typeof scheme.bgImageUrl === 'string') {
                                  patch.bgImageUrl = scheme.bgImageUrl;
                                }
                                if (typeof scheme.overlayOpacity === 'number') {
                                  patch.overlayOpacity = scheme.overlayOpacity;
                                }
                                if (scheme.themeMode) {
                                  patch.theme = scheme.themeMode;
                                }
                                onChange(patch);
                              }}
                              className="nocturne-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer"
                              style={{
                                backgroundColor: isActive ? 'var(--brass-glow)' : 'var(--accent)',
                                color: isActive ? 'var(--fg-primary)' : 'var(--accent-fg)',
                                border: isActive ? '1px solid var(--accent)' : 'none',
                              }}
                            >
                              {isActive ? <Check size={12} /> : <Sparkles size={12} />}
                              <span>{isActive ? '当前使用中' : '套用此美化包'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onChange({ activeGlobalCssSchemeId: scheme.id });
                                setSubTab('global');
                              }}
                              className="nocturne-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border cursor-pointer"
                              style={{
                                borderColor: 'var(--border-brass)',
                                backgroundColor: 'var(--bg-elevated)',
                                color: 'var(--fg-secondary)',
                              }}
                            >
                              <Code2 size={12} />
                              <span>查看/编辑代码</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 子标签 1：聊天页面美化 */}
      {subTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 nocturne-panel rounded-xl p-5 flex flex-col gap-4">
            <div
              className="flex items-center justify-between gap-2 pb-2 border-b"
              style={{ borderColor: 'var(--border-brass)' }}
            >
              <span className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
                聊天页面背景与排版调节
              </span>
              <button
                type="button"
                onClick={() => {
                  const def = createDefaultDatabase().styleConfig;
                  onChange({
                    fontSize: def.fontSize,
                    lineHeight: def.lineHeight,
                    spacing: def.spacing,
                    bubbleRadius: def.bubbleRadius,
                    overlayOpacity: def.overlayOpacity,
                    bgImageUrl: def.bgImageUrl,
                    chatBgBlur: def.chatBgBlur,
                    chatBgBrightness: def.chatBgBrightness,
                    customCss: def.customCss,
                  });
                }}
                className="inline-flex items-center gap-1 text-xs cursor-pointer"
                style={{ color: 'var(--brass)' }}
              >
                <RotateCcw size={12} />
                <span>恢复聊天默认</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                <span>字号 {styleConfig.fontSize}px</span>
                <input
                  type="range"
                  min={13}
                  max={20}
                  value={styleConfig.fontSize}
                  onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
                  className="accent-[#c9a26b]"
                />
              </label>
              <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                <span>行高 {styleConfig.lineHeight}</span>
                <input
                  type="range"
                  min={1.4}
                  max={2.2}
                  step={0.05}
                  value={styleConfig.lineHeight}
                  onChange={(e) => onChange({ lineHeight: Number(e.target.value) })}
                  className="accent-[#c9a26b]"
                />
              </label>
              <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                <span>消息间距 {styleConfig.spacing}px</span>
                <input
                  type="range"
                  min={10}
                  max={36}
                  value={styleConfig.spacing}
                  onChange={(e) => onChange({ spacing: Number(e.target.value) })}
                  className="accent-[#c9a26b]"
                />
              </label>
              <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                <span>气泡圆角 {styleConfig.bubbleRadius}px</span>
                <input
                  type="range"
                  min={2}
                  max={26}
                  value={styleConfig.bubbleRadius}
                  onChange={(e) => onChange({ bubbleRadius: Number(e.target.value) })}
                  className="accent-[#c9a26b]"
                />
              </label>
            </div>

            {/* 背景调节（参考 TXT 文档里的亮度/模糊度面板） */}
            <div
              className="pt-3 border-t flex flex-col gap-3"
              style={{ borderColor: 'var(--border-brass)' }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                  <span>亮度 {chatBrightness}%</span>
                  <input
                    type="range"
                    min={30}
                    max={130}
                    value={chatBrightness}
                    onChange={(e) => onChange({ chatBgBrightness: Number(e.target.value) })}
                    className="accent-[#c9a26b]"
                  />
                </label>
                <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                  <span>模糊 {chatBlur}px</span>
                  <input
                    type="range"
                    min={0}
                    max={16}
                    value={chatBlur}
                    onChange={(e) => onChange({ chatBgBlur: Number(e.target.value) })}
                    className="accent-[#c9a26b]"
                  />
                </label>
                <label className="text-xs flex flex-col gap-1" style={{ color: 'var(--fg-secondary)' }}>
                  <span>遮罩 {Math.round(styleConfig.overlayOpacity * 100)}%</span>
                  <input
                    type="range"
                    min={0.1}
                    max={0.95}
                    step={0.05}
                    value={styleConfig.overlayOpacity}
                    onChange={(e) => onChange({ overlayOpacity: Number(e.target.value) })}
                    className="accent-[#c9a26b]"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--fg-secondary)' }}>
                  聊天背景图片 URL（留空使用纯色）
                </label>
                <input
                  type="text"
                  value={styleConfig.bgImageUrl}
                  onChange={(e) => onChange({ bgImageUrl: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono-code rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>
            </div>

            {/* 一键美化片段 */}
            <div className="pt-2 border-t" style={{ borderColor: 'var(--border-brass)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="text-xs" style={{ color: 'var(--fg-secondary)' }}>
                  聊天自定义 CSS（作用域自动锁定于聊天页）
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CHAT_SNIPPETS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => insertIntoEditor('chat', s.css)}
                      className="px-2 py-0.5 text-[11px] rounded border cursor-pointer hover:opacity-85"
                      style={{
                        borderColor: 'var(--border-brass)',
                        color: 'var(--brass)',
                        backgroundColor: 'var(--bg-elevated)',
                      }}
                    >
                      + {s.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={8}
                value={styleConfig.customCss}
                onChange={(e) => onChange({ customCss: e.target.value })}
                className="w-full px-3 py-2.5 text-xs font-mono-code leading-relaxed rounded-lg border outline-none resize-y"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-brass)',
                  color: 'var(--fg-primary)',
                }}
              />
            </div>
          </div>

          {/* 聊天实时预览 */}
          <div className="lg:col-span-6 nocturne-panel rounded-xl overflow-hidden lg:sticky lg:top-20">
            <div
              className="px-4 py-3 border-b text-xs flex items-center justify-between"
              style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-secondary)' }}
            >
              <span>聊天页面实时预览</span>
              <span className="font-mono-code text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                #nocturne_chat_root
              </span>
            </div>
            <div
              id="nocturne_chat_root"
              className="relative p-5 flex flex-col overflow-hidden min-h-[340px]"
              style={
                {
                  '--chat-font-size': `${styleConfig.fontSize}px`,
                  '--chat-line-height': `${styleConfig.lineHeight}`,
                  '--chat-spacing': `${styleConfig.spacing}px`,
                  '--bubble-radius': `${styleConfig.bubbleRadius}px`,
                  gap: `${styleConfig.spacing}px`,
                } as React.CSSProperties
              }
            >
              {previewScopedChatCss && <style>{previewScopedChatCss}</style>}
              <div id="nocturne_background_image" className="absolute inset-0 pointer-events-none overflow-hidden">
                {styleConfig.bgImageUrl && (
                  <img
                    src={styleConfig.bgImageUrl}
                    alt="聊天背景预览"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    style={{
                      filter: `brightness(${chatBrightness}%) blur(${chatBlur}px)`,
                      transform: chatBlur > 0 ? 'scale(1.06)' : undefined,
                    }}
                  />
                )}
              </div>
              <div
                id="nocturne_background_overlay"
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundColor:
                    styleConfig.theme === 'dark'
                      ? `rgba(18, 8, 12, ${styleConfig.overlayOpacity})`
                      : `rgba(242, 230, 211, ${styleConfig.overlayOpacity})`,
                }}
              />

              <div
                id="nocturne_message_list"
                className="relative z-10 flex flex-col mx-auto w-full"
                style={{ gap: `${styleConfig.spacing}px` }}
              >
                <div className="nocturne-scene-card px-4 py-3 italic">
                  窗外夜色微凉，流泪的烛火在酒红桌面上映出一圈柔和光晕。
                </div>
                <div className="nocturne-bubble-ai px-4 py-3">
                  这是 AI 角色气泡预览，修改字号、圆角、亮度、模糊或 CSS 会立即反映在此处。
                </div>
                <div className="flex justify-end">
                  <div className="nocturne-bubble-user px-4 py-2.5 max-w-[82%]">
                    这是用户消息气泡预览，适配手机端与电脑端阅读。
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 子标签：全局美化（外部 CSS 导入、保存、编辑与一键切换） */}
      {subTab === 'global' && (
        <div className="flex flex-col gap-4">
          <input
            ref={importCssInputRef}
            type="file"
            accept=".css,.json,.txt,text/css,application/json,text/plain"
            className="hidden"
            onChange={(e) => void handleImportCssFile(e)}
          />

          {/* 顶部操作栏（优化手机端按钮对比度、排版与触控尺寸） */}
          <div className="nocturne-panel rounded-xl p-4 sm:p-5 flex flex-col gap-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="min-w-0">
                <h2
                  className="font-display text-sm sm:text-base font-semibold"
                  style={{ color: 'var(--fg-primary)' }}
                >
                  全局 CSS 美化管理
                </h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  默认保留原始风格。可直接导入外部写好的 .css 或 .json 方案，保存后一键切换并实时生效（仅作用于主界面，不影响功能逻辑）。
                </p>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">
                <button
                  type="button"
                  onClick={() => importCssInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3.5 py-2 sm:py-1.5 text-xs font-semibold rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap shadow-sm transition-opacity hover:opacity-90 active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--accent)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <Upload size={14} className="shrink-0" />
                  <span>导入文件</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPasteOpen((v) => !v)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap transition-colors active:scale-[0.98]"
                  style={{
                    borderColor: pasteOpen ? 'var(--accent)' : 'var(--border-brass)',
                    backgroundColor: pasteOpen ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                    color: 'var(--fg-primary)',
                  }}
                >
                  <Code2 size={14} className="shrink-0" />
                  <span>粘贴导入</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateScheme('', '自定义全局美化')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap transition-colors active:scale-[0.98]"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--fg-primary)',
                  }}
                >
                  <Plus size={14} className="shrink-0" />
                  <span>新建空白</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ activeGlobalCssSchemeId: '' });
                    showGlobalNotice('已恢复原始风格');
                  }}
                  disabled={!activeSchemeId}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap transition-colors active:scale-[0.98] disabled:opacity-65 disabled:cursor-not-allowed"
                  style={{
                    borderColor: activeSchemeId ? 'var(--brass)' : 'var(--border-brass)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: activeSchemeId ? 'var(--fg-primary)' : 'var(--fg-muted)',
                  }}
                >
                  <RotateCcw size={14} className="shrink-0" />
                  <span>恢复原始风格</span>
                </button>
              </div>
            </div>

            {globalNotice && (
              <div
                className="px-3 py-1.5 rounded-lg border text-xs"
                style={{
                  borderColor: 'var(--border-brass)',
                  backgroundColor: 'var(--brass-glow)',
                  color: 'var(--fg-primary)',
                }}
              >
                {globalNotice}
              </div>
            )}

            {/* 粘贴导入折叠区 */}
            {pasteOpen && (
              <div
                className="rounded-xl border p-3.5 flex flex-col gap-2.5"
                style={{
                  borderColor: 'var(--border-brass)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="text"
                    value={pasteName}
                    onChange={(e) => setPasteName(e.target.value)}
                    placeholder="方案名称（例如：深夜玻璃风）"
                    className="flex-1 min-w-0 min-h-[40px] sm:min-h-[34px] px-3 py-2 sm:py-1.5 text-xs rounded-xl sm:rounded-lg border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                  <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleApplyPastedScheme}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3.5 py-2 sm:py-1.5 text-xs font-semibold rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: 'var(--accent)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      <Check size={13} />
                      <span>保存并应用</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPasteOpen(false);
                        setPasteCode('');
                        setPasteName('');
                      }}
                      className="inline-flex items-center justify-center min-h-[40px] sm:min-h-[34px] px-3 py-2 sm:py-1.5 text-xs font-medium rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap"
                      style={{
                        borderColor: 'var(--border-brass)',
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--fg-primary)',
                      }}
                    >
                      取消
                    </button>
                  </div>
                </div>
                <textarea
                  rows={6}
                  value={pasteCode}
                  onChange={(e) => setPasteCode(e.target.value)}
                  placeholder="在这里粘贴你在外部写好的 CSS 代码，或粘贴导出的 JSON 美化方案..."
                  className="w-full px-3 py-2 text-xs font-mono-code leading-relaxed rounded-lg border outline-none resize-y"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-brass)',
                    color: 'var(--fg-primary)',
                  }}
                />
              </div>
            )}
          </div>

          {/* 左侧：已保存方案列表；右侧：实时代码编辑器 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-4 nocturne-panel rounded-xl p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between pb-1.5 border-b" style={{ borderColor: 'var(--border-brass)' }}>
                <span className="text-xs font-medium" style={{ color: 'var(--fg-primary)' }}>
                  已保存方案（{globalSchemes.length}）
                </span>
                <span className="text-[10px]" style={{ color: 'var(--fg-muted)' }}>
                  {activeScheme ? '已启用自定义' : '原始风格'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onChange({ activeGlobalCssSchemeId: '' })}
                className="w-full px-3 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                style={{
                  borderColor: !activeSchemeId ? 'var(--accent)' : 'var(--border-brass)',
                  backgroundColor: !activeSchemeId ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                  color: 'var(--fg-primary)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">原始风格（默认）</div>
                  <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                    不加载任何外部全局 CSS
                  </div>
                </div>
                {!activeSchemeId && (
                  <span className="text-[10px] shrink-0 font-medium" style={{ color: 'var(--accent)' }}>
                    使用中
                  </span>
                )}
              </button>

              {globalSchemes.length === 0 ? (
                <div
                  className="rounded-lg border border-dashed p-4 text-center text-[11px] leading-relaxed"
                  style={{ borderColor: 'var(--border-brass)', color: 'var(--fg-muted)' }}
                >
                  还没有保存的外部方案。点上方「导入文件」或「粘贴导入」即可添加。
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-[380px] overflow-y-auto pr-0.5">
                  {globalSchemes.map((scheme) => {
                    const isCurrent = scheme.id === activeSchemeId;
                    return (
                      <button
                        key={scheme.id}
                        type="button"
                        onClick={() => onChange({ activeGlobalCssSchemeId: scheme.id })}
                        className="w-full px-3 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        style={{
                          borderColor: isCurrent ? 'var(--accent)' : 'var(--border-brass)',
                          backgroundColor: isCurrent ? 'var(--brass-glow)' : 'var(--bg-elevated)',
                          color: 'var(--fg-primary)',
                        }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{scheme.name}</div>
                          <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                            {getSchemeSourceMeta(scheme).label}
                            {scheme.css ? ` · ${scheme.css.length} 字符` : ''}
                          </div>
                        </div>
                        {isCurrent && (
                          <span className="text-[10px] shrink-0 font-medium" style={{ color: 'var(--accent)' }}>
                            使用中
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-8 nocturne-panel rounded-xl p-4 sm:p-5 flex flex-col gap-3">
              {!activeScheme ? (
                <div
                  className="rounded-xl border border-dashed p-8 text-center flex flex-col items-center gap-3"
                  style={{ borderColor: 'var(--border-brass)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <FileCode2 size={24} style={{ color: 'var(--brass)' }} />
                  <div className="text-xs leading-relaxed max-w-md" style={{ color: 'var(--fg-secondary)' }}>
                    当前正在使用<strong>原始风格</strong>。从左侧选中一个已保存方案，或点击上方「导入文件 / 粘贴导入 / 新建空白」，即可在这里实时编辑并应用全局 CSS。
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <input
                      type="text"
                      value={activeScheme.name}
                      onChange={(e) => handleUpdateActiveScheme({ name: e.target.value })}
                      placeholder="输入方案名称"
                      className="flex-1 min-w-0 min-h-[40px] sm:min-h-[34px] px-3 py-2 sm:py-1.5 text-xs rounded-xl sm:rounded-lg border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-brass)',
                        color: 'var(--fg-primary)',
                      }}
                    />
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const safeName = (activeScheme.name || 'nocturne-theme').replace(/[\\/:*?"<>|]/g, '_');
                          downloadCssText(`${safeName}.css`, activeScheme.css || '');
                          showGlobalNotice('已导出 .css 文件');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 py-1.5 text-xs sm:text-[11px] font-medium rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--fg-primary)',
                        }}
                      >
                        <Download size={12} />
                        <span>导出 CSS</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const safeName = (activeScheme.name || 'nocturne-theme').replace(/[\\/:*?"<>|]/g, '_');
                          downloadJsonFile(`${safeName}.json`, activeScheme);
                          showGlobalNotice('已导出 .json 方案');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 py-1.5 text-xs sm:text-[11px] font-medium rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--fg-primary)',
                        }}
                      >
                        <Download size={12} />
                        <span>导出 JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateScheme(activeScheme)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 py-1.5 text-xs sm:text-[11px] font-medium rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--fg-primary)',
                        }}
                      >
                        <Copy size={12} />
                        <span>复制</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleDeleteScheme(activeScheme.id);
                          showGlobalNotice(`已删除「${activeScheme.name}」`);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 py-1.5 text-xs sm:text-[11px] font-medium rounded-xl sm:rounded-lg border cursor-pointer whitespace-nowrap"
                        style={{
                          borderColor: 'rgba(218, 78, 96, 0.45)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--danger)',
                        }}
                      >
                        <Trash2 size={12} />
                        <span>删除</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] mr-1" style={{ color: 'var(--fg-muted)' }}>
                      常用片段：
                    </span>
                    {GLOBAL_SNIPPETS.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => insertIntoEditor('global', s.css)}
                        className="px-2 py-0.5 text-[11px] rounded border cursor-pointer hover:opacity-85"
                        style={{
                          borderColor: 'var(--border-brass)',
                          color: 'var(--brass)',
                          backgroundColor: 'var(--bg-surface)',
                        }}
                      >
                        + {s.label}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={14}
                    value={activeScheme.css}
                    onChange={(e) => handleUpdateActiveScheme({ css: e.target.value })}
                    placeholder="在这里编写或粘贴全局 CSS（修改自动保存并实时生效，作用域安全限制在主界面容器内）"
                    className="w-full px-3.5 py-2.5 text-xs font-mono-code leading-relaxed rounded-lg border outline-none resize-y"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-brass)',
                      color: 'var(--fg-primary)',
                    }}
                  />
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 子标签 3：简洁美化教程与分区选择器速查 */}
      {subTab === 'guide' && (
        <div className="flex flex-col gap-5">
          <div className="nocturne-panel rounded-xl p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-display text-base font-semibold" style={{ color: 'var(--fg-primary)' }}>
              三步上手自定义美化（新手友好）
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
              {[
                {
                  step: '01 · 先调滑块定氛围',
                  body: '不需要写代码，先在「聊天页面」替换背景图 URL，拖动亮度、模糊度和遮罩滑块，即可快速做出通透或复古暗调底图；进阶用户可在「全局美化」直接导入外部 .css 或 .json。',
                },
                {
                  step: '02 · 点选分区选择器',
                  body: '下方已按页面功能分区整理好全部选择器（参考结构化命名规范）。点击任意选择器可复制，或点「插入模板」自动追加到 CSS 编辑框。',
                },
                {
                  step: '03 · 安全隔离放心改',
                  body: '全局代码美化方案仅作用于除开屏动画外的全站界面（侧边栏、按键、卡片与聊天），聊天 CSS 仅限聊天舞台，开屏 CSS 仅限入夜动画。停用方案即可一键还原。',
                },
              ].map((card) => (
                <div
                  key={card.step}
                  className="rounded-lg border p-4"
                  style={{
                    borderColor: 'var(--border-brass)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  <p className="font-display text-sm font-semibold mb-1.5" style={{ color: 'var(--brass)' }}>
                    {card.step}
                  </p>
                  <p style={{ color: 'var(--fg-secondary)' }}>{card.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {SELECTOR_GROUPS.map((group) => (
              <div key={group.title} className="nocturne-panel rounded-xl p-5 flex flex-col gap-3">
                <div
                  className="flex items-center justify-between border-b pb-2"
                  style={{ borderColor: 'var(--border-brass)' }}
                >
                  <h3 className="font-display text-sm font-semibold" style={{ color: 'var(--fg-primary)' }}>
                    {group.title}
                  </h3>
                  <span className="text-[10px] font-mono-code" style={{ color: 'var(--brass)' }}>
                    {group.scope === 'global'
                      ? '全站全局'
                      : group.scope === 'chat'
                      ? '聊天页'
                      : '开屏动画'}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {group.items.map((item) => {
                    const isCopied = copiedKey === item.selector;
                    return (
                      <div
                        key={item.selector}
                        className="rounded-lg border px-3 py-2 flex items-center justify-between gap-2"
                        style={{
                          borderColor: 'var(--border-brass)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="font-mono-code text-xs truncate" style={{ color: 'var(--brass)' }}>
                            {item.selector}
                          </p>
                          <p className="text-[11px] mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                            {item.desc}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyText(item.selector, item.selector)}
                            title="复制选择器"
                            className="p-1.5 rounded border cursor-pointer"
                            style={{
                              borderColor: 'var(--border-brass)',
                              color: isCopied ? 'var(--success)' : 'var(--fg-secondary)',
                            }}
                          >
                            {isCopied ? <Check size={12} /> : <Copy size={12} />}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              insertIntoEditor(
                                group.scope,
                                `\n${item.selector} {\n  /* ${item.desc} */\n}\n`
                              )
                            }
                            className="px-2 py-1 text-[10px] rounded border cursor-pointer whitespace-nowrap"
                            style={{
                              borderColor: 'var(--border-brass)',
                              color: 'var(--brass)',
                            }}
                          >
                            插入模板
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
