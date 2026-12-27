import React from "react";
import { colors } from "../theme";
import filmData from "../data/film.json";

const b3 = filmData.facts.b3;

export const DrcPanel: React.FC<{ local: number }> = ({ local }) => {
  const visible = local >= 10;
  return (
    <div
      style={{
        flex: 1,
        borderRadius: 14,
        border: `1px solid ${colors.line}`,
        backgroundColor: colors.panel,
        padding: 28,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 24,
        minWidth: 0,
        opacity: visible ? 1 : 0,
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
        <span style={{ fontSize: 64, fontWeight: 700, color: colors.green }}>passed</span>
        <span style={{ fontSize: 22, color: colors.dim }}>checkDetailed 全规则跑完</span>
      </div>
      <div style={{ display: "flex", gap: 40 }}>
        <Metric label="违规项" value="0" color={colors.green} />
        <Metric label="走线" value={String(b3.lines)} />
        <Metric label="过孔" value={String(b3.vias)} />
        <Metric label="层数" value={String(b3.layers)} />
      </div>
      <div style={{ color: colors.dim, fontSize: 17 }}>
        仅 B3 与 555 两块闭环板 DRC 清零；三案例板保留夹具基线 Netlist Error
      </div>
    </div>
  );
};

const Metric: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <span style={{ fontSize: 40, fontWeight: 700, color: color ?? colors.text, fontFamily: "Noto Sans SC" }}>
      {value}
    </span>
    <span style={{ fontSize: 17, color: colors.dim }}>{label}</span>
  </div>
);
