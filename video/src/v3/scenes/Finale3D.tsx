import React from "react";
import { OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { easeInOut, easeOut, hexA, lerp, ramp } from "../ui";
import { ShotTag } from "../Chrome";

const STATS = [
  { at: 34, target: 19, label: "器件", suffix: "", color: "#EAF2FF" },
  { at: 44, target: 15, label: "网络", suffix: "", color: "#EAF2FF" },
  { at: 54, target: 82, label: "段走线", suffix: "", color: C.blueSoft },
  { at: 64, target: 9, label: "个过孔", suffix: "", color: C.cyan },
  { at: 76, target: 0, label: "DRC 违规", suffix: "", color: C.green },
];

export const Finale3D: React.FC = () => {
  const f = useCurrentFrame();
  const sc = 1.05 + 0.045 * easeInOut(ramp(f, 0, 270));
  const tx = lerp(24, -24, easeInOut(ramp(f, 0, 270)));
  const vis = easeOut(ramp(f, 0, 16));

  return (
    <>
      {/* 全屏 3D 转盘实拍 */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, overflow: "hidden", background: "#000" }}>
        <OffthreadVideo
          src={staticFile("video/3d-turntable.mp4")}
          startFrom={4}
          playbackRate={0.8}
          muted
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1920,
            height: 1080,
            objectFit: "cover",
            transform: `translateX(${tx}px) scale(${sc})`,
            mixBlendMode: "screen",
            opacity: 0.96 * vis,
          }}
        />
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 58% 56% at 50% 44%, rgba(5,7,12,0) 0%, rgba(5,7,12,0.62) 78%, rgba(5,7,12,0.92) 100%)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 340, background: "linear-gradient(180deg, rgba(5,7,12,0.97) 0%, rgba(5,7,12,0.86) 38%, rgba(5,7,12,0.42) 72%, rgba(5,7,12,0) 100%)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 380, background: "linear-gradient(0deg, rgba(5,7,12,0.97) 0%, rgba(5,7,12,0.6) 34%, rgba(5,7,12,0) 100%)" }} />
      </div>

      <ShotTag style={{ right: 42, top: 206 }}>pcb_Board 3D 预览 · 嘉立创EDA 专业版 实拍</ShotTag>

      {/* 底部统计条 */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 752, display: "flex", justifyContent: "center", gap: 22 }}>
        {STATS.map((s, i) => {
          const ap = easeOut(ramp(f, s.at, 12));
          const cnt = Math.round(s.target * easeOut(ramp(f, s.at, 30)));
          const isZero = s.target === 0;
          return (
            <div
              key={s.label}
              style={{
                width: 300,
                height: 148,
                borderRadius: 18,
                background: "linear-gradient(180deg, rgba(14,22,38,0.88) 0%, rgba(8,13,24,0.9) 100%)",
                border: `1px solid ${isZero && ap > 0.4 ? hexA(C.green, 0.6) : "rgba(62,90,132,0.55)"}`,
                boxShadow: isZero && ap > 0.4 ? `0 0 34px ${hexA(C.green, 0.2)}` : "0 18px 46px rgba(0,0,0,0.45)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                opacity: ap,
                transform: `translateY(${(1 - ap) * 28}px) scale(${0.92 + 0.08 * ap})`,
              }}
            >
              <span
                style={{
                  fontFamily: MONO,
                  fontSize: 76,
                  fontWeight: 700,
                  lineHeight: 1,
                  color: s.color,
                  textShadow: isZero
                    ? `0 0 30px ${hexA(C.green, 0.65)}`
                    : `0 0 30px ${hexA(i < 2 ? C.blue : s.color, 0.35)}`,
                }}
              >
                {isZero ? (ap > 0.4 ? "0" : "…") : cnt}
              </span>
              <span style={{ fontSize: 23, fontWeight: 600, color: "#9DB0C9", letterSpacing: 0.6 }}>
                {s.label}
                {isZero ? " · 0 飞线" : ""}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
};