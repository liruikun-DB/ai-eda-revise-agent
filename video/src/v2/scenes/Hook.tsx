import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { C, CURSOR_COLORS, MONO } from "../theme";
import { Brand, Cursor, easeInOut, easeOut, hexA, ramp } from "../ui";

// 片头：555 板 3D 预览实拍（真实 EDA 3D 转盘录制）+ 品牌区大字标题
export const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const p = f / 210;
  const e = easeInOut(p);
  const s = 0.68 + 0.055 * e;
  const tx = 606 - 44 * e;
  const ty = 72 - 20 * e;
  const fade = easeOut(ramp(f, 0, 14));

  const line = (at: number) => {
    const t = easeOut(ramp(f, at, 14));
    return { opacity: t, transform: `translateY(${(1 - t) * 26}px)` } as React.CSSProperties;
  };

  const chips = ["不改封装", "不改布线", "写完重开复核"];
  const cursors: Array<{ x: number; y: number; ph: number; d: number }> = [
    { x: 1010, y: 238, ph: 3, d: 20 },
    { x: 1470, y: 196, ph: 31, d: 26 },
    { x: 1636, y: 508, ph: 57, d: 32 },
    { x: 906, y: 640, ph: 82, d: 38 },
    { x: 1362, y: 776, ph: 109, d: 44 },
    { x: 1736, y: 392, ph: 137, d: 50 },
    { x: 1160, y: 828, ph: 161, d: 56 },
  ];

  return (
    <AbsoluteFill style={{ opacity: fade }}>
      {/* 板后的蓝色氛围光 */}
      <AbsoluteFill
        style={{
          background: "radial-gradient(620px 440px at 1260px 470px, rgba(47,123,255,0.30) 0%, rgba(5,7,12,0) 72%)",
        }}
      />

      {/* 3D 实拍（纯黑底，screen 混合融入背景） */}
      <OffthreadVideo
        src={staticFile("video/3d-turntable.mp4")}
        muted
        startFrom={2}
        playbackRate={1}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1920,
          height: 1080,
          transformOrigin: "0 0",
          transform: `translate(${tx}px, ${ty}px) scale(${s})`,
          mixBlendMode: "screen",
          filter: "brightness(1.08) contrast(1.05) saturate(1.06)",
        }}
      />

      {/* 左侧压暗，给标题留净空 */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(90deg, rgba(5,7,12,0.97) 0%, rgba(5,7,12,0.9) 24%, rgba(5,7,12,0.42) 44%, rgba(5,7,12,0) 60%)",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(5,7,12,0.85) 0%, rgba(5,7,12,0) 15%, rgba(5,7,12,0) 82%, rgba(5,7,12,0.85) 100%)",
        }}
      />

      {/* 光标群 */}
      {cursors.map((c, i) => (
        <Cursor key={i} x={c.x} y={c.y} color={CURSOR_COLORS[i % CURSOR_COLORS.length]} frame={f} phase={c.ph} delay={c.d} size={36} />
      ))}

      {/* 品牌 */}
      <Brand scale={1.12} style={{ position: "absolute", left: 56, top: 30 }} />

      {/* 主标题 */}
      <div style={{ position: "absolute", left: 104, top: 248 }}>
        <div style={{ fontSize: 88, fontWeight: 800, lineHeight: 1.14, letterSpacing: 3, ...line(8) }}>换一颗料，</div>
        <div style={{ fontSize: 100, fontWeight: 900, lineHeight: 1.14, letterSpacing: 3, marginTop: 2, ...line(16) }}>
          <span style={{ color: C.blue, textShadow: `0 0 42px ${hexA(C.blue, 0.55)}` }}>不重画</span>一块板。
        </div>
      </div>

      {/* 副标题 + 三条约束 */}
      <div style={{ position: "absolute", left: 108, top: 540, opacity: easeOut(ramp(f, 34, 14)) }}>
        <div style={{ width: 74, height: 4, borderRadius: 2, background: C.blue, boxShadow: `0 0 18px ${hexA(C.blue, 0.9)}` }} />
        <div style={{ marginTop: 22, fontSize: 31, fontWeight: 500, color: "#B4C3D9", letterSpacing: 1 }}>
          许愿式硬件开发 · 让 AI 在原工程上改版，而不是重画
        </div>
      </div>
      <div style={{ position: "absolute", left: 108, top: 648, display: "flex", gap: 16 }}>
        {chips.map((t, i) => {
          const q = easeOut(ramp(f, 48 + i * 9, 10));
          return (
            <div
              key={t}
              style={{
                opacity: q,
                transform: `translateY(${(1 - q) * 12}px)`,
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "11px 24px",
                borderRadius: 999,
                background: "rgba(12,18,31,0.86)",
                border: "1px solid rgba(84,116,168,0.5)",
                fontSize: 25,
                fontWeight: 600,
                color: "#D6E2F2",
                letterSpacing: 0.8,
              }}
            >
              <span style={{ width: 9, height: 9, borderRadius: "50%", background: C.cyan, boxShadow: `0 0 10px ${C.cyan}` }} />
              {t}
            </div>
          );
        })}
      </div>

      {/* 左下角机位说明 */}
      <div
        style={{
          position: "absolute",
          left: 108,
          bottom: 52,
          fontFamily: MONO,
          fontSize: 18,
          color: "#6C7E98",
          letterSpacing: 0.4,
          opacity: easeOut(ramp(f, 26, 14)),
        }}
      >
        画面 · 555 呼吸灯板 3D 预览实拍（嘉立创EDA 专业版）｜ 19 器件 · 15 网络 · 82 段走线 · DRC 0
      </div>
    </AbsoluteFill>
  );
};