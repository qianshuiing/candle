import xmasAppleCardBg from '../assets/images/xmas_apple_card_bg_1798206977237.jpg';
import xmasBittenApple from '../assets/images/xmas_bitten_apple_cutout.png';
import xmasCandyCaneCharm from '../assets/images/xmas_candy_cane_charm_cutout.png';
import xmasCandyCaneStripBottom from '../assets/images/xmas_candy_cane_strip_bottom.png';
import xmasCharmIcon from '../assets/images/xmas_charm_icon_1798205547920.jpg';
import xmasChatBg from '../assets/images/xmas_chat_bg_1798205546905.jpg';
import xmasGingerbreadGarland from '../assets/images/xmas_gingerbread_garland_cutout.png';
import xmasGingerbreadPair from '../assets/images/xmas_gingerbread_pair_cutout.png';
import xmasMistletoeBellCorner from '../assets/images/xmas_mistletoe_bell_corner_cutout.png';
import xmasSidebarBg from '../assets/images/xmas_sidebar_bg_1798205548027.jpg';
import type { GlobalCssScheme, GlobalStyleConfig } from '../types/nocturne';

export const CHRISTMAS_SCHEME_ID = 'gcss-christmas-snow-cute';
export const CHRISTMAS_SCHEME_NAME = '圣诞星雪 · 淡紫唯美';
export const CHRISTMAS_CSS_MARKER = 'xmas-v9-pure-css-mobile-frames';

export const CHRISTMAS_ASSETS = {
  chatBg: xmasChatBg,
  sidebarBg: xmasSidebarBg,
  charmIcon: xmasCharmIcon,
  bittenApple: xmasBittenApple,
  appleCardBg: xmasAppleCardBg,
  gingerbreadPair: xmasGingerbreadPair,
  gingerbreadGarland: xmasGingerbreadGarland,
  candyCaneStrip: xmasCandyCaneStripBottom,
  candyCaneCharm: xmasCandyCaneCharm,
  mistletoeBellCorner: xmasMistletoeBellCorner,
};

/**
 * 构建作用于全站与聊天室的「圣诞星雪 · 可爱唯美」全局美化 CSS
 * （自动限定在 #nocturne_app_shell 内，完全不会影响开屏签名动画）
 */
