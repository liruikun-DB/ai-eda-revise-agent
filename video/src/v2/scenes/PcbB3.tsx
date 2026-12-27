import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeInOut, easeOut, hexA, ramp, RichText } from "../ui";
import { ShotTag } from "../Chrome";

const STEPS = [
  { at: 22, done: 56, t: "importChanges", sub: "变更同步回 PCB：6 器件 · 4 网络" },
  { at: 60, done: 132, t: "startAutoRouting", sub: "作业模型提交 → 轮询至结束 → 回读 40 段 / 1 孔" },
  { at: 146, done: 174, t: "拐角审计", sub: "40 段走线：1 处焊盘内拐角 · 0 非 45° 斜线" },
  { at: 176, done: 198, t: "DRC", sub: "8 组规则全 0 · state: passed" },
];

const STATS = [
  { at: 58, v: "6", label: "器件", c: "#E6EEFA" },
  { at: 68, v: "4", label: "网络", c: "#E6EEFA" },
  { at: 134, v: "40", label: "走线段", c: C.blueSoft },
  { at: 140, v: "1", label: "过孔（GND）", c: C.cyan },
  { at: 198, v: "0", label: "DRC 违规", c: C.green },
];

export const PcbB3: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = 1 + 0.05 * easeInOut(ramp(f, 0, 220));
  const jobP = easeInOut(ramp(f, 64, 68));
  const jobDone = f >= 132;
  const flash = 1 - ramp(f, 134, 16);

  return (
    <>
      {/* 左：B3 板主视觉 */}
      <Card style={{ left: 84, top: 206, width: 880, height: 652, overflow: "hidden" }}>
        <ShotTag style={{ left: 22, top: 18 }}>pcb_Board · B3Demo_LDO · 顶视图</ShotTag>
        <div style={{ position: "absolute", right: 24, top: 20, fontFamily: MONO, fontSize: 15.5, color: "#5E7A9C" }}>
          自动布线回读结果 · 双层板
        </div>

        {/* 背光 */}
        <div
          style={{
            position: "absolute",
            left: 140,
            top: 190,
            width: 600,
            height: 350,
            background: `radial-gradient(closest-side, ${hexA(C.blue, 0.28)} 0%, rgba(62,134,255,0) 100%)`,
            filter: "blur(8px)",
          }}
        />

        <div
          style={{
            position: "absolute",
            left: 160,
            top: 116,
            width: 560,
            height: 327,
            transform: `scale(${zoom})`,
            borderRadius: 14,
            overflow: "hidden",
            border: `1.5px solid ${hexA(C.blue, 0.55 + 0.35 * flash)}`,
            boxShadow: `0 18px 60px rgba(0,0,0,0.55), 0 0 ${24 + 46 * flash}px ${hexA(C.blue, 0.3 + 0.4 * flash)}`,
          }}
        >
          <Img
            src={staticFile("images/b3-routed-crop.png")}
            style={{ width: 560, height: 327, objectFit: "cover", filter: "brightness(1.08) contrast(1.05) saturate(1.08)" }}
          />
          {/* 扫光 */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 560,
              height: 327,
              background: `linear-gradient(105deg, rgba(255,255,255,0) ${40 + 30 * flash}%, ${hexA(C.blueSoft, 0.25 * flash)} ${50 + 30 * flash}%, rgba(255,255,255,0) ${60 + 30 * flash}%)`,
            }}
          />
        </div>

        {/* 作业进度 */}
        <div style={{ position: "absolute", left: 160, top: 476, width: 560 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontFamily: MONO, fontSize: 18, color: jobDone ? C.green : C.blueSoft, fontWeight: 700 }}>
              {f < 62 ? "startAutoRouting · 待提交" : jobDone ? "autoRouting job · done" : "autoRouting job · running…"}
            </span>
            <span style={{ fontFamily: MONO, fontSize: 16.5, color: "#6D82A0" }}>{Math.round(40 * jobP)} / 40 段</span>
          </div>
          <div style={{ marginTop: 12, height: 7, borderRadius: 4, background: "rgba(58,82,120,0.5)", overflow: "hidden" }}>
            <div
              style={{
                width: `${40 * jobP}%`,
                height: "100%",
                borderRadius: 4,
                background: `linear-gradient(90deg, ${C.blue}, ${C.cyan})`,
                boxShadow: `0 0 14px ${hexA(C.blue, 0.7)}`,
              }}
            />
          </div>
        </div>

        {/* 底部说明 */}
        <div style={{ position: "absolute", left: 28, right: 28, bottom: 24, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 19.5, color: "#8699B4" }}>
            <RichText text={"B3Demo_LDO 是[[b:官方教程同款]]对照板：先用它跑通[[b:PCB 最小闭环]]"} />
          </span>
          <span style={{ fontFamily: MONO, fontSize: 15, color: "#5E7392" }}>b3-audit.json</span>
        </div>
      </Card>

      {/* 右：闭环步骤 */}
      <div style={{ position: "absolute", left: 1000, top: 208, fontFamily: MONO, fontSize: 15.5, letterSpacing: 2, color: "#62748F" }}>
        PCB MINIMAL LOOP · 4 步
      </div>
      {STEPS.map((s, i) => {
        const ap = easeOut(ramp(f, 6 + i * 6, 11));
        const active = f >= s.at && f < s.done;
        const done = f >= s.done;
        const y = 244 + i * 132;
        const col = done ? C.green : active ? C.blue : "#55698A";
        return (
          <div
            key={s.t}
            style={{
              position: "absolute",
              left: 1000,
              top: y,
              width: 836,
              height: 116,
              opacity: ap,
              transform: `translateX(${(1 - ap) * 20}px)`,
            }}
          >
            <Card active={active || done} accent={col} style={{ left: 0, top: 0, width: 836, height: 116, padding: "0 24px", display: "flex", alignItems: "center", gap: 20 }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 14,
                  flexShrink: 0,
                  border: `1.5px solid ${hexA(col, 0.75)}`,
                  background: hexA(col, 0.12),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: MONO,
                  fontSize: 22,
                  fontWeight: 700,
                  color: done ? C.green : active ? "#CDE0FF" : "#7A8FAD",
                }}
              >
                {done ? "✓" : `0${i + 1}`}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: MONO, fontSize: 27, fontWeight: 700, color: done || active ? "#F2F7FF" : "#93A5BE" }}>{s.t}</div>
                <div style={{ marginTop: 4, fontSize: 19.5, color: done ? "#9DB2CB" : "#7C90AD", whiteSpace: "nowrap" }}>{s.sub}</div>
              </div>
              <span style={{ flex: 1 }} />
              <span style={{ fontFamily: MONO, fontSize: 15.5, color: col, whiteSpace: "nowrap", letterSpacing: 0.6 }}>
                {done ? "done" : active ? "running" : "…"}
              </span>
            </Card>
          </div>
        );
      })}

      {/* 汇总统计 */}
      <Card style={{ left: 1000, top: 786, width: 836, height: 72, padding: "0 22px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        {STATS.map((s) => {
          const p = easeOut(ramp(f, s.at, 10));
          return (
            <div key={s.label} style={{ display: "flex", alignItems: "baseline", gap: 8, opacity: 0.25 + 0.75 * p, transform: `translateY(${(1 - p) * 8}px)` }}>
              <span style={{ fontFamily: MONO, fontSize: 33, fontWeight: 700, color: s.c, textShadow: s.v === "0" && p > 0 ? `0 0 18px ${hexA(C.green, 0.5)}` : undefined }}>{s.v}</span>
              <span style={{ fontSize: 17.5, color: "#8EA1BB" }}>{s.label}</span>
            </div>
          );
        })}
      </Card>
    </>
  );
};