import halloweenBlackCats from '../assets/images/halloween_black_cats_cutout.png';
import halloweenChatBg from '../assets/images/halloween_chat_bg_1798209673249.jpg';
import halloweenPumpkin from '../assets/images/halloween_pumpkin_cutout.png';
import halloweenSpiderWebFloat from '../assets/images/halloween_spiderweb_float_cutout.png';
import halloweenStarrySkyStrip from '../assets/images/halloween_starry_sky_strip.jpg';
import halloweenWebButterfly from '../assets/images/halloween_web_butterfly_cutout.png';
import halloweenWebSpider from '../assets/images/halloween_web_spider_cutout.png';
import halloweenWitchNavFull from '../assets/images/halloween_witch_nav_full.png';
import type { GlobalCssScheme, GlobalStyleConfig } from '../types/nocturne';

export const HALLOWEEN_SCHEME_ID = 'gcss-halloween-witch-cute';
export const HALLOWEEN_SCHEME_NAME = '星夜巫踪 · 幻梦万圣';
export const HALLOWEEN_CSS_MARKER = 'halloween-v7-spinning-spiderweb-float';

export const HALLOWEEN_ASSETS = {
  chatBg: halloweenChatBg,
  witchNavBar: halloweenWitchNavFull,
  starrySkyStrip: halloweenStarrySkyStrip,
  pumpkin: halloweenPumpkin,
  spiderWebFloat: halloweenSpiderWebFloat,
  blackCats: halloweenBlackCats,
  webButterfly: halloweenWebButterfly,
  webSpider: halloweenWebSpider,
};

/**
 * 构建作用于全站与聊天室的「星夜巫踪 · 幻梦万圣」全局美化 CSS
 * （自动限定在 #nocturne_app_shell 内，完全不会影响开屏签名动画）
 */
