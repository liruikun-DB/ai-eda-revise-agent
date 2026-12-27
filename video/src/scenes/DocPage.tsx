import React from "react";
import { BoardImage } from "./BoardImage";
import { colors } from "../theme";

export const DocPage: React.FC<{ local: number }> = ({ local }) => (
  <div style={{ flex: 1, position: "relative", display: "flex", minWidth: 0 }}>
    <BoardImage file="cli-doc-public.png" local={local} maxWidth={1120} />
    <div
      style={{
        position: "absolute",
        right: 24,
        bottom: 16,
        fontSize: 16,
        color: colors.dim,
        border: `1px solid ${colors.line}`,
        borderRadius: 8,
        padding: "4px 12px",
        backgroundColor: colors.panel,
      }}
    >
      未登录 · 公开页
    </div>
  </div>
);
