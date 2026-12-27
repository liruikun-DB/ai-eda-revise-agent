import React from "react";
import { useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeOut, hexA, ramp } from "../ui";

const TREE: { path: string; desc: string; kind: "dir" | "file"; color: string }[] = [
  { path: "tests/", desc: "夹具 + 3 个案例工程 + Board555 / B3 练习工程", kind: "dir", color: C.blueSoft },
  { path: "docs/reports/", desc: "三份复核报告 · REV-20261220-01 / 02 / 03", kind: "dir", color: C.blueSoft },
  { path: "out/", desc: "方案 · 写入 · 重开 · DRC · 制造证据（全部 JSON 落盘）", kind: "dir", color: C.blueSoft },
  { path: "manufacturing/", desc: "Gerber · BOM · PnP 坐标 · IPC-D-356A · PDF", kind: "dir", color: C.amber },
  { path: "docs/技术笔记.md", desc: "35 条踩坑记录与口径说明", kind: "file", color: C.cyan },
];

const STATS = [
  { at: 12, num: "35", unit: "条", label: "技术笔记", sub: "踩过的坑与定下的口径，逐条写回仓库", color: C.cyan },
  { at: 22, num: "3", unit: "份", label: "复核报告", sub: "case1 / case2 / case3 · 全部与预期一致", color: C.green },
  { at: 32, num: "5 / 5", unit: "", label: "制造资料", sub: "Gerber · BOM · PnP 坐标 · IPC-D-356A · PDF", color: C.amber },
];

const FolderIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg width={30} height={30} viewBox="0 0 30 30" fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round">
    <path d="M3 7.5 C3 6.4 3.9 5.5 5 5.5 H11.5 L14 8.5 H25 C26.1 8.5 27 9.4 27 10.5 V22 C27 23.1 26.1 24 25 24 H5 C3.9 24 3 23.1 3 22 Z" />
  </svg>
);

const FileIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg width={30} height={30} viewBox="0 0 30 30" fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round">
    <path d="M7 3.5 H18 L23.5 9 V26.5 H7 Z" />
    <path d="M18 3.5 V9 H23.5" />
    <path d="M11 15 H19.5 M11 19.5 H19.5" />
  </svg>
);

export const Deliver: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      <Card style={{ left: 84, top: 206, width: 1000, height: 652, padding: "20px 28px", overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: MONO, fontSize: 15.5, letterSpacing: 2, color: "#62748F" }}>REPOSITORY · 交付物</span>
          <span style={{ fontFamily: MONO, fontSize: 15.5, color: "#62748F" }}>ai-eda-revise-agent/</span>
        </div>

        {TREE.map((t, i) => {
          const ap = easeOut(ramp(f, 8 + i * 7, 10));
          return (
            <div
              key={t.path}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                height: 86,
                borderBottom: i < TREE.length - 1 ? "1px solid rgba(60,84,120,0.28)" : "none",
                opacity: ap,
                transform: `translateX(${(1 - ap) * 18}px)`,
              }}
            >
              <div style={{ width: 54, height: 54, borderRadius: 13, background: hexA(t.color, 0.1), border: `1px solid ${hexA(t.color, 0.4)}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                {t.kind === "dir" ? <FolderIcon color={t.color} /> : <FileIcon color={t.color} />}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: MONO, fontSize: 28, fontWeight: 700, color: t.color, letterSpacing: 0.2 }}>{t.path}</div>
                <div style={{ marginTop: 4, fontSize: 21, color: "#90A3BD" }}>{t.desc}</div>
              </div>
            </div>
          );
        })}

        <div style={{ position: "absolute", left: 28, right: 28, bottom: 20, display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ width: 9, height: 9, borderRadius: "50%", background: C.green, boxShadow: `0 0 10px ${C.green}` }} />
          <span style={{ fontSize: 21.5, fontWeight: 600, color: "#B9CADF" }}>换一个 Agent、换一台机器，照着 README 就能复跑</span>
          <span style={{ flex: 1 }} />
          <span style={{ fontFamily: MONO, fontSize: 16, color: "#5E7392" }}>README · 复现说明</span>
        </div>
      </Card>

      {STATS.map((s, i) => {
        const ap = easeOut(ramp(f, s.at, 11));
        const y = 206 + i * 218;
        return (
          <div key={s.label} style={{ position: "absolute", left: 1136, top: y, width: 700, height: 202, opacity: ap, transform: `translateY(${(1 - ap) * 20}px)` }}>
            <Card active={f >= s.at} accent={s.color} style={{ left: 0, top: 0, width: 700, height: 202, padding: "24px 30px", overflow: "hidden" }}>
              <div style={{ position: "absolute", right: -30, top: -40, width: 220, height: 220, borderRadius: "50%", background: `radial-gradient(closest-side, ${hexA(s.color, 0.16)}, rgba(0,0,0,0))` }} />
              <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
                <span style={{ fontFamily: MONO, fontSize: 74, fontWeight: 700, color: s.color, lineHeight: 1, textShadow: `0 0 30px ${hexA(s.color, 0.4)}` }}>{s.num}</span>
                {s.unit ? <span style={{ fontSize: 28, fontWeight: 600, color: "#9DB0C9" }}>{s.unit}</span> : null}
                <span style={{ fontSize: 34, fontWeight: 800, color: "#F2F7FF", marginLeft: 8 }}>{s.label}</span>
              </div>
              <div style={{ marginTop: 16, fontSize: 22, color: "#93A6C0" }}>{s.sub}</div>
            </Card>
          </div>
        );
      })}

      <div style={{ position: "absolute", left: 1140, top: 874, width: 700, fontSize: 19, lineHeight: 1.5, color: "#7E92AE" }}>
        模型接入：豆包桌面端实测 · 3 张改版单链路通过 · 第三方模型未实测
      </div>
    </>
  );
};