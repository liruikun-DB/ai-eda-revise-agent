import React from "react";
import { colors } from "../theme";
import filmData from "../data/film.json";

const files = filmData.facts.mfgFiles;

const ext = ["zip", "xlsx", "xlsx", "356a", "pdf"];

export const MfgCards: React.FC<{ local: number }> = ({ local }) => (
  <div style={{ flex: 1, display: "flex", gap: 18, minWidth: 0 }}>
    {files.map((f, i) => {
      const visible = local >= i * 12;
      return (
        <div
          key={f}
          style={{
            flex: 1,
            borderRadius: 14,
            border: `1px solid ${colors.line}`,
            backgroundColor: colors.panel,
            padding: 20,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            opacity: visible ? 1 : 0,
            transform: visible ? "translateY(0)" : "translateY(14px)",
          }}
        >
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 12,
              border: `1px solid ${colors.line}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
              fontFamily: "Noto Sans SC",
              color: colors.brand,
            }}
          >
            .{ext[i]}
          </div>
          <div style={{ fontSize: 18, textAlign: "center" }}>{f}</div>
        </div>
      );
    })}
  </div>
);
