import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { easeInOut, easeOut, hexA, lerp, ramp } from "../ui";
import { ShotTag, StatPill } from "../Chrome";

const IMG_W = 2600;
const IMG_H = 1418;
const VX = 84;
const VY = 198;
const VW = 1752;
const VH = 698;
const S = (VH - 24) / 1065; // 包围盒 y 128..1193（含各模块标题），上下各留 12px
const OFF_X = (VW - 2234 * S) / 2;
const OFF_Y = 12 - 128 * S;

type Mod = { k: string; x1: number; y1: number; x2: number; y2: number; at: number };
const MODS: Mod[] = [
  { k: "usb", x1: 204, y1: 290, x2: 672, y2: 586, at: 18 },
  { k: "chg", x1: 700, y1: 136, x2: 1304, y2: 636, at: 50 },
  { k: "stat", x1: 1330, y1: 182, x2: 1862, y2: 570, at: 82 },
  { k: "bat", x1: 338, y1: 842, x2: 766, y2: 982, at: 114 },
  { k: "timer", x1: 1060, y1: 638, x2: 1922, y2: 1196, at: 146 },
  { k: "out", x1: 1920, y1: 798, x2: 2448, y2: 976, at: 178 },
];

export const SchReveal: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = 1 + 0.045 * easeInOut(ramp(f, 200, 190));
  const scanP = ramp(f, 2, 34);
  const scanX = lerp(-30, VW + 30, easeInOut(scanP));
  const scanOp = 1 - ramp(f, 32, 12);
  const fullOp = ramp(f, 190, 22);

  const stats = [
    { v: "6", label: "功能分区", c: C.blue, at: 214 },
    { v: "19", label: "器件", c: C.cyan, at: 228 },
    { v: "15", label: "网络", c: C.green, at: 242 },
  ];

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: VX,
          top: VY,
          width: VW,
          height: VH,
          overflow: "hidden",
          borderRadius: 18,
          border: "1px solid rgba(80,112,165,0.3)",
          background: "radial-gradient(1000px 560px at 50% 46%, rgba(21,34,62,0.6) 0%, rgba(6,9,16,0.95) 78%)",
          boxShadow: "0 24px 70px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.04)",
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, width: VW, height: VH, transform: `scale(${zoom})`, transformOrigin: "50% 52%" }}>
          {/* 整图（所有模块出来后淡入，保证不缺像素） */}
          <Img
            src={staticFile("images/555-schematic.png")}
            style={{
              position: "absolute",
              left: OFF_X,
              top: OFF_Y,
              width: IMG_W * S,
              height: IMG_H * S,
              opacity: fullOp,
              filter: "brightness(1.5) contrast(1.08) saturate(1.15)",
            }}
          />

          {/* 6 个功能分区按顺序「长」出来 */}
          {MODS.map((m) => {
            const p = easeOut(ramp(f, m.at, 16));
            if (p <= 0) return null;
            const glow = 1 - ramp(f, m.at + 12, 52);
            return (
              <div
                key={m.k}
                style={{
                  position: "absolute",
                  left: OFF_X + m.x1 * S,
                  top: OFF_Y + m.y1 * S,
                  width: (m.x2 - m.x1) * S,
                  height: (m.y2 - m.y1) * S,
                  overflow: "hidden",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 12}px)`,
                  borderRadius: 10,
                  border: `1px solid ${hexA(C.blue, 0.28 + 0.55 * glow)}`,
                  boxShadow: `0 0 ${34 * glow}px ${hexA(C.blue, 0.45 * glow)}, inset 0 0 ${24 * glow}px ${hexA(C.blue, 0.12 * glow)}`,
                  background: `linear-gradient(180deg, ${hexA(C.blue, 0.06 + 0.06 * glow)} 0%, ${hexA(C.blue, 0.02)} 100%)`,
                }}
              >
                <Img
                  src={staticFile("images/555-schematic.png")}
                  style={{
                    position: "absolute",
                    left: -m.x1 * S,
                    top: -m.y1 * S,
                    width: IMG_W * S,
                    height: IMG_H * S,
                    filter: `drop-shadow(0 0 ${6 * glow}px ${hexA(C.blue, 0.8 * glow)}) brightness(${1.5 + 0.3 * glow}) contrast(1.08) saturate(1.15)`,
                  }}
                />
              </div>
            );
          })}

          {/* 初始扫掠光条 */}
          {scanOp > 0 ? (
            <div
              style={{
                position: "absolute",
                left: scanX,
                top: 0,
                width: 3,
                height: VH,
                background: `linear-gradient(180deg, rgba(53,224,194,0) 0%, ${C.cyan} 30%, ${C.cyan} 70%, rgba(53,224,194,0) 100%)`,
                boxShadow: `0 0 26px 6px ${hexA(C.cyan, 0.55)}`,
                opacity: scanOp,
              }}
            />
          ) : null}
        </div>

        <ShotTag style={{ left: 18, top: 16 }}>sch_PrimitiveComponent.create ×19 · 组网</ShotTag>
        <div style={{ position: "absolute", right: 20, top: 20, fontFamily: "Cascadia Code", fontSize: 15, color: "#5E7A9C" }}>
          V3Rebuild555 副本 · 原理图（真实工程渲染）
        </div>
      </div>

      {/* 统计条 */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 906, display: "flex", justifyContent: "center", gap: 22 }}>
        {stats.map((s) => {
          const p = easeOut(ramp(f, s.at, 10));
          return (
            <div key={s.label} style={{ opacity: p, transform: `translateY(${(1 - p) * 12}px) scale(${0.92 + 0.08 * p})` }}>
              <StatPill value={s.v} label={s.label} color={s.c} style={{ padding: "8px 24px" }} />
            </div>
          );
        })}
      </div>
    </>
  );
};