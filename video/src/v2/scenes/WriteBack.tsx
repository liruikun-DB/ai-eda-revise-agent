import React from "react";
import { useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeOut, hexA, ramp, RichText, TLine, Term } from "../ui";

const LINES: TLine[] = [
  { at: 12, kind: "cmd", text: "node apply-revision.js --order order.json --session 7f3a2c1", cps: 1.9 },
  { at: 36, kind: "ok", text: 'ok: true · stage: "done" · saved: true', cps: 2.4 },
  { at: 56, kind: "json", text: "checks: {", cps: 4 },
  { at: 60, kind: "json", text: "  partLanded: true,", cps: 3 },
  { at: 74, kind: "json", text: "  onlyTargetComponentChanged: true,", cps: 3 },
  { at: 92, kind: "json", text: "  netsIntact: true,", cps: 3 },
  { at: 104, kind: "json", text: "  netsTouched: [],", cps: 3 },
  { at: 116, kind: "json", text: "}", cps: 4 },
  { at: 128, kind: "dim", text: "# 关会话，再重开读回", cps: 3 },
  { at: 140, kind: "cmd", text: "U1.lcsc: C2891839 → C5205141 · nets unchanged", cps: 2.1 },
  { at: 164, kind: "ok", text: "reopenOk: true · 替换落盘，网表未变", cps: 2.4 },
];

const CHECKS = [
  { at: 58, label: "checks.partLanded", zh: "目标器件 U1 已替换并保存" },
  { at: 146, label: "checks.onlyTargetComponentChanged", zh: "只有目标器件发生变化" },
  { at: 166, label: "checks.netsIntact", zh: "4 条网络连接一条没动" },
  { at: 184, label: "reopenOk", zh: "关会话重开读回：U1 → C5205141" },
];

export const WriteBack: React.FC = () => {
  const f = useCurrentFrame();
  const concl = easeOut(ramp(f, 224, 12));

  return (
    <>
      <Term
        frame={f}
        lines={LINES}
        fontSize={21.5}
        lineHeight={1.66}
        title="apply-revision.js — 写回原理图"
        status="stage: done"
        style={{ left: 84, top: 206, width: 900, height: 652 }}
      />

      {CHECKS.map((c, i) => {
        const x = 1016 + (i % 2) * (398 + 24);
        const y = 206 + Math.floor(i / 2) * (252 + 22);
        const p = easeOut(ramp(f, c.at, 11));
        const tick = easeOut(ramp(f, c.at + 5, 10));
        return (
          <div
            key={c.label}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 398,
              height: 252,
              opacity: p,
              transform: `translateY(${(1 - p) * 20}px) scale(${0.94 + 0.06 * p})`,
            }}
          >
            <Card active={f >= c.at} accent={C.green} style={{ left: 0, top: 0, width: 398, height: 252, padding: "20px 24px", overflow: "hidden" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontFamily: MONO, fontSize: 14, color: "#4E6382" }}>0{i + 1}</span>
                <span style={{ fontFamily: MONO, fontSize: 16.5, color: "#7E92AE", whiteSpace: "nowrap" }}>{c.label}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
                <span style={{ fontFamily: MONO, fontSize: 76, fontWeight: 700, color: C.green, lineHeight: 1, textShadow: `0 0 30px ${hexA(C.green, 0.45)}` }}>
                  true
                </span>
                <div
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: "50%",
                    background: hexA(C.green, 0.16),
                    border: `2px solid ${hexA(C.green, 0.85)}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: C.green,
                    fontSize: 32,
                    fontWeight: 700,
                    transform: `scale(${0.4 + 0.6 * tick})`,
                    boxShadow: `0 0 ${22 * tick}px ${hexA(C.green, 0.4)}`,
                  }}
                >
                  ✓
                </div>
              </div>
              <div style={{ marginTop: 14, fontSize: 21, fontWeight: 600, color: "#B4C5DA" }}>{c.zh}</div>
            </Card>
          </div>
        );
      })}

      {/* 结论条 */}
      <div
        style={{
          position: "absolute",
          left: 1016,
          top: 752,
          width: 820,
          height: 96,
          borderRadius: 16,
          background: hexA(C.green, 0.1),
          border: `1px solid ${hexA(C.green, 0.5)}`,
          boxShadow: `0 16px 44px ${hexA(C.green, 0.14)}`,
          display: "flex",
          alignItems: "center",
          padding: "0 28px",
          gap: 16,
          opacity: concl,
          transform: `translateY(${(1 - concl) * 16}px)`,
        }}
      >
        <span style={{ fontFamily: MONO, fontSize: 15, letterSpacing: 2, color: C.green, padding: "4px 10px", border: `1px solid ${hexA(C.green, 0.5)}`, borderRadius: 7 }}>
          结论
        </span>
        <span style={{ fontSize: 31, fontWeight: 800, color: "#F2F8FF", letterSpacing: 0.4 }}>
          <RichText text={"重开后[[g:网表未变]] → 替换落盘成功"} />
        </span>
      </div>
    </>
  );
};