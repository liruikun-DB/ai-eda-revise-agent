import React from "react";
import { colors } from "../theme";
import filmData from "../data/film.json";

const roadmap = filmData.facts.roadmap;
const limits = filmData.facts.boundary;

export const Boundary: React.FC<{ local: number }> = ({ local }) => (
  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
    <div style={{ display: "flex", gap: 18, flex: 1, minWidth: 0 }}>
      <Panel title="本轮已实现" color={colors.green} items={roadmap.realized} local={local} delay={0} />
      <Panel title="下一阶段" color={colors.brand} items={roadmap.next} local={local} delay={18} />
    </div>
    <div
      style={{
        borderRadius: 14,
        border: `1px solid ${colors.line}`,
        backgroundColor: colors.panel,
        padding: 16,
        display: "flex",
        gap: 24,
        flexWrap: "wrap",
      }}
    >
      {limits.map((l, i) => (
        <span key={l} style={{ fontSize: 17, color: colors.amber, opacity: local >= 30 + i * 8 ? 1 : 0 }}>
          · {l}
        </span>
      ))}
    </div>
  </div>
);

const Panel: React.FC<{ title: string; color: string; items: string[]; local: number; delay: number }> = ({
  title,
  color,
  items,
  local,
  delay,
}) => (
  <div
    style={{
      flex: 1,
      borderRadius: 14,
      border: `1px solid ${colors.line}`,
      backgroundColor: colors.panel,
      padding: 22,
      display: "flex",
      flexDirection: "column",
      gap: 12,
      minWidth: 0,
    }}
  >
    <div style={{ fontSize: 20, fontWeight: 600, color }}>{title}</div>
    {items.map((it, i) => (
      <div
        key={it}
        style={{
          fontSize: 18,
          color: colors.text,
          opacity: local >= delay + i * 10 ? 1 : 0,
        }}
      >
        {it}
      </div>
    ))}
  </div>
);
