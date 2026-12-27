import React from "react";
import { colors } from "../theme";
import filmData from "../data/film.json";

type Case = (typeof filmData.facts.cases.items)[number];

const verdictColor: Record<string, string> = {
  compatible: colors.green,
  review: colors.amber,
  incompatible: colors.red,
};

const verdictLabel: Record<string, string> = {
  compatible: "可自动替换",
  review: "需人工确认",
  incompatible: "预检拦下",
};

export const CaseCards: React.FC<{ items: Case[]; local: number }> = ({ items, local }) => (
  <div style={{ flex: 1, display: "flex", gap: 20, minWidth: 0 }}>
    {items.map((c, i) => {
      const visible = local >= i * 14;
      const color = verdictColor[c.precheck] ?? colors.dim;
      return (
        <div
          key={c.id}
          style={{
            flex: 1,
            borderRadius: 14,
            border: `1px solid ${colors.line}`,
            backgroundColor: colors.panel,
            padding: 22,
            opacity: visible ? 1 : 0,
            transform: visible ? "translateY(0)" : "translateY(16px)",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 18, color: colors.dim, fontFamily: "Cascadia Code" }}>
              {c.id}
            </span>
            <span
              style={{
                fontSize: 15,
                color,
                border: `1px solid ${color}`,
                borderRadius: 8,
                padding: "3px 10px",
              }}
            >
              {verdictLabel[c.precheck] ?? c.precheck}
            </span>
          </div>
          <div style={{ fontSize: 22, fontWeight: 600 }}>
            {c.target} <span style={{ color: colors.dim }}>→</span> {c.newLcsc}
          </div>
          <div style={{ fontSize: 17, color: colors.dim }}>
            {c.written ? "写入成功 · 重开仍是新料" : "工程零改动"}
          </div>
          {c.code && (
            <div
              style={{
                fontFamily: "Cascadia Code",
                fontSize: 15,
                color,
                marginTop: "auto",
              }}
            >
              {c.code}
            </div>
          )}
        </div>
      );
    })}
  </div>
);
