// 深色科技风视觉取值（与官方教程第 5 节一致）
export const colors = {
  bg: "#04070D",
  panel: "#0A101C",
  line: "#1B2538",
  text: "#E8EEF9",
  dim: "#8391AB",
  brand: "#2F7BFF",
  ai: "#35E0C2",
  amber: "#FFB224",
  red: "#FF5B5B",
  green: "#3DDC84",
} as const;

// 8 个 Agent 光标群配色
export const agentColors = [
  "#FF6B6B",
  "#FFB020",
  "#3EE6A8",
  "#39C5FF",
  "#6C8CFF",
  "#B58CFF",
  "#FF7AC6",
  "#C6F03C",
] as const;

// 字体族（仅随工程分发的 OFL 字体；独立字族名加载，不含系统通用回退）
export const fonts = {
  sans: "Noto Sans SC",
  mono: "Cascadia Code",
} as const;

export const FONT_STACK = `${fonts.sans}, ${fonts.mono}`;
export const MONO_STACK = fonts.mono;

// 时间轴常量
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
// 100 BPM：30fps 下一拍 = 18 帧
export const FRAMES_PER_BEAT = 18;
export const CROSSFADE = 10;
