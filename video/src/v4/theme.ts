// v2 官方级重制 · 视觉取值（对齐官方宣发片版式语言，不复制其标识/水印）
export const C = {
  bg: "#05070C",
  panel: "#0B1220",
  panel2: "#0E1728",
  line: "#1C2A42",
  text: "#F2F6FF",
  dim: "#94A3BD",
  faint: "#66768F",
  blue: "#3E86FF",
  blueSoft: "#8AB4FF",
  cyan: "#35E0C2",
  green: "#3DDC84",
  amber: "#FFB224",
  red: "#FF5D5D",
  orange: "#FF7A45",
} as const;

export const SANS = "Noto Sans SC";
export const MONO = "Cascadia Code";
export const FONT_STACK = `${SANS}, ${MONO}`;

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const BEAT = 18; // 100 BPM

// 光标群配色（片头/片尾装饰）
export const CURSOR_COLORS = [
  "#FF6B6B",
  "#FFB020",
  "#3EE6A8",
  "#39C5FF",
  "#6C8CFF",
  "#B58CFF",
  "#FF7AC6",
  "#C6F03C",
] as const;