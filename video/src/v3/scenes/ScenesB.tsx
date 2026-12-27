import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { C, FONT_STACK, MONO } from "../theme";
import { Badge, Card, Dot, easeInOut, easeOut, hexA, ramp, RichText, Term } from "../ui";
import { ShotTag, StatPill } from "../Chrome";

// ---------------- S7 验证① 网表核对 ----------------
const NETS = ["VIN", "GND", "BAT", "PROG", "CHRG_K", "STDBY_K", "TIMER", "CTRL", "DISCH", "OUT", "$1N50", "$1N51", "$1N52", "$1N53", "$1N54"];

export const Netlist: React.FC = () => {
  const f = useCurrentFrame();
  const tIn = easeOut(ramp(f, 2, 14));
  const cIn = easeOut(ramp(f, 24, 14));
  return (
    <>
      <div style={{ opacity: tIn, transform: `translateY(${(1 - tIn) * 14}px)` }}>
        <Term
          frame={f}
          title="pwsh — read-design.ps1（V3Rebuild555 副本 · 真实回读）"
          status={f >= 118 ? "19 / 15 / 59 对上" : undefined}
          fontSize={21}
          lineHeight={1.7}
          style={{ left: 80, top: 206, width: 1020, height: 540 }}
          lines={[
            { at: 8, text: "pwsh scripts/read-design.ps1 `", kind: "cmd", cps: 3.2 },
            { at: 18, text: "    -Project video/work/v3/rebuild/V3Rebuild555/V3Rebuild555.eprj3 `", kind: "plain", cps: 3.2 },
            { at: 26, text: "    -Out video/work/v3/rebuild-design.json", kind: "plain", cps: 3.2 },
            { at: 44, text: "Pages      : 1", kind: "ok", cps: 4 },
            { at: 54, text: "Components : 19", kind: "ok", cps: 4 },
            { at: 64, text: "Nets       : 15", kind: "ok", cps: 4 },
            { at: 74, text: "BomLines   : 12", kind: "ok", cps: 4 },
            { at: 92, text: "# 回读工程模型：原理图 → 器件 / 引脚 / 网络 / BOM", kind: "dim", cps: 3 },
          ]}
        />
      </div>

      <Card style={{ left: 1140, top: 206, width: 700, height: 610, padding: "24px 28px", opacity: cIn, transform: `translateY(${(1 - cIn) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontFamily: MONO, fontSize: 16.5, color: "#A9BBD4" }}>sch_Netlist.getNetlist 回读</span>
          <Badge color={C.green}>与 spec 逐项核对 ✓</Badge>
        </div>
        <div style={{ display: "flex", gap: 12, marginTop: 22 }}>
          {[
            { v: "19", u: "器件", c: C.blueSoft, at: 34 },
            { v: "59", u: "引脚", c: C.cyan, at: 44 },
            { v: "15", u: "网络", c: C.green, at: 54 },
          ].map((x) => {
            const p = easeOut(ramp(f, x.at, 10));
            return (
              <div
                key={x.u}
                style={{
                  flex: 1,
                  borderRadius: 14,
                  border: `1px solid ${hexA(x.c, 0.45)}`,
                  background: hexA(x.c, 0.08),
                  padding: "16px 0 14px",
                  textAlign: "center",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 12}px)`,
                }}
              >
                <div style={{ fontFamily: MONO, fontSize: 64, fontWeight: 800, color: x.c, lineHeight: 1 }}>{x.v}</div>
                <div style={{ fontSize: 22, color: "#A9BBD4", marginTop: 8 }}>{x.u}</div>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 24, fontSize: 17.5, color: "#7F93AF", letterSpacing: 0.4 }}>15 个网络 = 10 个具名网 + 5 个临时内部网</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 9, marginTop: 12 }}>
          {NETS.map((n, i) => {
            const p = easeOut(ramp(f, 58 + i * 4, 8));
            const tmp = n.startsWith("$");
            return (
              <span
                key={n}
                style={{
                  fontFamily: MONO,
                  fontSize: 18,
                  padding: "6px 12px",
                  borderRadius: 8,
                  border: `1px solid ${tmp ? "rgba(110,130,165,0.4)" : hexA(C.blue, 0.45)}`,
                  background: tmp ? "rgba(30,40,58,0.5)" : hexA(C.blue, 0.12),
                  color: tmp ? "#8B9DB8" : "#BFD8FF",
                  opacity: p,
                }}
              >
                {n}
              </span>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 28, right: 28, bottom: 22, fontSize: 20, color: "#93A7C1", lineHeight: 1.5 }}>
          <RichText text={"每根引脚只落在该落的网上；[[g:对得上，才允许进布局]]"} />
        </div>
      </Card>
    </>
  );
};

