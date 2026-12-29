import oceanBubble from '../assets/images/ocean_bubble_cutout.png';
import oceanChatBg from '../assets/images/ocean_chat_bg_1798289943961.jpg';
import oceanConchMusic from '../assets/images/ocean_conch_music_cutout.png';
import oceanCoralLeft from '../assets/images/ocean_coral_left_cutout.png';
import oceanMermaid from '../assets/images/ocean_mermaid_cutout.png';
import oceanShellRight from '../assets/images/ocean_shell_right_cutout.png';
import oceanWaveNavBar from '../assets/images/ocean_wave_nav_bar.jpg';
import type { GlobalCssScheme, GlobalStyleConfig } from '../types/nocturne';

export const OCEAN_SCHEME_ID = 'gcss-ocean-mermaid-cute';
export const OCEAN_SCHEME_NAME = '碧海汐梦 · 幻光人鱼';
export const OCEAN_CSS_MARKER = 'ocean-v6-musical-conch-float';

export const OCEAN_ASSETS = {
  chatBg: oceanChatBg,
  waveNavBar: oceanWaveNavBar,
  bubble: oceanBubble,
  mermaid: oceanMermaid,
  conchMusic: oceanConchMusic,
  coralLeft: oceanCoralLeft,
  shellRight: oceanShellRight,
};

/**
 * 构建作用于全站与聊天室的「碧海汐梦 · 幻光人鱼」全局美化 CSS
 * （自动限定在 #nocturne_app_shell 内，完全不会影响开屏签名动画）
 */
