import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeInOut, easeOut, hexA, ramp } from "../ui";
import { ShotTag } from "../Chrome";

const VW = 1232;
const VH = 590;
const BASE = VW / 1462;
const IMG_W = 1462;
const IMG_H = 1202;

type Stage = {
  img: string;
  at: number;
  dur: number;
  z0: number;
  z1: number;
  cx0: number;
  cx1: number;
  cy0: number;
  cy1: number;
  name: string;
  short: string;
  metrics: [string, string][];
  valColors?: Record<string, string>;
};

const STAGES: Stage[] = [
  {
    img: "images/s555-place.png",
    at: 0,
    dur: 126,
    z0: 1.16,
    z1: 1.0,
    cx0: 731,
    cx1: 731,
    cy0: 545,
    cy1: 572,
    name: "摆位 · 飞线参考",
    short: "摆位",
    metrics: [
      ["器件", "19 颗"],
      ["模块分区", "6 区"],
      ["状态", "飞线参考 · 未布线"],
    ],
  },
  {
    img: "images/s555-route.png",
    at: 126,
    dur: 150,
    z0: 1.78,
    z1: 2.12,
    cx0: 610,
    cx1: 712,
    cy0: 700,
    cy1: 675,
    name: "布线 · 顶层优先 45°",
    short: "布线",
    metrics: [
      ["布线策略", "顶层优先 · 45°"],
      ["走线段", "82 段"],
      ["过孔", "9 个"],
      ["未连接飞线", "0 条"],
    ],
  },
  {
    img: "images/s555-after-pour.png",
    at: 276,
    dur: 146,
    z0: 1.0,
    z1: 1.1,
    cx0: 731,
    cx1: 715,
    cy0: 572,
    cy1: 580,
    name: "铺铜 · 双层 GND + 9 缝合孔",
    short: "铺铜",
    metrics: [
      ["GND 铺铜", "顶层 + 底层"],
      ["缝合地孔", "9 个（GND）"],
      ["上下铜皮", "连通"],
    ],
  },
  {
    img: "images/s555-after-power.png",
    at: 422,
    dur: 118,
    z0: 1.0,
    z1: 1.05,
    cx0: 731,
    cx1: 735,
    cy0: 572,
    cy1: 568,
    name: "成品 · 丝印回正 · DRC 0",
    short: "成品",
    metrics: [
      ["丝印位号", "统一正向"],
      ["DRC 违规", "0"],
      ["焊盘内拐角", "2 处"],
      ["非 45° 斜线", "0 处"],
    ],
    valColors: { "DRC 违规": C.green, "非 45° 斜线": C.green },
  },
];