// ---------------- S8 布局 ----------------
export const Place: React.FC = () => {
  const f = useCurrentFrame();
  const imIn = easeOut(ramp(f, 2, 14));
  const cIn = easeOut(ramp(f, 18, 14));
  return (
    <>
      <Card style={{ left: 80, top: 196, width: 790, height: 650, overflow: "hidden", padding: 0, opacity: imIn, transform: `scale(${0.985 + 0.015 * imIn})` }}>
        <Img src={staticFile("images/s555-place.png")} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        <ShotTag style={{ left: 14, top: 14 }}>V3Rebuild555 · 摆位后（真实板图）</ShotTag>
      </Card>

      <Card style={{ left: 910, top: 196, width: 930, height: 650, padding: "26px 30px", opacity: cIn, transform: `translateY(${(1 - cIn) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 27, fontWeight: 800, color: C.text }}>importChanges → 落位</span>
          <Badge color={C.green}>pcb_Document.importChanges.ok true</Badge>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 20 }}>
          {["C1", "C2", "C3", "C4", "J1", "J2", "LED1", "LED2", "LED3", "R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8", "U1", "U2"].map((d, i) => {
            const p = easeOut(ramp(f, 28 + i * 2.4, 8));
            return (
              <span
                key={d}
                style={{
                  fontFamily: MONO,
                  fontSize: 19,
                  fontWeight: 700,
                  padding: "6px 14px",
                  borderRadius: 8,
                  border: `1px solid ${hexA(C.cyan, 0.4)}`,
                  background: hexA(C.cyan, 0.09),
                  color: "#C9F6EE",
                  opacity: p,
                }}
              >
                {d}
              </span>
            );
          })}
        </div>

        <div style={{ marginTop: 26, display: "flex", gap: 16 }}>
          {[
            { v: "19", u: "器件导入", c: C.cyan, at: 42 },
            { v: "19", u: "坐标落位", c: C.green, at: 56 },
            { v: "1", u: "轮摆完", c: C.blueSoft, at: 70 },
          ].map((x) => (
            <div key={x.u} style={{ flex: 1, borderRadius: 14, border: "1px solid rgba(62,88,126,0.55)", background: "rgba(8,14,24,0.65)", padding: "16px 20px", opacity: easeOut(ramp(f, x.at, 10)) }}>
              <div style={{ fontFamily: MONO, fontSize: 52, fontWeight: 800, color: x.c, lineHeight: 1 }}>{x.v}</div>
              <div style={{ fontSize: 21, color: "#A9BBD4", marginTop: 6 }}>{x.u}</div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 24, fontSize: 21, color: "#9DB0C9", lineHeight: 1.62 }}>
          摆位坐标来自 <span style={{ fontFamily: MONO, color: "#B7D3FF" }}>scripts/build-board555.ps1</span> 的坐标表：
          <br />
          USB 与充电在板左，电池接口在板右，555 定时与 LED 输出在下方 —— 按信号流分块摆，给走线留通道。
        </div>
        <div style={{ position: "absolute", left: 30, right: 30, bottom: 22 }}>
          <RichText text={"先摆位、后走线；[[c:布局定稿后再进布线]]"} />
        </div>
      </Card>
    </>
  );
};

// ---------------- S9 布线 ----------------
const ROUTE_ROWS = [
  ["jobId", "autoroute-1"],
  ["state", "completed"],
  ["progress", "100%"],
  ["optimization", "1"],
  ["lineCount", "143"],
  ["viaCount", "8"],
  ["linesByLayer", "1:129 · 2:14"],
  ["ratlines", "44 → 0"],
];

export const Route: React.FC = () => {
  const f = useCurrentFrame();
  const imIn = easeOut(ramp(f, 2, 14));
  const zoom = 1.02 + 0.1 * easeInOut(ramp(f, 0, 360));
  const cIn = easeOut(ramp(f, 14, 14));
  const noteIn = easeOut(ramp(f, 236, 14));
  return (
    <>
      <Card style={{ left: 70, top: 196, width: 1080, height: 650, overflow: "hidden", padding: 0, opacity: imIn }}>
        <Img
          src={staticFile("images/s555-route.png")}
          style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom}) translateX(${(zoom - 1.02) * -160}px)` }}
        />
        <ShotTag style={{ left: 16, top: 16 }}>555 板图 · 布线推近（真实工程截图）</ShotTag>
      </Card>

      <Card style={{ left: 1175, top: 196, width: 675, height: 650, padding: "24px 28px", opacity: cIn, transform: `translateY(${(1 - cIn) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontFamily: MONO, fontSize: 17, color: "#A9BBD4" }}>startAutoRouting 回包 · V3Rebuild555</span>
          <Badge color={C.green}>completed</Badge>
        </div>
        <div style={{ marginTop: 16 }}>
          {ROUTE_ROWS.map(([k, v], i) => {
            const p = easeOut(ramp(f, 24 + i * 9, 9));
            return (
              <div
                key={k}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "9px 14px",
                  marginBottom: 6,
                  borderRadius: 9,
                  background: i % 2 === 0 ? "rgba(10,18,32,0.8)" : "rgba(14,22,38,0.5)",
                  opacity: p,
                  transform: `translateX(${(1 - p) * 12}px)`,
                }}
              >
                <span style={{ fontFamily: MONO, fontSize: 19, color: "#8FA6C4" }}>{k}</span>
                <span style={{ fontFamily: MONO, fontSize: 21, fontWeight: 700, color: i >= 4 && i <= 6 ? C.cyan : "#DCE8F8" }}>{v}</span>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 10, opacity: noteIn, borderTop: "1px solid rgba(62,88,126,0.5)", paddingTop: 12 }}>
          <div style={{ fontSize: 18.5, color: C.amber, fontWeight: 700 }}>这是重建副本的自动布线初版</div>
          <div style={{ fontSize: 18, color: "#93A7C1", lineHeight: 1.55, marginTop: 4 }}>
            随后经人工化整改：82 段 · 9 孔 · 非 45° 斜线 0 · DRC 0。
          </div>
        </div>
      </Card>
    </>
  );
};

// ---------------- S10 铺铜 + 整改 ----------------
const STAGES = [
  { at: 0, title: "铺双层 GND", d: "铺铜重建 + 缝合地孔 9 个", color: C.green },
  { at: 110, title: "电源加宽 · 丝印回正", d: "VIN / BAT 干线加宽，位号统一 0°/90°", color: C.blue },
  { at: 220, title: "去直角 · 非 45° 斜线 0", d: "终态：82 段走线 · 9 孔 · 同层直角 2 处（焊盘内）", color: C.cyan },
];

export const PourFix: React.FC = () => {
  const f = useCurrentFrame();
  const aIn = easeOut(ramp(f, 2, 16));
  const img1 = ramp(f, 0, 16) * (1 - ramp(f, 104, 22));
  const img2 = ramp(f, 100, 22) * (1 - ramp(f, 214, 22));
  const img3 = ramp(f, 210, 24);
  const zoom = 1.03 + 0.07 * easeInOut(ramp(f, 0, 360));
  const zoomIn = easeOut(ramp(f, 250, 16));
  const shot = ["images/s555-after-pour.png", "images/s555-after-desig.png", "images/s555-after-power.png"];
  const ops = [img1, img2, img3];
  return (
    <>
      <Card style={{ left: 70, top: 196, width: 1110, height: 650, overflow: "hidden", padding: 0, opacity: aIn }}>
        {shot.map((s, i) => (
          <Img
            key={s}
            src={staticFile(s)}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: ops[i],
              transform: `scale(${zoom}) translateY(${-(zoom - 1.03) * 120}px)`,
            }}
          />
        ))}
        <ShotTag style={{ left: 16, top: 16 }}>555 终态板整改过程 · 铺铜 → 再加宽/回正 → 去直角终态</ShotTag>
      </Card>

      <div style={{ position: "absolute", left: 1210, top: 196, width: 640, display: "flex", flexDirection: "column", gap: 14 }}>
        {STAGES.map((s, i) => {
          const active = f >= s.at && (i === 2 || f < STAGES[i + 1].at);
          const done = i < 2 && f >= STAGES[i + 1].at;
          const p = easeOut(ramp(f, s.at + 4, 12));
          return (
            <div
              key={s.title}
              style={{
                borderRadius: 14,
                padding: "16px 20px",
                background: active ? "linear-gradient(180deg, rgba(17,26,44,0.96) 0%, rgba(10,16,29,0.96) 100%)" : "rgba(10,16,29,0.6)",
                border: `1px solid ${active ? s.color : done ? hexA(C.green, 0.4) : "rgba(56,80,120,0.45)"}`,
                boxShadow: active ? `0 0 0 1px ${hexA(s.color, 0.35)}, 0 16px 44px ${hexA(s.color, 0.16)}` : "none",
                opacity: p,
                transform: `translateY(${(1 - p) * 14}px)`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontFamily: MONO, fontSize: 17, fontWeight: 700, color: active ? s.color : done ? C.green : "#5E779B" }}>{done ? "✓" : `0${i + 1}`}</span>
                <span style={{ fontSize: 25, fontWeight: 800, color: active ? "#FFFFFF" : "#C3D3E8" }}>{s.title}</span>
              </div>
              <div style={{ fontSize: 18.5, color: "#93A7C1", marginTop: 6, paddingLeft: 32, lineHeight: 1.45 }}>{s.d}</div>
            </div>
          );
        })}
      </div>

      <Card accent={C.cyan} style={{ left: 1210, top: 566, width: 640, height: 280, padding: 14, opacity: zoomIn, transform: `translateY(${(1 - zoomIn) * 14}px)` }}>
        <div style={{ width: "100%", height: 208, borderRadius: 10, overflow: "hidden", background: "#08101C", border: "1px solid rgba(62,88,126,0.5)" }}>
          <Img src={staticFile("images/s555-u1c1-zoom.png")} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center" }} />
        </div>
        <div style={{ marginTop: 8, fontSize: 17.5, color: "#9DB0C9", display: "flex", alignItems: "center", gap: 8 }}>
          <Dot color={C.cyan} size={8} />
          U1 + C1 局部：电源加宽 · 地缝合孔 · 位号回正
        </div>
      </Card>
    </>
  );
};

// ---------------- S14 能力边界 ----------------
const DONE = [
  "新建工程 + 建板",
  "原理图组网（器件 / 导线 / 网络标签）",
  "网表回读核对",
  "PCB 导入变更 + 坐标落位",
  "自动布线（引擎跑通）",
  "双层 GND 铺铜 + 人工化整改",
  "几何审计 + DRC 复核",
  "制造资料 5 样导出",
];
const NEXT = [
  { t: "自动选型", d: "从需求直接选器件 / 定替料，而非 spec 写死" },
  { t: "自动画原理图", d: "从需求直接生成拓扑，而非按 spec 组网" },
  { t: "自动布局", d: "自动决定位置，而非读坐标表" },
];
const LIMITS = [
  "自动布线仍标 beta：跑通 ≠ 直接投产背书",
  "DRC 0 违规 ≠ 可制造签核，仍需人工评审",
  "案例板 DRC failed · 1 如实保留，不写成通过",
  "第三方模型未实测：口径只写豆包桌面端",
];

export const Boundary: React.FC = () => {
  const f = useCurrentFrame();
  const colIn = (at: number) => easeOut(ramp(f, at, 14));
  return (
    <>
      {/* 已跑通 */}
      <Card accent={C.green} style={{ left: 80, top: 196, width: 560, height: 640, padding: "22px 26px", opacity: colIn(2), transform: `translateY(${(1 - colIn(2)) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 27, fontWeight: 800, color: "#EAF2FF" }}>已跑通</span>
          <Badge color={C.green}>8 项 · 有真实回包</Badge>
        </div>
        <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          {DONE.map((d, i) => {
            const p = easeOut(ramp(f, 14 + i * 7, 9));
            return (
              <div key={d} style={{ display: "flex", alignItems: "flex-start", gap: 10, opacity: p, transform: `translateX(${(1 - p) * 10}px)` }}>
                <span style={{ fontFamily: MONO, fontSize: 18, color: C.green, fontWeight: 700, marginTop: 2 }}>✓</span>
                <span style={{ fontSize: 20.5, color: "#C9D8EB", lineHeight: 1.45 }}>{d}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 下一阶段 */}
      <Card accent={C.amber} style={{ left: 680, top: 196, width: 560, height: 640, padding: "22px 26px", opacity: colIn(14), transform: `translateY(${(1 - colIn(14)) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 27, fontWeight: 800, color: "#EAF2FF" }}>下一阶段</span>
          <Badge color={C.amber}>3 项 · 还没做</Badge>
        </div>
        <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 26 }}>
          {NEXT.map((n, i) => {
            const p = easeOut(ramp(f, 74 + i * 16, 12));
            return (
              <div key={n.t} style={{ opacity: p, transform: `translateY(${(1 - p) * 12}px)`, borderLeft: `3px solid ${C.amber}`, paddingLeft: 16 }}>
                <div style={{ fontSize: 30, fontWeight: 800, color: "#FFE2B0" }}>{n.t}</div>
                <div style={{ fontSize: 19.5, color: "#A9BBD4", marginTop: 6, lineHeight: 1.5 }}>{n.d}</div>
              </div>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 26, right: 26, bottom: 22, fontSize: 18.5, color: "#8FA4BF", lineHeight: 1.55, borderTop: "1px solid rgba(62,88,126,0.5)", paddingTop: 14 }}>
          现在能说的是：<span style={{ color: "#DCE8F8", fontWeight: 700 }}>按写好的 spec 把板画出来并验完</span>；
          <br />
          不是「一句话全自动做完」。
        </div>
      </Card>

      {/* 能力边界 */}
      <Card accent={C.blue} style={{ left: 1280, top: 196, width: 560, height: 640, padding: "22px 26px", opacity: colIn(26), transform: `translateY(${(1 - colIn(26)) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 27, fontWeight: 800, color: "#EAF2FF" }}>能力边界</span>
          <Badge color={C.blueSoft}>4 条 · 不回避</Badge>
        </div>
        <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 22 }}>
          {LIMITS.map((l, i) => {
            const p = easeOut(ramp(f, 96 + i * 9, 12));
            return (
              <div key={l} style={{ display: "flex", gap: 14, alignItems: "flex-start", opacity: p, transform: `translateY(${(1 - p) * 12}px)` }}>
                <div style={{ width: 34, height: 34, flexShrink: 0, borderRadius: 8, background: hexA(C.blue, 0.14), border: `1px solid ${hexA(C.blue, 0.5)}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: MONO, fontSize: 17, fontWeight: 700, color: C.blueSoft }}>
                  {i + 1}
                </div>
                <span style={{ fontSize: 21.5, color: "#C9D8EB", lineHeight: 1.52 }}>{l}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
};