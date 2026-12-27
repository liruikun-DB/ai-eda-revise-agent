import React from "react";
import { interpolate } from "remotion";
import { colors } from "../theme";
import filmData from "../data/film.json";

const meta = filmData.meta;

export const Outro: React.FC<{ local: number }> = ({ local }) => {
  const appear = interpolate(local, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 24,
        opacity: appear,
      }}
    >
      <div style={{ fontSize: 56, fontWeight: 700, textAlign: "center" }}>{meta.title}</div>
      <div style={{ fontSize: 26, color: colors.dim }}>{meta.subtitle}</div>
      <div style={{ fontSize: 18, color: colors.dim, marginTop: 24 }}>
        CLI {meta.cliVersion} · {meta.mode} · 画面均来自真实 CLI 运行
      </div>
    </div>
  );
};
