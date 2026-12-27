import React from "react";
import { useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { Card, easeOut, hexA, ramp } from "../ui";

type MfgItem = {
  name: string;
  zh: string;
  file: string;
  color: string;
  icon: React.ReactNode;
};

const I = (color: string, children: React.ReactNode) => (
  <svg width={86} height={86} viewBox="0 0 86 86" fill="none" stroke={color} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const ITEMS: MfgItem[] = [
  {
    name: "Gerber",
    zh: "光绘文件 · 打样用",
    file: "board555_gerber.zip",
    color: C.blue,
    icon: I(C.blue, (
      <>
        <rect x={12} y={16} width={62} height={54} rx={6} />
        <path d="M24 30 H44 V44 H58" />
        <path d="M24 54 H36 V44" />
        <circle cx={24} cy={30} r={4} fill={C.blue} stroke="none" />
        <circle cx={58} cy={44} r={4} fill={C.blue} stroke="none" />
        <circle cx={24} cy={54} r={4} fill={C.blue} stroke="none" />
      </>
    )),
  },
  {
    name: "BOM",
    zh: "物料清单 · 位号 / 料号 / 用量",
    file: "board555_bom.xlsx",
    color: C.cyan,
    icon: I(C.cyan, (
      <>
        <rect x={14} y={14} width={58} height={58} rx={6} />
        <path d="M14 32 H72 M14 48 H72 M14 62 H72" />
        <path d="M36 14 V72" />
      </>
    )),
  },
  {
    name: "PnP 坐标",
    zh: "贴片坐标 · 位号 / X / Y / 角度",
    file: "board555_pnp.xlsx",
    color: C.green,
    icon: I(C.green, (
      <>
        <circle cx={43} cy={43} r={22} />
        <path d="M43 8 V26 M43 60 V78 M8 43 H26 M60 43 H78" />
        <rect x={35} y={35} width={16} height={16} rx={2} fill={C.green} stroke="none" />
      </>
    )),
  },
  {
    name: "IPC-D-356A",
    zh: "网表测试 · 测试点 / 网络名",
    file: "board555_d356a.356a",
    color: C.amber,
    icon: I(C.amber, (
      <>
        <path d="M12 62 C26 62 26 24 43 24 C60 24 60 62 74 62" />
        <circle cx={12} cy={62} r={6} fill={C.amber} stroke="none" />
        <circle cx={43} cy={24} r={6} fill={C.amber} stroke="none" />
        <circle cx={74} cy={62} r={6} fill={C.amber} stroke="none" />
        <path d="M43 24 V48" strokeDasharray="4 6" />
      </>
    )),
  },
  {
    name: "PDF",
    zh: "位号图 · 装配 / 核对用",
    file: "board555_pdf.pdf",
    color: "#FF8A5C",
    icon: I("#FF8A5C", (
      <>
        <path d="M22 10 H54 L68 24 V76 H22 Z" />
        <path d="M54 10 V24 H68" />
        <path d="M31 42 H59 M31 54 H59 M31 66 H48" />
      </>
    )),
  },
];

const LAND = [40, 72, 104, 136, 168];

export const Mfg: React.FC = () => {
  const f = useCurrentFrame();
  const landed = LAND.filter((t) => f >= t).length;
  const lastLand = landed > 0 ? LAND[landed - 1] : 0;
  const bump = 1 + 0.2 * (1 - easeOut(ramp(f, lastLand, 9)));

  return (
    <>
      {ITEMS.map((it, i) => {
        const x = 80 + i * (330 + 24);
        const ap = easeOut(ramp(f, 10 + i * 9, 12));
        const landAt = LAND[i];
        const landedNow = f >= landAt;
        const flash = landedNow ? 1 - ramp(f, landAt, 18) : 0;
        const tick = easeOut(ramp(f, landAt + 2, 9));
        return (
          <div
            key={it.name}
            style={{
              position: "absolute",
              left: x,
              top: 244,
              width: 330,
              height: 436,
              opacity: ap,
              transform: `translateY(${(1 - ap) * 30}px) scale(${0.94 + 0.06 * ap})`,
            }}
          >
            <Card
              active={landedNow}
              accent={it.color}
              style={{
                left: 0,
                top: 0,
                width: 330,
                height: 436,
                padding: "20px 22px",
                overflow: "hidden",
                boxShadow: landedNow
                  ? `0 0 ${18 + 34 * flash}px ${hexA(it.color, 0.22 + 0.35 * flash)}, 0 18px 50px rgba(0,0,0,0.35)`
                  : undefined,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: MONO, fontSize: 17, color: "#5F7392", fontWeight: 700 }}>0{i + 1}</span>
                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: 15.5,
                    fontWeight: 700,
                    color: landedNow ? C.green : "#5E7190",
                    padding: "3px 10px",
                    borderRadius: 7,
                    border: `1px solid ${landedNow ? hexA(C.green, 0.55) : "rgba(70,92,130,0.45)"}`,
                    background: landedNow ? hexA(C.green, 0.12) : "transparent",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {landedNow ? `✓ ${tick > 0.5 ? "已落盘" : "写入中"}` : "待导出"}
                </span>
              </div>

              <div
                style={{
                  marginTop: 26,
                  width: 112,
                  height: 112,
                  borderRadius: 26,
                  background: hexA(it.color, 0.1),
                  border: `1px solid ${hexA(it.color, 0.45)}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: `0 0 32px ${hexA(it.color, 0.16)}`,
                }}
              >
                {it.icon}
              </div>

              <div style={{ marginTop: 22, fontSize: it.name.length > 9 ? 29 : 36, fontWeight: 800, color: "#F4F8FF", letterSpacing: 0.3, whiteSpace: "nowrap" }}>
                {it.name}
              </div>
              <div style={{ marginTop: 8, fontSize: 20, lineHeight: 1.45, color: "#8FA2BC", height: 58 }}>{it.zh}</div>

              <div
                style={{
                  position: "absolute",
                  left: 18,
                  right: 18,
                  bottom: 18,
                  height: 44,
                  borderRadius: 9,
                  background: "rgba(5,9,16,0.85)",
                  border: "1px solid rgba(58,80,116,0.5)",
                  display: "flex",
                  alignItems: "center",
                  padding: "0 12px",
                  fontFamily: MONO,
                  fontSize: 16.5,
                  color: landedNow ? "#BFE8CE" : "#7F95B3",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                }}
              >
                {it.file}
              </div>
            </Card>
          </div>
        );
      })}

      {/* 底部：落盘目录 + 5/5 计数 */}
      <Card style={{ left: 80, top: 706, width: 1846, height: 92, padding: "0 28px", display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontFamily: MONO, fontSize: 17, letterSpacing: 1.5, color: "#62748F" }}>MANUFACTURING DIR · 两块板各 5 样</span>
          <span style={{ fontFamily: MONO, fontSize: 22.5, color: "#C7D6EA", whiteSpace: "nowrap" }}>
            tests\practice\Board555\manufacturing\  ·  tests\b3-demo\B3Demo_LDO\manufacturing\
          </span>
        </div>
        <span style={{ flex: 1 }} />
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, transform: `scale(${bump})`, transformOrigin: "right center" }}>
          <span style={{ fontSize: 24, fontWeight: 600, color: "#9FB1C8" }}>已落盘</span>
          <span style={{ fontFamily: MONO, fontSize: 58, fontWeight: 700, color: C.green, lineHeight: 1, textShadow: `0 0 26px ${hexA(C.green, 0.45)}` }}>
            {landed} / 5
          </span>
        </div>
      </Card>
    </>
  );
};