export const Pcb555: React.FC = () => {
  const f = useCurrentFrame();
  let si = 0;
  for (let i = 0; i < STAGES.length; i++) if (f >= STAGES[i].at) si = i;
  const cur = STAGES[si];

  return (
    <>
      {/* 左：画布视口（4 阶段叠化 + 镜头推拉） */}
      <div
        style={{
          position: "absolute",
          left: 84,
          top: 206,
          width: VW,
          height: VH,
          overflow: "hidden",
          borderRadius: 18,
          background: "#010204",
          border: "1px solid rgba(80,112,165,0.32)",
          boxShadow: "0 24px 70px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.04)",
        }}
      >
        {STAGES.map((st, i) => {
          const op = i === 0 ? 1 : ramp(f, st.at, 12);
          if (op <= 0) return null;
          const t = Math.max(0, Math.min(st.dur, f - st.at));
          const e = easeInOut(ramp(t, 0, st.dur));
          const z = st.z0 + (st.z1 - st.z0) * e;
          const cx = st.cx0 + (st.cx1 - st.cx0) * e;
          const cy = st.cy0 + (st.cy1 - st.cy0) * e;
          const w = IMG_W * BASE * z;
          const h = IMG_H * BASE * z;
          const left = VW / 2 - cx * BASE * z;
          const top = VH / 2 - cy * BASE * z;
          return (
            <Img
              key={st.img}
              src={staticFile(st.img)}
              style={{
                position: "absolute",
                left,
                top,
                width: w,
                height: h,
                opacity: op,
                maxWidth: "none",
              }}
            />
          );
        })}

        {/* 顶部/底部轻微压暗，给 HUD 让位 */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 64, background: "linear-gradient(180deg, rgba(2,4,8,0.55), rgba(2,4,8,0))" }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 56, background: "linear-gradient(0deg, rgba(2,4,8,0.55), rgba(2,4,8,0))" }} />
        <ShotTag style={{ right: 16, top: 14 }}>pcb_Board 阶段实拍 · {cur.short}</ShotTag>
        <div style={{ position: "absolute", left: 18, bottom: 14, fontFamily: MONO, fontSize: 15, color: "#7F95B3" }}>
          Board555 · 双层板 · 19 器件 / 15 网络
        </div>
      </div>

      {/* 右上：4 阶段列表 */}
      <Card style={{ left: 1346, top: 206, width: 490, height: 306, padding: "16px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: MONO, fontSize: 14.5, letterSpacing: 2, color: "#62748F" }}>PCB · 4 个阶段</span>
          <span style={{ fontFamily: MONO, fontSize: 14.5, color: "#62748F" }}>同板 · 逐帧实拍</span>
        </div>
        <div style={{ marginTop: 10 }}>
          {STAGES.map((st, i) => {
            const active = i === si;
            const done = i < si;
            return (
              <div
                key={st.short}
                style={{
                  height: 55,
                  display: "flex",
                  alignItems: "center",
                  gap: 13,
                  padding: "0 10px",
                  borderRadius: 10,
                  background: active ? hexA(C.blue, 0.12) : "transparent",
                  borderLeft: `3px solid ${active ? C.blue : done ? hexA(C.green, 0.55) : "rgba(62,84,120,0.5)"}`,
                  marginBottom: 3,
                }}
              >
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: MONO,
                    fontSize: 14.5,
                    fontWeight: 700,
                    border: `1px solid ${active ? C.blue : done ? hexA(C.green, 0.6) : "#33465F"}`,
                    background: active ? C.blue : done ? hexA(C.green, 0.14) : "transparent",
                    color: active ? "#fff" : done ? C.green : "#5E7190",
                    boxShadow: active ? `0 0 16px ${hexA(C.blue, 0.7)}` : "none",
                    flexShrink: 0,
                  }}
                >
                  {done ? "✓" : `0${i + 1}`}
                </span>
                <span style={{ fontSize: 21, fontWeight: active ? 700 : 500, color: active ? "#F2F7FF" : done ? "#AFC1D8" : "#64789A", whiteSpace: "nowrap" }}>
                  {st.name}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 右下：当前阶段数据 */}
      <Card active accent={C.blue} style={{ left: 1346, top: 528, width: 490, height: 268, padding: "16px 22px", overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: MONO, fontSize: 14.5, letterSpacing: 2, color: "#62748F" }}>STAGE DATA</span>
          <span style={{ fontFamily: MONO, fontSize: 15, fontWeight: 700, color: C.blueSoft }}>
            0{si + 1} / 04 · {cur.short}
          </span>
        </div>
        <div style={{ marginTop: 12 }}>
          {cur.metrics.map(([k, v], ri) => {
            const ap = easeOut(ramp(f, cur.at + 4 + ri * 8, 10));
            const vc = cur.valColors?.[k] ?? (ri === 0 ? "#F2F7FF" : "#CFE0F6");
            return (
              <div
                key={`${si}-${k}`}
                style={{
                  height: 46,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  borderBottom: "1px solid rgba(60,84,120,0.3)",
                  opacity: ap,
                  transform: `translateX(${(1 - ap) * 12}px)`,
                }}
              >
                <span style={{ fontSize: 19.5, color: "#8FA1BA" }}>{k}</span>
                <span style={{ fontFamily: MONO, fontSize: 23.5, fontWeight: 700, color: vc }}>{v}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 左下：4 段时间条 */}
      <Card style={{ left: 84, top: 808, width: 1232, height: 88, padding: "14px 22px", display: "flex", alignItems: "center", gap: 18 }}>
        {STAGES.map((st, i) => {
          const p = Math.max(0, Math.min(1, (f - st.at) / st.dur));
          const active = i === si;
          const done = i < si || (i === si && p >= 1);
          const col = active ? C.blueSoft : done ? C.green : "#5E7190";
          return (
            <div key={st.short} style={{ flex: st.dur, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontFamily: MONO, fontSize: 15, fontWeight: 700, color: col }}>0{i + 1}</span>
                <span style={{ fontSize: 18.5, fontWeight: active ? 700 : 500, color: active ? "#F0F6FF" : done ? "#A9BCD4" : "#687C9B", whiteSpace: "nowrap" }}>
                  {st.short}
                </span>
                <span style={{ flex: 1 }} />
                <span style={{ fontFamily: MONO, fontSize: 14, color: active ? C.blueSoft : "#5A6E8C" }}>{(p * 100).toFixed(0)}%</span>
              </div>
              <div style={{ marginTop: 9, height: 8, borderRadius: 4, background: "rgba(58,82,120,0.45)", overflow: "hidden" }}>
                <div
                  style={{
                    width: `${p * 100}%`,
                    height: "100%",
                    borderRadius: 4,
                    background: done && !active ? C.green : `linear-gradient(90deg, ${C.blue}, ${C.cyan})`,
                    boxShadow: active ? `0 0 14px ${hexA(C.blue, 0.75)}` : "none",
                  }}
                />
              </div>
            </div>
          );
        })}
      </Card>
    </>
  );
};