export function buildOceanGlobalCss(): string {
  return `/* ${OCEAN_CSS_MARKER} | 碧海汐梦 · 幻光人鱼（多样水母气泡海洋 · 海浪顶栏 · 水泡功能卡 · 侧躺美人鱼页签 · 珊瑚与贝壳海草输入框） */
:root {
  --bg-canvas: #ebf7fa;
  --bg-surface: rgba(244, 252, 255, 0.88);
  --bg-elevated: rgba(250, 254, 255, 0.94);
  --bg-input: rgba(250, 254, 255, 0.95);
  --fg-primary: #143f54;
  --fg-secondary: #2e677e;
  --fg-muted: #588ca0;
  --border-brass: rgba(84, 174, 198, 0.36);
  --border-strong: rgba(206, 176, 118, 0.54);
  --accent: #1d90b0;
  --accent-hover: #2da6c8;
  --accent-fg: #f7feff;
  --brass: #b8924f;
  --brass-glow: rgba(168, 232, 246, 0.38);
  --bubble-ai-bg: rgba(246, 253, 255, 0.9);
  --bubble-user-bg: linear-gradient(135deg, rgba(214, 246, 252, 0.92) 0%, rgba(235, 228, 255, 0.88) 100%);
  --bubble-ai-shadow: 0 12px 28px -14px rgba(24, 108, 138, 0.22), inset 0 1.5px 0 rgba(255, 255, 255, 0.94);
  --bubble-user-shadow: 0 12px 26px -14px rgba(48, 128, 168, 0.26), inset 0 1.5px 0 rgba(255, 255, 255, 0.92);
}

/* 顶部固定导航栏：翻涌的清透碧蓝海浪水彩长卷 + 珍珠浪花底边 */
#nocturne_app_header {
  position: relative;
  background-color: #d6f1f8 !important;
  background-image:
    linear-gradient(90deg, rgba(238, 251, 255, 0.62) 0%, rgba(226, 248, 255, 0.38) 50%, rgba(232, 249, 255, 0.52) 100%),
    url("${oceanWaveNavBar}") !important;
  background-size: cover, auto 96% !important;
  background-position: center, center bottom !important;
  background-repeat: no-repeat, repeat-x !important;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border-bottom: none !important;
  box-shadow: 0 10px 26px -14px rgba(26, 118, 148, 0.34), inset 0 -1px 0 rgba(255, 255, 255, 0.9);
}

#nocturne_app_header::before {
  content: "";
  position: absolute;
  right: 76px;
  bottom: -5px;
  width: 22px;
  height: 14px;
  border-radius: 50% 50% 35% 35%;
  background:
    radial-gradient(circle 4px at 50% 52%, #ffffff 0%, #d2f6ff 58%, #68c6e4 100%),
    conic-gradient(from -65deg at 50% 90%, rgba(255, 255, 255, 0.94) 0deg 26deg, rgba(162, 226, 248, 0.78) 26deg 52deg, rgba(224, 204, 252, 0.75) 52deg 78deg, transparent 78deg 360deg);
  filter: drop-shadow(0 3px 6px rgba(26, 108, 134, 0.3));
  pointer-events: none;
  z-index: 4;
}

#nocturne_app_header::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3.5px;
  background: linear-gradient(
    90deg,
    rgba(64, 184, 212, 0.72) 0%,
    rgba(255, 255, 255, 0.96) 28%,
    rgba(136, 216, 232, 0.85) 56%,
    rgba(218, 200, 250, 0.8) 78%,
    rgba(64, 184, 212, 0.72) 100%
  );
  box-shadow: 0 1px 8px rgba(72, 186, 214, 0.36);
  pointer-events: none;
}

#nocturne_app_header button,
#nocturne_app_header span {
  color: #113a4f !important;
  text-shadow: 0 1px 8px rgba(255, 255, 255, 0.94);
}

/* 蜡烛应用图标：保留经典蜡烛，底图无缝融合晴海蓝釉与珍珠金边 */
#nocturne_sidebar_trigger {
  background: linear-gradient(145deg, rgba(244, 253, 255, 0.95) 0%, rgba(214, 244, 252, 0.9) 100%) !important;
  border: 1.5px solid rgba(112, 198, 222, 0.72) !important;
  border-radius: 13px !important;
  box-shadow:
    0 6px 16px -6px rgba(26, 122, 152, 0.34),
    0 0 0 2px rgba(232, 218, 184, 0.5),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94) !important;
}

#nocturne_sidebar_trigger:hover {
  transform: translateY(-1px) scale(1.05) !important;
  box-shadow:
    0 10px 20px -6px rgba(29, 144, 176, 0.44),
    0 0 0 3px rgba(176, 236, 248, 0.65),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-brand-emblem {
  background: linear-gradient(145deg, #32a8c8 0%, #197496 58%, #104e6b 100%) !important;
  border: 1.5px solid rgba(246, 226, 184, 0.86) !important;
  box-shadow:
    inset 0 1px 2px rgba(255, 255, 255, 0.4),
    0 3px 9px -2px rgba(16, 86, 114, 0.48) !important;
}

.nocturne-brand-emblem-img {
  mix-blend-mode: screen !important;
  filter: hue-rotate(8deg) saturate(1.12) brightness(1.14);
}

/* 顶部右侧页面标签：海盐珍珠小徽章 */
#nocturne_app_header #nocturne_route_badge {
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(248, 254, 255, 0.9);
  border: 1px solid rgba(108, 194, 218, 0.54);
  color: #166a88 !important;
  box-shadow: 0 4px 12px -6px rgba(26, 118, 148, 0.24), inset 0 1px 0 #ffffff;
}

/* 折叠侧边栏：明亮通透的水母柔光海幕 + 清晰深海蓝文字 */
#nocturne_sidebar {
  background-color: #ecf8fc !important;
  background-image:
    linear-gradient(180deg, rgba(246, 253, 255, 0.72) 0%, rgba(234, 249, 255, 0.58) 50%, rgba(240, 238, 255, 0.68) 100%),
    url("${oceanChatBg}") !important;
  background-size: cover, cover !important;
  background-position: center, center !important;
  background-repeat: no-repeat !important;
  border-right: 2px solid rgba(128, 206, 224, 0.72) !important;
  box-shadow: 16px 0 42px -16px rgba(24, 108, 138, 0.3), inset -1.5px 0 0 rgba(255, 255, 255, 0.85) !important;
  color: #143f54 !important;
}

#nocturne_sidebar_header,
#nocturne_sidebar_footer {
  border-color: rgba(116, 192, 214, 0.44) !important;
  background: rgba(246, 253, 255, 0.62);
  backdrop-filter: blur(10px);
}

#nocturne_sidebar_header span {
  color: #123b50 !important;
  text-shadow: 0 1px 4px rgba(255, 255, 255, 0.92);
}

#nocturne_sidebar .nocturne-sidebar-item {
  background: rgba(255, 255, 255, 0.68) !important;
  border-color: rgba(132, 204, 222, 0.48) !important;
  border-radius: 15px !important;
  color: #143f54 !important;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px -8px rgba(24, 108, 138, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.94);
}

#nocturne_sidebar .nocturne-sidebar-item:hover {
  background: rgba(255, 255, 255, 0.9) !important;
  border-color: rgba(45, 166, 200, 0.65) !important;
  box-shadow: 0 8px 18px -8px rgba(29, 144, 176, 0.26);
}

#nocturne_sidebar .nocturne-sidebar-item-active {
  background: linear-gradient(135deg, rgba(212, 246, 254, 0.96), rgba(236, 228, 255, 0.94)) !important;
  border-color: rgba(45, 166, 200, 0.82) !important;
  color: #0e5c7a !important;
  box-shadow: 0 8px 20px -10px rgba(29, 144, 176, 0.36), inset 0 1.5px 0 #ffffff !important;
}

#nocturne_sidebar p,
#nocturne_sidebar span,
#nocturne_sidebar button {
  text-shadow: 0 1px 3px rgba(255, 255, 255, 0.85);
}

#nocturne_sidebar p {
  color: #143f54 !important;
}

#nocturne_sidebar .nocturne-sidebar-item p:last-child,
#nocturne_sidebar .text-\\[11px\\] {
  color: #356e85 !important;
}

#nocturne_sidebar .nocturne-sidebar-item-active p:first-child,
#nocturne_sidebar .nocturne-sidebar-item-active span {
  color: #0c5f7e !important;
  text-shadow: none;
}

#nocturne_sidebar #nocturne_sidebar_nav > div button {
  background: rgba(255, 255, 255, 0.6);
  border-color: rgba(132, 204, 222, 0.42);
}

#nocturne_sidebar #nocturne_sidebar_nav > div button:hover {
  background: rgba(255, 255, 255, 0.9);
  border-color: rgba(45, 166, 200, 0.62);
}

/* 连排切换与成组操作按钮 → 幻彩人鱼鳞光按钮，主选中项上方侧躺着可爱小美人鱼 */
.nocturne-tab-group {
  background: linear-gradient(180deg, rgba(242, 252, 255, 0.92) 0%, rgba(232, 244, 255, 0.84) 100%) !important;
  border: 1.5px dashed rgba(94, 184, 208, 0.56) !important;
  border-radius: 24px !important;
  padding: 18px 10px 7px !important;
  column-gap: 8px !important;
  row-gap: 20px !important;
  overflow: visible !important;
  box-shadow:
    0 10px 24px -14px rgba(24, 114, 144, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

.nocturne-tab-btn {
  position: relative;
  border-radius: 999px !important;
  background: linear-gradient(135deg, rgba(234, 250, 255, 0.95) 0%, rgba(214, 242, 250, 0.9) 55%, rgba(234, 226, 252, 0.9) 100%) !important;
  border: 1.5px solid rgba(122, 198, 220, 0.65) !important;
  color: #164f68 !important;
  font-weight: 500;
  padding: 8px 14px !important;
  overflow: visible !important;
  box-shadow:
    0 5px 12px -6px rgba(26, 118, 148, 0.28),
    inset 0 2px 0 rgba(255, 255, 255, 0.9) !important;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, background 0.2s ease !important;
  z-index: 1;
}

.nocturne-tab-btn span,
.nocturne-tab-btn svg {
  color: #164f68 !important;
}

.nocturne-tab-btn:disabled {
  opacity: 0.58 !important;
  cursor: not-allowed !important;
}

.nocturne-tab-btn:hover {
  transform: translateY(-2px);
  border-color: rgba(45, 166, 200, 0.8) !important;
  box-shadow:
    0 8px 16px -6px rgba(29, 144, 176, 0.36),
    0 0 12px -4px rgba(178, 232, 248, 0.65),
    inset 0 2px 0 #ffffff !important;
}

/* 当前选中按钮：碧海幻光琉璃主色，上方侧躺着透明底小美人鱼 */
.nocturne-tab-btn-active {
  background: linear-gradient(135deg, #32a8c8 0%, #2484ac 58%, #5f7bc8 100%) !important;
  border-color: rgba(252, 244, 224, 0.92) !important;
  color: #f8feff !important;
  text-shadow: 0 1px 2px rgba(12, 62, 88, 0.34);
  box-shadow:
    0 8px 18px -6px rgba(29, 134, 174, 0.52),
    0 0 0 2px rgba(182, 236, 248, 0.72),
    inset 0 2px 0 rgba(255, 255, 255, 0.45) !important;
  transform: translateY(-1px);
  z-index: 3;
}

/* 透明底侧躺小美人鱼顶饰（手机与桌面等比呈现） */
.nocturne-tab-btn-active::before {
  content: "";
  position: absolute;
  top: -18px;
  left: 50%;
  width: 48px;
  height: 28px;
  transform: translateX(-50%);
  background: url("${oceanMermaid}") center / contain no-repeat;
  pointer-events: none;
  z-index: 4;
  filter: drop-shadow(0 3px 6px rgba(16, 86, 114, 0.32));
  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}

.nocturne-tab-btn-active:hover::before {
  transform: translateX(-50%) translateY(-2px) scale(1.08);
}

.nocturne-tab-btn-active span,
.nocturne-tab-btn-active svg {
  color: #f8feff !important;
}

/* 全站卡片与面板：水润晴海玻璃与珍珠细边 */
.nocturne-card,
.nocturne-panel {
  background: rgba(248, 253, 255, 0.88) !important;
  border: 1px solid rgba(116, 194, 216, 0.4) !important;
  border-radius: 22px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 16px 34px -20px rgba(24, 108, 138, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94);
}

/* 全站功能卡片（设置总览、世界书册卡、正则组、预设组、美化包卡）：真正透明底虹彩水泡贴纸 */
.nocturne-feature-card {
  position: relative;
  overflow: hidden;
  border-radius: 24px !important;
  background:
    radial-gradient(circle 46px at calc(100% - 26px) 46%, rgba(162, 232, 248, 0.32) 0%, transparent 72%),
    linear-gradient(155deg, rgba(252, 255, 255, 0.94) 0%, rgba(232, 249, 255, 0.88) 58%, rgba(240, 236, 255, 0.84) 100%) !important;
  border: 1.5px solid rgba(124, 202, 224, 0.48) !important;
  box-shadow:
    0 14px 28px -18px rgba(26, 118, 148, 0.26),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease, border-color 0.24s ease !important;
}

.nocturne-feature-card > * {
  position: relative;
  z-index: 1;
}

/* 透明底虹彩水泡簇原画贴纸（手机与桌面全端清透） */
.nocturne-feature-card::after {
  content: "";
  position: absolute;
  right: 10px;
  top: 50%;
  width: 64px;
  height: 64px;
  z-index: 0;
  transform: translateY(-50%);
  background: url("${oceanBubble}") center / contain no-repeat;
  filter: drop-shadow(0 6px 12px rgba(29, 144, 176, 0.26));
  opacity: 0.72;
  pointer-events: none;
  transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease;
}

.nocturne-feature-card:hover {
  transform: translateY(-3px) !important;
  border-color: rgba(45, 166, 200, 0.68) !important;
  box-shadow:
    0 20px 38px -16px rgba(29, 144, 176, 0.26),
    0 0 0 2px rgba(182, 236, 248, 0.56),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-feature-card:hover::after {
  opacity: 0.96;
  transform: translateY(-58%) scale(1.08) rotate(-5deg);
}

.nocturne-feature-card-icon {
  background: linear-gradient(145deg, #ffffff 0%, #e0f5fb 100%) !important;
  border: 1.5px solid rgba(110, 196, 220, 0.58) !important;
  border-radius: 14px !important;
  color: #167c9a !important;
  box-shadow:
    0 6px 14px -8px rgba(26, 118, 148, 0.3),
    inset 0 1px 0 #ffffff;
}

/* 细节按钮精雕：海璃珠光与珍珠高光 */
.nocturne-btn,
.nocturne-btn-primary {
  border-radius: 999px !important;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, filter 0.18s ease !important;
}

.nocturne-btn {
  background: linear-gradient(180deg, rgba(252, 255, 255, 0.94) 0%, rgba(226, 246, 252, 0.88) 100%) !important;
  border: 1px solid rgba(112, 192, 214, 0.54) !important;
  color: #154d66 !important;
  box-shadow:
    0 5px 14px -8px rgba(24, 108, 138, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
}

.nocturne-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(45, 166, 200, 0.72) !important;
  box-shadow:
    0 8px 18px -8px rgba(29, 144, 176, 0.3),
    0 0 0 2px rgba(182, 236, 248, 0.48),
    inset 0 1.5px 0 #ffffff !important;
}

.nocturne-btn:active,
.nocturne-btn-primary:active {
  transform: translateY(0px) scale(0.96) !important;
}

.nocturne-btn-primary {
  background: linear-gradient(135deg, #32a8c8 0%, #1d86ab 55%, #4a78c2 100%) !important;
  color: #f8feff !important;
  border: 1px solid rgba(252, 244, 224, 0.76) !important;
  box-shadow:
    0 9px 22px -8px rgba(29, 134, 174, 0.52),
    0 0 0 1px rgba(255, 255, 255, 0.25) inset,
    inset 0 1.5px 0 rgba(255, 255, 255, 0.46) !important;
}

.nocturne-btn-primary:hover {
  transform: translateY(-1.5px);
  filter: brightness(1.04);
  box-shadow:
    0 14px 28px -8px rgba(29, 134, 174, 0.6),
    0 0 16px rgba(164, 232, 248, 0.56),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.62) !important;
}

/* 迷你切换开关：珍珠水滴拨动钮 */
input[type="checkbox"] {
  -webkit-appearance: none;
  appearance: none;
  width: 34px;
  height: 18px;
  border-radius: 999px;
  border: 1.5px solid rgba(108, 192, 214, 0.62);
  background: linear-gradient(180deg, #e0f2f8 0%, #d2eaf2 100%);
  position: relative;
  vertical-align: middle;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
  box-shadow: inset 0 1px 3px rgba(24, 108, 138, 0.18);
}

input[type="checkbox"]::before {
  content: "";
  position: absolute;
  top: 1.5px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 32%, #ffffff 0%, #bae8f4 72%, #6ab8d2 100%);
  border: 1px solid #ffffff;
  box-shadow: 0 2px 5px rgba(20, 96, 124, 0.28);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.22s ease;
}

input[type="checkbox"]:checked {
  background: linear-gradient(135deg, #32a8c8 0%, #1d86ab 100%);
  border-color: rgba(244, 228, 192, 0.9);
  box-shadow: 0 4px 10px -4px rgba(29, 134, 174, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.36);
}

input[type="checkbox"]:checked::before {
  transform: translateX(15px);
  background: radial-gradient(circle at 35% 30%, #ffffff 0%, #f5eeff 68%, #d2c2f5 100%);
  border-color: #ffffff;
}

[role="switch"] {
  border: 1px solid rgba(112, 194, 216, 0.58) !important;
  box-shadow: inset 0 1px 3px rgba(24, 108, 138, 0.16), 0 4px 10px -6px rgba(29, 144, 176, 0.24) !important;
}

[role="switch"][aria-checked="true"] {
  background: linear-gradient(135deg, #32a8c8 0%, #1d86ab 100%) !important;
  border-color: rgba(246, 228, 188, 0.9) !important;
}

/* 聊天室顶部栏 */
#nocturne_chat_header {
  background: linear-gradient(90deg, rgba(242, 252, 255, 0.88) 0%, rgba(236, 240, 255, 0.88) 100%) !important;
  border-bottom: 1px solid rgba(116, 194, 216, 0.38) !important;
  backdrop-filter: blur(14px);
}

#nocturne_chat_header button {
  border-radius: 999px;
  transition: transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

#nocturne_chat_header button:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px -8px rgba(29, 144, 176, 0.36);
}

/* 聊天室背景叠加轻盈上升的虹彩水泡（纯 CSS，不影响点击） */
#nocturne_background_image {
  filter: saturate(1.05) brightness(1.02);
}

#nocturne_background_overlay::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    radial-gradient(circle 4px at 14% 26%, rgba(255, 255, 255, 0.72) 20%, rgba(182, 240, 255, 0.35) 65%, transparent 74%),
    radial-gradient(circle 6px at 36% 64%, rgba(255, 255, 255, 0.62) 15%, rgba(212, 200, 255, 0.28) 64%, transparent 74%),
    radial-gradient(circle 3.5px at 64% 32%, rgba(255, 255, 255, 0.78) 20%, rgba(168, 236, 250, 0.36) 66%, transparent 74%),
    radial-gradient(circle 5px at 80% 74%, rgba(255, 255, 255, 0.68) 18%, rgba(255, 236, 212, 0.28) 65%, transparent 74%),
    radial-gradient(circle 4.5px at 24% 82%, rgba(255, 255, 255, 0.65) 18%, rgba(182, 240, 255, 0.32) 65%, transparent 74%),
    radial-gradient(circle 3px at 88% 38%, rgba(255, 255, 255, 0.8) 22%, rgba(216, 202, 255, 0.34) 66%, transparent 74%);
  background-size: 320px 320px;
  animation: oceanBubbleRise 22s linear infinite;
}

@keyframes oceanBubbleRise {
  0% { background-position: 0 320px; }
  100% { background-position: -32px 0; }
}

/* AI 与 User 对话气泡：清透海玻璃与淡紫珍珠柔光 */
.nocturne-bubble-ai {
  background: rgba(248, 253, 255, 0.9) !important;
  border: 1px solid rgba(132, 202, 222, 0.56) !important;
  border-radius: 22px !important;
  border-top-left-radius: 7px !important;
  color: #143f54 !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 26px -14px rgba(24, 108, 138, 0.22),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
}

.nocturne-bubble-user {
  background: linear-gradient(135deg, rgba(214, 246, 252, 0.92) 0%, rgba(235, 228, 255, 0.9) 100%) !important;
  border: 1px solid rgba(118, 186, 218, 0.56) !important;
  border-radius: 22px !important;
  border-bottom-right-radius: 7px !important;
  color: #143b54 !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 12px 24px -14px rgba(32, 122, 160, 0.24),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.94) !important;
}

/* 底部输入框外区：柔和海雾渐变，为底部珊瑚与贝壳海草留出呼吸感 */
#nocturne_input_container {
  background: linear-gradient(180deg, rgba(236, 250, 255, 0.72) 0%, rgba(232, 247, 254, 0.9) 100%) !important;
  border-top: 1px solid rgba(124, 200, 222, 0.44) !important;
  padding-top: 14px !important;
  padding-bottom: max(18px, env(safe-area-inset-bottom)) !important;
}

/* 底部输入框：纯 CSS 珠光海璃双层边框（全端清晰自适应，告别贴图裁切） */
#nocturne_input_box {
  position: relative;
  overflow: visible !important;
  margin-top: 8px;
  padding-left: 14px !important;
  padding-right: 14px !important;
  background:
    linear-gradient(180deg, rgba(252, 255, 255, 0.96) 0%, rgba(238, 250, 255, 0.94) 100%) padding-box,
    linear-gradient(135deg, rgba(132, 218, 240, 0.92) 0%, rgba(214, 196, 252, 0.88) 48%, rgba(255, 224, 212, 0.85) 76%, rgba(102, 198, 224, 0.92) 100%) border-box !important;
  border: 2px solid transparent !important;
  border-radius: 26px !important;
  backdrop-filter: blur(18px);
  box-shadow:
    0 18px 34px -16px rgba(24, 114, 144, 0.3),
    0 0 0 3px rgba(206, 242, 252, 0.64),
    0 0 0 4.5px rgba(226, 206, 250, 0.4),
    inset 0 2px 0 #ffffff,
    inset 0 -3px 10px -6px rgba(96, 184, 208, 0.24) !important;
}

/* 左侧：透明底珊瑚海草原画角饰 */
#nocturne_input_box::before {
  content: "";
  position: absolute;
  bottom: -10px;
  left: -10px;
  width: 56px;
  height: 56px;
  background: url("${oceanCoralLeft}") left bottom / contain no-repeat;
  filter: drop-shadow(0 5px 10px rgba(26, 108, 134, 0.28));
  pointer-events: none;
  z-index: 4;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

/* 右侧：透明底珍珠贝壳原画角饰 */
#nocturne_input_box::after {
  content: "";
  position: absolute;
  bottom: -10px;
  right: -10px;
  width: 56px;
  height: 52px;
  background: url("${oceanShellRight}") right bottom / contain no-repeat;
  filter: drop-shadow(0 5px 10px rgba(26, 108, 134, 0.28));
  pointer-events: none;
  z-index: 4;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

@media (max-width: 639px) {
  .nocturne-tab-group {
    max-width: 100%;
    padding: 14px 8px 8px !important;
    column-gap: 8px !important;
    row-gap: 16px !important;
    border-radius: 18px !important;
    border-style: solid !important;
    border-color: rgba(108, 194, 218, 0.56) !important;
    box-shadow:
      0 8px 20px -12px rgba(24, 114, 144, 0.24),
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
    background: linear-gradient(180deg, rgba(252, 255, 255, 0.96) 0%, rgba(226, 247, 253, 0.92) 100%) !important;
    border: 1.5px solid rgba(116, 196, 218, 0.58) !important;
    color: #154d66 !important;
    box-shadow:
      0 4px 10px -6px rgba(24, 108, 138, 0.22),
      inset 0 1.5px 0 #ffffff !important;
  }
  .nocturne-tab-btn span,
  .nocturne-tab-btn svg {
    color: #154d66 !important;
  }
  .nocturne-tab-btn-active {
    background: linear-gradient(145deg, #32a8c8 0%, #2084ac 65%, #5578c4 100%) !important;
    border-color: rgba(252, 244, 224, 0.92) !important;
    color: #f8feff !important;
    box-shadow:
      0 8px 18px -8px rgba(29, 134, 174, 0.48),
      0 0 0 2px rgba(176, 236, 248, 0.68),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.44) !important;
    transform: none !important;
  }
  .nocturne-tab-btn-active span,
  .nocturne-tab-btn-active svg {
    color: #f8feff !important;
  }
  /* 手机端保留小巧美人鱼原画顶饰！ */
  .nocturne-tab-btn-active::before {
    top: -15px;
    width: 38px;
    height: 22px;
  }
  .nocturne-feature-card {
    border-radius: 18px !important;
    border-top: 2.5px solid rgba(45, 166, 200, 0.78) !important;
    background: linear-gradient(160deg, rgba(253, 255, 255, 0.96) 0%, rgba(232, 249, 255, 0.9) 65%, rgba(240, 236, 255, 0.88) 100%) !important;
    box-shadow:
      0 10px 22px -14px rgba(26, 118, 148, 0.24),
      inset 0 1.5px 0 rgba(255, 255, 255, 0.96) !important;
  }
  .nocturne-feature-card::after {
    right: 8px;
    width: 46px;
    height: 46px;
    opacity: 0.56;
  }
  #nocturne_input_container {
    padding-left: 12px !important;
    padding-right: 12px !important;
    padding-top: 14px !important;
    padding-bottom: max(18px, env(safe-area-inset-bottom)) !important;
  }
  #nocturne_input_box {
    margin-top: 2px !important;
    padding-left: 12px !important;
    padding-right: 12px !important;
    border-radius: 22px !important;
    box-shadow:
      0 12px 26px -12px rgba(24, 114, 144, 0.3),
      0 0 0 2.5px rgba(206, 242, 252, 0.68),
      0 0 0 4px rgba(226, 206, 250, 0.42),
      inset 0 2px 0 #ffffff !important;
  }
  #nocturne_input_box::before {
    bottom: -8px;
    left: -5px;
    width: 36px;
    height: 36px;
  }
  #nocturne_input_box::after {
    bottom: -8px;
    right: -5px;
    width: 36px;
    height: 34px;
  }
}

@media (min-width: 640px) {
  #nocturne_app_header {
    background-size: cover, auto 108% !important;
  }
  #nocturne_input_box::before {
    bottom: -12px;
    left: -12px;
    width: 60px;
    height: 60px;
  }
  #nocturne_input_box::after {
    bottom: -12px;
    right: -12px;
    width: 60px;
    height: 54px;
  }
}

#nocturne_input_box:focus-within {
  border-color: #1d90b0 !important;
  box-shadow:
    0 20px 38px -14px rgba(29, 144, 176, 0.38),
    0 0 0 3px rgba(176, 236, 248, 0.72),
    0 0 22px -4px rgba(164, 224, 248, 0.62),
    inset 0 2px 0 #ffffff !important;
}

#nocturne_input_box:focus-within::before {
  transform: rotate(-3deg) scale(1.04);
}

#nocturne_input_box:focus-within::after {
  transform: rotate(3deg) scale(1.04);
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
  background: linear-gradient(135deg, rgba(220, 246, 255, 0.74) 0%, rgba(242, 238, 255, 0.88) 100%) !important;
  border-left: 3px solid #1d90b0 !important;
  color: #20526a !important;
}

/* 纯 CSS 虹彩珍珠贝光双环头像框（手机与桌面全尺寸自适应） */
.nocturne-avatar-3d,
.nocturne-chat-avatar,
.nocturne-message-avatar {
  border: 2px solid transparent !important;
  background:
    linear-gradient(#f4fcff, #f4fcff) padding-box,
    conic-gradient(from 25deg, #ffffff 0deg, #72d8f2 88deg, #d8c8ff 176deg, #ffdad6 248deg, #64cbe6 320deg, #ffffff 360deg) border-box !important;
  box-shadow:
    0 0 0 1.5px rgba(244, 228, 192, 0.72),
    0 0 0 3px rgba(154, 228, 246, 0.34),
    0 6px 14px -5px rgba(24, 108, 138, 0.34) !important;
  color: #167c9a !important;
}

/* 碧海珍珠滚动条 */
::-webkit-scrollbar {
  width: 7px;
  height: 7px;
}

::-webkit-scrollbar-track {
  background: rgba(232, 248, 254, 0.5);
}

::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, rgba(84, 186, 212, 0.62), rgba(182, 162, 230, 0.58));
  border-radius: 999px;
}

/* 海洋主题悬浮美化：有音符飘出的珍珠海螺（图床贴纸 + CSS 音符飘升动画） */
@keyframes oceanConchSway {
  0%, 100% {
    transform: rotate(-4deg) translateY(0px);
  }
  50% {
    transform: rotate(4deg) translateY(-3px);
  }
}

@keyframes oceanNoteFloatA {
  0% {
    opacity: 0;
    transform: translate3d(0, 6px, 0) scale(0.75) rotate(-12deg);
  }
  20% {
    opacity: 0.95;
  }
  100% {
    opacity: 0;
    transform: translate3d(-14px, -28px, 0) scale(1.12) rotate(10deg);
  }
}

@keyframes oceanNoteFloatB {
  0% {
    opacity: 0;
    transform: translate3d(0, 4px, 0) scale(0.7) rotate(10deg);
  }
  22% {
    opacity: 0.92;
  }
  100% {
    opacity: 0;
    transform: translate3d(14px, -32px, 0) scale(1.18) rotate(-12deg);
  }
}

@keyframes oceanNoteFloatC {
  0% {
    opacity: 0;
    transform: translate3d(0, 4px, 0) scale(0.72) rotate(-6deg);
  }
  24% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    transform: translate3d(3px, -36px, 0) scale(1.06) rotate(8deg);
  }
}

#nocturne_music_float .nocturne-float-orb {
  width: 68px;
  height: 68px;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  overflow: visible !important;
}

#nocturne_music_float .nocturne-float-disc {
  opacity: 0 !important;
  pointer-events: none;
}

#nocturne_music_float .nocturne-float-art {
  position: absolute;
  inset: 0;
  background: url("${oceanConchMusic}") center / contain no-repeat;
  filter: drop-shadow(0 6px 12px rgba(24, 118, 148, 0.38)) drop-shadow(0 0 10px rgba(154, 232, 250, 0.56));
  animation: oceanConchSway 3.4s ease-in-out infinite;
  transform-origin: center 62%;
}

#nocturne_music_float.nocturne-music-playing .nocturne-float-art {
  animation-duration: 2.1s;
}

#nocturne_music_float .nocturne-float-notes {
  position: absolute;
  inset: 0;
  overflow: visible;
}

#nocturne_music_float .nocturne-float-notes::before,
#nocturne_music_float .nocturne-float-notes::after,
#nocturne_music_float .nocturne-float-orb::after {
  position: absolute;
  right: 8px;
  top: 2px;
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
  text-shadow: 0 0 8px rgba(114, 224, 248, 0.85), 0 1px 4px rgba(18, 82, 108, 0.45);
}

#nocturne_music_float .nocturne-float-notes::before {
  content: "♪";
  font-size: 14px;
  color: #21a4c6;
  animation: oceanNoteFloatA 2.6s ease-out infinite;
}

#nocturne_music_float .nocturne-float-notes::after {
  content: "♫";
  right: 2px;
  top: 6px;
  font-size: 13px;
  color: #8f7ae6;
  animation: oceanNoteFloatB 2.9s ease-out 0.9s infinite;
}

#nocturne_music_float .nocturne-float-orb::after {
  content: "♬";
  right: 16px;
  top: 0;
  font-size: 11px;
  color: #4dcce6;
  animation: oceanNoteFloatC 3.1s ease-out 1.7s infinite;
}

#nocturne_music_float .nocturne-music-card {
  background: linear-gradient(145deg, rgba(244, 253, 255, 0.94) 0%, rgba(218, 246, 254, 0.92) 100%) !important;
  border-color: rgba(74, 182, 212, 0.54) !important;
  color: #143f54 !important;
  box-shadow: 0 14px 32px -14px rgba(24, 118, 148, 0.34), inset 0 1.5px 0 rgba(255, 255, 255, 0.95) !important;
}

#nocturne_music_float .nocturne-music-card .nocturne-music-disc img {
  opacity: 0 !important;
}

#nocturne_music_float .nocturne-music-card .nocturne-music-disc {
  background: url("${oceanConchMusic}") center / contain no-repeat !important;
  filter: drop-shadow(0 3px 6px rgba(24, 118, 148, 0.32));
  animation: oceanConchSway 2.8s ease-in-out infinite;
}

#nocturne_music_float .nocturne-music-play-btn {
  background-color: #1d90b0 !important;
  color: #f7feff !important;
}`;
}

