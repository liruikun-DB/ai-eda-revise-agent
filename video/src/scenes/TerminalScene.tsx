import React from "react";
import { colors } from "../theme";

type Line = string;

// 终端命令行 + 回包行逐行显现；true 绿 / false 红
export const TerminalScene: React.FC<{ command: string; lines: Line[]; local: number }> = ({
  command,
  lines,
  local,
}) => {
  return (
    <div
      style={{
        flex: 1,
        borderRadius: 12,
        border: `1px solid ${colors.line}`,
        backgroundColor: colors.panel,
        padding: 24,
        fontFamily: "Cascadia Code",
        fontSize: 22,
        display: "flex",
        flexDirection: "column",
        gap: 12,
        minWidth: 0,
      }}
    >
      <div style={{ color: colors.ai }}>❯ {command}</div>
      {lines.map((line, i) => {
        const visible = local >= i * 8;
        if (!visible) return null;
        return <LineRow key={i} text={line} />;
      })}
      <div style={{ color: colors.dim }}>▌</div>
    </div>
  );
};

const LineRow: React.FC<{ text: string }> = ({ text }) => {
  const m = text.match(/^([^:]+):\s*(.*)$/);
  let key = text;
  let val = "";
  if (m) {
    key = m[1].trim();
    val = m[2].trim();
  }
  const valColor = val === "true" ? colors.green : val === "false" ? colors.red : colors.dim;
  return (
    <div style={{ display: "flex", gap: 16 }}>
      <span style={{ color: colors.dim }}>{key}</span>
      <span style={{ color: valColor }}>{val}</span>
    </div>
  );
};
