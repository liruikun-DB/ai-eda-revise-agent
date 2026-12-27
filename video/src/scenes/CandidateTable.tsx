import React from "react";
import { colors } from "../theme";

const rows = [
  { lcsc: "C5205141", pins: "4 → 4", verdict: "compatible", note: "4 脚功能名归一化后一致", color: colors.green },
  { lcsc: "C6186", pins: "4 → 4", verdict: "review", note: "1 脚功能名不同，需人工确认", color: colors.amber },
  { lcsc: "C725791", pins: "4 → 6", verdict: "incompatible", note: "脚功能全不同 · 封装 SOT-223→SOT-23-6", color: colors.red },
];

export const CandidateTable: React.FC<{ local: number }> = ({ local }) => (
  <div
    style={{
      flex: 1,
      borderRadius: 14,
      border: `1px solid ${colors.line}`,
      backgroundColor: colors.panel,
      padding: 24,
      display: "flex",
      flexDirection: "column",
      gap: 16,
      minWidth: 0,
    }}
  >
    <div style={{ display: "flex", color: colors.dim, fontSize: 18, padding: "0 8px" }}>
      <span style={{ width: 220 }}>候选 C 号</span>
      <span style={{ width: 140 }}>脚数</span>
      <span>逐脚映射结论</span>
    </div>
    {rows.map((r, i) => {
      const visible = local >= i * 14;
      return (
        <div
          key={r.lcsc}
          style={{
            display: "flex",
            alignItems: "center",
            padding: "16px 8px",
            borderTop: `1px solid ${colors.line}`,
            opacity: visible ? 1 : 0,
          }}
        >
          <span style={{ width: 220, fontFamily: "Cascadia Code", fontSize: 20 }}>{r.lcsc}</span>
          <span style={{ width: 140, fontSize: 20, color: colors.dim }}>{r.pins}</span>
          <span style={{ fontSize: 19, color: r.color }}>{r.note}</span>
        </div>
      );
    })}
    <div style={{ marginTop: "auto", color: colors.dim, fontSize: 16 }}>
      脚位、脚名、封装逐项比对；疑点显式标注，不默认通过
    </div>
  </div>
);