export function buildChristmasGlobalCss(): string {
  return `/* ${CHRISTMAS_CSS_MARKER} | 圣诞星雪 · 淡紫唯美风（淡紫霜雪 · 透明啃中苹果 · 手拉手姜饼人页签 · 蜡烛全局底色） */
:root {
  --bg-canvas: #f3effc;
  --bg-surface: rgba(250, 246, 255, 0.88);
  --bg-elevated: rgba(253, 251, 255, 0.94);
  --bg-input: rgba(253, 251, 255, 0.95);
  --fg-primary: #33204a;
  --fg-secondary: #5f4580;
  --fg-muted: #8872a3;
  --border-brass: rgba(168, 140, 212, 0.38);
  --border-strong: rgba(202, 162, 102, 0.52);
  --accent: #8b68c4;
  --accent-hover: #9e7bd6;
  --accent-fg: #fdfbff;
  --brass: #b88e42;
  --brass-glow: rgba(226, 206, 248, 0.42);
  --bubble-ai-bg: rgba(251, 248, 255, 0.9);
  --bubble-user-bg: linear-gradient(135deg, rgba(235, 224, 255, 0.92) 0%, rgba(246, 238, 255, 0.9) 100%);
  --bubble-ai-shadow: 0 12px 28px -14px rgba(102, 72, 152, 0.22), inset 0 1.5px 0 rgba(255, 255, 255, 0.94);
  --bubble-user-shadow: 0 12px 26px -14px rgba(139, 104, 196, 0.26), inset 0 1.5px 0 rgba(255, 255, 255, 0.92);
}

/* 顶部固定导航栏：淡紫拐杖糖水彩花环 + 香芋奶油条纹底边 */
#nocturne_app_header {
  position: sticky;
  background-color: #f6f1ff !important;
  background-image:
    linear-gradient(90deg, rgba(246, 240, 255, 0.78) 0%, rgba(248, 243, 255, 0.62) 48%, rgba(242, 238, 255, 0.72) 100%),
    url("${xmasCandyCaneStripBottom}") !important;
  background-size: cover, auto 108% !important;
  background-position: center, center bottom !important;
  background-repeat: no-repeat, repeat-x !important;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: none !important;
  box-shadow: 0 10px 26px -14px rgba(114, 82, 168, 0.28), inset 0 -1px 0 rgba(255, 255, 255, 0.88);
}

#nocturne_app_header::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 4px;
  background: repeating-linear-gradient(
    -45deg,
    #9775cf 0px,
    #9775cf 9px,
    #fcfaff 9px,
    #fcfaff 18px,
    #d2bef5 18px,
    #d2bef5 24px,
    #fcfaff 24px,
    #fcfaff 30px
  );
  opacity: 0.92;
  box-shadow: 0 1px 6px rgba(132, 98, 192, 0.25);
  pointer-events: none;
}

#nocturne_app_header::before {
  content: "";
  position: absolute;
  right: 74px;
  bottom: -6px;
  width: 24px;
  height: 16px;
  background:
    radial-gradient(circle 4px at 50% 50%, #fff6dc 0%, #e5be74 72%, #b5843c 100%),
    conic-gradient(from 25deg at 50% 50%, transparent 0 28deg, #a782dc 28deg 145deg, transparent 145deg 208deg, #c6a6f0 208deg 325deg, transparent 325deg 360deg);
  filter: drop-shadow(0 3px 6px rgba(102, 72, 152, 0.32));
  pointer-events: none;
  z-index: 5;
}

@media (min-width: 640px) {
  #nocturne_app_header::before {
    right: clamp(96px, 14vw, 180px);
    bottom: -8px;
    width: 30px;
    height: 20px;
  }
}

#nocturne_app_header button {
  color: #362052 !important;
  text-shadow: 0 1px 6px rgba(255, 255, 255, 0.94);
}

/* 蜡烛应用图标：保留经典蜡烛，底图无缝融合全局淡紫金配色 */
#nocturne_sidebar_trigger {
  background: linear-gradient(145deg, rgba(250, 246, 255, 0.96) 0%, rgba(234, 224, 252, 0.92) 100%) !important;
  border: 1.5px solid rgba(168, 140, 212, 0.65) !important;
  border-radius: 13px !important;
  box-shadow:
    0 6px 16px -6px rgba(114, 82, 168, 0.3),
    0 0 0 2px rgba(238, 220, 184, 0.48),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94) !important;
}

#nocturne_sidebar_trigger:hover {
  transform: translateY(-1px) scale(1.05) !important;
  box-shadow:
    0 10px 20px -6px rgba(132, 96, 196, 0.38),
    0 0 0 3px rgba(226, 206, 248, 0.65),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-brand-emblem {
  background: linear-gradient(145deg, #a683db 0%, #7d5ab8 58%, #63429b 100%) !important;
  border: 1.5px solid rgba(246, 224, 178, 0.84) !important;
  box-shadow:
    inset 0 1px 2px rgba(255, 248, 255, 0.38),
    0 3px 8px -3px rgba(96, 68, 152, 0.45) !important;
}

.nocturne-brand-emblem-img {
  mix-blend-mode: screen !important;
  filter: hue-rotate(-14deg) saturate(1.06) brightness(1.12);
}

/* 顶部右侧页面标签：淡紫糖霜小徽章 */
#nocturne_route_badge {
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(250, 246, 255, 0.9);
  border: 1px solid rgba(176, 148, 220, 0.48);
  color: #6b48a4 !important;
  box-shadow: 0 4px 12px -6px rgba(102, 72, 152, 0.2), inset 0 1px 0 #ffffff;
}

/* 折叠侧边栏：明亮通透的淡紫星雪水彩画 + 清晰深紫文字 */
#nocturne_sidebar {
  background-color: #f6f1ff !important;
  background-image:
    linear-gradient(180deg, rgba(250, 246, 255, 0.74) 0%, rgba(242, 234, 255, 0.62) 48%, rgba(238, 242, 255, 0.72) 100%),
    url("${xmasSidebarBg}") !important;
  background-size: cover, cover !important;
  background-position: center, center !important;
  background-repeat: no-repeat !important;
  border-right: 2px solid rgba(202, 180, 234, 0.76) !important;
  box-shadow: 16px 0 42px -16px rgba(88, 62, 142, 0.3), inset -1.5px 0 0 rgba(255, 255, 255, 0.84) !important;
  color: #33204a !important;
}

#nocturne_sidebar_header,
#nocturne_sidebar_footer {
  border-color: rgba(174, 146, 218, 0.42) !important;
  background: rgba(250, 246, 255, 0.62);
  backdrop-filter: blur(8px);
}

#nocturne_sidebar_header span {
  color: #33204a !important;
  text-shadow: 0 1px 4px rgba(255, 255, 255, 0.92);
}

#nocturne_sidebar .nocturne-sidebar-item {
  background: rgba(255, 254, 255, 0.68) !important;
  border-color: rgba(186, 162, 224, 0.48) !important;
  border-radius: 15px !important;
  color: #33204a !important;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px -8px rgba(102, 72, 152, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.94);
}

#nocturne_sidebar .nocturne-sidebar-item:hover {
  background: rgba(255, 254, 255, 0.9) !important;
  border-color: rgba(139, 104, 196, 0.65) !important;
  box-shadow: 0 8px 18px -8px rgba(124, 90, 182, 0.26);
}

#nocturne_sidebar .nocturne-sidebar-item-active {
  background: linear-gradient(135deg, rgba(235, 224, 255, 0.96), rgba(246, 238, 255, 0.94)) !important;
  border-color: rgba(139, 104, 196, 0.82) !important;
  color: #5b3896 !important;
  box-shadow: 0 8px 20px -10px rgba(124, 90, 182, 0.36), inset 0 1.5px 0 #ffffff !important;
}

#nocturne_sidebar p,
#nocturne_sidebar span,
#nocturne_sidebar button {
  text-shadow: 0 1px 3px rgba(255, 255, 255, 0.82);
}

#nocturne_sidebar p {
  color: #33204a !important;
}

#nocturne_sidebar .nocturne-sidebar-item p:last-child,
#nocturne_sidebar .text-\\[11px\\] {
  color: #5f4580 !important;
}

#nocturne_sidebar .nocturne-sidebar-item-active p:first-child,
#nocturne_sidebar .nocturne-sidebar-item-active span {
  color: #5e3b9e !important;
  text-shadow: none;
}

#nocturne_sidebar #nocturne_sidebar_nav > div button {
  background: rgba(255, 254, 255, 0.6);
  border-color: rgba(186, 162, 224, 0.42);
}

#nocturne_sidebar #nocturne_sidebar_nav > div button:hover {
  background: rgba(255, 255, 255, 0.9);
  border-color: rgba(139, 104, 196, 0.62);
}

/* 连排切换与成组操作按钮（页签、导入/新建、复制/导出等）→ 拉手的姜饼人饼干按钮 */
.nocturne-tab-group {
  background: linear-gradient(180deg, rgba(250, 246, 255, 0.92) 0%, rgba(240, 232, 255, 0.86) 100%) !important;
  border: 1.5px dashed rgba(168, 138, 214, 0.58) !important;
  border-radius: 22px !important;
  padding: 8px 10px !important;
  column-gap: 10px !important;
  row-gap: 12px !important;
  overflow: visible !important;
  box-shadow:
    0 10px 24px -14px rgba(102, 72, 152, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

.nocturne-tab-btn {
  position: relative;
  border-radius: 16px !important;
  background: linear-gradient(180deg, #efbe8c 0%, #d8965d 100%) !important;
  border: 1.5px solid #fff6ee !important;
  color: #5b2c18 !important;
  font-weight: 500;
  padding: 8px 14px !important;
  overflow: visible !important;
  box-shadow:
    0 4px 10px -5px rgba(132, 68, 32, 0.42),
    0 0 0 1.5px rgba(188, 118, 66, 0.42),
    inset 0 2px 0 rgba(255, 246, 232, 0.6) !important;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, background 0.2s ease !important;
  z-index: 1;
}

.nocturne-tab-btn span,
.nocturne-tab-btn svg {
  color: #5b2c18 !important;
}

.nocturne-tab-btn:disabled {
  opacity: 0.58 !important;
  cursor: not-allowed !important;
}

.nocturne-tab-btn:hover {
  transform: translateY(-2px) rotate(-1.5deg);
  box-shadow:
    0 8px 16px -6px rgba(158, 76, 46, 0.46),
    0 0 0 1.5px rgba(212, 134, 82, 0.56),
    inset 0 2px 0 rgba(255, 250, 240, 0.72) !important;
}

/* 相邻姜饼人之间拉起的手臂糖霜小桥梁 */
.nocturne-tab-btn:not(:last-child)::after {
  content: "";
  position: absolute;
  right: -12px;
  top: 50%;
  width: 12px;
  height: 9px;
  transform: translateY(-50%);
  border-radius: 999px;
  background: linear-gradient(90deg, #e0a068 0%, #fff4eb 50%, #e0a068 100%);
  border: 1.5px solid #fff8f2;
  box-shadow: 0 2px 5px rgba(136, 68, 36, 0.26);
  pointer-events: none;
  z-index: 2;
}

/* 顶部圆润糖霜小蝴蝶结/领结高光点缀 */
.nocturne-tab-btn::before {
  content: "";
  position: absolute;
  top: -3.5px;
  left: 50%;
  width: 16px;
  height: 5px;
  transform: translateX(-50%);
  border-radius: 999px;
  background: #fff9f2;
  box-shadow: 0 1px 3px rgba(138, 72, 42, 0.22);
  pointer-events: none;
}

/* 当前选中的姜饼人：淡紫香芋糖霜款，发光金边 */
.nocturne-tab-btn-active {
  background: linear-gradient(160deg, #a685dd 0%, #8662c4 60%, #6d4aab 100%) !important;
  border-color: #fcf9ff !important;
  color: #fffdff !important;
  text-shadow: 0 1px 2px rgba(62, 34, 108, 0.32);
  box-shadow:
    0 8px 18px -6px rgba(124, 90, 182, 0.54),
    0 0 0 2px rgba(244, 218, 162, 0.78),
    inset 0 2px 0 rgba(248, 242, 255, 0.56) !important;
  transform: translateY(-1px);
  z-index: 3;
}

.nocturne-tab-btn-active::before {
  background: linear-gradient(90deg, #ffecc2, #fffaf0, #ffecc2);
}

.nocturne-tab-btn-active span,
.nocturne-tab-btn-active svg {
  color: #fffdff !important;
}

/* 全站卡片与面板：淡紫霜雪琉璃与淡金描边 */
.nocturne-card,
.nocturne-panel {
  background: rgba(251, 248, 255, 0.88) !important;
  border: 1px solid rgba(178, 150, 222, 0.44) !important;
  border-radius: 20px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 16px 34px -20px rgba(102, 72, 152, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.92);
}

/* 全站功能卡片（设置总览、世界书册卡、正则组、预设组、美化包卡）：真正透明底啃中苹果贴纸 + 淡紫侧咬口弧影 */
.nocturne-feature-card {
  position: relative;
  overflow: hidden;
  border-radius: 22px !important;
  background:
    radial-gradient(circle 16px at -4px 52%, rgba(202, 178, 240, 0.36) 0%, rgba(202, 178, 240, 0.1) 60%, transparent 72%),
    radial-gradient(circle 16px at calc(100% + 4px) 52%, rgba(202, 178, 240, 0.36) 0%, rgba(202, 178, 240, 0.1) 60%, transparent 72%),
    linear-gradient(155deg, rgba(253, 251, 255, 0.94) 0%, rgba(244, 236, 255, 0.88) 58%, rgba(238, 244, 255, 0.86) 100%) !important;
  border: 1.5px solid rgba(182, 154, 226, 0.48) !important;
  box-shadow:
    0 14px 28px -18px rgba(102, 72, 152, 0.26),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease, border-color 0.24s ease !important;
}

.nocturne-feature-card > * {
  position: relative;
  z-index: 1;
}

/* 纯 CSS 淡紫星霜苹果徽纹：手机端与桌面端等比清晰呈现，不再依赖贴图 */
.nocturne-feature-card::after {
  content: "";
  position: absolute;
  right: 12px;
  top: 50%;
  width: 58px;
  height: 58px;
  z-index: 0;
  border-radius: 50%;
  transform: translateY(-50%) rotate(8deg);
  background:
    radial-gradient(circle 10px at 82% 38%, rgba(252, 248, 255, 0.96) 0%, rgba(244, 236, 255, 0.92) 72%, transparent 78%),
    radial-gradient(ellipse 6px 10px at 56% 12%, #c9a664 0%, #9b7638 68%, transparent 74%),
    radial-gradient(circle at 36% 32%, rgba(255, 255, 255, 0.9) 0%, rgba(232, 214, 255, 0.72) 26%, rgba(164, 128, 224, 0.56) 62%, rgba(122, 86, 186, 0.48) 100%);
  border: 1.5px solid rgba(226, 200, 146, 0.65);
  box-shadow:
    inset 0 2px 6px rgba(255, 255, 255, 0.8),
    inset 0 -4px 8px rgba(108, 72, 168, 0.16),
    0 8px 16px -8px rgba(108, 72, 168, 0.32);
  opacity: 0.44;
  pointer-events: none;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease;
}

.nocturne-feature-card:hover {
  transform: translateY(-3px) !important;
  border-color: rgba(146, 114, 206, 0.72) !important;
  box-shadow:
    0 20px 38px -16px rgba(124, 90, 182, 0.26),
    0 0 0 2px rgba(226, 206, 248, 0.54),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-feature-card:hover::after {
  opacity: 0.9;
  transform: translateY(-54%) rotate(-5deg) scale(1.08);
}

.nocturne-feature-card-icon {
  background: linear-gradient(145deg, #fffdff 0%, #efe6ff 100%) !important;
  border: 1.5px solid rgba(196, 162, 110, 0.54) !important;
  border-radius: 14px !important;
  color: #7c56b8 !important;
  box-shadow:
    0 6px 14px -8px rgba(114, 82, 168, 0.32),
    inset 0 1px 0 #ffffff;
}

/* 细节按钮精雕：淡紫糖霜瓷釉质感与按压回弹 */
.nocturne-btn,
.nocturne-btn-primary {
  border-radius: 999px !important;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, filter 0.18s ease !important;
}

.nocturne-btn {
  background: linear-gradient(180deg, rgba(254, 252, 255, 0.95) 0%, rgba(242, 234, 255, 0.88) 100%) !important;
  border: 1px solid rgba(176, 148, 220, 0.54) !important;
  color: #462e6e !important;
  box-shadow:
    0 5px 14px -8px rgba(102, 72, 152, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
}

.nocturne-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(139, 104, 196, 0.72) !important;
  box-shadow:
    0 8px 18px -8px rgba(124, 90, 182, 0.32),
    0 0 0 2px rgba(226, 206, 248, 0.48),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-btn:active,
.nocturne-btn-primary:active {
  transform: translateY(0px) scale(0.96) !important;
}

.nocturne-btn-primary {
  background: linear-gradient(135deg, #9d7ad4 0%, #7d59b8 55%, #6946a4 100%) !important;
  color: #fdfbff !important;
  border: 1px solid rgba(248, 232, 200, 0.7) !important;
  box-shadow:
    0 9px 22px -8px rgba(124, 90, 182, 0.54),
    0 0 0 1px rgba(255, 255, 255, 0.24) inset,
    inset 0 1.5px 0 rgba(255, 255, 255, 0.5) !important;
}

.nocturne-btn-primary:hover {
  transform: translateY(-1.5px);
  filter: brightness(1.04);
  box-shadow:
    0 14px 28px -8px rgba(124, 90, 182, 0.62),
    0 0 16px rgba(226, 206, 248, 0.55),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.62) !important;
}

/* 迷你切换开关：姜饼人焦糖淡紫糖霜拨动钮 */
input[type="checkbox"] {
  -webkit-appearance: none;
  appearance: none;
  width: 34px;
  height: 18px;
  border-radius: 999px;
  border: 1.5px solid rgba(174, 146, 218, 0.64);
  background: linear-gradient(180deg, #f0e8fa 0%, #e4d8f6 100%);
  position: relative;
  vertical-align: middle;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
  box-shadow: inset 0 1px 3px rgba(102, 72, 152, 0.16);
}

input[type="checkbox"]::before {
  content: "";
  position: absolute;
  top: 1.5px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 32%, #f4c694 0%, #c98650 75%, #9f6034 100%);
  border: 1px solid rgba(255, 250, 244, 0.92);
  box-shadow: 0 2px 5px rgba(112, 54, 30, 0.3);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.22s ease;
}

input[type="checkbox"]:checked {
  background: linear-gradient(135deg, #9d7ad4 0%, #7a55b8 100%);
  border-color: rgba(246, 224, 174, 0.85);
  box-shadow: 0 4px 10px -4px rgba(124, 90, 182, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.34);
}

input[type="checkbox"]:checked::before {
  transform: translateX(15px);
  background: radial-gradient(circle at 35% 30%, #fffdf8 0%, #f2e8ff 72%, #d4bef5 100%);
  border-color: #ffffff;
}

[role="switch"] {
  border: 1px solid rgba(178, 150, 222, 0.58) !important;
  box-shadow: inset 0 1px 3px rgba(102, 72, 152, 0.16), 0 4px 10px -6px rgba(124, 90, 182, 0.24) !important;
}

[role="switch"][aria-checked="true"] {
  background: linear-gradient(135deg, #9d7ad4 0%, #7a55b8 100%) !important;
  border-color: rgba(246, 224, 174, 0.85) !important;
}

/* 聊天气泡与输入栏细节按钮 */
#nocturne_chat_header {
  background: linear-gradient(90deg, rgba(248, 244, 255, 0.9) 0%, rgba(238, 242, 255, 0.88) 100%) !important;
  border-bottom: 1px solid rgba(174, 146, 218, 0.38) !important;
  backdrop-filter: blur(14px);
}

#nocturne_chat_header button {
  border-radius: 999px;
  transition: transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

#nocturne_chat_header button:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px -8px rgba(124, 90, 182, 0.34);
}

/* 聊天室背景叠加淡紫柔光滤镜与轻盈飘雪粒子（纯 CSS，不影响点击） */
#nocturne_background_image {
  filter: hue-rotate(-26deg) saturate(0.84) brightness(1.03);
}

#nocturne_background_overlay::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    radial-gradient(2px 2px at 12% 18%, rgba(255, 255, 255, 0.9) 50%, transparent 55%),
    radial-gradient(2.5px 2.5px at 34% 42%, rgba(242, 232, 255, 0.8) 50%, transparent 55%),
    radial-gradient(1.8px 1.8px at 62% 24%, rgba(255, 252, 240, 0.84) 50%, transparent 55%),
    radial-gradient(2.2px 2.2px at 78% 64%, rgba(255, 255, 255, 0.82) 50%, transparent 55%),
    radial-gradient(2px 2px at 22% 76%, rgba(238, 226, 255, 0.78) 50%, transparent 55%),
    radial-gradient(1.5px 1.5px at 88% 36%, rgba(255, 250, 238, 0.84) 50%, transparent 55%);
  background-size: 320px 320px;
  animation: xmasSnowDrift 18s linear infinite;
}

@keyframes xmasSnowDrift {
  0% { background-position: 0 0; }
  100% { background-position: 60px 320px; }
}

/* AI 与 User 对话气泡：淡紫星霜立体玻璃 */
.nocturne-bubble-ai {
  background: rgba(252, 249, 255, 0.9) !important;
  border: 1px solid rgba(182, 156, 226, 0.56) !important;
  border-radius: 20px !important;
  border-top-left-radius: 7px !important;
  color: #33204a !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 26px -14px rgba(102, 72, 152, 0.22),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94) !important;
}

.nocturne-bubble-user {
  background: linear-gradient(135deg, rgba(235, 224, 255, 0.92) 0%, rgba(246, 238, 255, 0.9) 100%) !important;
  border: 1px solid rgba(164, 132, 218, 0.56) !important;
  border-radius: 20px !important;
  border-bottom-right-radius: 7px !important;
  color: #361e52 !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 24px -14px rgba(124, 90, 182, 0.26),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.92) !important;
}

/* 底部输入框外区：柔和淡紫微光 */
#nocturne_input_container {
  background: linear-gradient(180deg, rgba(246, 240, 255, 0.74) 0%, rgba(242, 236, 255, 0.88) 100%) !important;
  border-top: 1px solid rgba(182, 156, 226, 0.46) !important;
  padding-top: 14px !important;
}

/* 底部输入框：纯 CSS 淡紫霜雪香槟金双层边框（全端清晰适配，告别贴图裁切） */
#nocturne_input_box {
  position: relative;
  overflow: visible !important;
  margin-top: 8px;
  padding-left: 14px !important;
  padding-right: 14px !important;
  background:
    linear-gradient(180deg, rgba(254, 252, 255, 0.96) 0%, rgba(246, 241, 255, 0.94) 100%) padding-box,
    linear-gradient(135deg, rgba(232, 202, 146, 0.88) 0%, rgba(168, 134, 224, 0.86) 45%, rgba(238, 220, 255, 0.92) 72%, rgba(212, 174, 110, 0.88) 100%) border-box !important;
  border: 2px solid transparent !important;
  border-radius: 26px !important;
  backdrop-filter: blur(18px);
  box-shadow:
    0 18px 34px -16px rgba(102, 72, 152, 0.3),
    0 0 0 3px rgba(232, 220, 252, 0.62),
    0 0 0 4.5px rgba(226, 206, 168, 0.36),
    inset 0 2px 0 #ffffff,
    inset 0 -3px 10px -6px rgba(154, 122, 204, 0.24) !important;
}

/* 纯 CSS 双角冬青金铃霜雪徽章（手机与桌面全端自适应呈现） */
#nocturne_input_box::before,
#nocturne_input_box::after {
  content: "";
  position: absolute;
  top: -11px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background:
    radial-gradient(circle 3.5px at 50% 48%, #fff8e2 0%, #ecc678 65%, #b98a3f 100%),
    radial-gradient(circle 3px at 30% 34%, #c298f2 0%, #8f63cc 75%, transparent 82%),
    radial-gradient(circle 3px at 70% 34%, #d6b6fc 0%, #a274dd 75%, transparent 82%),
    conic-gradient(from 0deg, rgba(255, 252, 255, 0.95) 0deg 60deg, rgba(222, 202, 250, 0.88) 60deg 120deg, rgba(255, 244, 214, 0.92) 120deg 180deg, rgba(196, 168, 240, 0.88) 180deg 240deg, rgba(255, 252, 255, 0.95) 240deg 300deg, rgba(232, 206, 152, 0.9) 300deg 360deg);
  border: 1.5px solid rgba(255, 252, 244, 0.96);
  box-shadow:
    0 4px 10px -2px rgba(96, 68, 132, 0.28),
    0 0 0 2px rgba(212, 184, 244, 0.45),
    inset 0 1px 2px rgba(255, 255, 255, 0.9);
  pointer-events: none;
  z-index: 4;
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease;
}

#nocturne_input_box::before {
  left: -4px;
  transform: rotate(-10deg);
}

#nocturne_input_box::after {
  right: -4px;
  transform: rotate(10deg);
}

@media (max-width: 639px) {
  #nocturne_app_header::before {
    right: 68px;
    bottom: -5px;
    width: 20px;
    height: 13px;
  }
  .nocturne-tab-group {
    max-width: 100%;
    padding: 10px 8px 8px !important;
    gap: 8px !important;
    border-radius: 18px !important;
    border-style: solid !important;
    border-color: rgba(176, 148, 222, 0.56) !important;
    box-shadow:
      0 8px 20px -12px rgba(102, 72, 152, 0.24),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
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
    background: linear-gradient(180deg, rgba(255, 253, 255, 0.96) 0%, rgba(244, 237, 255, 0.92) 100%) !important;
    border: 1.5px solid rgba(182, 156, 226, 0.58) !important;
    color: #462e6e !important;
    box-shadow:
      0 4px 10px -6px rgba(102, 72, 152, 0.22),
      inset 0 1.5px 0 #ffffff !important;
  }
  .nocturne-tab-btn span,
  .nocturne-tab-btn svg {
    color: #462e6e !important;
  }
  .nocturne-tab-btn-active {
    background: linear-gradient(145deg, #9f7bd6 0%, #7d58b8 100%) !important;
    border-color: rgba(246, 224, 174, 0.9) !important;
    color: #fffdff !important;
    box-shadow:
      0 8px 18px -8px rgba(124, 90, 182, 0.48),
      0 0 0 2px rgba(226, 206, 248, 0.65),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.48) !important;
    transform: none !important;
  }
  .nocturne-tab-btn-active span,
  .nocturne-tab-btn-active svg {
    color: #fffdff !important;
  }
  /* 手机端保留小巧纯 CSS 糖霜蝴蝶结顶饰 */
  .nocturne-tab-btn::before {
    top: -3px;
    width: 12px;
    height: 4px;
  }
  .nocturne-tab-btn::after {
    display: none !important;
  }
  .nocturne-feature-card {
    border-radius: 18px !important;
    border-top: 2.5px solid rgba(154, 118, 214, 0.72) !important;
    background: linear-gradient(160deg, rgba(254, 252, 255, 0.96) 0%, rgba(245, 238, 255, 0.92) 100%) !important;
    box-shadow:
      0 10px 22px -14px rgba(102, 72, 152, 0.24),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
  }
  .nocturne-feature-card::after {
    right: 8px;
    width: 44px;
    height: 44px;
    opacity: 0.34;
  }
  #nocturne_input_container {
    padding-left: 12px !important;
    padding-right: 12px !important;
    padding-top: 14px !important;
  }
  #nocturne_input_box {
    margin-top: 2px !important;
    padding-left: 12px !important;
    padding-right: 12px !important;
    border-radius: 22px !important;
    box-shadow:
      0 12px 26px -12px rgba(102, 72, 152, 0.32),
      0 0 0 2.5px rgba(232, 220, 252, 0.62),
      0 0 0 4px rgba(226, 206, 168, 0.42),
      inset 0 2px 0 #ffffff !important;
  }
  #nocturne_input_box::before,
  #nocturne_input_box::after {
    top: -10px;
    width: 22px;
    height: 22px;
  }
  #nocturne_input_box::before {
    left: -3px;
  }
  #nocturne_input_box::after {
    right: -3px;
  }
}

@media (min-width: 640px) {
  #nocturne_input_box::before,
  #nocturne_input_box::after {
    top: -15px;
    width: 34px;
    height: 34px;
  }
  #nocturne_input_box::before {
    left: -8px;
  }
  #nocturne_input_box::after {
    right: -8px;
  }
}

#nocturne_input_box:focus-within {
  border-color: #8b68c4 !important;
  box-shadow:
    0 20px 38px -14px rgba(124, 90, 182, 0.38),
    0 0 0 3px rgba(236, 218, 255, 0.68),
    0 0 22px -4px rgba(208, 184, 246, 0.56),
    inset 0 2px 0 #ffffff !important;
}

#nocturne_input_box:focus-within::before {
  transform: rotate(-14deg) scale(1.08);
}

#nocturne_input_box:focus-within::after {
  transform: rotate(14deg) scale(1.08);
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
  background: linear-gradient(135deg, rgba(238, 228, 255, 0.74) 0%, rgba(250, 246, 255, 0.9) 100%) !important;
  border-left: 3px solid #8b68c4 !important;
  color: #4b316e !important;
}

/* 纯 CSS 淡紫香槟金立体双环头像框（手机与桌面全尺寸自适应） */
.nocturne-avatar-3d,
.nocturne-chat-avatar,
.nocturne-message-avatar {
  border: 2px solid transparent !important;
  background:
    linear-gradient(#fcfaff, #fcfaff) padding-box,
    conic-gradient(from 35deg, #fff6dc 0deg, #b898e8 95deg, #f6e0ae 185deg, #9a74d4 275deg, #fff6dc 360deg) border-box !important;
  box-shadow:
    0 0 0 1.5px rgba(244, 228, 192, 0.72),
    0 0 0 3px rgba(196, 168, 240, 0.28),
    0 6px 14px -5px rgba(98, 68, 148, 0.36) !important;
  color: #6b48a4 !important;
}

/* 淡紫糖霜滚动条 */
::-webkit-scrollbar {
  width: 7px;
  height: 7px;
}

::-webkit-scrollbar-track {
  background: rgba(244, 238, 255, 0.45);
}

::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, rgba(176, 146, 226, 0.62), rgba(212, 184, 134, 0.58));
  border-radius: 999px;
}`;
}

