import React from "react";
import { useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeOut, hexA, ramp, RichText } from "../ui";

const DONE = [
  "需求拆解",
  "工程读取",
  "引脚映射判定",
  "替代料检索",
  "增量改版",
  "复核与报告",
  "制造资料导出",
  "PCB 最小闭环",
];

const NEXT = [
  { t: "自动选型", zh: "按电气参数 / 库存 / 成本自己挑新料" },
  { t: "画原理图", zh: "从零新增器件与连线，而不只是替换" },
  { t: "自动布局", zh: "布局自动生成，再由人审后落地" },
];

const LIMITS = [
  "价格与实时库存未接",
  "自动布线 beta：未人工审载流，不背书投产",
  "封装变化只提示，不改 PCB 焊盘",
  "不做耐压 / 电流 / 时序等电气背书",
];

export const Boundary: React.FC = () => {
  const f = useCurrentFrame();

  return (
    <>
      {/* 左：已跑通 8 项 */}
      <Card active accent={C.green} style={{ left: 84, top: 206, width: 880, height: 400, padding: "22px 28px", overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 15,
              letterSpacing: 1.5,
              color: C.green,
              padding: "4px 10px",
              borderRadius: 7,
              border: `1px solid ${hexA(C.green, 0.5)}`,
              background: hexA(C.green, 0.1),
            }}
          >
            DONE
          </span>
          <span style={{ fontSize: 32, fontWeight: 800, color: "#F2F8FF" }}>
            <RichText text={"已跑通 [[g:8]] 项"} />
          </span>
          <span style={{ flex: 1 }} />
          <span style={{ fontFamily: MONO, fontSize: 15, color: "#5E7392" }}>均有回包 + 落盘证据</span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", marginTop: 6 }}>
          {DONE.map((d, i) => {
            const p = easeOut(ramp(f, 10 + i * 5, 10));
            return (
              <div
                key={d}
                style={{
                  width: "50%",
                  height: 68,
                  display: "flex",
                  alignItems: "center",
                  gap: 13,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 10}px)`,
                }}
              >
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    flexShrink: 0,
                    background: hexA(C.green, 0.16),
                    border: `1px solid ${hexA(C.green, 0.7)}`,
                    color: C.green,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 17,
                    fontWeight: 700,
                  }}
                >
                  ✓
                </span>
                <span style={{ fontSize: 26, fontWeight: 700, color: "#E9F2FD", whiteSpace: "nowrap" }}>{d}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 右：下一阶段 3 项 */}
      <Card style={{ left: 992, top: 206, width: 844, height: 400, padding: "22px 28px", overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 15,
              letterSpacing: 1.5,
              color: C.amber,
              padding: "4px 10px",
              borderRadius: 7,
              border: `1px solid ${hexA(C.amber, 0.5)}`,
              background: hexA(C.amber, 0.1),
            }}
          >
            NEXT
          </span>
          <span style={{ fontSize: 32, fontWeight: 800, color: "#F2F8FF" }}>
            <RichText text={"下一阶段 [[a:3]] 项"} />
          </span>
          <span style={{ flex: 1 }} />
          <span style={{ fontFamily: MONO, fontSize: 15, color: "#5E7392" }}>不在本次交付范围</span>
        </div>

        {NEXT.map((n, i) => {
          const p = easeOut(ramp(f, 26 + i * 10, 11));
          return (
            <div
              key={n.t}
              style={{
                height: 86,
                display: "flex",
                alignItems: "center",
                gap: 18,
                borderBottom: i < NEXT.length - 1 ? "1px solid rgba(60,84,120,0.3)" : "none",
                opacity: p,
                transform: `translateX(${(1 - p) * 16}px)`,
              }}
            >
              <span
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  flexShrink: 0,
                  background: hexA(C.amber, 0.1),
                  border: `1px solid ${hexA(C.amber, 0.45)}`,
                  color: C.amber,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 24,
                  fontWeight: 700,
                }}
              >
                →
              </span>
              <div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#E4ECF8", letterSpacing: 0.4 }}>{n.t}</div>
                <div style={{ marginTop: 3, fontSize: 19.5, color: "#8397B3" }}>{n.zh}</div>
              </div>
            </div>
          );
        })}
      </Card>

      {/* 底部：4 条边界 */}
      {LIMITS.map((t, i) => {
        const x = 84 + (i % 2) * (868 + 16);
        const y = 628 + Math.floor(i / 2) * (66 + 16);
        const p = easeOut(ramp(f, 108 + i * 12, 11));
        return (
          <div
            key={t}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 868,
              height: 66,
              borderRadius: 14,
              background: hexA(C.amber, 0.07),
              border: `1px solid ${hexA(C.amber, 0.42)}`,
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "0 22px",
              opacity: p,
              transform: `translateY(${(1 - p) * 14}px)`,
            }}
          >
            <span
              style={{
                width: 30,
                height: 30,
                borderRadius: "50%",
                flexShrink: 0,
                background: hexA(C.amber, 0.16),
                border: `1px solid ${hexA(C.amber, 0.6)}`,
                color: C.amber,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 19,
                fontWeight: 800,
                fontFamily: MONO,
              }}
            >
              !
            </span>
            <span style={{ fontSize: 24, fontWeight: 600, color: "#EAD6AF", whiteSpace: "nowrap" }}>{t}</span>
          </div>
        );
      })}
    </>
  );
};