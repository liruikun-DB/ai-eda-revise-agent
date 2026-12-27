import React from "react";
import { AbsoluteFill } from "remotion";
import { C, FONT_STACK, MONO } from "./theme";
import { Badge, Cursor, easeOut, hexA, ramp, RichText, stripRich, titleSize } from "./ui";
import { Cap, SceneMeta, STEPS } from "./data";

// ---------- 背景：深色径向渐变 + 点阵 + 暗角 ----------
export const Background: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.bg }}>
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(1100px 640px at 50% -6%, rgba(47,123,255,0.16) 0%, rgba(5,7,12,0) 70%), radial-gradient(900px 520px at 88% 108%, rgba(53,224,194,0.06) 0%, rgba(5,7,12,0) 70%)",
      }}
    />
    <AbsoluteFill
      style={{
        backgroundImage: "radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1.4px)",
        backgroundSize: "34px 34px",
        opacity: 0.55,
        WebkitMaskImage: "radial-gradient(ellipse 78% 72% at 50% 48%, black 18%, transparent 100%)",
        maskImage: "radial-gradient(ellipse 78% 72% at 50% 48%, black 18%, transparent 100%)",
      }}
    />
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse 92% 88% at 50% 48%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)",
      }}
    />
  </AbsoluteFill>
);

// ---------- 顶部：品牌标 + 11 步进度条 ----------
export const Header: React.FC<{ step: number; sinceStart: number }> = ({ step, sinceStart }) => {
  const pop = 1 - easeOut(ramp(sinceStart, 0, 9));
  return (
    <>
      <div style={{ position: "absolute", left: 44, top: 17, display: "flex", alignItems: "center", gap: 11 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 9,
            border: `1px solid ${hexA(C.blue, 0.65)}`,
            background: hexA(C.blue, 0.16),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 18,
            color: C.cyan,
            boxShadow: `0 0 22px ${hexA(C.blue, 0.35)}`,
            letterSpacing: -1,
          }}
        >
          &gt;_
        </div>
        <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: 0.6, color: C.text, whiteSpace: "nowrap" }}>
          许愿式硬件开发
        </span>
        <span
          style={{
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: 0.6,
            color: "#9CC1FF",
            border: `1px solid ${hexA(C.blue, 0.5)}`,
            background: hexA(C.blue, 0.12),
            padding: "3px 10px",
            borderRadius: 7,
            whiteSpace: "nowrap",
            fontFamily: FONT_STACK,
          }}
        >
          AI Agent 赛道
        </span>
      </div>

      {step >= 0 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 23,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: 13,
          }}
        >
          {STEPS.map((label, i) => {
            const state = step === 0 ? "done" : i < step - 1 ? "done" : i === step - 1 ? "now" : "todo";
            const isNow = state === "now";
            const isDone = state === "done";
            return (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: MONO,
                    fontSize: isDone ? 12.5 : 12,
                    fontWeight: 700,
                    lineHeight: 1,
                    background: isNow ? C.blue : isDone ? hexA(C.green, 0.14) : "transparent",
                    border: isNow
                      ? `1px solid #8AB8FF`
                      : isDone
                        ? `1px solid ${hexA(C.green, 0.6)}`
                        : `1px solid #2A3A55`,
                    color: isNow ? "#FFFFFF" : isDone ? C.green : "#5E6F89",
                    boxShadow: isNow
                      ? `0 0 0 4px ${hexA(C.blue, 0.18)}, 0 0 20px ${hexA(C.blue, 0.85)}`
                      : "none",
                    transform: isNow ? `scale(${1 + 0.22 * pop})` : undefined,
                  }}
                >
                  {isDone ? "✓" : i + 1}
                </div>
                <span
                  style={{
                    fontSize: 15.5,
                    fontWeight: isNow ? 700 : 500,
                    color: isNow ? "#FFFFFF" : isDone ? "#8A9BB4" : "#5C6D86",
                    whiteSpace: "nowrap",
                    letterSpacing: 0.2,
                  }}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </>
  );
};

