import React from "react";
import { useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeOut, hexA, ramp, RichText } from "../ui";

type CaseRow = [string, string];

type CaseDef = {
  no: string;
  lcsc: string;
  verdict: string;
  color: string;
  at: number;
  desc: string;
  rows: CaseRow[];
  note: string;
  report: string;
  matchedAt: number;
};

const CASES: CaseDef[] = [
  {
    no: "CASE 01",
    lcsc: "C5205141",
    verdict: "compatible",
    color: C.green,
    at: 0,
    desc: "AMS1117-3.3V 0.8A 15V · JSMSEMI(杰盛微) · SOT-223",
    rows: [
      ["precheck", "compatible"],
      ["written", "true"],
      ["landed", "true"],
      ["netsIntact", "true"],
      ["reopenOk", "true"],
    ],
    note: "注：夹具基线 DRC 1 项 Netlist Error（未导入变更），非改版引入",
    report: "case1-compatible.md",
    matchedAt: 64,
  },
  {
    no: "CASE 02",
    lcsc: "C6186",
    verdict: "review",
    color: C.amber,
    at: 106,
    desc: "AMS1117-3.3 · Advanced Monolithic Systems · SOT-223",
    rows: [
      ["precheck", "review"],
      ["written", "false"],
      ["code", "REPLACE_REJECTED"],
      ["netsIntact", "工程未改动"],
    ],
    note: "1 脚 ADJ(GND) → GND 名称不同，需人工确认；未确认前不写",
    report: "case2-review.md",
    matchedAt: 178,
  },
  {
    no: "CASE 03",
    lcsc: "C725791",
    verdict: "incompatible",
    color: C.red,
    at: 214,
    desc: "TP4057 · UMW(友台半导体) · SOT-23-6",
    rows: [
      ["precheck", "incompatible"],
      ["written", "false"],
      ["code", "PRECHECK_INCOMPATIBLE"],
      ["netsIntact", "工程未改动"],
    ],
    note: "脚数 4 → 6、同名 0 / 4 → 预检直接拦下",
    report: "case3-incompatible.md",
    matchedAt: 286,
  },
];

const valColor = (k: string, v: string): string => {
  if (v === "true") return C.green;
  if (v === "false") return C.red;
  if (v === "compatible") return C.green;
  if (v === "review") return C.amber;
  if (v === "incompatible") return C.red;
  if (k === "code") return C.red;
  return "#B6C5DA";
};

