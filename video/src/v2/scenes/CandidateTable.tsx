import React from "react";
import { useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeOut, hexA, ramp } from "../ui";

type St = "ok" | "warn" | "bad" | "extra";
type Row = { pin: string; old: string; neu: string; st: St };
type Cand = {
  lcsc: string;
  verdict: string;
  verdictZh: string;
  color: string;
  part: string;
  manual: string;
  rows: Row[];
  summary: string;
};

const CANDS: Cand[] = [
  {
    lcsc: "C5205141",
    verdict: "compatible",
    verdictZh: "可自动替换",
    color: C.green,
    part: "AMS1117-3.3V · JSMSEMI(杰盛微) · SOT-223",
    manual: "manual: false",
    rows: [
      { pin: "1", old: "ADJ(GND) → GND", neu: "ADJ/VSS", st: "ok" },
      { pin: "2", old: "VOUT → VOUT", neu: "Vout", st: "ok" },
      { pin: "3", old: "VIN → VIN", neu: "Vin", st: "ok" },
      { pin: "4", old: "VOUT → VOUT", neu: "Vout", st: "ok" },
    ],
    summary: "4 / 4 脚同功能（仅写法不同，归一化后同义：ADJ/VSS ≡ ADJ(GND)）",
  },
  {
    lcsc: "C6186",
    verdict: "review",
    verdictZh: "需人工确认",
    color: C.amber,
    part: "AMS1117-3.3 · Advanced Monolithic Systems · SOT-223",
    manual: "manual: true",
    rows: [
      { pin: "1", old: "ADJ(GND) → GND", neu: "GND", st: "warn" },
      { pin: "2", old: "VOUT → VOUT", neu: "VOUT", st: "ok" },
      { pin: "3", old: "VIN → VIN", neu: "VIN", st: "ok" },
      { pin: "4", old: "VOUT → VOUT", neu: "VOUT", st: "ok" },
    ],
    summary: "3 / 4 同名；1 脚 ADJ(GND) → GND 名称不同 · PIN_NAME_DIFFERS",
  },
  {
    lcsc: "C725791",
    verdict: "incompatible",
    verdictZh: "不兼容 · 拒绝替换",
    color: C.red,
    part: "TP4057 · UMW(友台半导体) · SOT-23-6（充电 IC）",
    manual: "manual: true · 已拦下",
    rows: [
      { pin: "1", old: "ADJ(GND) → GND", neu: "CHRG#", st: "bad" },
      { pin: "2", old: "VOUT → VOUT", neu: "GND", st: "bad" },
      { pin: "3", old: "VIN → VIN", neu: "BAT", st: "bad" },
      { pin: "4", old: "VOUT → VOUT", neu: "VCC", st: "bad" },
      { pin: "5", old: "—", neu: "STDBY#", st: "extra" },
      { pin: "6", old: "—", neu: "PROG", st: "extra" },
    ],
    summary: "脚数 4 → 6、同名 0 / 4，还多出 2 个脚 → PRECHECK_INCOMPATIBLE",
  },
];

const ST_STYLE: Record<St, { label: string; color: string }> = {
  ok: { label: "同功能 ✓", color: C.green },
  warn: { label: "名称不同 ⚠", color: C.amber },
  bad: { label: "不同 ✗", color: C.red },
  extra: { label: "多出脚 ＋", color: "#FF9A6B" },
};

const SWITCH = [10, 110, 220];