export function buildHalloweenGlobalCss(): string {
  return `/* ${HALLOWEEN_CSS_MARKER} | 星夜巫踪 · 幻梦万圣（古堡幽灵蝙蝠 · 女巫星空顶栏 · 南瓜功能卡 · 可爱黑猫页签 · 蛛网蝴蝶与小蜘蛛输入框） */
:root {
  --bg-canvas: #f3eefc;
  --bg-surface: rgba(250, 246, 255, 0.88);
  --bg-elevated: rgba(253, 250, 255, 0.94);
  --bg-input: rgba(253, 250, 255, 0.95);
  --fg-primary: #2f1d4e;
  --fg-secondary: #563c78;
  --fg-muted: #7d649c;
  --border-brass: rgba(148, 120, 198, 0.36);
  --border-strong: rgba(218, 166, 92, 0.56);
  --accent: #7654c4;
  --accent-hover: #8866d6;
  --accent-fg: #fffaf3;
  --brass: #c48a34;
  --brass-glow: rgba(244, 206, 128, 0.34);
  --bubble-ai-bg: rgba(252, 249, 255, 0.9);
  --bubble-user-bg: linear-gradient(135deg, rgba(235, 224, 255, 0.92) 0%, rgba(255, 238, 218, 0.9) 100%);
  --bubble-ai-shadow: 0 12px 28px -14px rgba(72, 46, 118, 0.24), inset 0 1.5px 0 rgba(255, 255, 255, 0.92);
  --bubble-user-shadow: 0 12px 26px -14px rgba(118, 84, 196, 0.28), inset 0 1.5px 0 rgba(255, 255, 255, 0.9);
}

/* 顶部固定导航栏：手机端呈现清透星空底幕，桌面端叠加完整骑扫帚女巫剪影与流光星尾 */
#nocturne_app_header {
  position: relative;
  background-color: #251946 !important;
  background-image:
    linear-gradient(90deg, rgba(28, 18, 56, 0.56) 0%, rgba(36, 24, 70, 0.24) 44%, rgba(28, 18, 56, 0.08) 100%),
    url("${halloweenStarrySkyStrip}") !important;
  background-size: cover, cover !important;
  background-position: center, center !important;
  background-repeat: no-repeat, no-repeat !important;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-bottom: none !important;
  box-shadow: 0 12px 28px -14px rgba(42, 24, 82, 0.58), inset 0 -1px 0 rgba(248, 216, 152, 0.42);
}

@media (min-width: 640px) {
  #nocturne_app_header {
    background-image:
      linear-gradient(90deg, rgba(28, 18, 56, 0.56) 0%, rgba(36, 24, 70, 0.24) 44%, rgba(28, 18, 56, 0.08) 100%),
      url("${halloweenWitchNavFull}"),
      url("${halloweenStarrySkyStrip}") !important;
    background-size: cover, auto 100%, cover !important;
    background-position: center, right 10% center, center !important;
    background-repeat: no-repeat, no-repeat, no-repeat !important;
  }
}

#nocturne_app_header::before {
  content: "";
  position: absolute;
  right: 76px;
  top: 50%;
  width: 18px;
  height: 18px;
  transform: translateY(-50%) rotate(-18deg);
  border-radius: 50%;
  box-shadow: inset -5px 2px 0 0 #ffe8b0, 0 0 10px rgba(255, 224, 152, 0.58);
  pointer-events: none;
  z-index: 4;
}

@media (min-width: 640px) {
  #nocturne_app_header::before {
    display: none;
  }
}

#nocturne_app_header::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: linear-gradient(
    90deg,
    rgba(138, 108, 218, 0.5) 0%,
    rgba(248, 218, 148, 0.92) 38%,
    rgba(214, 184, 255, 0.92) 72%,
    rgba(255, 224, 154, 0.95) 100%
  );
  box-shadow: 0 1px 10px rgba(244, 206, 128, 0.46);
  pointer-events: none;
}

#nocturne_app_header button {
  color: #fff8ee !important;
  text-shadow: 0 1px 8px rgba(22, 12, 48, 0.85);
}

#nocturne_app_header span {
  color: #fff6e8 !important;
  text-shadow: 0 1px 8px rgba(22, 12, 48, 0.82);
}

/* 蜡烛应用图标：保留经典蜡烛，底图无缝融合暮紫琥珀星月配色 */
#nocturne_sidebar_trigger {
  background: linear-gradient(145deg, rgba(64, 42, 114, 0.86) 0%, rgba(36, 22, 72, 0.9) 100%) !important;
  border: 1.5px solid rgba(244, 206, 134, 0.72) !important;
  border-radius: 13px !important;
  box-shadow:
    0 6px 16px -6px rgba(18, 10, 42, 0.6),
    0 0 0 2px rgba(246, 214, 152, 0.3),
    inset 0 1.5px 0 rgba(255, 240, 212, 0.38) !important;
}

#nocturne_sidebar_trigger:hover {
  transform: translateY(-1px) scale(1.05) !important;
  box-shadow:
    0 10px 20px -6px rgba(118, 84, 196, 0.52),
    0 0 0 3px rgba(246, 214, 152, 0.48),
    inset 0 1.5px 0 rgba(255, 250, 240, 0.58) !important;
}

.nocturne-brand-emblem {
  background: linear-gradient(145deg, #6f52b0 0%, #442b7c 58%, #2d1b58 100%) !important;
  border: 1.5px solid rgba(248, 218, 156, 0.85) !important;
  box-shadow:
    inset 0 1px 2px rgba(255, 242, 224, 0.32),
    0 3px 10px -2px rgba(28, 14, 62, 0.55) !important;
}

.nocturne-brand-emblem-img {
  mix-blend-mode: screen !important;
  filter: sepia(0.22) saturate(1.22) brightness(1.14);
}

/* 顶部右侧页面标签：星月琥珀小徽章 */
#nocturne_app_header #nocturne_route_badge {
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(46, 30, 84, 0.72);
  border: 1px solid rgba(244, 206, 134, 0.52);
  color: #ffe8bd !important;
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 14px -6px rgba(18, 10, 42, 0.5), inset 0 1px 0 rgba(255, 244, 224, 0.25);
}

/* 折叠侧边栏：明亮通透的薰衣草古堡画幕 + 清晰深紫文字（绝不暗沉模糊） */
#nocturne_sidebar {
  background-color: #f4eefc !important;
  background-image:
    linear-gradient(180deg, rgba(250, 246, 255, 0.74) 0%, rgba(243, 236, 255, 0.58) 50%, rgba(255, 245, 234, 0.72) 100%),
    url("${halloweenChatBg}") !important;
  background-size: cover, cover !important;
  background-position: center, center !important;
  background-repeat: no-repeat !important;
  border-right: 2px solid rgba(226, 184, 118, 0.76) !important;
  box-shadow: 16px 0 44px -16px rgba(54, 34, 98, 0.36), inset -1.5px 0 0 rgba(255, 255, 255, 0.8) !important;
  color: #2f1d4e !important;
}

#nocturne_sidebar_header,
#nocturne_sidebar_footer {
  border-color: rgba(154, 126, 204, 0.42) !important;
  background: rgba(250, 246, 255, 0.62);
  backdrop-filter: blur(10px);
}

#nocturne_sidebar_header span {
  color: #2f1d4e !important;
  text-shadow: 0 1px 4px rgba(255, 255, 255, 0.9);
}

#nocturne_sidebar .nocturne-sidebar-item {
  background: rgba(255, 253, 255, 0.7) !important;
  border-color: rgba(176, 150, 222, 0.46) !important;
  border-radius: 15px !important;
  color: #2f1d4e !important;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px -8px rgba(72, 46, 118, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.92);
}

#nocturne_sidebar .nocturne-sidebar-item:hover {
  background: rgba(255, 254, 255, 0.9) !important;
  border-color: rgba(128, 92, 204, 0.65) !important;
  box-shadow: 0 8px 18px -8px rgba(102, 70, 178, 0.28);
}

#nocturne_sidebar .nocturne-sidebar-item-active {
  background: linear-gradient(135deg, rgba(232, 220, 255, 0.96), rgba(255, 240, 218, 0.94)) !important;
  border-color: rgba(118, 84, 196, 0.82) !important;
  color: #4b2896 !important;
  box-shadow: 0 8px 20px -10px rgba(96, 62, 172, 0.4), inset 0 1.5px 0 #ffffff !important;
}

#nocturne_sidebar p,
#nocturne_sidebar span,
#nocturne_sidebar button {
  text-shadow: 0 1px 3px rgba(255, 255, 255, 0.82);
}

#nocturne_sidebar p {
  color: #2f1d4e !important;
}

#nocturne_sidebar .nocturne-sidebar-item p:last-child,
#nocturne_sidebar .text-\\[11px\\] {
  color: #563c78 !important;
}

#nocturne_sidebar .nocturne-sidebar-item-active p:first-child,
#nocturne_sidebar .nocturne-sidebar-item-active span {
  color: #4b2896 !important;
  text-shadow: none;
}

#nocturne_sidebar #nocturne_sidebar_nav > div button {
  background: rgba(255, 253, 255, 0.62);
  border-color: rgba(176, 150, 222, 0.42);
}

#nocturne_sidebar #nocturne_sidebar_nav > div button:hover {
  background: rgba(255, 255, 255, 0.9);
  border-color: rgba(128, 92, 204, 0.64);
}

/* 连排切换与成组操作按钮（页签、导入/新建、复制/导出等）→ 可爱黑猫尖耳按钮 */
.nocturne-tab-group {
  background: linear-gradient(180deg, rgba(246, 240, 255, 0.92) 0%, rgba(255, 244, 232, 0.84) 100%) !important;
  border: 1.5px dashed rgba(146, 116, 202, 0.56) !important;
  border-radius: 24px !important;
  padding: 13px 10px 7px !important;
  column-gap: 8px !important;
  row-gap: 14px !important;
  overflow: visible !important;
  box-shadow:
    0 10px 24px -14px rgba(68, 42, 118, 0.28),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94) !important;
}

.nocturne-tab-btn {
  position: relative;
  border-radius: 16px !important;
  background: linear-gradient(180deg, #3c2f52 0%, #221833 100%) !important;
  border: 1.5px solid rgba(232, 194, 128, 0.52) !important;
  color: #fff3df !important;
  font-weight: 500;
  padding: 8px 14px !important;
  overflow: visible !important;
  box-shadow:
    0 5px 12px -5px rgba(34, 20, 62, 0.52),
    inset 0 1.5px 0 rgba(212, 190, 255, 0.24) !important;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, background 0.2s ease !important;
  z-index: 1;
}

.nocturne-tab-btn span,
.nocturne-tab-btn svg {
  color: #fff3df !important;
}

.nocturne-tab-btn:disabled {
  opacity: 0.58 !important;
  cursor: not-allowed !important;
}

/* 可爱黑猫左耳 */
.nocturne-tab-btn::before {
  content: "";
  position: absolute;
  top: -8px;
  left: 11px;
  width: 12px;
  height: 11px;
  background:
    radial-gradient(circle at 52% 85%, #d99bc4 0%, #d99bc4 34%, transparent 38%),
    linear-gradient(180deg, #3d2f54 0%, #291e3c 100%);
  clip-path: polygon(50% 0%, 0% 100%, 100% 100%);
  filter: drop-shadow(0 -1px 1px rgba(242, 204, 134, 0.4));
  pointer-events: none;
  z-index: 0;
}

/* 可爱黑猫右耳 */
.nocturne-tab-btn::after {
  content: "";
  position: absolute;
  top: -8px;
  right: 11px;
  width: 12px;
  height: 11px;
  background:
    radial-gradient(circle at 48% 85%, #d99bc4 0%, #d99bc4 34%, transparent 38%),
    linear-gradient(180deg, #3d2f54 0%, #291e3c 100%);
  clip-path: polygon(50% 0%, 0% 100%, 100% 100%);
  filter: drop-shadow(0 -1px 1px rgba(242, 204, 134, 0.4));
  pointer-events: none;
  z-index: 0;
}

.nocturne-tab-btn:hover {
  transform: translateY(-2px);
  border-color: rgba(248, 214, 146, 0.85) !important;
  box-shadow:
    0 8px 18px -6px rgba(62, 36, 118, 0.56),
    0 0 12px -4px rgba(244, 202, 122, 0.42),
    inset 0 1.5px 0 rgba(232, 214, 255, 0.36) !important;
}

/* 当前选中的可爱黑猫：亮紫金铃项圈发光款 */
.nocturne-tab-btn-active {
  background: linear-gradient(160deg, #7e59cc 0%, #503393 60%, #3a236e 100%) !important;
  border-color: #ffe2a4 !important;
  color: #fffaf0 !important;
  text-shadow: 0 1px 2px rgba(22, 10, 48, 0.45);
  box-shadow:
    0 8px 18px -6px rgba(102, 66, 186, 0.62),
    0 0 0 2px rgba(248, 212, 138, 0.72),
    inset 0 2px 0 rgba(236, 220, 255, 0.44) !important;
  transform: translateY(-1.5px);
  z-index: 3;
}

.nocturne-tab-btn-active::before,
.nocturne-tab-btn-active::after {
  background:
    radial-gradient(circle at 50% 85%, #ffb6d2 0%, #ffb6d2 36%, transparent 40%),
    linear-gradient(180deg, #8760d8 0%, #57389e 100%);
  filter: drop-shadow(0 -1px 2px rgba(255, 226, 152, 0.75));
}

.nocturne-tab-btn-active span {
  color: #fffaf0 !important;
}

/* 全站卡片与面板：暮紫琉璃与月金描边 */
.nocturne-card,
.nocturne-panel {
  background: rgba(251, 248, 255, 0.88) !important;
  border: 1px solid rgba(162, 134, 210, 0.42) !important;
  border-radius: 20px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 16px 34px -20px rgba(68, 42, 118, 0.26),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.92);
}

/* 全站功能卡片（设置总览、世界书册卡、正则组、预设组、美化包卡）：真正透明底可爱南瓜贴纸 */
.nocturne-feature-card {
  position: relative;
  overflow: hidden;
  border-radius: 22px !important;
  background:
    radial-gradient(circle 48px at calc(100% - 22px) 50%, rgba(255, 214, 158, 0.28) 0%, transparent 72%),
    linear-gradient(155deg, rgba(253, 251, 255, 0.94) 0%, rgba(244, 236, 255, 0.88) 58%, rgba(255, 244, 230, 0.88) 100%) !important;
  border: 1.5px solid rgba(168, 138, 214, 0.46) !important;
  box-shadow:
    0 14px 28px -18px rgba(72, 44, 124, 0.28),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease, border-color 0.24s ease !important;
}

.nocturne-feature-card > * {
  position: relative;
  z-index: 1;
}

/* 透明底可爱南瓜贴纸：手机与桌面全端等比自适应呈现 */
.nocturne-feature-card::after {
  content: "";
  position: absolute;
  right: 10px;
  top: 50%;
  width: 66px;
  height: 66px;
  z-index: 0;
  transform: translateY(-50%) rotate(6deg);
  background: url("${halloweenPumpkin}") center / contain no-repeat;
  filter: drop-shadow(0 8px 14px rgba(72, 42, 128, 0.28));
  opacity: 0.6;
  pointer-events: none;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease;
}

.nocturne-feature-card:hover {
  transform: translateY(-3px) !important;
  border-color: rgba(132, 94, 208, 0.7) !important;
  box-shadow:
    0 20px 38px -16px rgba(102, 68, 178, 0.28),
    0 0 0 2px rgba(246, 208, 138, 0.46),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-feature-card:hover::after {
  opacity: 0.94;
  transform: translateY(-54%) rotate(-5deg) scale(1.08);
}

.nocturne-feature-card-icon {
  background: linear-gradient(145deg, #fffdf9 0%, #efe6ff 100%) !important;
  border: 1.5px solid rgba(214, 162, 84, 0.58) !important;
  border-radius: 14px !important;
  color: #6a46b8 !important;
  box-shadow:
    0 6px 14px -8px rgba(84, 52, 148, 0.34),
    inset 0 1px 0 #ffffff;
}

/* 细节按钮精雕：月光紫釉与暖金高光 */
.nocturne-btn,
.nocturne-btn-primary {
  border-radius: 999px !important;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, filter 0.18s ease !important;
}

.nocturne-btn {
  background: linear-gradient(180deg, rgba(255, 253, 255, 0.94) 0%, rgba(242, 234, 255, 0.88) 100%) !important;
  border: 1px solid rgba(164, 136, 212, 0.52) !important;
  color: #3c2464 !important;
  box-shadow:
    0 5px 14px -8px rgba(72, 46, 118, 0.28),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

.nocturne-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(128, 92, 204, 0.72) !important;
  box-shadow:
    0 8px 18px -8px rgba(96, 64, 168, 0.34),
    0 0 0 2px rgba(246, 210, 140, 0.4),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-btn:active,
.nocturne-btn-primary:active {
  transform: translateY(0px) scale(0.96) !important;
}

.nocturne-btn-primary {
  background: linear-gradient(135deg, #8662d6 0%, #6542b4 55%, #4e3096 100%) !important;
  color: #fffaf3 !important;
  border: 1px solid rgba(252, 224, 162, 0.72) !important;
  box-shadow:
    0 9px 22px -8px rgba(96, 62, 176, 0.56),
    0 0 0 1px rgba(255, 255, 255, 0.22) inset,
    inset 0 1.5px 0 rgba(255, 255, 255, 0.46) !important;
}

.nocturne-btn-primary:hover {
  transform: translateY(-1.5px);
  filter: brightness(1.05);
  box-shadow:
    0 14px 28px -8px rgba(96, 62, 176, 0.64),
    0 0 16px rgba(244, 206, 128, 0.48),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.58) !important;
}

/* 迷你切换开关：黑猫紫与琥珀月光拨动钮 */
input[type="checkbox"] {
  -webkit-appearance: none;
  appearance: none;
  width: 34px;
  height: 18px;
  border-radius: 999px;
  border: 1.5px solid rgba(154, 124, 206, 0.62);
  background: linear-gradient(180deg, #ede5fa 0%, #e1d4f6 100%);
  position: relative;
  vertical-align: middle;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
  box-shadow: inset 0 1px 3px rgba(68, 42, 118, 0.18);
}

input[type="checkbox"]::before {
  content: "";
  position: absolute;
  top: 1.5px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 32%, #5f4c82 0%, #34244f 75%, #201534 100%);
  border: 1px solid rgba(255, 244, 224, 0.9);
  box-shadow: 0 2px 5px rgba(34, 20, 62, 0.34);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.22s ease;
}

input[type="checkbox"]:checked {
  background: linear-gradient(135deg, #8662d6 0%, #5838a4 100%);
  border-color: rgba(248, 214, 142, 0.88);
  box-shadow: 0 4px 10px -4px rgba(96, 62, 176, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.32);
}

input[type="checkbox"]:checked::before {
  transform: translateX(15px);
  background: radial-gradient(circle at 35% 30%, #fffdf8 0%, #ffe6ad 72%, #e6a84c 100%);
  border-color: #ffffff;
}

[role="switch"] {
  border: 1px solid rgba(164, 134, 214, 0.58) !important;
  box-shadow: inset 0 1px 3px rgba(68, 42, 118, 0.16), 0 4px 10px -6px rgba(96, 64, 168, 0.25) !important;
}

[role="switch"][aria-checked="true"] {
  background: linear-gradient(135deg, #8662d6 0%, #5838a4 100%) !important;
  border-color: rgba(248, 214, 142, 0.88) !important;
}

/* 聊天室顶部栏 */
#nocturne_chat_header {
  background: linear-gradient(90deg, rgba(248, 242, 255, 0.88) 0%, rgba(255, 245, 234, 0.88) 100%) !important;
  border-bottom: 1px solid rgba(164, 134, 214, 0.38) !important;
  backdrop-filter: blur(14px);
}

#nocturne_chat_header button {
  border-radius: 999px;
  transition: transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

#nocturne_chat_header button:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px -8px rgba(102, 68, 178, 0.38);
}

/* 聊天室背景叠加轻盈星萤粒子（纯 CSS，不影响点击） */
#nocturne_background_image {
  filter: saturate(1.06) brightness(1.02);
}

#nocturne_background_overlay::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    radial-gradient(2.2px 2.2px at 14% 22%, rgba(255, 234, 174, 0.9) 48%, transparent 55%),
    radial-gradient(2px 2px at 36% 48%, rgba(232, 216, 255, 0.82) 48%, transparent 55%),
    radial-gradient(1.8px 1.8px at 60% 26%, rgba(255, 242, 198, 0.86) 48%, transparent 55%),
    radial-gradient(2.4px 2.4px at 78% 66%, rgba(255, 224, 152, 0.84) 48%, transparent 55%),
    radial-gradient(1.8px 1.8px at 24% 78%, rgba(224, 206, 255, 0.78) 48%, transparent 55%),
    radial-gradient(1.6px 1.6px at 88% 34%, rgba(255, 248, 220, 0.88) 48%, transparent 55%);
  background-size: 320px 320px;
  animation: halloweenStarDrift 20s linear infinite;
}

@keyframes halloweenStarDrift {
  0% { background-position: 0 320px; opacity: 0.78; }
  50% { opacity: 1; }
  100% { background-position: 50px 0; opacity: 0.78; }
}

/* AI 与 User 对话气泡：星雾紫璃与暖琥珀柔光 */
.nocturne-bubble-ai {
  background: rgba(252, 249, 255, 0.9) !important;
  border: 1px solid rgba(172, 144, 222, 0.54) !important;
  border-radius: 20px !important;
  border-top-left-radius: 7px !important;
  color: #2f1d4e !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 26px -14px rgba(72, 46, 118, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

.nocturne-bubble-user {
  background: linear-gradient(135deg, rgba(235, 224, 255, 0.92) 0%, rgba(255, 238, 218, 0.9) 100%) !important;
  border: 1px solid rgba(164, 126, 218, 0.56) !important;
  border-radius: 20px !important;
  border-bottom-right-radius: 7px !important;
  color: #321b54 !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 24px -14px rgba(102, 68, 178, 0.26),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.92) !important;
}

/* 底部输入框外区：柔和星雾紫渐变 */
#nocturne_input_container {
  background: linear-gradient(180deg, rgba(244, 238, 255, 0.72) 0%, rgba(248, 242, 255, 0.9) 100%) !important;
  border-top: 1px solid rgba(176, 146, 224, 0.44) !important;
  padding-top: 14px !important;
}

/* 底部输入框：纯 CSS 星夜紫金双层描边框架（手机与桌面自适应清晰呈现） */
#nocturne_input_box {
  position: relative;
  overflow: visible !important;
  margin-top: 8px;
  padding-left: 14px !important;
  padding-right: 14px !important;
  background:
    linear-gradient(180deg, rgba(254, 252, 255, 0.96) 0%, rgba(246, 240, 255, 0.94) 100%) padding-box,
    linear-gradient(135deg, rgba(248, 214, 142, 0.9) 0%, rgba(142, 102, 214, 0.88) 46%, rgba(196, 172, 250, 0.9) 74%, rgba(232, 184, 112, 0.88) 100%) border-box !important;
  border: 2px solid transparent !important;
  border-radius: 26px !important;
  backdrop-filter: blur(18px);
  box-shadow:
    0 18px 34px -16px rgba(68, 42, 118, 0.34),
    0 0 0 3px rgba(232, 216, 255, 0.6),
    0 0 0 4.5px rgba(234, 194, 128, 0.36),
    inset 0 2px 0 #ffffff,
    inset 0 -3px 10px -6px rgba(138, 106, 204, 0.24) !important;
}

/* 左侧：透明底蛛网蝴蝶原画角饰 */
#nocturne_input_box::before {
  content: "";
  position: absolute;
  top: -20px;
  left: -10px;
  width: 56px;
  height: 56px;
  background: url("${halloweenWebButterfly}") center / contain no-repeat;
  filter: drop-shadow(0 5px 10px rgba(54, 32, 98, 0.38));
  pointer-events: none;
  z-index: 4;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

/* 右侧：透明底吐丝小蜘蛛原画角饰 */
#nocturne_input_box::after {
  content: "";
  position: absolute;
  top: -18px;
  right: -8px;
  width: 48px;
  height: 52px;
  background: url("${halloweenWebSpider}") center / contain no-repeat;
  filter: drop-shadow(0 5px 10px rgba(54, 32, 98, 0.38));
  pointer-events: none;
  z-index: 4;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

@media (max-width: 639px) {
  .nocturne-tab-group {
    max-width: 100%;
    padding: 13px 8px 8px !important;
    column-gap: 8px !important;
    row-gap: 14px !important;
    border-radius: 18px !important;
    border-style: solid !important;
    border-color: rgba(154, 122, 212, 0.56) !important;
    box-shadow:
      0 8px 20px -12px rgba(68, 42, 118, 0.28),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.94) !important;
  }
  .nocturne-tab-btn {
    min-height: 44px;
    padding: 8px 10px !important;
    font-size: 12px !important;
    line-height: 1.25 !important;
    white-space: normal !important;
    text-align: center !important;
    justify-content: center !important;
    border-radius: 14px !important;
    background: linear-gradient(180deg, #3c2f52 0%, #241a38 100%) !important;
    border: 1.5px solid rgba(232, 194, 128, 0.58) !important;
    color: #fff3df !important;
    box-shadow:
      0 4px 10px -6px rgba(34, 20, 62, 0.45),
      inset 0 1.5px 0 rgba(224, 206, 255, 0.22) !important;
  }
  .nocturne-tab-btn span,
  .nocturne-tab-btn svg {
    color: #fff3df !important;
  }
  .nocturne-tab-btn-active {
    background: linear-gradient(145deg, #7f5ace 0%, #4e3190 100%) !important;
    border-color: rgba(252, 224, 160, 0.9) !important;
    color: #fffaf0 !important;
    box-shadow:
      0 8px 18px -8px rgba(96, 62, 176, 0.52),
      0 0 0 2px rgba(246, 212, 142, 0.58),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.4) !important;
    transform: none !important;
  }
  .nocturne-tab-btn-active span,
  .nocturne-tab-btn-active svg {
    color: #fffaf0 !important;
  }
  /* 手机端保留可爱黑猫尖耳！ */
  .nocturne-tab-btn::before,
  .nocturne-tab-btn::after {
    top: -6px;
    width: 10px;
    height: 9px;
  }
  .nocturne-tab-btn::before { left: 9px; }
  .nocturne-tab-btn::after { right: 9px; }
  .nocturne-feature-card {
    border-radius: 18px !important;
    border-top: 2.5px solid rgba(132, 94, 208, 0.78) !important;
    background: linear-gradient(160deg, rgba(254, 252, 255, 0.96) 0%, rgba(244, 236, 255, 0.9) 65%, rgba(255, 245, 232, 0.9) 100%) !important;
    box-shadow:
      0 10px 22px -14px rgba(72, 44, 124, 0.28),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
  }
  .nocturne-feature-card::after {
    right: 8px;
    width: 46px;
    height: 46px;
    opacity: 0.48;
  }
  #nocturne_input_container {
    padding-left: 12px !important;
    padding-right: 12px !important;
    padding-top: 18px !important;
  }
  #nocturne_input_box {
    margin-top: 4px !important;
    padding-left: 12px !important;
    padding-right: 12px !important;
    border-radius: 22px !important;
    box-shadow:
      0 12px 26px -12px rgba(68, 42, 118, 0.34),
      0 0 0 2.5px rgba(232, 216, 255, 0.62),
      0 0 0 4px rgba(234, 194, 128, 0.44),
      inset 0 2px 0 #ffffff !important;
  }
  #nocturne_input_box::before {
    top: -15px;
    left: -5px;
    width: 36px;
    height: 36px;
  }
  #nocturne_input_box::after {
    top: -14px;
    right: -4px;
    width: 32px;
    height: 36px;
  }
}

@media (min-width: 640px) {
  #nocturne_input_box::before {
    top: -22px;
    left: -12px;
    width: 60px;
    height: 60px;
  }
  #nocturne_input_box::after {
    top: -20px;
    right: -10px;
    width: 52px;
    height: 56px;
  }
}

#nocturne_input_box:focus-within {
  border-color: #7654c4 !important;
  box-shadow:
    0 20px 38px -14px rgba(102, 66, 186, 0.42),
    0 0 0 3px rgba(246, 212, 142, 0.62),
    0 0 22px -4px rgba(182, 152, 246, 0.56),
    inset 0 2px 0 #ffffff !important;
}

#nocturne_input_box:focus-within::before {
  transform: rotate(-4deg) scale(1.04);
}

#nocturne_input_box:focus-within::after {
  transform: translateY(3px) rotate(2deg) scale(1.04);
}

#nocturne_input_box button {
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.18s ease;
}

#nocturne_input_box button:hover {
  transform: translateY(-1px) scale(1.04);
}

#nocturne_input_box button:active {
  transform: scale(0.95);
}

/* 场景卡片与立体头像框 */
.nocturne-scene-card {
  background: linear-gradient(135deg, rgba(255, 240, 216, 0.72) 0%, rgba(248, 242, 255, 0.9) 100%) !important;
  border-left: 3px solid #7654c4 !important;
  color: #462e6e !important;
}

/* 纯 CSS 星月紫金双环头像框（手机与桌面全尺寸自适应） */
.nocturne-avatar-3d,
.nocturne-chat-avatar,
.nocturne-message-avatar {
  border: 2px solid transparent !important;
  background:
    linear-gradient(#2d1d4d, #2d1d4d) padding-box,
    conic-gradient(from 40deg, #ffe4a4 0deg, #8662d6 92deg, #f4c878 182deg, #5838a4 272deg, #ffe4a4 360deg) border-box !important;
  box-shadow:
    0 0 0 1.5px rgba(248, 216, 146, 0.7),
    0 0 0 3px rgba(154, 122, 224, 0.3),
    0 6px 14px -5px rgba(54, 32, 98, 0.44) !important;
  color: #ffe8bd !important;
}

/* 柔紫星光滚动条 */
::-webkit-scrollbar {
  width: 7px;
  height: 7px;
}

::-webkit-scrollbar-track {
  background: rgba(244, 238, 255, 0.5);
}

::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, rgba(154, 122, 216, 0.62), rgba(222, 176, 102, 0.6));
  border-radius: 999px;
}

/* 万圣节主题悬浮美化：蜘蛛网 + 小蜘蛛一整个旋转（图床贴纸 + CSS 旋转动画） */
@keyframes halloweenWebWholeSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

#nocturne_music_float .nocturne-float-orb {
  width: 68px;
  height: 68px;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

#nocturne_music_float .nocturne-float-disc {
  opacity: 0 !important;
  pointer-events: none;
}

#nocturne_music_float .nocturne-float-art {
  position: absolute;
  inset: 0;
  background: url("${halloweenSpiderWebFloat}") center / contain no-repeat;
  filter: drop-shadow(0 6px 14px rgba(56, 30, 108, 0.52)) drop-shadow(0 0 10px rgba(206, 174, 255, 0.42));
  animation: halloweenWebWholeSpin 16s linear infinite;
  transform-origin: center center;
}

#nocturne_music_float.nocturne-music-playing .nocturne-float-art {
  animation-duration: 9s;
}

#nocturne_music_float .nocturne-music-card {
  background: linear-gradient(145deg, rgba(44, 28, 76, 0.92) 0%, rgba(28, 18, 54, 0.94) 100%) !important;
  border-color: rgba(244, 206, 134, 0.54) !important;
  color: #fff6e8 !important;
  box-shadow: 0 16px 34px -14px rgba(32, 16, 68, 0.62), inset 0 1px 0 rgba(232, 206, 255, 0.22) !important;
}

#nocturne_music_float .nocturne-music-card .nocturne-music-title {
  color: #fff8ee !important;
}

#nocturne_music_float .nocturne-music-card .nocturne-music-btn {
  color: #e2cff8 !important;
}

#nocturne_music_float .nocturne-music-card .nocturne-music-disc img {
  opacity: 0 !important;
}

#nocturne_music_float .nocturne-music-card .nocturne-music-disc {
  background: url("${halloweenSpiderWebFloat}") center / contain no-repeat !important;
  filter: drop-shadow(0 2px 8px rgba(214, 180, 255, 0.45));
  animation: halloweenWebWholeSpin 14s linear infinite;
}

#nocturne_music_float .nocturne-music-play-btn {
  background-color: #9e7ee8 !important;
  color: #1c1234 !important;
}`;
}

