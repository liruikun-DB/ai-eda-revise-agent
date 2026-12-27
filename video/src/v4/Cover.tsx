import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C, FONT_STACK, MONO } from "./theme";
import { Fonts } from "../Fonts";
import { Background } from "./Chrome";
import { Brand, hexA } from "./ui";

export const CoverV4: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.bg, color: C.text, fontFamily: FONT_STACK, overflow: "hidden" }}>
    <Fonts />
    <Background />

    {/* 右上角角标 */}
    <div style={{ position: "absolute", right: 72, top: 62, display: "flex", alignItems: "center", gap: 12 }}>
      <span style={{ fontFamily: MONO, fontSize: 19, color: "#8FA6C4", letterSpacing: 1 }}>嘉立创EDA CLI · 中文宣发片</span>
      <span style={{ width: 8, height: 8, borderRadius: "50%", background: C.cyan, boxShadow: `0 0 12px ${C.cyan}` }} />
      <span style={{ fontFamily: MONO, fontSize: 19, color: "#8FA6C4" }}>140s</span>
    </div>

    {/* 左侧：真实布线板图主视觉 */}
    <div
      style={{
        position: "absolute",
        left: 72,
        top: 156,
        width: 1010,
        height: 760,
        borderRadius: 26,
        overflow: "hidden",
        border: `1px solid ${hexA(C.blue, 0.45)}`,
        background: "radial-gradient(760px 460px at 48% 48%, rgba(22,38,70,0.95) 0%, rgba(5,8,14,0.99) 78%)",
        boxShadow: `0 40px 120px rgba(0,0,0,0.65), 0 0 0 1px ${hexA(C.blue, 0.16)}, 0 0 90px ${hexA(C.blue, 0.2)}`,
        transform: "rotate(-1.2deg)",
      }}
    >
      <Img
        src={staticFile("images/v4/v4-routed-top.png")}
        style={{ position: "absolute", left: 0, top: 72, width: 1010, height: 551, objectFit: "contain" }}
      />
      <div style={{ position: "absolute", left: 24, top: 22, display: "flex", alignItems: "center", gap: 10, fontFamily: MONO, fontSize: 18, color: "#A9BBD4" }}>
        <span style={{ width: 9, height: 9, borderRadius: "50%", background: C.cyan, boxShadow: `0 0 12px ${C.cyan}` }} />
        V4Route555 · startAutoRouting 真实板图（纯顶层）
      </div>
      <div style={{ position: "absolute", right: 24, top: 22, fontFamily: MONO, fontSize: 17, color: "#7F93AF" }}>
        44 飞线 → 0 · 137 段走线 · 3 过孔
      </div>
      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          bottom: 24,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "13px 18px",
          borderRadius: 12,
          background: "rgba(6,10,18,0.86)",
          border: "1px solid rgba(90,120,170,0.32)",
          fontFamily: MONO,
          fontSize: 17,
          color: "#BFD8FF",
        }}
      >
        <span>&gt; eda.pcb_Document.startAutoRouting() → completed</span>
        <span style={{ color: C.green }}>自动布线 beta · 终态经人工整改</span>
      </div>
    </div>

    {/* 右侧标题区 */}
    <div style={{ position: "absolute", left: 1132, top: 160, width: 740 }}>
      <Brand scale={1.22} />
      <div style={{ marginTop: 62, fontSize: 22, fontWeight: 700, letterSpacing: 2.2, color: C.cyan, fontFamily: MONO }}>
        WISHLIST-DRIVEN HARDWARE · 555
      </div>
      <div style={{ marginTop: 20, fontSize: 92, fontWeight: 900, lineHeight: 1.14, letterSpacing: 2, whiteSpace: "nowrap", textShadow: "0 8px 40px rgba(0,0,0,0.6)" }}>
        从一张空白工程，
      </div>
      <div
        style={{
          fontSize: 104,
          fontWeight: 900,
          lineHeight: 1.16,
          letterSpacing: 3,
          whiteSpace: "nowrap",
          background: `linear-gradient(92deg, #FFFFFF 0%, #9FC8FF 42%, ${C.cyan} 100%)`,
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          filter: "drop-shadow(0 8px 34px rgba(62,134,255,0.28))",
        }}
      >
        画到能出板。
      </div>
      <div style={{ marginTop: 26, fontSize: 31, fontWeight: 600, color: "#C3D3E8", lineHeight: 1.55 }}>
        555 呼吸灯板 · AI 用嘉立创EDA CLI 从零画完
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 40 }}>
        {["真实 CLI 回包", "真实工程截图", "原理图 / 布线逐条生长", "3D 预览录屏"].map((t) => (
          <span
            key={t}
            style={{
              fontSize: 21,
              fontWeight: 600,
              color: "#DCE8F8",
              padding: "9px 18px",
              borderRadius: 999,
              border: `1px solid ${hexA(C.blue, 0.42)}`,
              background: hexA(C.blue, 0.1),
            }}
          >
            {t}
          </span>
        ))}
      </div>
    </div>

    {/* 底部信息 */}
    <div style={{ position: "absolute", left: 76, right: 76, bottom: 44, display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid rgba(80,112,165,0.28)", paddingTop: 20 }}>
      <span style={{ fontSize: 23, fontWeight: 700, color: "#A9BBD4", letterSpacing: 0.6 }}>许愿式硬件开发 · AI Agent 赛道</span>
      <span style={{ fontFamily: MONO, fontSize: 19, color: "#6F819C" }}>一键一句话 → spec → 原理图 → 布局 → 布线 → 整改 → DRC → 出板</span>
    </div>
  </AbsoluteFill>
);