export function buildChristmasThemePatch(
  currentConfig: GlobalStyleConfig
): Partial<GlobalStyleConfig> {
  const existingSchemes = Array.isArray(currentConfig.globalCssSchemes)
    ? currentConfig.globalCssSchemes
    : [];
  const scheme: GlobalCssScheme = {
    id: CHRISTMAS_SCHEME_ID,
    name: CHRISTMAS_SCHEME_NAME,
    css: buildChristmasGlobalCss(),
    source: 'featured',
    summary: '淡紫星雪配色、啃中苹果功能卡、拉手姜饼人页签、拐杖糖顶栏与榭寄生铃铛输入框 · 同步美化全站与小手机',
    previewImageUrl: xmasBittenApple,
    bgImageUrl: xmasChatBg,
    overlayOpacity: 0.16,
    themeMode: 'light',
    updatedAt: new Date().toISOString(),
  };
  const nextSchemes = existingSchemes.some((s) => s.id === CHRISTMAS_SCHEME_ID)
    ? existingSchemes.map((s) => (s.id === CHRISTMAS_SCHEME_ID ? scheme : s))
    : [scheme, ...existingSchemes];

  return {
    theme: 'light',
    bgImageUrl: xmasChatBg,
    overlayOpacity: 0.16,
    chatBgBlur: 0,
    chatBgBrightness: 100,
    globalCssSchemes: nextSchemes,
    activeGlobalCssSchemeId: CHRISTMAS_SCHEME_ID,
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
      title: '淡紫星雪小手机',
      bgStyle: 'custom',
      wallpaperUrl: xmasChatBg,
      accentColor: '#8b68c4',
      blurPx: 4,
    },
  };
}
