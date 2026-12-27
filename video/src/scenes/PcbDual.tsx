import React from "react";
import { Img, staticFile, interpolate } from "remotion";
import { colors } from "../theme";
import filmData from "../data/film.json";

const b3 = filmData.facts.b3;
const b555 = filmData.facts.board555;

export const PcbDual: React.FC<{ local: number }> = ({ local }) => {
  const reveal = interpolate(local, [0, 24], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div style={{ flex: 1, display: "flex", gap: 20, minWidth: 0, opacity: reveal }}>
      <BoardCard
        file="b3-routed-crop.png"
        title="B3 最小闭环"
        stats={[`${b3.components} 器件`, `${b3.nets} 网络`, `${b3.lines} 线`, `${b3.vias} 孔`]}
      />
      <BoardCard
        file="555-after-power.png"
        title="555 呼吸灯板"
        stats={[`${b555.components} 器件`, `${b555.nets} 网络`, `${b555.segments} 段`, `${b555.vias} 孔`]}
      />
    </div>
  );
};

const BoardCard: React.FC<{ file: string; title: string; stats: string[] }> = ({ file, title, stats }) => (
  <div
    style={{
      flex: 1,
      borderRadius: 14,
      border: `1px solid ${colors.line}`,
      backgroundColor: colors.panel,
      padding: 16,
      display: "flex",
      flexDirection: "column",
      gap: 12,
      minWidth: 0,
    }}
  >
    <div style={{ fontSize: 20, fontWeight: 600 }}>{title}</div>
    <div style={{ flex: 1, borderRadius: 10, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Img src={staticFile(`images/${file}`)} style={{ width: "100%", display: "block" }} />
    </div>
    <div style={{ display: "flex", gap: 16, color: colors.dim, fontSize: 17, fontFamily: "Cascadia Code" }}>
      {stats.map((s) => (
        <span key={s}>{s}</span>
      ))}
    </div>
  </div>
);
