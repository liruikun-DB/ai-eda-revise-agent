import React from "react";
import { useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeOut, hexA, ramp, TLine, Term } from "../ui";

const LINES: TLine[] = [
  { at: 14, kind: "dim", text: "# 客户原话", cps: 3 },
  { at: 22, kind: "quote", text: "“U1 的 AMS1117-3.3 买不到了，换一颗能直代的，别改板子。”", cps: 2.2 },
  { at: 74, kind: "head", text: "order.json", cps: 2.5 },
  { at: 82, kind: "json", text: "{", cps: 4 },
  { at: 86, kind: "json", text: '  "target":     "U1",', cps: 3.5 },
  { at: 96, kind: "json", text: '  "old":        "AMS1117-3.3 · C2891839",', cps: 3.5 },
  { at: 106, kind: "json", text: '  "candidate":  "C5205141",', cps: 3.5 },
  { at: 116, kind: "json", text: '  "constraint": ["不改封装", "不改布线"]', cps: 3.5 },
  { at: 130, kind: "json", text: "}", cps: 4 },
  { at: 148, kind: "ok", text: "改版单落盘 → plan-revision.ps1 读它开工", cps: 2.2 },
];

const STEPS = [
  { n: "01", t: "需求 → 改版单" },
  { n: "02", t: "读工程 · 判脚位" },
  { n: "03", t: "写回 · 重开复核" },
  { n: "04", t: "PCB 闭环 · 出板" },
];

const FIELDS = [
  { at: 42, label: "目标位号", value: "U1", desc: "AMS1117-3.3 · C2891839 · SOT-223（4 脚）" },
  { at: 84, label: "候选料号", value: "C5205141", desc: "AMS1117-3.3V 0.8A 15V · JSMSEMI(杰盛微) · SOT-223" },
  { at: 124, label: "约束", value: "不改封装 · 不改布线", desc: "不换封装、不重画布线，只做最小增量替换" },
];

export const Request: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      <Term frame={f} lines={LINES} fontSize={23.5} lineHeight={1.72} title="改版单 — order.json"
        status="plan-revision 待命" style={{ left: 84, top: 206, width: 1000, height: 652 }} />

      {/* 右：改版流水线 */}
      <Card style={{ left: 1112, top: 206, width: 724, height: 322, padding: "20px 24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: MONO, fontSize: 14.5, letterSpacing: 2, color: "#62748F" }}>REVISION PIPELINE</span>
          <span style={{ fontFamily: MONO, fontSize: 14.5, color: "#62748F" }}>4 步 · 全部留证据</span>
        </div>
        <div style={{ marginTop: 12 }}>
          {STEPS.map((s, i) => {
            const ap = easeOut(ramp(f, 12 + i * 7, 10));
            const isNow = i === 0;
            return (
              <div
                key={s.n}
                style={{
                  opacity: ap * (i === 0 ? 1 : 0.72),
                  transform: `translateX(${(1 - ap) * 14}px)`,
                  height: 57,
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "0 12px",
                  borderRadius: 10,
                  background: isNow ? hexA(C.blue, 0.1) : "transparent",
                  borderLeft: `3px solid ${isNow ? C.blue : "rgba(62,84,120,0.5)"}`,
                  marginBottom: 3,
                }}
              >
                <span style={{ fontFamily: MONO, fontSize: 18, fontWeight: 700, color: isNow ? C.blueSoft : "#5F7089", width: 30 }}>{s.n}</span>
                <span style={{ fontSize: 25, fontWeight: isNow ? 700 : 500, color: isNow ? "#EAF2FE" : "#90A2BA" }}>{s.t}</span>
                <span style={{ flex: 1 }} />
                <span
                  style={{
                    fontSize: 16.5,
                    fontWeight: 600,
                    padding: "3px 12px",
                    borderRadius: 999,
                    color: isNow ? C.blueSoft : "#63758E",
                    border: `1px solid ${isNow ? hexA(C.blue, 0.5) : "rgba(70,92,130,0.45)"}`,
                    background: isNow ? hexA(C.blue, 0.12) : "transparent",
                  }}
                >
                  {isNow ? "进行中" : "待运行"}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 右：三要素 */}
      <Card style={{ left: 1112, top: 548, width: 724, height: 310, padding: "20px 24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: MONO, fontSize: 14.5, letterSpacing: 2, color: "#62748F" }}>ORDER · 三要素</span>
          <span style={{ fontFamily: MONO, fontSize: 14.5, color: "#62748F" }}>缺一项都不开工</span>
        </div>
        {FIELDS.map((fld, i) => {
          const ap = easeOut(ramp(f, fld.at, 11));
          return (
            <div key={fld.label} style={{ marginTop: i === 0 ? 16 : 13, opacity: ap, transform: `translateX(${(1 - ap) * 18}px)` }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
                <span style={{ fontSize: 19, color: "#7F91AB", fontWeight: 600, width: 92 }}>{fld.label}</span>
                <span style={{ fontFamily: MONO, fontSize: 29, fontWeight: 700, color: i === 1 ? C.blueSoft : "#F0F5FF", letterSpacing: 0.4 }}>
                  {fld.value}
                </span>
              </div>
              <div style={{ marginLeft: 106, marginTop: 3, fontSize: 18, color: "#7F91AB" }}>{fld.desc}</div>
            </div>
          );
        })}
      </Card>
    </>
  );
};