import React from "react";
import { colors } from "../theme";
import filmData from "../data/film.json";

const tree = filmData.facts.deliverTree;

export const DeliverTree: React.FC<{ local: number }> = ({ local }) => (
  <div
    style={{
      flex: 1,
      borderRadius: 14,
      border: `1px solid ${colors.line}`,
      backgroundColor: colors.panel,
      padding: 26,
      display: "flex",
      flexDirection: "column",
      gap: 16,
      justifyContent: "center",
      minWidth: 0,
    }}
  >
    {tree.map((line, i) => (
      <div
        key={line}
        style={{
          fontFamily: "Cascadia Code",
          fontSize: 19,
          display: "flex",
          gap: 12,
          opacity: local >= i * 14 ? 1 : 0,
        }}
      >
        <span style={{ color: colors.brand }}>├</span>
        <span>{line}</span>
      </div>
    ))}
    <div style={{ marginTop: 10, color: colors.dim, fontSize: 17 }}>
      模型接入：{filmData.facts.model.provider} · {filmData.facts.model.orders} 张改版单链路通过 · 其他模型{filmData.facts.model.otherModels}
    </div>
  </div>
);
