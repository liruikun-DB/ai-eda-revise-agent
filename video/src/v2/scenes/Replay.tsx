import React from "react";
import { useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeOut, hexA, ramp, RichText, TLine, Term } from "../ui";

const LINES: TLine[] = [
  { at: 8, kind: "cmd", text: "pwsh -File scripts/run-cases.ps1", cps: 2.2 },
  { at: 26, kind: "dim", text: "[reset] 已从夹具重建 3 个案例工程", cps: 3 },
  { at: 36, kind: "plain", text: "[plan] 候选 4 个，推荐 C5205141", cps: 3 },
  { at: 50, kind: "head", text: "=== case1-compatible：缺货换品牌：同规格替代料直接落地", cps: 3 },
  { at: 68, kind: "plain", text: "    → 预检 compatible / 写入 True / 落盘 True / 码  / 与预期一致 True", cps: 3.2 },
  { at: 94, kind: "head", text: "=== case2-review：降本换料：脚位兼容但符号几何与容差冲突，被拒绝且工程不动", cps: 3 },
  { at: 116, kind: "plain", text: "    → 预检 review / 写入 False / 落盘 False / 码 REPLACE_REJECTED / 与预期一致 True", cps: 3.2 },
  { at: 146, kind: "head", text: "=== case3-incompatible：选型错误：脚位不兼容，预检直接拦下", cps: 3 },
  { at: 164, kind: "plain", text: "    → 预检 incompatible / 写入 False / 落盘 False / 码 PRECHECK_INCOMPATIBLE / 与预期一致 True", cps: 3.2 },
  { at: 198, kind: "ok", text: "通过 3/3 个案例与预期一致", cps: 2 },
];

const CHIPS = [
  { at: 88, id: "case1-compatible", verdict: "compatible", tail: "写入 True · 落盘 True", color: C.green },
  { at: 140, id: "case2-review", verdict: "review", tail: "REPLACE_REJECTED", color: C.amber },
  { at: 190, id: "case3-incompatible", verdict: "incompatible", tail: "PRECHECK_INCOMPATIBLE", color: C.red },
];

export const Replay: React.FC = () => {
  const f = useCurrentFrame();
  const bigIn = easeOut(ramp(f, 204, 12));
  const pop = 1 + 0.14 * (1 - easeOut(ramp(f, 204, 10)));

  return (
    <>
      <Term
        frame={f}
        lines={LINES}
        fontSize={18}
        lineHeight={1.78}
        title="pwsh — scripts/run-cases.ps1"
        status="真实回包 · 现场重跑"
        style={{ left: 84, top: 206, width: 1040, height: 652 }}
      />

      {/* 右：3 / 3 */}
      <Card active accent={C.green} style={{ left: 1150, top: 206, width: 686, height: 392, padding: "22px 26px", overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: MONO, fontSize: 15, letterSpacing: 2, color: "#62748F" }}>EXPECT MATCHED</span>
          <span style={{ fontFamily: MONO, fontSize: 15, color: "#62748F" }}>out/cases-summary.json</span>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 84, display: "flex", justifyContent: "center", opacity: bigIn, transform: `scale(${pop})` }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
            <span style={{ fontFamily: MONO, fontSize: 168, fontWeight: 700, lineHeight: 1, color: C.green, textShadow: `0 0 54px ${hexA(C.green, 0.5)}` }}>3</span>
            <span style={{ fontFamily: MONO, fontSize: 84, fontWeight: 700, color: "#4B6484" }}>/</span>
            <span style={{ fontFamily: MONO, fontSize: 100, fontWeight: 700, color: "#D6E4F6" }}>3</span>
          </div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 286, textAlign: "center", opacity: easeOut(ramp(f, 210, 12)) }}>
          <span style={{ fontSize: 32, fontWeight: 800, color: "#EAF6FF", letterSpacing: 1 }}>
            <RichText text={"个案例[[g:与预期一致]]"} />
          </span>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 338, textAlign: "center", fontFamily: MONO, fontSize: 16.5, color: "#6B809F" }}>
          现场跑 CLI · 回包落盘 · 汇总核对
        </div>
      </Card>

      {/* 右下：逐案例结果 */}
      <Card style={{ left: 1150, top: 614, width: 686, height: 244, padding: "16px 24px" }}>
        {CHIPS.map((c, i) => {
          const p = easeOut(ramp(f, c.at, 10));
          return (
            <div
              key={c.id}
              style={{
                height: 64,
                display: "flex",
                alignItems: "center",
                gap: 12,
                borderBottom: i < 2 ? "1px solid rgba(60,84,120,0.3)" : "none",
                opacity: p,
                transform: `translateX(${(1 - p) * 14}px)`,
              }}
            >
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  background: hexA(C.green, 0.16),
                  border: `1px solid ${hexA(C.green, 0.7)}`,
                  color: C.green,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 17,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                ✓
              </span>
              <span style={{ fontFamily: MONO, fontSize: 21.5, fontWeight: 700, color: "#E8F1FD", width: 224, whiteSpace: "nowrap" }}>{c.id}</span>
              <span style={{ fontFamily: MONO, fontSize: 17.5, fontWeight: 700, color: c.color, width: 134, whiteSpace: "nowrap" }}>{c.verdict}</span>
              <span style={{ fontFamily: MONO, fontSize: 15.5, color: "#8FA3BE", whiteSpace: "nowrap" }}>{c.tail}</span>
            </div>
          );
        })}
      </Card>
    </>
  );
};