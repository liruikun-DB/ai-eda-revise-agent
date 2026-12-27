import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { C, FONT_STACK, MONO } from "../theme";
import { Card, easeOut, hexA, ramp, RichText } from "../ui";
import { Badge, ShotTag } from "../Chrome";

const RULES = [
  "Clearance Error",
  "Clearance Error in the same footprint",
  "Physical Error",
  "Differential Pair Error",
  "Connection Error",
  "Netlist Error",
  "Panel Interference",
  "Creepage Error",
];

export const Drc: React.FC = () => {
  const f = useCurrentFrame();
  const ringIn = easeOut(ramp(f, 8, 14));
  const numIn = easeOut(ramp(f, 12, 16));
  const pulseOn = ramp(f, 18, 10);
  const chip1 = easeOut(ramp(f, 128, 11));
  const chip2 = easeOut(ramp(f, 146, 11));

  const rings = [0, 36].map((off) => {
    const ph = ((f + off) % 72) / 72;
    return { scale: 1 + 0.42 * ph, op: (1 - ph) * 0.55 * pulseOn };
  });

  return (
    <>
      {/* 背景：555 成品板压暗做衬 */}
      <Img
        src={staticFile("images/s555-after-power.png")}
        style={{
          position: "absolute",
          left: 360,
          top: 130,
          width: 1240,
          opacity: 0.1 * ringIn,
          filter: "saturate(0.5)",
          maxWidth: "none",
        }}
      />
      <div style={{ position: "absolute", left: 0, right: 0, top: 180, bottom: 0, background: "radial-gradient(ellipse 70% 70% at 50% 50%, rgba(5,7,12,0) 0%, rgba(5,7,12,0.82) 100%)" }} />

      {/* 左：巨大 0 + 绿环 */}
      <div style={{ position: "absolute", left: 84, top: 206, width: 700, height: 592 }}>
        <ShotTag style={{ left: 0, top: 6 }}>PCB_Drc.checkDetailed · 555 呼吸灯板</ShotTag>

        <div style={{ position: "absolute", left: 180, top: 86, width: 340, height: 340, opacity: ringIn }}>
          {/* 扩散脉冲环 */}
          {rings.map((r, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: 340,
                height: 340,
                borderRadius: "50%",
                border: `3px solid ${C.green}`,
                opacity: r.op,
                transform: `scale(${r.scale})`,
              }}
            />
          ))}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 340,
              height: 340,
              borderRadius: "50%",
              border: `4px solid ${hexA(C.green, 0.75)}`,
              background: `radial-gradient(circle at 50% 42%, ${hexA(C.green, 0.16)} 0%, rgba(8,14,22,0.86) 72%)`,
              boxShadow: `0 0 60px ${hexA(C.green, 0.32)}, inset 0 0 46px ${hexA(C.green, 0.16)}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                fontFamily: FONT_STACK,
                fontSize: 236,
                fontWeight: 800,
                lineHeight: 1,
                color: "#EAFFF4",
                textShadow: `0 0 46px ${hexA(C.green, 0.75)}, 0 0 110px ${hexA(C.green, 0.4)}`,
                transform: `scale(${0.7 + 0.3 * numIn})`,
                display: "inline-block",
              }}
            >
              0
            </span>
          </div>
        </div>

        <div style={{ position: "absolute", left: 0, right: 0, top: 452, textAlign: "center", opacity: easeOut(ramp(f, 26, 12)) }}>
          <span style={{ fontSize: 52, fontWeight: 900, letterSpacing: 4, color: "#F2FFF8", textShadow: "0 4px 26px rgba(0,0,0,0.6)" }}>违规</span>
          <span style={{ fontSize: 34, fontWeight: 600, color: "#8FA6BD", marginLeft: 14, letterSpacing: 1 }}>0 violations</span>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 532, textAlign: "center", opacity: easeOut(ramp(f, 40, 12)) }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 26px",
              borderRadius: 999,
              border: `1px solid ${hexA(C.green, 0.55)}`,
              background: hexA(C.green, 0.12),
              fontFamily: MONO,
              fontSize: 30,
              fontWeight: 700,
              color: C.green,
              boxShadow: `0 0 30px ${hexA(C.green, 0.22)}`,
            }}
          >
            state: passed
          </span>
        </div>
      </div>

      {/* 右：8 组规则逐项清零 */}
      <Card style={{ left: 830, top: 206, width: 1006, height: 592, padding: "20px 26px", overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: MONO, fontSize: 15.5, letterSpacing: 2, color: "#62748F" }}>DRC RULE GROUPS · 8 组规则</span>
          <Badge color={C.green}>totalCount 0 · violationCount 0</Badge>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 18 }}>
          {RULES.map((r, i) => {
            const p = easeOut(ramp(f, 20 + i * 7, 10));
            const long = r.length > 26;
            return (
              <div
                key={r}
                style={{
                  width: 464,
                  height: 86,
                  borderRadius: 12,
                  background: "rgba(8,14,24,0.72)",
                  border: "1px solid rgba(62,88,126,0.5)",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "0 18px",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 14}px)`,
                }}
              >
                <span style={{ fontFamily: MONO, fontSize: 15, color: "#4F6382", width: 26 }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ flex: 1, fontSize: long ? 19.5 : 22.5, fontWeight: 600, color: "#C3D3E8", lineHeight: 1.25 }}>{r}</span>
                <span style={{ fontFamily: MONO, fontSize: 30, fontWeight: 700, color: C.green }}>0</span>
                <span style={{ fontSize: 23, fontWeight: 700, color: C.green }}>✓</span>
              </div>
            );
          })}
        </div>

        <div style={{ position: "absolute", left: 26, right: 26, bottom: 20, display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              opacity: chip1,
              transform: `translateY(${(1 - chip1) * 10}px)`,
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 20px",
              borderRadius: 12,
              background: hexA(C.amber, 0.1),
              border: `1px solid ${hexA(C.amber, 0.5)}`,
            }}
          >
            <span style={{ fontSize: 21, fontWeight: 600, color: "#BCD0E4", whiteSpace: "nowrap" }}>同层直角 2 处 · 焊盘内</span>
            <span style={{ fontFamily: MONO, fontSize: 22, fontWeight: 700, color: C.amber, whiteSpace: "nowrap" }}>已核对</span>
          </div>
          <div
            style={{
              opacity: chip2,
              transform: `translateY(${(1 - chip2) * 10}px)`,
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 20px",
              borderRadius: 12,
              background: hexA(C.green, 0.1),
              border: `1px solid ${hexA(C.green, 0.5)}`,
            }}
          >
            <span style={{ fontSize: 21, fontWeight: 600, color: "#BCD0E4", whiteSpace: "nowrap" }}>555 呼吸灯板</span>
            <span style={{ fontFamily: MONO, fontSize: 22, fontWeight: 700, color: C.green, whiteSpace: "nowrap" }}>passed · 0</span>
          </div>
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 20, color: "#7C90AD", whiteSpace: "nowrap" }}>
            <RichText text={"82 段 · 9 孔 · 斜线 [[g:0]]"} />
          </span>
        </div>
      </Card>
    </>
  );
};