export function buildHalloweenThemePatch(
  currentConfig: GlobalStyleConfig
): Partial<GlobalStyleConfig> {
  const existingSchemes = Array.isArray(currentConfig.globalCssSchemes)
    ? currentConfig.globalCssSchemes
    : [];
  const scheme: GlobalCssScheme = {
    id: HALLOWEEN_SCHEME_ID,
    name: HALLOWEEN_SCHEME_NAME,
    css: buildHalloweenGlobalCss(),
    source: 'featured',
    summary: '女巫星空扫帚顶栏、整网旋转蛛网小蜘蛛悬浮、可爱黑猫页签、南瓜功能卡、左侧蛛网蝴蝶与右侧吐丝小蜘蛛输入框 · 古堡小幽灵蝙蝠全站主题',
    previewImageUrl: halloweenPumpkin,
    bgImageUrl: halloweenChatBg,
    overlayOpacity: 0.14,
    themeMode: 'light',
    updatedAt: new Date().toISOString(),
  };
  const nextSchemes = existingSchemes.some((s) => s.id === HALLOWEEN_SCHEME_ID)
    ? existingSchemes.map((s) => (s.id === HALLOWEEN_SCHEME_ID ? scheme : s))
    : [scheme, ...existingSchemes];

  return {
    theme: 'light',
    bgImageUrl: halloweenChatBg,
    overlayOpacity: 0.14,
    chatBgBlur: 0,
    chatBgBrightness: 102,
    globalCssSchemes: nextSchemes,
    activeGlobalCssSchemeId: HALLOWEEN_SCHEME_ID,
    phoneTheme: {
      ...(currentConfig.phoneTheme || {
        title: '小手机',
        bgStyle: 'auto',
        wallpaperUrl: '',
        accentColor: '',
        bubbleRadius: 16,
        opacity: 0.96,
        blurPx: 14,
        fontScale: 1,
      }),
      title: '星夜小手机',
      bgStyle: 'custom',
      wallpaperUrl: halloweenChatBg,
      accentColor: '#7654c4',
      blurPx: 4,
    },
  };
}
