import React from "react";
import { C, MONO, FONT_STACK } from "./theme";

// ---------- 数学 / 动画小工具 ----------
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const ramp = (f: number, start: number, dur: number) => clamp01((f - start) / Math.max(1, dur));
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInOut = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const hexA = (hex: string, alpha: number) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
};

// ---------- 文案里的强调色标记：[[b:关键词]] ----------
const COLORS: Record<string, string> = {
  b: C.blue,
  g: C.green,
  a: C.amber,
  r: C.red,
  c: C.cyan,
  o: C.orange,
  w: C.text,
};

export type Seg = { text: string; color?: string };

export const parseRich = (s: string): Seg[] => {
  const out: Seg[] = [];
  const re = /\[\[([bgarcow]):(.+?)\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ text: s.slice(last, m.index) });
    out.push({ text: m[2], color: COLORS[m[1]] });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
};

export const stripRich = (s: string) => s.replace(/\[\[[a-z]:(.+?)\]\]/g, "$1");

export const RichText: React.FC<{ text: string }> = ({ text }) => (
  <>
    {parseRich(text).map((s, i) => (
      <span key={i} style={s.color ? { color: s.color } : undefined}>
        {s.text}
      </span>
    ))}
  </>
);

/** 标题字号随字数自适应（官方同款：单行、不折行、大而稳） */
export const titleSize = (plain: string): number => {
  const n = plain.length;
  if (n <= 12) return 72;
  if (n <= 15) return 62;
  if (n <= 19) return 54;
  if (n <= 25) return 49;
  return 44;
};