export const CandidateTable: React.FC = () => {
  const f = useCurrentFrame();
  const ci = f < SWITCH[1] ? 0 : f < SWITCH[2] ? 1 : 2;
  const cand = CANDS[ci];
  const t0 = SWITCH[ci];

  const cols = [
    { x: 34, w: 60, label: "脚" },
    { x: 112, w: 392, label: "原 U1 脚名 → 所在网络" },
    { x: 498, w: 40, label: "" },
    { x: 556, w: 300, label: "候选脚名" },
    { x: 870, w: 300, label: "判定" },
  ];

  return (
    <>
      {/* 左：逐脚映射表 */}
      <Card style={{ left: 84, top: 206, width: 1210, height: 694, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 34, top: 22, right: 34, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontFamily: MONO, fontSize: 19, color: "#7C8FA9", letterSpacing: 0.4 }}>
            U1 · AMS1117-3.3 · C2891839 · SOT-223 · 4 脚
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 19, color: "#7C8FA9" }}>候选</span>
            <span style={{ fontFamily: MONO, fontSize: 33, fontWeight: 700, color: cand.color, textShadow: `0 0 22px ${hexA(cand.color, 0.45)}` }}>
              {cand.lcsc}
            </span>
          </span>
        </div>

        {cols.map((c, i) => (
          <div key={i} style={{ position: "absolute", left: c.x, top: 82, width: c.w, fontSize: 17, color: "#66788F", letterSpacing: 0.6 }}>
            {c.label}
          </div>
        ))}
        <div style={{ position: "absolute", left: 30, right: 30, top: 112, height: 1, background: "rgba(78,106,150,0.45)" }} />

        {cand.rows.map((r, i) => {
          const at = t0 + 6 + i * 4;
          const p = easeOut(ramp(f, at, 10));
          const ss = ST_STYLE[r.st];
          const isExtra = r.st === "extra";
          return (
            <div
              key={`${ci}-${r.pin}`}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 122 + i * 74,
                height: 70,
                opacity: p,
                transform: `translateX(${(1 - p) * 18}px)`,
                background: i % 2 === 0 ? "rgba(255,255,255,0.022)" : "transparent",
                borderBottom: "1px solid rgba(60,84,120,0.3)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 42,
                  top: 14,
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  border: "1px solid rgba(96,128,178,0.55)",
                  background: "rgba(16,25,42,0.85)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: MONO,
                  fontSize: 23,
                  fontWeight: 700,
                  color: "#DCE7F6",
                }}
              >
                {r.pin}
              </div>
              <div style={{ position: "absolute", left: 112, top: 19, fontFamily: MONO, fontSize: 25, color: isExtra ? "#55657E" : "#C9D6E9", whiteSpace: "nowrap" }}>
                {r.old}
              </div>
              <div style={{ position: "absolute", left: 500, top: 19, fontSize: 25, color: "#5E7594" }}>→</div>
              <div
                style={{
                  position: "absolute",
                  left: 556,
                  top: 18,
                  fontFamily: MONO,
                  fontSize: 26,
                  fontWeight: 700,
                  color: r.st === "ok" ? "#EAF1FB" : ss.color,
                  whiteSpace: "nowrap",
                }}
              >
                {r.neu}
              </div>
              <div
                style={{
                  position: "absolute",
                  left: 870,
                  top: 15,
                  padding: "6px 14px",
                  borderRadius: 9,
                  background: hexA(ss.color, 0.12),
                  border: `1px solid ${hexA(ss.color, 0.45)}`,
                  color: ss.color,
                  fontSize: 21,
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                }}
              >
                {ss.label}
              </div>
            </div>
          );
        })}

        <div
          style={{
            position: "absolute",
            left: 28,
            right: 28,
            bottom: 22,
            height: 56,
            borderRadius: 10,
            background: "rgba(8,12,20,0.78)",
            border: `1px solid ${hexA(cand.color, 0.35)}`,
            display: "flex",
            alignItems: "center",
            gap: 13,
            padding: "0 18px",
            opacity: easeOut(ramp(f, t0 + 26, 12)),
          }}
        >
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: cand.color, boxShadow: `0 0 12px ${cand.color}`, flexShrink: 0 }} />
          <span style={{ fontSize: 21.5, fontWeight: 600, color: "#C6D5E8", whiteSpace: "nowrap" }}>{cand.summary}</span>
        </div>
      </Card>

      {/* 右：三颗候选卡片 */}
      {CANDS.map((c, i) => {
        const y = 206 + i * 232;
        const ap = easeOut(ramp(f, 5 + i * 6, 10));
        const isActive = i === ci;
        const pop = isActive ? 1 + 0.025 * (1 - easeOut(ramp(f, SWITCH[i], 9))) : 1;
        return (
          <div
            key={c.lcsc}
            style={{
              position: "absolute",
              left: 1320,
              top: y,
              width: 516,
              height: 214,
              opacity: ap * (isActive ? 1 : 0.52),
              transform: `scale(${pop})`,
              zIndex: isActive ? 3 : 1,
            }}
          >
            <Card active={isActive} accent={c.color} style={{ left: 0, top: 0, width: 516, height: 214, padding: "18px 22px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontFamily: MONO, fontSize: 32, fontWeight: 700, color: isActive ? c.color : "#C5D2E4", letterSpacing: 0.4 }}>{c.lcsc}</span>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: 16,
                    color: c.color,
                    padding: "4px 11px",
                    borderRadius: 7,
                    border: `1px solid ${hexA(c.color, 0.45)}`,
                    background: hexA(c.color, 0.1),
                  }}
                >
                  {c.verdict}
                </span>
              </div>
              <div style={{ marginTop: 10, fontSize: 19.5, lineHeight: 1.45, color: "#96A8C0", height: 56 }}>{c.part}</div>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
                <span style={{ fontSize: 23, fontWeight: 700, color: isActive ? "#FFFFFF" : "#A9BACF", whiteSpace: "nowrap" }}>{c.verdictZh}</span>
                <span style={{ fontFamily: MONO, fontSize: 14, color: "#64758E", whiteSpace: "nowrap" }}>{c.manual}</span>
              </div>
            </Card>
          </div>
        );
      })}
    </>
  );
};