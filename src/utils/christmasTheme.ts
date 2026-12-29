import xmasAppleCardBg from '../assets/images/xmas_apple_card_bg_1798206977237.jpg';
import xmasBittenApple from '../assets/images/xmas_bitten_apple_cutout.png';
import xmasCandyCaneCharm from '../assets/images/xmas_candy_cane_charm_cutout.png';
import xmasCandyCaneStripBottom from '../assets/images/xmas_candy_cane_strip_bottom.png';
import xmasCharmIcon from '../assets/images/xmas_charm_icon_1798205547920.jpg';
import xmasChatBg from '../assets/images/xmas_chat_bg_1798205546905.jpg';
import xmasGingerbreadGarland from '../assets/images/xmas_gingerbread_garland_cutout.png';
import xmasGingerbreadPair from '../assets/images/xmas_gingerbread_pair_cutout.png';
import xmasMistletoeBellCorner from '../assets/images/xmas_mistletoe_bell_corner_cutout.png';
import xmasPeelingApple from '../assets/images/xmas_peeling_apple_cutout.png';
import xmasSidebarBg from '../assets/images/xmas_sidebar_bg_1798205548027.jpg';
import type { GlobalCssScheme, GlobalStyleConfig } from '../types/nocturne';

export const CHRISTMAS_SCHEME_ID = 'gcss-christmas-snow-cute';
export const CHRISTMAS_SCHEME_NAME = '圣诞星雪 · 绯红粉雪';
export const CHRISTMAS_CSS_MARKER = 'xmas-v13-peeling-apple-float';

export const CHRISTMAS_ASSETS = {
  chatBg: xmasChatBg,
  sidebarBg: xmasSidebarBg,
  charmIcon: xmasCharmIcon,
  bittenApple: xmasBittenApple,
  peelingApple: xmasPeelingApple,
  appleCardBg: xmasAppleCardBg,
  gingerbreadPair: xmasGingerbreadPair,
  gingerbreadGarland: xmasGingerbreadGarland,
  candyCaneStrip: xmasCandyCaneStripBottom,
  candyCaneCharm: xmasCandyCaneCharm,
  mistletoeBellCorner: xmasMistletoeBellCorner,
};

/**
 * 构建作用于全站与聊天室的「圣诞星雪 · 绯红粉雪」全局美化 CSS
 * 暖粉红/莓果红 + 香槟金配色，还原原画水彩贴纸质感，手机与桌面等比自适应
 * （自动限定在 #nocturne_app_shell 内，完全不会影响开屏签名动画）
 */