// ---------- 卡片 / 小标签 ----------
export const Card: React.FC<{
  style?: React.CSSProperties;
  active?: boolean;
  accent?: string;
  children?: React.ReactNode;
}> = ({ style, active, accent, children }) => {
  const col = accent ?? C.blue;
  return (
    <div
      style={{
        position: "absolute",
        borderRadius: 16,
        background: "linear-gradient(180deg, rgba(17,26,44,0.94) 0%, rgba(10,16,29,0.94) 100%)",
        border: `1px solid ${active ? col : "rgba(56,80,120,0.55)"}`,
        boxShadow: active
          ? `0 0 0 1px ${hexA(col, 0.45)}, 0 18px 60px ${hexA(col, 0.2)}, inset 0 1px 0 rgba(255,255,255,0.05)`
          : "0 18px 50px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.04)",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const Badge: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({
  children,
  color = C.blueSoft,
  style,
}) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 6,
      padding: "4px 12px",
      borderRadius: 8,
      border: `1px solid ${hexA(color, 0.42)}`,
      background: hexA(color, 0.1),
      color,
      fontFamily: MONO,
      fontSize: 15,
      lineHeight: 1.35,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </span>
);

export const Dot: React.FC<{ color: string; size?: number; style?: React.CSSProperties }> = ({
  color,
  size = 10,
  style,
}) => (
  <span
    style={{
      display: "inline-block",
      width: size,
      height: size,
      borderRadius: "50%",
      background: color,
      boxShadow: `0 0 ${size}px ${hexA(color, 0.8)}`,
      ...style,
    }}
  />
);

// ---------- 终端窗口 ----------
export type TKind = "cmd" | "json" | "ok" | "dim" | "plain" | "warn" | "err" | "file" | "quote" | "head";

export type TLine = { at: number; text: string; kind?: TKind; cps?: number };

const KIND_STYLE: Record<TKind, { color: string; prefix?: string; prefixColor?: string }> = {
  cmd: { color: "#EAF1FC", prefix: "❯ ", prefixColor: C.cyan },
  json: { color: "#8FA3BF" },
  ok: { color: "#B9F5D0", prefix: "✓ ", prefixColor: C.green },
  dim: { color: "#6F819C" },
  plain: { color: "#C9D6EA" },
  warn: { color: C.amber },
  err: { color: C.red },
  file: { color: "#7FD7FF" },
  quote: { color: "#E3D9FF" },
  head: { color: C.blueSoft },
};

const renderJson = (s: string): React.ReactNode[] => {
  const parts: React.ReactNode[] = [];
  const re = /("(?:[^"\\]|\\.)*")(\s*:)?|(\b(?:true|false|null)\b)|(-?\d+(?:\.\d+)?)|([{}\[\],:])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last)
      parts.push(
        <span key={k++} style={{ color: "#8FA3BF" }}>
          {s.slice(last, m.index)}
        </span>
      );
    if (m[1] !== undefined) {
      if (m[2]) {
        parts.push(
          <span key={k++} style={{ color: "#8AB4FF" }}>
            {m[1]}
          </span>
        );
        parts.push(
          <span key={k++} style={{ color: "#5F7392" }}>
            {m[2]}
          </span>
        );
      } else {
        parts.push(
          <span key={k++} style={{ color: "#FFC46B" }}>
            {m[1]}
          </span>
        );
      }
    } else if (m[3] !== undefined) {
      parts.push(
        <span key={k++} style={{ color: "#7EE0B8" }}>
          {m[3]}
        </span>
      );
    } else if (m[4] !== undefined) {
      parts.push(
        <span key={k++} style={{ color: "#7EE0B8" }}>
          {m[4]}
        </span>
      );
    } else {
      parts.push(
        <span key={k++} style={{ color: "#5F7392" }}>
          {m[0]}
        </span>
      );
    }
    last = m.index + m[0].length;
  }
  if (last < s.length) {
    parts.push(
      <span key={k++} style={{ color: "#C9D6EA" }}>
        {s.slice(last)}
      </span>
    );
  }
  return parts;
};

export const Term: React.FC<{
  frame: number;
  lines: TLine[];
  fontSize?: number;
  lineHeight?: number;
  style?: React.CSSProperties;
  title?: string;
  status?: string;
}> = ({ frame, lines, fontSize = 23, lineHeight = 1.62, style, title = "pwsh — lceda-pro", status }) => {
  const shown = lines.filter((l) => frame >= l.at);
  const lastShown = shown.length ? shown[shown.length - 1] : null;
  const lastTyping = lastShown
    ? frame - lastShown.at < lastShown.text.length / (lastShown.cps ?? 1.6)
    : false;
  const blink = Math.floor(frame / 9) % 2 === 0;
  return (
    <div
      style={{
        position: "absolute",
        borderRadius: 16,
        background: "linear-gradient(180deg, rgba(10,15,26,0.97) 0%, rgba(7,11,19,0.97) 100%)",
        border: "1px solid rgba(56,80,120,0.6)",
        boxShadow: "0 24px 70px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        ...style,
      }}
    >
      <div
        style={{
          height: 46,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          gap: 9,
          padding: "0 18px",
          borderBottom: "1px solid rgba(45,64,96,0.6)",
          background: "rgba(15,22,38,0.75)",
        }}
      >
        <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#FF5F57" }} />
        <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#FEBC2E" }} />
        <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#28C840" }} />
        <span style={{ marginLeft: 10, fontFamily: MONO, fontSize: 16, color: "#8395AE", letterSpacing: 0.4 }}>
          {title}
        </span>
        <span style={{ flex: 1 }} />
        {status ? (
          <span style={{ fontFamily: MONO, fontSize: 15.5, color: C.green, display: "inline-flex", alignItems: "center", gap: 7 }}>
            <Dot color={C.green} size={8} />
            {status}
          </span>
        ) : null}
      </div>
      <div
        style={{
          flex: 1,
          padding: "18px 24px 16px",
          fontFamily: MONO,
          fontSize,
          lineHeight,
          overflow: "hidden",
          whiteSpace: "pre",
        }}
      >
        {lines.map((l, i) => {
          if (frame < l.at) return null;
          const kind = l.kind ?? "plain";
          const ks = KIND_STYLE[kind];
          const cps = l.cps ?? 1.6;
          const n = Math.min(l.text.length, Math.ceil((frame - l.at) * cps));
          const cut = l.text.slice(0, n);
          const isLast = i === lines.length - 1 || lines.slice(i + 1).every((x) => frame < x.at);
          return (
            <div key={i} style={{ height: fontSize * lineHeight, overflow: "hidden" }}>
              {ks.prefix ? <span style={{ color: ks.prefixColor ?? ks.color }}>{ks.prefix}</span> : null}
              {kind === "json" ? (
                <span>{renderJson(cut)}</span>
              ) : (
                <span style={{ color: ks.color }}>{cut}</span>
              )}
              {isLast ? (
                <span
                  style={{
                    color: C.cyan,
                    opacity: lastTyping || (isLast && lastShown === l) ? (lastTyping ? 1 : blink ? 0.95 : 0.2) : 0,
                    fontWeight: 700,
                  }}
                >
                  ▌
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------- 光标群（片头/片尾装饰） ----------
export const Cursor: React.FC<{
  x: number;
  y: number;
  color: string;
  frame: number;
  phase: number;
  size?: number;
  delay?: number;
  drift?: number;
}> = ({ x, y, color, frame, phase, size = 34, delay = 0, drift = 1 }) => {
  const p = ramp(frame, delay, 8);
  if (p <= 0) return null;
  const e = easeOut(p);
  const bx = x + Math.sin((frame + phase) / 49) * 16 * drift;
  const by = y + Math.cos((frame + phase) / 57) * 11 * drift + Math.sin(frame / 31 + phase) * 4;
  const sc = 0.55 + 0.45 * e;
  const rot = Math.sin((frame + phase) / 75) * 7;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 26 26"
      style={{
        position: "absolute",
        left: bx,
        top: by,
        transform: `scale(${sc}) rotate(${rot}deg)`,
        transformOrigin: "4px 3px",
        opacity: e,
        filter: "drop-shadow(0 3px 5px rgba(0,0,0,0.65))",
        pointerEvents: "none",
      }}
    >
      <path
        d="M4 2 L4 21.5 L8.8 17 L12.6 24.4 L15.8 22.8 L12 15.6 L18.6 15.6 Z"
        fill={color}
        stroke="#ffffff"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
};

// ---------- LED 点阵字（片尾） ----------
const GLYPHS: Record<string, string[]> = {
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
};

export const LedText: React.FC<{
  text: string;
  frame: number;
  dot?: number;
  gap?: number;
  color?: string;
  style?: React.CSSProperties;
}> = ({ text, frame, dot = 12, gap = 5, color = "#FF7A45", style }) => {
  const chars = text.toUpperCase().split("");
  const cols: boolean[][] = [];
  chars.forEach((ch, ci) => {
    const g = GLYPHS[ch] ?? GLYPHS[" "];
    for (let c = 0; c < 5; c++) {
      cols.push([0, 1, 2, 3, 4, 5, 6].map((r) => g[r][c] === "1"));
    }
    if (ci < chars.length - 1) cols.push([false, false, false, false, false, false, false]);
  });
  const pitch = dot + gap;
  const lit = (frame - 4) / 34;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap, ...style }}>
      {[0, 1, 2, 3, 4, 5, 6].map((r) => (
        <div key={r} style={{ display: "flex", gap }}>
          {cols.map((col, c) => {
            if (!col[r]) return <span key={c} style={{ width: dot, height: dot }} />;
            const on = clamp01(lit - c * 0.035);
            const flick = 0.82 + 0.18 * Math.sin((frame + c * 5 + r * 3) / 9);
            return (
              <span
                key={c}
                style={{
                  width: dot,
                  height: dot,
                  borderRadius: "50%",
                  background: `radial-gradient(circle at 36% 32%, #FFE7D2 0%, ${color} 46%, #C2410C 100%)`,
                  boxShadow: on > 0.2 ? `0 0 ${dot * 0.9}px ${hexA(color, 0.95 * on)}, 0 0 ${dot * 2.4}px ${hexA(color, 0.5 * on)}` : "none",
                  opacity: on * flick,
                  transform: `scale(${0.7 + 0.3 * on})`,
                }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
};

// ---------- 品牌标 ----------
export const Brand: React.FC<{ scale?: number; style?: React.CSSProperties }> = ({ scale = 1, style }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 11 * scale, ...style }}>
    <div
      style={{
        width: 36 * scale,
        height: 36 * scale,
        borderRadius: 9 * scale,
        border: `1px solid ${hexA(C.blue, 0.65)}`,
        background: hexA(C.blue, 0.16),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: MONO,
        fontWeight: 700,
        fontSize: 18 * scale,
        color: C.cyan,
        boxShadow: `0 0 22px ${hexA(C.blue, 0.35)}`,
        letterSpacing: -1,
      }}
    >
      &gt;_
    </div>
    <span style={{ fontSize: 22 * scale, fontWeight: 800, letterSpacing: 0.6, color: C.text, whiteSpace: "nowrap" }}>
      许愿式硬件开发
    </span>
    <span
      style={{
        fontSize: 14 * scale,
        fontWeight: 600,
        letterSpacing: 0.6,
        color: "#9CC1FF",
        border: `1px solid ${hexA(C.blue, 0.5)}`,
        background: hexA(C.blue, 0.12),
        padding: `${3 * scale}px ${10 * scale}px`,
        borderRadius: 7 * scale,
        whiteSpace: "nowrap",
        fontFamily: FONT_STACK,
      }}
    >
      AI Agent 赛道
    </span>
  </div>
);