export function buildOceanThemePatch(
  currentConfig: GlobalStyleConfig
): Partial<GlobalStyleConfig> {
  const existingSchemes = Array.isArray(currentConfig.globalCssSchemes)
    ? currentConfig.globalCssSchemes
    : [];
  const scheme: GlobalCssScheme = {
    id: OCEAN_SCHEME_ID,
    name: OCEAN_SCHEME_NAME,
    css: buildOceanGlobalCss(),
    source: 'featured',
    summary: '多样水母气泡海洋、飘音符珍珠海螺悬浮、翻涌海浪顶栏、虹彩水泡功能卡、侧躺美人鱼页签、左侧珊瑚海草与右侧珍珠贝壳输入框',
    previewImageUrl: oceanBubble,
    bgImageUrl: oceanChatBg,
    overlayOpacity: 0.12,
    themeMode: 'light',
    updatedAt: new Date().toISOString(),
  };
  const nextSchemes = existingSchemes.some((s) => s.id === OCEAN_SCHEME_ID)
    ? existingSchemes.map((s) => (s.id === OCEAN_SCHEME_ID ? scheme : s))
    : [scheme, ...existingSchemes];

  return {
    theme: 'light',
    bgImageUrl: oceanChatBg,
    overlayOpacity: 0.12,
    chatBgBlur: 0,
    chatBgBrightness: 102,
    globalCssSchemes: nextSchemes,
    activeGlobalCssSchemeId: OCEAN_SCHEME_ID,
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
      title: '碧海小手机',
      bgStyle: 'custom',
      wallpaperUrl: oceanChatBg,
      accentColor: '#1d90b0',
      blurPx: 4,
    },
  };
}
