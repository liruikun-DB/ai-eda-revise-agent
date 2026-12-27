import { Img, staticFile, interpolate, useCurrentFrame } from "remotion";
import React from "react";
import { colors } from "../theme";

// 通用板图：等比 contain，遮罩按帧逐步显现；local 为段内帧号
export const BoardImage: React.FC<{ file: string; local: number; maxWidth?: number }> = ({
  file,
  local,
  maxWidth = 720,
}) => {
  const reveal = interpolate(local, [0, 24], [0, 1], { extrapolateRight: "clamp" });
  const scale = interpolate(local, [0, 30], [0.96, 1], { extrapolateRight: "clamp" });
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          maxWidth,
          width: "100%",
          borderRadius: 12,
          border: `1px solid ${colors.line}`,
          overflow: "hidden",
          transform: `scale(${scale})`,
          opacity: reveal,
        }}
      >
        <Img
          src={staticFile(`images/${file}`)}
          style={{ width: "100%", display: "block" }}
        />
      </div>
    </div>
  );
};
