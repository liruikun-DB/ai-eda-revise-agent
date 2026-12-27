import React from "react";
import { Img, staticFile, interpolate } from "remotion";
import { colors } from "../theme";
import filmData from "../data/film.json";

const b = filmData.facts.board555;

export const BoardDetail: React.FC<{ local: number }> = ({ local }) => {
  const reveal = interpolate(local, [0, 24], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div style={{ flex: 1, display: "flex", gap: 20, minWidth: 0, opacity: reveal }}>
      <div
        style={{
          flex: 2,
          borderRadius: 14,
          border: `1px solid ${colors.line}`,
          backgroundColor: colors.panel,
          padding: 16,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minWidth: 0,
        }}
      >
        <Img src={staticFile("images/555-after-power.png")} style={{ width: "100%", display: "block" }} />
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
        <div
          style={{
            borderRadius: 14,
            border: `1px solid ${colors.line}`,
            backgroundColor: colors.panel,
            padding: 14,
            flex: 0.72,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minWidth: 0,
          }}
        >
          <Img src={staticFile("images/555-u1c1-zoom.png")} style={{ width: "100%", display: "block" }} />
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
            borderRadius: 14,
            border: `1px solid ${colors.line}`,
            backgroundColor: colors.panel,
            padding: 14,
          }}
        >
          <Stat label="器件" value={b.components} />
          <Stat label="网络" value={b.nets} />
          <Stat label="走线段" value={b.segments} />
          <Stat label="缝合地孔" value={b.stitchVias} />
          <Stat label="贴盘直角" value={b.rightAngles} />
          <Stat label="非45°斜线" value={b.slopes} />
        </div>
      </div>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
    <span style={{ fontSize: 22, fontWeight: 700, fontFamily: "Noto Sans SC" }}>{value}</span>
    <span style={{ fontSize: 14, color: colors.dim }}>{label}</span>
  </div>
);