export function buildChristmasGlobalCss(): string {
  return `/* ${CHRISTMAS_CSS_MARKER} | 圣诞星雪 · 绯红粉雪（粉红莓果 · 香槟金 · 拐杖糖顶栏 · 啃中平安果 · 榭寄生金铃输入框） */
:root {
  --bg-canvas: #fff3f6;
  --bg-surface: rgba(255, 247, 250, 0.9);
  --bg-elevated: rgba(255, 252, 253, 0.95);
  --bg-input: rgba(255, 252, 253, 0.96);
  --fg-primary: #4b1d2b;
  --fg-secondary: #7e394b;
  --fg-muted: #a66273;
  --border-brass: rgba(214, 128, 150, 0.4);
  --border-strong: rgba(206, 156, 86, 0.56);
  --accent: #c84262;
  --accent-hover: #dc5878;
  --accent-fg: #fff9fb;
  --brass: #b88a3c;
  --brass-glow: rgba(250, 206, 218, 0.46);
  --bubble-ai-bg: rgba(255, 250, 252, 0.92);
  --bubble-user-bg: linear-gradient(135deg, rgba(255, 224, 234, 0.94) 0%, rgba(255, 240, 236, 0.92) 100%);
  --bubble-ai-shadow: 0 12px 28px -14px rgba(164, 58, 86, 0.2), inset 0 1.5px 0 rgba(255, 255, 255, 0.95);
  --bubble-user-shadow: 0 12px 26px -14px rgba(200, 66, 98, 0.24), inset 0 1.5px 0 rgba(255, 255, 255, 0.94);
}

/* 顶部固定导航栏：原色红粉拐杖糖水彩长卷 + 糖果红白条纹底边 */
#nocturne_app_header {
  position: relative;
  background-color: #f8dfe6 !important;
  background-image:
    linear-gradient(90deg, rgba(255, 243, 246, 0.78) 0%, rgba(255, 238, 243, 0.62) 48%, rgba(255, 242, 245, 0.74) 100%),
    url("${xmasCandyCaneStripBottom}") !important;
  background-size: cover, auto 108% !important;
  background-position: center, center bottom !important;
  background-repeat: no-repeat, repeat-x !important;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: none !important;
  box-shadow: 0 10px 26px -14px rgba(168, 56, 86, 0.26), inset 0 -1px 0 rgba(255, 255, 255, 0.9);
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
    #d04a6a 0px,
    #d04a6a 9px,
    #fffaf9 9px,
    #fffaf9 18px,
    #f5a8bc 18px,
    #f5a8bc 24px,
    #fffaf9 24px,
    #fffaf9 30px
  );
  opacity: 0.92;
  box-shadow: 0 1px 6px rgba(196, 66, 98, 0.25);
  pointer-events: none;
}

#nocturne_app_header::before {
  content: "";
  position: absolute;
  right: 74px;
  bottom: -10px;
  width: 28px;
  height: 28px;
  background: url("${xmasCandyCaneCharm}") center / contain no-repeat;
  filter: drop-shadow(0 3px 6px rgba(152, 48, 76, 0.3));
  pointer-events: none;
  z-index: 5;
}

@media (min-width: 640px) {
  #nocturne_app_header::before {
    right: clamp(96px, 14vw, 180px);
    bottom: -14px;
    width: 38px;
    height: 38px;
  }
}

#nocturne_app_header button {
  color: #4f1a29 !important;
  text-shadow: 0 1px 6px rgba(255, 255, 255, 0.94);
}

/* 蜡烛应用图标：柔和樱粉奶油金框 */
#nocturne_sidebar_trigger {
  background: linear-gradient(145deg, rgba(255, 250, 252, 0.96) 0%, rgba(255, 228, 236, 0.92) 100%) !important;
  border: 1.5px solid rgba(214, 122, 146, 0.65) !important;
  border-radius: 13px !important;
  box-shadow:
    0 6px 16px -6px rgba(168, 56, 86, 0.28),
    0 0 0 2px rgba(244, 218, 174, 0.52),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

#nocturne_sidebar_trigger:hover {
  transform: translateY(-1px) scale(1.05) !important;
  box-shadow:
    0 10px 20px -6px rgba(196, 66, 98, 0.36),
    0 0 0 3px rgba(250, 206, 218, 0.68),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-brand-emblem {
  background: linear-gradient(145deg, #de6582 0%, #c03d5d 58%, #962946 100%) !important;
  border: 1.5px solid rgba(248, 224, 178, 0.88) !important;
  box-shadow:
    inset 0 1px 2px rgba(255, 245, 248, 0.42),
    0 3px 8px -3px rgba(138, 36, 62, 0.45) !important;
}

.nocturne-brand-emblem-img {
  mix-blend-mode: screen !important;
  filter: saturate(0.9) brightness(1.12);
}

/* 顶部右侧页面标签：草莓奶油糖霜小徽章 */
#nocturne_route_badge {
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(255, 248, 250, 0.92);
  border: 1px solid rgba(214, 128, 150, 0.5);
  color: #a82e4e !important;
  box-shadow: 0 4px 12px -6px rgba(164, 58, 86, 0.2), inset 0 1px 0 #ffffff;
}

/* 折叠侧边栏：还原明亮暖红粉水彩画幕 + 清晰深莓红文字 */
#nocturne_sidebar {
  background-color: #fdecef !important;
  background-image:
    linear-gradient(180deg, rgba(255, 246, 248, 0.74) 0%, rgba(255, 232, 238, 0.62) 48%, rgba(255, 242, 236, 0.72) 100%),
    url("${xmasSidebarBg}") !important;
  background-size: cover, cover !important;
  background-position: center, center !important;
  background-repeat: no-repeat !important;
  border-right: 2px solid rgba(226, 154, 174, 0.76) !important;
  box-shadow: 16px 0 42px -16px rgba(148, 48, 76, 0.26), inset -1.5px 0 0 rgba(255, 255, 255, 0.86) !important;
  color: #4b1d2b !important;
}

#nocturne_sidebar_header,
#nocturne_sidebar_footer {
  border-color: rgba(218, 140, 162, 0.42) !important;
  background: rgba(255, 246, 249, 0.64);
  backdrop-filter: blur(8px);
}

#nocturne_sidebar_header span {
  color: #4b1d2b !important;
  text-shadow: 0 1px 4px rgba(255, 255, 255, 0.92);
}

#nocturne_sidebar .nocturne-sidebar-item {
  background: rgba(255, 253, 254, 0.72) !important;
  border-color: rgba(226, 158, 176, 0.5) !important;
  border-radius: 15px !important;
  color: #4b1d2b !important;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px -8px rgba(164, 58, 86, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.94);
}

#nocturne_sidebar .nocturne-sidebar-item:hover {
  background: rgba(255, 254, 255, 0.92) !important;
  border-color: rgba(200, 66, 98, 0.65) !important;
  box-shadow: 0 8px 18px -8px rgba(188, 62, 92, 0.26);
}

#nocturne_sidebar .nocturne-sidebar-item-active {
  background: linear-gradient(135deg, rgba(255, 224, 234, 0.96), rgba(255, 240, 232, 0.94)) !important;
  border-color: rgba(200, 66, 98, 0.8) !important;
  color: #9e2646 !important;
  box-shadow: 0 8px 20px -10px rgba(188, 62, 92, 0.34), inset 0 1.5px 0 #ffffff !important;
}

#nocturne_sidebar p,
#nocturne_sidebar span,
#nocturne_sidebar button {
  text-shadow: 0 1px 3px rgba(255, 255, 255, 0.82);
}

#nocturne_sidebar p {
  color: #4b1d2b !important;
}

#nocturne_sidebar .nocturne-sidebar-item p:last-child,
#nocturne_sidebar .text-\\[11px\\] {
  color: #7e394b !important;
}

#nocturne_sidebar .nocturne-sidebar-item-active p:first-child,
#nocturne_sidebar .nocturne-sidebar-item-active span {
  color: #a12848 !important;
  text-shadow: none;
}

#nocturne_sidebar #nocturne_sidebar_nav > div button {
  background: rgba(255, 253, 254, 0.64);
  border-color: rgba(226, 158, 176, 0.44);
}

#nocturne_sidebar #nocturne_sidebar_nav > div button:hover {
  background: rgba(255, 255, 255, 0.92);
  border-color: rgba(200, 66, 98, 0.62);
}

/* 连排切换与成组操作按钮 → 焦糖姜饼人与绯红草莓糖霜款 */
.nocturne-tab-group {
  background: linear-gradient(180deg, rgba(255, 246, 249, 0.92) 0%, rgba(255, 232, 238, 0.86) 100%) !important;
  border: 1.5px dashed rgba(214, 128, 150, 0.58) !important;
  border-radius: 22px !important;
  padding: 8px 10px !important;
  column-gap: 10px !important;
  row-gap: 12px !important;
  overflow: visible !important;
  box-shadow:
    0 10px 24px -14px rgba(164, 58, 86, 0.22),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

.nocturne-tab-btn {
  position: relative;
  border-radius: 16px !important;
  background: linear-gradient(180deg, #f3c496 0%, #dc9662 100%) !important;
  border: 1.5px solid #fff7f2 !important;
  color: #5b2618 !important;
  font-weight: 500;
  padding: 8px 14px !important;
  overflow: visible !important;
  box-shadow:
    0 4px 10px -5px rgba(142, 64, 34, 0.4),
    0 0 0 1.5px rgba(202, 120, 74, 0.42),
    inset 0 2px 0 rgba(255, 248, 236, 0.62) !important;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, background 0.2s ease !important;
  z-index: 1;
}

.nocturne-tab-btn span,
.nocturne-tab-btn svg {
  color: #5b2618 !important;
}

.nocturne-tab-btn:disabled {
  opacity: 0.58 !important;
  cursor: not-allowed !important;
}

.nocturne-tab-btn:hover {
  transform: translateY(-2px) rotate(-1.5deg);
  box-shadow:
    0 8px 16px -6px rgba(168, 66, 48, 0.44),
    0 0 0 1.5px rgba(220, 126, 92, 0.54),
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
  box-shadow: 0 2px 5px rgba(136, 68, 36, 0.24);
  pointer-events: none;
  z-index: 2;
}

/* 顶部圆润糖霜小蝴蝶结 */
.nocturne-tab-btn::before {
  content: "";
  position: absolute;
  top: -3.5px;
  left: 50%;
  width: 16px;
  height: 5px;
  transform: translateX(-50%);
  border-radius: 999px;
  background: #fff9f5;
  box-shadow: 0 1px 3px rgba(164, 58, 86, 0.22);
  pointer-events: none;
}

/* 当前选中的姜饼人：绯红草莓糖霜款 + 香槟金边 */
.nocturne-tab-btn-active {
  background: linear-gradient(160deg, #e06282 0%, #c84262 60%, #a52e4c 100%) !important;
  border-color: #fff8fa !important;
  color: #fff9fb !important;
  text-shadow: 0 1px 2px rgba(96, 20, 42, 0.34);
  box-shadow:
    0 8px 18px -6px rgba(196, 62, 94, 0.52),
    0 0 0 2px rgba(246, 220, 168, 0.8),
    inset 0 2px 0 rgba(255, 240, 245, 0.56) !important;
  transform: translateY(-1px);
  z-index: 3;
}

.nocturne-tab-btn-active::before {
  background: linear-gradient(90deg, #ffecc2, #fffaf0, #ffecc2);
}

.nocturne-tab-btn-active span,
.nocturne-tab-btn-active svg {
  color: #fff9fb !important;
}

/* 全站卡片与面板：粉雪琉璃与淡金描边 */
.nocturne-card,
.nocturne-panel {
  background: rgba(255, 250, 252, 0.9) !important;
  border: 1px solid rgba(218, 138, 158, 0.44) !important;
  border-radius: 20px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 16px 34px -20px rgba(164, 58, 86, 0.22),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94);
}

/* 全站功能卡片：原色透明底「啃中平安果」贴纸（手机端与桌面端等比呈现，不再隐藏） */
.nocturne-feature-card {
  position: relative;
  overflow: hidden;
  border-radius: 22px !important;
  background:
    radial-gradient(circle 48px at calc(100% - 22px) 50%, rgba(255, 198, 212, 0.28) 0%, transparent 72%),
    linear-gradient(155deg, rgba(255, 252, 253, 0.95) 0%, rgba(255, 238, 243, 0.9) 58%, rgba(255, 246, 238, 0.88) 100%) !important;
  border: 1.5px solid rgba(220, 142, 162, 0.5) !important;
  box-shadow:
    0 14px 28px -18px rgba(164, 58, 86, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease, border-color 0.24s ease !important;
}

.nocturne-feature-card > * {
  position: relative;
  z-index: 1;
}

.nocturne-feature-card::after {
  content: "";
  position: absolute;
  right: 10px;
  top: 50%;
  width: 66px;
  height: 66px;
  z-index: 0;
  transform: translateY(-50%) rotate(6deg);
  background: url("${xmasBittenApple}") center / contain no-repeat;
  filter: drop-shadow(0 6px 12px rgba(168, 48, 76, 0.24));
  opacity: 0.58;
  pointer-events: none;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease;
}

.nocturne-feature-card:hover {
  transform: translateY(-3px) !important;
  border-color: rgba(200, 66, 98, 0.72) !important;
  box-shadow:
    0 20px 38px -16px rgba(188, 62, 92, 0.26),
    0 0 0 2px rgba(250, 206, 218, 0.58),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-feature-card:hover::after {
  opacity: 0.98;
  transform: translateY(-54%) rotate(-5deg) scale(1.08);
}

.nocturne-feature-card-icon {
  background: linear-gradient(145deg, #fffdfd 0%, #ffe6ed 100%) !important;
  border: 1.5px solid rgba(212, 160, 102, 0.56) !important;
  border-radius: 14px !important;
  color: #b83254 !important;
  box-shadow:
    0 6px 14px -8px rgba(164, 58, 86, 0.28),
    inset 0 1px 0 #ffffff;
}

/* 细节按钮精雕：草莓奶霜瓷釉质感与按压回弹 */
.nocturne-btn,
.nocturne-btn-primary {
  border-radius: 999px !important;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, filter 0.18s ease !important;
}

.nocturne-btn {
  background: linear-gradient(180deg, rgba(255, 253, 254, 0.96) 0%, rgba(255, 236, 242, 0.9) 100%) !important;
  border: 1px solid rgba(216, 134, 156, 0.54) !important;
  color: #6b2236 !important;
  box-shadow:
    0 5px 14px -8px rgba(164, 58, 86, 0.22),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
}

.nocturne-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(200, 66, 98, 0.72) !important;
  box-shadow:
    0 8px 18px -8px rgba(188, 62, 92, 0.3),
    0 0 0 2px rgba(250, 206, 218, 0.52),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-btn:active,
.nocturne-btn-primary:active {
  transform: translateY(0px) scale(0.96) !important;
}

.nocturne-btn-primary {
  background: linear-gradient(135deg, #de5c7c 0%, #c84262 55%, #a82e4e 100%) !important;
  color: #fff9fb !important;
  border: 1px solid rgba(248, 228, 192, 0.76) !important;
  box-shadow:
    0 9px 22px -8px rgba(196, 62, 94, 0.5),
    0 0 0 1px rgba(255, 255, 255, 0.24) inset,
    inset 0 1.5px 0 rgba(255, 255, 255, 0.5) !important;
}

.nocturne-btn-primary:hover {
  transform: translateY(-1.5px);
  filter: brightness(1.04);
  box-shadow:
    0 14px 28px -8px rgba(196, 62, 94, 0.58),
    0 0 16px rgba(250, 202, 214, 0.56),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.62) !important;
}

/* 迷你切换开关：焦糖姜饼与莓果粉霜拨动钮 */
input[type="checkbox"] {
  -webkit-appearance: none;
  appearance: none;
  width: 34px;
  height: 18px;
  border-radius: 999px;
  border: 1.5px solid rgba(216, 134, 156, 0.64);
  background: linear-gradient(180deg, #fce8ee 0%, #f6dce4 100%);
  position: relative;
  vertical-align: middle;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
  box-shadow: inset 0 1px 3px rgba(164, 58, 86, 0.16);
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
  box-shadow: 0 2px 5px rgba(112, 54, 30, 0.28);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.22s ease;
}

input[type="checkbox"]:checked {
  background: linear-gradient(135deg, #de5c7c 0%, #b83254 100%);
  border-color: rgba(246, 224, 174, 0.88);
  box-shadow: 0 4px 10px -4px rgba(196, 62, 94, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.34);
}

input[type="checkbox"]:checked::before {
  transform: translateX(15px);
  background: radial-gradient(circle at 35% 30%, #fffdf8 0%, #ffe6ee 72%, #f4b6c8 100%);
  border-color: #ffffff;
}

[role="switch"] {
  border: 1px solid rgba(218, 138, 158, 0.58) !important;
  box-shadow: inset 0 1px 3px rgba(164, 58, 86, 0.16), 0 4px 10px -6px rgba(196, 62, 94, 0.24) !important;
}

[role="switch"][aria-checked="true"] {
  background: linear-gradient(135deg, #de5c7c 0%, #b83254 100%) !important;
  border-color: rgba(246, 224, 174, 0.88) !important;
}

/* 聊天室顶部栏 */
#nocturne_chat_header {
  background: linear-gradient(90deg, rgba(255, 245, 248, 0.9) 0%, rgba(255, 238, 242, 0.88) 100%) !important;
  border-bottom: 1px solid rgba(218, 140, 162, 0.4) !important;
  backdrop-filter: blur(14px);
}

#nocturne_chat_header button {
  border-radius: 999px;
  transition: transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

#nocturne_chat_header button:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px -8px rgba(188, 62, 92, 0.34);
}

/* 聊天室背景与小手机壁纸：还原原画温柔粉雪红苹果与金铃 + 柔和飘雪 */
#nocturne_background_image {
  filter: saturate(1.06) brightness(1.02);
}

#nocturne_mini_phone > img[alt="手机壁纸"] {
  filter: saturate(1.04) brightness(1.02) blur(2px) !important;
  opacity: 0.4 !important;
}

#nocturne_background_overlay::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    rgba(255, 228, 236, 0.22) 0%,
    rgba(255, 238, 242, 0.12) 52%,
    rgba(255, 226, 232, 0.24) 100%
  );
}

#nocturne_background_overlay::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    radial-gradient(2px 2px at 12% 18%, rgba(255, 255, 255, 0.92) 50%, transparent 55%),
    radial-gradient(2.5px 2.5px at 34% 42%, rgba(255, 232, 238, 0.84) 50%, transparent 55%),
    radial-gradient(1.8px 1.8px at 62% 24%, rgba(255, 250, 236, 0.86) 50%, transparent 55%),
    radial-gradient(2.2px 2.2px at 78% 64%, rgba(255, 255, 255, 0.84) 50%, transparent 55%),
    radial-gradient(2px 2px at 22% 76%, rgba(255, 224, 234, 0.8) 50%, transparent 55%),
    radial-gradient(1.5px 1.5px at 88% 36%, rgba(255, 248, 232, 0.86) 50%, transparent 55%);
  background-size: 320px 320px;
  animation: xmasSnowDrift 18s linear infinite;
}

@keyframes xmasSnowDrift {
  0% { background-position: 0 0; }
  100% { background-position: 60px 320px; }
}

/* AI 与 User 对话气泡：粉雪奶霜玻璃 */
.nocturne-bubble-ai {
  background: rgba(255, 251, 252, 0.92) !important;
  border: 1px solid rgba(224, 152, 170, 0.54) !important;
  border-radius: 20px !important;
  border-top-left-radius: 7px !important;
  color: #4b1d2b !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 26px -14px rgba(164, 58, 86, 0.2),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

.nocturne-bubble-user {
  background: linear-gradient(135deg, rgba(255, 224, 234, 0.94) 0%, rgba(255, 240, 236, 0.92) 100%) !important;
  border: 1px solid rgba(214, 126, 150, 0.56) !important;
  border-radius: 20px !important;
  border-bottom-right-radius: 7px !important;
  color: #541c2c !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 24px -14px rgba(196, 62, 94, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94) !important;
}

/* 底部输入框外区：柔和草莓奶油微光 */
#nocturne_input_container {
  background: linear-gradient(180deg, rgba(255, 242, 246, 0.74) 0%, rgba(255, 236, 242, 0.9) 100%) !important;
  border-top: 1px solid rgba(220, 142, 162, 0.46) !important;
  padding-top: 18px !important;
}

/* 底部输入框：粉红莓果香槟金双层描边 + 原色榭寄生金铃与拐杖糖蝴蝶结角饰（全端自适应显示） */
#nocturne_input_box {
  position: relative;
  overflow: visible !important;
  margin-top: 10px;
  padding-left: 14px !important;
  padding-right: 14px !important;
  background:
    linear-gradient(180deg, rgba(255, 253, 254, 0.97) 0%, rgba(255, 242, 246, 0.95) 100%) padding-box,
    linear-gradient(135deg, rgba(232, 198, 138, 0.9) 0%, rgba(214, 96, 126, 0.86) 46%, rgba(250, 206, 218, 0.94) 72%, rgba(212, 168, 102, 0.9) 100%) border-box !important;
  border: 2px solid transparent !important;
  border-radius: 26px !important;
  backdrop-filter: blur(18px);
  box-shadow:
    0 18px 34px -16px rgba(164, 58, 86, 0.28),
    0 0 0 3px rgba(255, 224, 234, 0.64),
    0 0 0 4.5px rgba(232, 206, 162, 0.36),
    inset 0 2px 0 #ffffff,
    inset 0 -3px 10px -6px rgba(212, 104, 132, 0.2) !important;
}

/* 左侧：原色透明底粉结榭寄生金铃角饰 */
#nocturne_input_box::before {
  content: "";
  position: absolute;
  top: -22px;
  left: -12px;
  width: 58px;
  height: 58px;
  background: url("${xmasMistletoeBellCorner}") left top / contain no-repeat;
  filter: drop-shadow(0 5px 10px rgba(132, 46, 68, 0.28));
  pointer-events: none;
  z-index: 4;
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

/* 右侧：原色透明底红白拐杖糖粉结挂饰 */
#nocturne_input_box::after {
  content: "";
  position: absolute;
  top: -20px;
  right: -10px;
  width: 52px;
  height: 52px;
  background: url("${xmasCandyCaneCharm}") center / contain no-repeat;
  filter: drop-shadow(0 5px 10px rgba(152, 48, 76, 0.28));
  pointer-events: none;
  z-index: 4;
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

@media (max-width: 639px) {
  #nocturne_app_header::before {
    right: 68px;
    bottom: -8px;
    width: 24px;
    height: 24px;
  }
  .nocturne-tab-group {
    max-width: 100%;
    padding: 10px 8px 8px !important;
    gap: 8px !important;
    border-radius: 18px !important;
    border-style: solid !important;
    border-color: rgba(218, 138, 158, 0.56) !important;
    box-shadow:
      0 8px 20px -12px rgba(164, 58, 86, 0.22),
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
    background: linear-gradient(180deg, rgba(255, 253, 254, 0.96) 0%, rgba(255, 238, 243, 0.92) 100%) !important;
    border: 1.5px solid rgba(220, 142, 162, 0.58) !important;
    color: #6b2236 !important;
    box-shadow:
      0 4px 10px -6px rgba(164, 58, 86, 0.2),
      inset 0 1.5px 0 #ffffff !important;
  }
  .nocturne-tab-btn span,
  .nocturne-tab-btn svg {
    color: #6b2236 !important;
  }
  .nocturne-tab-btn-active {
    background: linear-gradient(145deg, #de5c7c 0%, #b83254 100%) !important;
    border-color: rgba(246, 224, 174, 0.9) !important;
    color: #fff9fb !important;
    box-shadow:
      0 8px 18px -8px rgba(196, 62, 94, 0.48),
      0 0 0 2px rgba(250, 206, 218, 0.65),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.48) !important;
    transform: none !important;
  }
  .nocturne-tab-btn-active span,
  .nocturne-tab-btn-active svg {
    color: #fff9fb !important;
  }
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
    border-top: 2.5px solid rgba(208, 78, 110, 0.72) !important;
    background: linear-gradient(160deg, rgba(255, 253, 254, 0.96) 0%, rgba(255, 240, 244, 0.92) 100%) !important;
    box-shadow:
      0 10px 22px -14px rgba(164, 58, 86, 0.22),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
  }
  .nocturne-feature-card::after {
    right: 8px;
    width: 46px;
    height: 46px;
    opacity: 0.46;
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
      0 12px 26px -12px rgba(164, 58, 86, 0.3),
      0 0 0 2.5px rgba(255, 224, 234, 0.64),
      0 0 0 4px rgba(232, 206, 162, 0.42),
      inset 0 2px 0 #ffffff !important;
  }
  #nocturne_input_box::before {
    top: -15px;
    left: -6px;
    width: 38px;
    height: 38px;
  }
  #nocturne_input_box::after {
    top: -14px;
    right: -5px;
    width: 34px;
    height: 34px;
  }
}

#nocturne_input_box:focus-within {
  border-color: #c84262 !important;
  box-shadow:
    0 20px 38px -14px rgba(196, 62, 94, 0.36),
    0 0 0 3px rgba(255, 214, 226, 0.72),
    0 0 22px -4px rgba(242, 168, 188, 0.56),
    inset 0 2px 0 #ffffff !important;
}

#nocturne_input_box:focus-within::before {
  transform: rotate(-4deg) scale(1.06);
}

#nocturne_input_box:focus-within::after {
  transform: rotate(5deg) scale(1.06);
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

/* 场景卡片与玫瑰金立体头像框 */
.nocturne-scene-card {
  background: linear-gradient(135deg, rgba(255, 232, 238, 0.78) 0%, rgba(255, 248, 250, 0.92) 100%) !important;
  border-left: 3px solid #c84262 !important;
  color: #642134 !important;
}

/* 玫瑰莓果香槟金双环头像框（手机与桌面全尺寸自适应） */
.nocturne-avatar-3d,
.nocturne-chat-avatar,
.nocturne-message-avatar {
  position: relative;
  border: 2px solid transparent !important;
  background:
    linear-gradient(#fff8fa, #fff8fa) padding-box,
    conic-gradient(from 35deg, #fff5d8 0deg, #ee94ac 95deg, #f6d8a2 185deg, #c84262 275deg, #fff5d8 360deg) border-box !important;
  box-shadow:
    0 0 0 1.5px rgba(246, 224, 182, 0.76),
    0 0 0 3px rgba(244, 178, 196, 0.34),
    0 6px 14px -5px rgba(164, 48, 76, 0.34) !important;
  color: #b83254 !important;
}

/* 粉雪草莓滚动条 */
::-webkit-scrollbar {
  width: 7px;
  height: 7px;
}

::-webkit-scrollbar-track {
  background: rgba(255, 238, 243, 0.5);
}

::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, rgba(224, 122, 148, 0.65), rgba(222, 182, 122, 0.58));
  border-radius: 999px;
}

/* 圣诞主题悬浮美化：旋转削皮红苹果（图床贴纸 + CSS 连续旋转动画） */
@keyframes xmasPeelingAppleSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes xmasAppleSparkle {
  0%, 100% {
    opacity: 0.25;
    transform: translate(-4px, 0) scale(0.7);
  }
  50% {
    opacity: 0.95;
    transform: translate(3px, -6px) scale(1.1);
  }
}

#nocturne_music_float .nocturne-float-orb {
  width: 66px;
  height: 66px;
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
  background: url("${xmasPeelingApple}") center / contain no-repeat;
  filter: drop-shadow(0 6px 12px rgba(174, 48, 78, 0.42)) drop-shadow(0 0 8px rgba(255, 224, 178, 0.45));
  animation: xmasPeelingAppleSpin 14s linear infinite;
  transform-origin: center center;
}

#nocturne_music_float.nocturne-music-playing .nocturne-float-art {
  animation-duration: 7.5s;
}

#nocturne_music_float .nocturne-float-notes::before {
  content: "✦";
  position: absolute;
  top: -2px;
  right: 0;
  font-size: 11px;
  color: #ffe2a4;
  text-shadow: 0 0 8px rgba(226, 86, 118, 0.72);
  animation: xmasAppleSparkle 2.4s ease-in-out infinite;
}

#nocturne_music_float .nocturne-music-card {
  background: linear-gradient(145deg, rgba(255, 248, 251, 0.94) 0%, rgba(255, 228, 236, 0.92) 100%) !important;
  border-color: rgba(214, 114, 140, 0.56) !important;
  color: #4f1a29 !important;
  box-shadow: 0 14px 32px -14px rgba(174, 48, 78, 0.34), inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

#nocturne_music_float .nocturne-music-card .nocturne-music-disc img {
  opacity: 0 !important;
}

#nocturne_music_float .nocturne-music-card .nocturne-music-disc {
  background: url("${xmasPeelingApple}") center / contain no-repeat !important;
  filter: drop-shadow(0 3px 6px rgba(174, 48, 78, 0.28));
  animation: xmasPeelingAppleSpin 12s linear infinite;
}

#nocturne_music_float .nocturne-music-play-btn {
  background-color: #c84262 !important;
  color: #fff9fb !important;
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
    summary: '绯红粉雪配色、旋转削皮平安果悬浮、啃中平安果功能卡、拉手姜饼人页签、粉红拐杖糖顶栏与榭寄生金铃输入框 · 同步美化全站与小手机',
    previewImageUrl: xmasBittenApple,
    bgImageUrl: xmasChatBg,
    overlayOpacity: 0.14,
    themeMode: 'light',
    updatedAt: new Date().toISOString(),
  };
  const nextSchemes = existingSchemes.some((s) => s.id === CHRISTMAS_SCHEME_ID)
    ? existingSchemes.map((s) => (s.id === CHRISTMAS_SCHEME_ID ? scheme : s))
    : [scheme, ...existingSchemes];

  return {
    theme: 'light',
    bgImageUrl: xmasChatBg,
    overlayOpacity: 0.14,
    chatBgBlur: 0,
    chatBgBrightness: 102,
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
      title: '绯红星雪小手机',
      bgStyle: 'custom',
      wallpaperUrl: xmasChatBg,
      accentColor: '#c84262',
      blurPx: 4,
    },
  };
}
