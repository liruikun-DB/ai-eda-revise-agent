import React from "react";
import { useCurrentFrame } from "remotion";
import { C, CURSOR_COLORS, FONT_STACK, MONO } from "../theme";
import { Brand, Cursor, easeOut, hexA, LedText, ramp, RichText } from "../ui";

const CURSORS: { x: number; y: number; c: string; phase: number }[] = [
  { x: 140, y: 540, c: CURSOR_COLORS[0], phase: 3 },
  { x: 286, y: 764, c: CURSOR_COLORS[1], phase: 17 },
  { x: 574, y: 838, c: CURSOR_COLORS[2], phase: 31 },
  { x: 912, y: 806, c: CURSOR_COLORS[3], phase: 47 },
  { x: 1252, y: 826, c: CURSOR_COLORS[4], phase: 59 },
  { x: 1534, y: 742, c: CURSOR_COLORS[5], phase: 71 },
  { x: 1694, y: 512, c: CURSOR_COLORS[6], phase: 83 },
  { x: 1748, y: 330, c: CURSOR_COLORS[7], phase: 97 },
];

export const Outro: React.FC = () => {
  const f = useCurrentFrame();
  const t1 = easeOut(ramp(f, 8, 14));
  const t2 = easeOut(ramp(f, 24, 12));
  const t3 = easeOut(ramp(f, 38, 12));
  const t4 = easeOut(ramp(f, 54, 12));
  const glow = 0.82 + 0.18 * Math.sin(f / 22);

  return (
    <>
      {/* 背景光晕 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1920,
          height: 1080,
          background: `radial-gradient(880px 480px at 50% 42%, ${hexA(C.blue, 0.18 * glow)} 0%, rgba(5,7,12,0) 72%)`,
        }}
      />

      <Brand scale={1.06} style={{ position: "absolute", left: 44, top: 17 }} />

      {/* LED 点阵字 */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 168, display: "flex", justifyContent: "center" }}>
        <LedText text=">_ WISHLIST" frame={f} dot={12} gap={5} />
      </div>

      {/* 大标题 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 332,
          textAlign: "center",
          fontFamily: FONT_STACK,
          fontSize: 92,
          fontWeight: 900,
          letterSpacing: 2,
          lineHeight: 1.15,
          color: "#F5F9FF",
          textShadow: `0 6px 40px rgba(0,0,0,0.7), 0 0 60px ${hexA(C.blue, 0.18 * t1)}`,
          opacity: t1,
          transform: `translateY(${(1 - t1) * 22}px)`,
        }}
      >
        <RichText text={"让 AI，在原工程上[[b:改板]]。"} />
      </div>

      {/* 副标题 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 470,
          textAlign: "center",
          fontSize: 29,
          fontWeight: 500,
          letterSpacing: 1,
          color: "#9DB0C9",
          opacity: t2,
          transform: `translateY(${(1 - t2) * 16}px)`,
        }}
      >
        许愿式硬件开发 · 嘉立创EDA 专业版 CLI · AI Agent 赛道
      </div>

      {/* 命令胶囊 */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 548, display: "flex", justifyContent: "center", opacity: t3, transform: `translateY(${(1 - t3) * 16}px)` }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            padding: "16px 34px",
            borderRadius: 999,
            background: "rgba(8,13,24,0.9)",
            border: `1px solid ${hexA(C.blue, 0.5)}`,
            boxShadow: `0 18px 54px rgba(0,0,0,0.55), 0 0 34px ${hexA(C.blue, 0.22)}`,
            fontFamily: MONO,
            fontSize: 27,
            color: "#E6EEFB",
            letterSpacing: 0.4,
          }}
        >
          <span style={{ color: C.cyan, fontWeight: 700 }}>$</span>
          <span>lceda-pro invoke --session &lt;id&gt; --code-file revise.js</span>
        </div>
      </div>

      {/* 说明 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 654,
          textAlign: "center",
          fontSize: 20.5,
          color: "#7689A5",
          letterSpacing: 0.5,
          opacity: t4,
        }}
      >
        视频画面均来自真实 CLI 运行回包与工程渲染 · 配乐与音效为程序合成
      </div>

      {/* 光标群 */}
      {CURSORS.map((c, i) => (
        <Cursor key={i} x={c.x} y={c.y} color={c.c} frame={f} phase={c.phase} size={38} delay={14 + i * 6} drift={1.25} />
      ))}

      {/* 页脚 */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 34, textAlign: "center", fontSize: 18.5, color: "#5B6E8A", letterSpacing: 1 }}>
        许愿式硬件开发助手 · 嘉立创EDA AI 生态热身赛 · AI Agent 赛道
      </div>
    </>
  );
};