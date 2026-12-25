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
export const CHRISTMAS_SCHEME_NAME = '圣诞星雪 · 可爱唯美';
export const CHRISTMAS_CSS_MARKER = 'xmas-v5-gingerbread-tabs-everywhere';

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
  return `/* ${CHRISTMAS_CSS_MARKER} | 圣诞星雪 · 可爱唯美风（透明啃中苹果 · 手拉手姜饼人页签 · 蜡烛全局底色） */
:root {
  --bg-canvas: #f8eff3;
  --bg-surface: rgba(255, 248, 251, 0.88);
  --bg-elevated: rgba(255, 252, 254, 0.94);
  --bg-input: rgba(255, 252, 253, 0.95);
  --fg-primary: #3b1e2e;
  --fg-secondary: #6d4357;
  --fg-muted: #936b7d;
  --border-brass: rgba(206, 134, 150, 0.36);
  --border-strong: rgba(199, 148, 78, 0.5);
  --accent: #c84b68;
  --accent-hover: #d85d79;
  --accent-fg: #fff8fa;
  --brass: #b88635;
  --brass-glow: rgba(242, 198, 128, 0.3);
  --bubble-ai-bg: rgba(255, 250, 252, 0.88);
  --bubble-user-bg: linear-gradient(135deg, rgba(255, 226, 236, 0.92) 0%, rgba(255, 241, 228, 0.9) 100%);
  --bubble-ai-shadow: 0 12px 28px -14px rgba(138, 74, 102, 0.24), inset 0 1.5px 0 rgba(255, 255, 255, 0.92);
  --bubble-user-shadow: 0 12px 26px -14px rgba(200, 75, 104, 0.28), inset 0 1.5px 0 rgba(255, 255, 255, 0.9);
}

/* 顶部固定导航栏：拐杖糖水彩花环 + 草莓奶油条纹底边 */
#nocturne_app_header {
  position: sticky;
  background-color: #fff6f8 !important;
  background-image:
    linear-gradient(90deg, rgba(255, 248, 250, 0.72) 0%, rgba(255, 249, 251, 0.54) 48%, rgba(242, 248, 255, 0.64) 100%),
    url("${xmasCandyCaneStripBottom}") !important;
  background-size: cover, auto 108% !important;
  background-position: center, center bottom !important;
  background-repeat: no-repeat, repeat-x !important;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: none !important;
  box-shadow: 0 10px 26px -14px rgba(164, 62, 90, 0.3), inset 0 -1px 0 rgba(255, 255, 255, 0.85);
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
    #d64f70 0px,
    #d64f70 9px,
    #fff9f5 9px,
    #fff9f5 18px,
    #f6b8c8 18px,
    #f6b8c8 24px,
    #fff9f5 24px,
    #fff9f5 30px
  );
  opacity: 0.92;
  box-shadow: 0 1px 6px rgba(188, 66, 98, 0.25);
  pointer-events: none;
}

#nocturne_app_header::before {
  content: "";
  position: absolute;
  right: clamp(86px, 14vw, 180px);
  bottom: -11px;
  width: 34px;
  height: 38px;
  background-image: url("${xmasCandyCaneCharm}");
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  filter: drop-shadow(0 4px 6px rgba(138, 48, 72, 0.28));
  pointer-events: none;
  z-index: 5;
}

#nocturne_app_header button {
  color: #46192c !important;
  text-shadow: 0 1px 6px rgba(255, 255, 255, 0.92);
}

/* 蜡烛应用图标：保留经典蜡烛，底图无缝融合全局玫瑰绯金配色 */
#nocturne_sidebar_trigger {
  background: linear-gradient(145deg, rgba(255, 246, 249, 0.95) 0%, rgba(255, 232, 238, 0.9) 100%) !important;
  border: 1.5px solid rgba(214, 152, 166, 0.6) !important;
  border-radius: 13px !important;
  box-shadow:
    0 6px 16px -6px rgba(176, 68, 96, 0.34),
    0 0 0 2px rgba(248, 216, 172, 0.48),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.92) !important;
}

#nocturne_sidebar_trigger:hover {
  transform: translateY(-1px) scale(1.05) !important;
  box-shadow:
    0 10px 20px -6px rgba(196, 68, 100, 0.4),
    0 0 0 3px rgba(246, 208, 152, 0.56),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-brand-emblem {
  background: linear-gradient(145deg, #d85a79 0%, #a93253 58%, #8f2848 100%) !important;
  border: 1.5px solid rgba(248, 214, 158, 0.8) !important;
  box-shadow:
    inset 0 1px 2px rgba(255, 242, 224, 0.35),
    0 3px 8px -3px rgba(148, 42, 70, 0.48) !important;
}

.nocturne-brand-emblem-img {
  mix-blend-mode: screen !important;
  filter: sepia(0.18) saturate(1.18) brightness(1.12);
}

/* 顶部右侧页面标签：糖霜小徽章 */
#nocturne_route_badge {
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(255, 248, 251, 0.88);
  border: 1px solid rgba(218, 164, 176, 0.46);
  color: #9e3d5b !important;
  box-shadow: 0 4px 12px -6px rgba(132, 68, 94, 0.2), inset 0 1px 0 #ffffff;
}

/* 折叠侧边栏：明亮通透的霜粉水彩画 + 清晰深莓文字（绝不暗沉模糊） */
#nocturne_sidebar {
  background-color: #fff6f9 !important;
  background-image:
    linear-gradient(180deg, rgba(255, 248, 251, 0.68) 0%, rgba(255, 243, 247, 0.52) 48%, rgba(240, 247, 255, 0.68) 100%),
    url("${xmasSidebarBg}") !important;
  background-size: cover, 178% auto !important;
  background-position: center, center !important;
  background-repeat: no-repeat !important;
  border-right: 2px solid rgba(238, 198, 148, 0.78) !important;
  box-shadow: 16px 0 42px -16px rgba(112, 48, 72, 0.34), inset -1.5px 0 0 rgba(255, 255, 255, 0.78) !important;
  color: #3c1828 !important;
}

#nocturne_sidebar_header,
#nocturne_sidebar_footer {
  border-color: rgba(218, 152, 168, 0.44) !important;
  background: rgba(255, 248, 251, 0.56);
  backdrop-filter: blur(8px);
}

#nocturne_sidebar_header span {
  color: #461a2d !important;
  text-shadow: 0 1px 4px rgba(255, 255, 255, 0.9);
}

#nocturne_sidebar .nocturne-sidebar-item {
  background: rgba(255, 255, 255, 0.66) !important;
  border-color: rgba(226, 176, 186, 0.48) !important;
  border-radius: 15px !important;
  color: #3c1828 !important;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px -8px rgba(128, 56, 82, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

#nocturne_sidebar .nocturne-sidebar-item:hover {
  background: rgba(255, 252, 253, 0.88) !important;
  border-color: rgba(212, 128, 148, 0.65) !important;
  box-shadow: 0 8px 18px -8px rgba(164, 62, 92, 0.26);
}

#nocturne_sidebar .nocturne-sidebar-item-active {
  background: linear-gradient(135deg, rgba(255, 232, 240, 0.96), rgba(255, 242, 224, 0.94)) !important;
  border-color: rgba(212, 122, 142, 0.82) !important;
  color: #8f2242 !important;
  box-shadow: 0 8px 20px -10px rgba(176, 56, 88, 0.38), inset 0 1.5px 0 #ffffff !important;
}

#nocturne_sidebar p,
#nocturne_sidebar span,
#nocturne_sidebar button {
  text-shadow: 0 1px 3px rgba(255, 255, 255, 0.78);
}

#nocturne_sidebar p {
  color: #3c1828 !important;
}

#nocturne_sidebar .nocturne-sidebar-item p:last-child,
#nocturne_sidebar .text-\\[11px\\] {
  color: #6b364d !important;
}

#nocturne_sidebar .nocturne-sidebar-item-active p:first-child,
#nocturne_sidebar .nocturne-sidebar-item-active span {
  color: #9e2748 !important;
  text-shadow: none;
}

#nocturne_sidebar #nocturne_sidebar_nav > div button {
  background: rgba(255, 255, 255, 0.56);
  border-color: rgba(226, 176, 188, 0.38);
}

#nocturne_sidebar #nocturne_sidebar_nav > div button:hover {
  background: rgba(255, 255, 255, 0.86);
  border-color: rgba(214, 134, 152, 0.62);
}

/* 连排切换与成组操作按钮（页签、导入/新建、复制/导出等）→ 拉手的姜饼人饼干按钮 */
.nocturne-tab-group {
  background: linear-gradient(180deg, rgba(255, 248, 250, 0.9) 0%, rgba(255, 238, 244, 0.84) 100%) !important;
  border: 1.5px dashed rgba(218, 158, 132, 0.58) !important;
  border-radius: 22px !important;
  padding: 8px 10px !important;
  column-gap: 10px !important;
  row-gap: 12px !important;
  overflow: visible !important;
  box-shadow:
    0 10px 24px -14px rgba(154, 78, 72, 0.28),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94) !important;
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

/* 当前选中的姜饼人：草莓糖霜绯红款，发光金边 */
.nocturne-tab-btn-active {
  background: linear-gradient(160deg, #ec7a98 0%, #cf476a 60%, #b93658 100%) !important;
  border-color: #fff6ec !important;
  color: #fffaf8 !important;
  text-shadow: 0 1px 2px rgba(108, 22, 46, 0.35);
  box-shadow:
    0 8px 18px -6px rgba(196, 64, 98, 0.56),
    0 0 0 2px rgba(246, 206, 138, 0.78),
    inset 0 2px 0 rgba(255, 240, 244, 0.55) !important;
  transform: translateY(-1px);
  z-index: 3;
}

.nocturne-tab-btn-active::before {
  background: linear-gradient(90deg, #ffe6a8, #fff8e6, #ffe6a8);
}

.nocturne-tab-btn-active span,
.nocturne-tab-btn-active svg {
  color: #fffaf8 !important;
}

/* 全站卡片与面板：霜雪琉璃与淡金描边 */
.nocturne-card,
.nocturne-panel {
  background: rgba(255, 250, 252, 0.86) !important;
  border: 1px solid rgba(220, 162, 176, 0.44) !important;
  border-radius: 20px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 16px 34px -20px rgba(132, 68, 94, 0.26),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.9);
}

/* 全站功能卡片（设置总览、世界书册卡、正则组、预设组、美化包卡）：真正透明底啃中苹果贴纸 + 柔和侧咬口弧影 */
.nocturne-feature-card {
  position: relative;
  overflow: hidden;
  border-radius: 22px !important;
  background:
    radial-gradient(circle 16px at -4px 52%, rgba(240, 188, 204, 0.34) 0%, rgba(240, 188, 204, 0.1) 60%, transparent 72%),
    radial-gradient(circle 16px at calc(100% + 4px) 52%, rgba(240, 188, 204, 0.34) 0%, rgba(240, 188, 204, 0.1) 60%, transparent 72%),
    linear-gradient(155deg, rgba(255, 252, 253, 0.94) 0%, rgba(255, 242, 246, 0.86) 58%, rgba(242, 247, 255, 0.86) 100%) !important;
  border: 1.5px solid rgba(226, 164, 178, 0.48) !important;
  box-shadow:
    0 14px 28px -18px rgba(146, 70, 96, 0.28),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease, border-color 0.24s ease !important;
}

.nocturne-feature-card > * {
  position: relative;
  z-index: 1;
}

.nocturne-feature-card::after {
  content: "";
  position: absolute;
  right: 12px;
  top: 44%;
  width: 68px;
  height: 74px;
  z-index: 0;
  transform: translateY(-50%) rotate(7deg);
  background-image: url("${xmasBittenApple}");
  background-size: contain;
  background-position: center;
  background-repeat: no-repeat;
  filter: drop-shadow(0 6px 10px rgba(164, 66, 92, 0.16));
  opacity: 0.34;
  pointer-events: none;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease;
}

.nocturne-feature-card:hover {
  transform: translateY(-3px) !important;
  border-color: rgba(212, 118, 142, 0.72) !important;
  box-shadow:
    0 20px 38px -16px rgba(196, 78, 108, 0.26),
    0 0 0 2px rgba(248, 214, 162, 0.42),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-feature-card:hover::after {
  opacity: 0.88;
  transform: translateY(-54%) rotate(-5deg) scale(1.08);
}

.nocturne-feature-card-icon {
  background: linear-gradient(145deg, #fffafd 0%, #ffeef3 100%) !important;
  border: 1.5px solid rgba(214, 166, 98, 0.56) !important;
  border-radius: 14px !important;
  color: #c24262 !important;
  box-shadow:
    0 6px 14px -8px rgba(164, 72, 98, 0.35),
    inset 0 1px 0 #ffffff;
}

/* 细节按钮精雕：主次按钮、糖霜瓷釉质感与按压回弹 */
.nocturne-btn,
.nocturne-btn-primary {
  border-radius: 999px !important;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, filter 0.18s ease !important;
}

.nocturne-btn {
  background: linear-gradient(180deg, rgba(255, 253, 254, 0.94) 0%, rgba(255, 241, 246, 0.88) 100%) !important;
  border: 1px solid rgba(214, 164, 146, 0.54) !important;
  color: #5a2a3f !important;
  box-shadow:
    0 5px 14px -8px rgba(128, 62, 86, 0.28),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

.nocturne-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(208, 128, 142, 0.72) !important;
  box-shadow:
    0 8px 18px -8px rgba(168, 72, 98, 0.32),
    0 0 0 2px rgba(248, 218, 174, 0.36),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-btn:active,
.nocturne-btn-primary:active {
  transform: translateY(0px) scale(0.96) !important;
}

.nocturne-btn-primary {
  background: linear-gradient(135deg, #de5f7e 0%, #c43f60 55%, #b23352 100%) !important;
  color: #fff9fb !important;
  border: 1px solid rgba(255, 228, 200, 0.68) !important;
  box-shadow:
    0 9px 22px -8px rgba(196, 68, 100, 0.58),
    0 0 0 1px rgba(255, 255, 255, 0.25) inset,
    inset 0 1.5px 0 rgba(255, 255, 255, 0.52) !important;
}

.nocturne-btn-primary:hover {
  transform: translateY(-1.5px);
  filter: brightness(1.04);
  box-shadow:
    0 14px 28px -8px rgba(196, 68, 100, 0.66),
    0 0 16px rgba(244, 202, 134, 0.45),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.62) !important;
}

/* 迷你切换开关：姜饼人焦糖粉糖霜拨动钮 */
input[type="checkbox"] {
  -webkit-appearance: none;
  appearance: none;
  width: 34px;
  height: 18px;
  border-radius: 999px;
  border: 1.5px solid rgba(212, 158, 136, 0.65);
  background: linear-gradient(180deg, #fae8ee 0%, #f4dce4 100%);
  position: relative;
  vertical-align: middle;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
  box-shadow: inset 0 1px 3px rgba(132, 68, 94, 0.16);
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
  background: linear-gradient(135deg, #de5f7e 0%, #c43f60 100%);
  border-color: rgba(246, 206, 146, 0.85);
  box-shadow: 0 4px 10px -4px rgba(196, 68, 100, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.32);
}

input[type="checkbox"]:checked::before {
  transform: translateX(15px);
  background: radial-gradient(circle at 35% 30%, #fffdf8 0%, #ffe6c4 72%, #eab668 100%);
  border-color: #ffffff;
}

[role="switch"] {
  border: 1px solid rgba(226, 174, 152, 0.58) !important;
  box-shadow: inset 0 1px 3px rgba(132, 68, 94, 0.16), 0 4px 10px -6px rgba(164, 72, 98, 0.25) !important;
}

[role="switch"][aria-checked="true"] {
  background: linear-gradient(135deg, #de5f7e 0%, #c43f60 100%) !important;
  border-color: rgba(248, 212, 156, 0.85) !important;
}

/* 聊天气泡与输入栏细节按钮 */
#nocturne_chat_header {
  background: linear-gradient(90deg, rgba(255, 248, 251, 0.88) 0%, rgba(238, 245, 255, 0.88) 100%) !important;
  border-bottom: 1px solid rgba(214, 156, 172, 0.38) !important;
  backdrop-filter: blur(14px);
}

#nocturne_chat_header button {
  border-radius: 999px;
  transition: transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

#nocturne_chat_header button:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px -8px rgba(188, 72, 102, 0.36);
}

/* 聊天室背景叠加轻盈飘雪粒子（纯 CSS，不影响点击） */
#nocturne_background_image {
  filter: saturate(1.06) brightness(1.02);
}

#nocturne_background_overlay::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    radial-gradient(2px 2px at 12% 18%, rgba(255, 255, 255, 0.88) 50%, transparent 55%),
    radial-gradient(2.5px 2.5px at 34% 42%, rgba(255, 255, 255, 0.74) 50%, transparent 55%),
    radial-gradient(1.8px 1.8px at 62% 24%, rgba(255, 250, 232, 0.84) 50%, transparent 55%),
    radial-gradient(2.2px 2.2px at 78% 64%, rgba(255, 255, 255, 0.8) 50%, transparent 55%),
    radial-gradient(2px 2px at 22% 76%, rgba(255, 255, 255, 0.72) 50%, transparent 55%),
    radial-gradient(1.5px 1.5px at 88% 36%, rgba(255, 250, 236, 0.82) 50%, transparent 55%);
  background-size: 320px 320px;
  animation: xmasSnowDrift 18s linear infinite;
}

@keyframes xmasSnowDrift {
  0% { background-position: 0 0; }
  100% { background-position: 60px 320px; }
}

/* AI 与 User 对话气泡：霜粉甜暖立体玻璃 */
.nocturne-bubble-ai {
  background: rgba(255, 250, 252, 0.88) !important;
  border: 1px solid rgba(224, 174, 186, 0.58) !important;
  border-radius: 20px !important;
  border-top-left-radius: 7px !important;
  color: #3b1e2e !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 26px -14px rgba(138, 74, 102, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94) !important;
}

.nocturne-bubble-user {
  background: linear-gradient(135deg, rgba(255, 224, 234, 0.92) 0%, rgba(255, 240, 226, 0.9) 100%) !important;
  border: 1px solid rgba(218, 134, 152, 0.56) !important;
  border-radius: 20px !important;
  border-bottom-right-radius: 7px !important;
  color: #461c2e !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 24px -14px rgba(196, 78, 104, 0.26),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.9) !important;
}

/* 底部输入框外区：柔和霜粉微光 */
#nocturne_input_container {
  background: linear-gradient(180deg, rgba(255, 246, 250, 0.72) 0%, rgba(255, 242, 246, 0.88) 100%) !important;
  border-top: 1px solid rgba(226, 168, 182, 0.46) !important;
  padding-top: 14px !important;
}

/* 底部输入框：立体头像框结构，将透明榭寄生与双金铃铛优雅框在双角 */
#nocturne_input_box {
  position: relative;
  overflow: visible !important;
  margin-top: 8px;
  padding-left: 14px !important;
  padding-right: 14px !important;
  background: linear-gradient(180deg, rgba(255, 253, 254, 0.96) 0%, rgba(255, 247, 250, 0.94) 100%) !important;
  border: 2px solid rgba(214, 162, 102, 0.68) !important;
  border-radius: 26px !important;
  backdrop-filter: blur(18px);
  box-shadow:
    0 18px 34px -16px rgba(136, 70, 96, 0.32),
    0 0 0 3px rgba(255, 224, 232, 0.62),
    0 0 0 4.5px rgba(224, 168, 146, 0.34),
    inset 0 2px 0 #ffffff,
    inset 0 -3px 10px -6px rgba(196, 128, 144, 0.24) !important;
}

#nocturne_input_box::before,
#nocturne_input_box::after {
  content: "";
  position: absolute;
  top: -20px;
  width: 56px;
  height: 56px;
  background-image: url("${xmasMistletoeBellCorner}");
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  pointer-events: none;
  z-index: 4;
  filter: drop-shadow(0 5px 8px rgba(108, 60, 52, 0.24));
  transition: transform 0.3s ease;
}

#nocturne_input_box::before {
  left: -10px;
  transform: rotate(-3deg);
}

#nocturne_input_box::after {
  right: -10px;
  transform: scaleX(-1) rotate(-3deg);
}

@media (min-width: 640px) {
  #nocturne_input_box::before,
  #nocturne_input_box::after {
    top: -24px;
    width: 68px;
    height: 68px;
  }
  #nocturne_input_box::before {
    left: -18px;
  }
  #nocturne_input_box::after {
    right: -18px;
  }
}

#nocturne_input_box:focus-within {
  border-color: #d45372 !important;
  box-shadow:
    0 20px 38px -14px rgba(200, 75, 104, 0.38),
    0 0 0 3px rgba(248, 212, 164, 0.62),
    0 0 22px -4px rgba(244, 200, 132, 0.54),
    inset 0 2px 0 #ffffff !important;
}

#nocturne_input_box:focus-within::before {
  transform: rotate(-6deg) scale(1.04);
}

#nocturne_input_box:focus-within::after {
  transform: scaleX(-1) rotate(-6deg) scale(1.04);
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
  background: linear-gradient(135deg, rgba(255, 240, 224, 0.74) 0%, rgba(255, 248, 252, 0.88) 100%) !important;
  border-left: 3px solid #d45372 !important;
  color: #5b3145 !important;
}

.nocturne-avatar-3d,
.nocturne-chat-avatar,
.nocturne-message-avatar {
  border: 1.5px solid #d4a459 !important;
  box-shadow:
    0 8px 18px -6px rgba(128, 56, 82, 0.38),
    0 0 0 2.5px rgba(246, 214, 156, 0.44),
    inset 0 1px 0 rgba(255, 255, 255, 0.68) !important;
}

/* 柔粉糖霜滚动条 */
::-webkit-scrollbar {
  width: 7px;
  height: 7px;
}

::-webkit-scrollbar-track {
  background: rgba(255, 244, 248, 0.45);
}

::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, rgba(226, 148, 168, 0.62), rgba(212, 168, 118, 0.6));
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
    summary: '啃中苹果功能卡、连体姜饼人切换图标、铃铛雪花与发光圣诞树 · 同步美化全站与小手机',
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
      title: '星雪小手机',
      bgStyle: 'custom',
      wallpaperUrl: xmasChatBg,
      accentColor: '#c84b68',
      blurPx: 4,
    },
  };
}
