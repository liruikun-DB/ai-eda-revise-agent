import React from "react";
import { colors } from "../theme";

const checks = [
  { key: "written", label: "写入工程" },
  { key: "landed", label: "落盘确认" },
  { key: "netsIntact", label: "网表完整" },
  { key: "reopenOk", label: "重开仍在" },
];

export const LandCard: React.FC<{ local: number }> = ({ local }) => (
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
      gap: 20,
      minWidth: 0,
    }}
  >
    {checks.map((c, i) => (
      <div
        key={c.key}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          opacity: local >= i * 14 ? 1 : 0,
        }}
      >
        <span
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            border: `1px solid ${colors.green}`,
            color: colors.green,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 700,
          }}
        >
          ✓
        </span>
        <span style={{ fontSize: 22 }}>{c.label}</span>
        <span style={{ fontFamily: "Cascadia Code", color: colors.green, marginLeft: "auto" }}>true</span>
      </div>
    ))}
  </div>
);