// ---------- 居中大标题 + 灰色副标题（支持同场内切换） ----------
export const TitleBlock: React.FC<{ scene: SceneMeta; local: number }> = ({ scene, local }) => {
  const segs = typeof scene.title === "string" ? [{ at: 0, title: scene.title, sub: scene.sub ?? "" }] : scene.title;
  let idx = 0;
  for (let i = 0; i < segs.length; i++) if (local >= segs[i].at) idx = i;
  const seg = segs[idx];
  const fs = titleSize(stripRich(seg.title));
  const p = easeOut(ramp(local, seg.at, 11));
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 60,
        top: 72,
        textAlign: "center",
        opacity: p,
        transform: `translateY(${(1 - p) * 12}px)`,
      }}
    >
      <div
        style={{
          fontSize: fs,
          fontWeight: 800,
          letterSpacing: 1.2,
          lineHeight: 1.16,
          whiteSpace: "nowrap",
          textShadow: "0 4px 28px rgba(0,0,0,0.62)",
        }}
      >
        <RichText text={seg.title} />
      </div>
      <div style={{ marginTop: 9, fontSize: 25, fontWeight: 500, color: "#93A4BD", letterSpacing: 0.5 }}>
        {seg.sub}
      </div>
    </div>
  );
};

// ---------- 底部字幕胶囊 ----------
export const CaptionBar: React.FC<{ captions: Cap[]; local: number }> = ({ captions, local }) => {
  let idx = -1;
  for (let i = 0; i < captions.length; i++) if (local >= captions[i].at) idx = i;
  if (idx < 0) return null;
  const cap = captions[idx];
  const p = easeOut(ramp(local, cap.at, 8));
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 46,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        key={idx}
        style={{
          opacity: p,
          transform: `translateY(${(1 - p) * 14}px) scale(${0.94 + 0.06 * p})`,
          background: "rgba(7,11,19,0.88)",
          border: "1px solid rgba(110,140,190,0.22)",
          borderRadius: 18,
          padding: "12px 36px",
          fontSize: 34,
          fontWeight: 700,
          letterSpacing: 0.8,
          boxShadow: "0 14px 44px rgba(0,0,0,0.55)",
          whiteSpace: "nowrap",
          lineHeight: 1.3,
        }}
      >
        <RichText text={cap.text} />
      </div>
    </div>
  );
};

// ---------- 右下角小脚注 ----------
export const Footnote: React.FC<{ text: string }> = ({ text }) => (
  <div
    style={{
      position: "absolute",
      right: 40,
      bottom: 13,
      fontFamily: MONO,
      fontSize: 15,
      color: "#566780",
      letterSpacing: 0.2,
      whiteSpace: "nowrap",
    }}
  >
    {text}
  </div>
);

// ---------- 通用小件：左上角机位标签 / 指标胶囊 ----------
export const ShotTag: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      position: "absolute",
      display: "inline-flex",
      alignItems: "center",
      gap: 9,
      padding: "8px 16px",
      borderRadius: 10,
      background: "rgba(7,11,19,0.82)",
      border: "1px solid rgba(90,120,170,0.32)",
      fontFamily: MONO,
      fontSize: 17,
      color: "#A9BBD4",
      letterSpacing: 0.3,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    <span style={{ width: 8, height: 8, borderRadius: "50%", background: C.cyan, boxShadow: `0 0 10px ${C.cyan}` }} />
    {children}
  </div>
);

export const StatPill: React.FC<{ value: React.ReactNode; unit?: string; label?: string; color?: string; style?: React.CSSProperties }> = ({
  value,
  unit,
  label,
  color = C.blue,
  style,
}) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "baseline",
      gap: 8,
      padding: "10px 22px",
      borderRadius: 999,
      background: "rgba(9,14,24,0.9)",
      border: `1px solid ${hexA(color, 0.42)}`,
      boxShadow: `0 10px 34px ${hexA(color, 0.14)}`,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {label ? <span style={{ fontSize: 19, color: "#8FA0B9", fontWeight: 500 }}>{label}</span> : null}
    <span style={{ fontFamily: MONO, fontSize: 34, fontWeight: 700, color, lineHeight: 1 }}>{value}</span>
    {unit ? <span style={{ fontSize: 19, color: "#8FA0B9", fontWeight: 500 }}>{unit}</span> : null}
  </div>
);

export { Badge, Cursor };