export const CaseCards: React.FC = () => {
  const f = useCurrentFrame();
  const matched = CASES.filter((c) => f >= c.matchedAt).length;
  const lastMatch = matched > 0 ? CASES[matched - 1].matchedAt : 0;
  const bump = 1 + 0.16 * (1 - easeOut(ramp(f, lastMatch, 9)));

  return (
    <>
      {CASES.map((c, i) => {
        const x = 84 + i * (565 + 28);
        const ap = easeOut(ramp(f, c.at, 12));
        const rowsStart = c.at + 16;
        const matchedNow = f >= c.matchedAt;
        const stamp = easeOut(ramp(f, c.matchedAt, 10));
        return (
          <div
            key={c.no}
            style={{
              position: "absolute",
              left: x,
              top: 206,
              width: 565,
              height: 694,
              opacity: ap,
              transform: `translateY(${(1 - ap) * 26}px)`,
            }}
          >
            <Card
              accent={c.color}
              active={matchedNow}
              style={{ left: 0, top: 0, width: 565, height: 694, overflow: "hidden" }}
            >
              <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 4, background: c.color, opacity: 0.9 }} />
              <div style={{ position: "absolute", left: 26, top: 24, right: 26 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontFamily: MONO, fontSize: 17, letterSpacing: 2, color: "#6C7E97" }}>{c.no}</span>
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
                <div style={{ marginTop: 16, fontFamily: MONO, fontSize: 46, fontWeight: 700, color: "#F4F8FF", letterSpacing: 0.5 }}>
                  {c.lcsc}
                </div>
                <div style={{ marginTop: 8, fontSize: 19.5, color: "#90A2BA", lineHeight: 1.4, height: 54 }}>{c.desc}</div>
                <div style={{ marginTop: 14, height: 1, background: "rgba(78,106,150,0.45)" }} />
              </div>

              {/* 回包字段 */}
              <div style={{ position: "absolute", left: 26, right: 26, top: 212 }}>
                {c.rows.map(([k, v], ri) => {
                  const rp = easeOut(ramp(f, rowsStart + ri * 7, 9));
                  return (
                    <div
                      key={k}
                      style={{
                        height: 47,
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        opacity: rp,
                        transform: `translateX(${(1 - rp) * 12}px)`,
                        borderBottom: "1px solid rgba(60,84,120,0.28)",
                      }}
                    >
                      <span style={{ fontFamily: MONO, fontSize: 17, color: "#6F819C", width: 22 }}>{ri + 1}</span>
                      <span style={{ fontFamily: MONO, fontSize: 22.5, color: "#8EA1BB", width: 186 }}>{k}</span>
                      <span style={{ fontFamily: MONO, fontSize: k === "code" ? 20.5 : 23, fontWeight: 700, color: valColor(k, v), whiteSpace: "nowrap" }}>
                        {v}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* 备注 */}
              <div style={{ position: "absolute", left: 26, right: 26, bottom: 112, fontSize: 16.5, lineHeight: 1.5, color: "#7386A0" }}>
                {c.note}
              </div>

              {/* 与预期一致结论 */}
              <div
                style={{
                  position: "absolute",
                  left: 22,
                  right: 22,
                  bottom: 20,
                  height: 72,
                  borderRadius: 12,
                  background: matchedNow ? hexA(C.green, 0.1) : "rgba(8,12,20,0.8)",
                  border: `1px solid ${matchedNow ? hexA(C.green, 0.55) : "rgba(60,84,120,0.5)"}`,
                  display: "flex",
                  alignItems: "center",
                  padding: "0 16px",
                  gap: 14,
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: matchedNow ? hexA(C.green, 0.2) : "rgba(40,56,84,0.5)",
                    border: `1px solid ${matchedNow ? C.green : "#3B4E6D"}`,
                    color: matchedNow ? C.green : "#5E7190",
                    fontSize: 20,
                    fontWeight: 700,
                    transform: `scale(${0.7 + 0.3 * stamp})`,
                  }}
                >
                  ✓
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <span style={{ fontFamily: MONO, fontSize: 19.5, color: matchedNow ? "#D6F5E3" : "#8296B2", fontWeight: 700 }}>
                    ExpectMatched: {matchedNow ? "true" : "…"}
                  </span>
                  <span style={{ fontFamily: MONO, fontSize: 14, color: "#63758E" }}>report · {c.report}</span>
                </div>
                <span style={{ flex: 1 }} />
                <span style={{ fontSize: 18, fontWeight: 700, color: matchedNow ? C.green : "transparent", opacity: 0.9 }}>与预期一致</span>
              </div>
            </Card>
          </div>
        );
      })}

      {/* 总计数 */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 914, display: "flex", justifyContent: "center" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            padding: "6px 30px",
            height: 48,
            borderRadius: 999,
            background: "rgba(8,12,20,0.86)",
            border: `1px solid ${hexA(C.green, 0.45)}`,
            boxShadow: `0 10px 34px ${hexA(C.green, 0.12)}`,
            transform: `scale(${bump})`,
          }}
        >
          <span style={{ fontSize: 25, fontWeight: 600, color: "#9FB1C8" }}>与预期一致</span>
          <span style={{ fontFamily: MONO, fontSize: 30, fontWeight: 700, color: C.green }}>
            <RichText text={`[[g:${matched}]] / 3`} />
          </span>
        </div>
      </div>
    </>
  );
};