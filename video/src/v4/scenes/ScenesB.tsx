import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { C, FONT_STACK, MONO } from "../theme";
import { Badge, Card, clamp01, Dot, easeInOut, easeOut, hexA, lerp, ramp, RichText, Term } from "../ui";
import { ShotTag, StatPill } from "../Chrome";
import { V4 } from "../v4data";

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
          title="pwsh — read-design.ps1（V4Rebuild555 副本 · 真实回读）"
          status={f >= 118 ? "19 / 15 / 59 对上" : undefined}
          fontSize={21}
          lineHeight={1.7}
          style={{ left: 80, top: 206, width: 1020, height: 540 }}
          lines={[
            { at: 8, text: "pwsh scripts/read-design.ps1 `", kind: "cmd", cps: 3.2 },
            { at: 18, text: "    -Project video/work/v4/rebuild/V4Rebuild555/V4Rebuild555.eprj3 `", kind: "plain", cps: 3.2 },
            { at: 26, text: "    -Out video/work/v4/rebuild-design.json", kind: "plain", cps: 3.2 },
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

// ---------------- S8 布局（v4） ----------------
// 截图坐标系：1480×808；紫色板框像素范围 x 44..1475（板框 -410..1272 mil），y 50..718（板框 770..-14 mil）
const PCB_IMG_W = 1480;
const PCB_IMG_H = 808;
const pcbPx = (x: number) => 44 + ((x + 410) / 1682) * 1431;
const pcbPy = (y: number) => 50 + ((770 - y) / 784) * 668;

const REF_RADIUS: Record<string, number> = {
  U1: 112,
  U2: 112,
  J1: 128,
  J2: 108,
  LED1: 74,
  LED2: 74,
  LED3: 74,
  C3: 70,
  C4: 66,
};
const radiusOf = (ref: string) => REF_RADIUS[ref] ?? 60;

export const Place: React.FC = () => {
  const f = useCurrentFrame();
  const imIn = easeOut(ramp(f, 0, 12));
  const cIn = easeOut(ramp(f, 6, 14));
  const ORDER = V4.place.order;
  const N = ORDER.length;
  const T0 = 26;
  const STEP = 6.1;
  const landAt = (i: number) => T0 + i * STEP;
  const landed = ORDER.filter((_, i) => f >= landAt(i)).length;
  const fullOp = ramp(f, T0 + (N - 1) * STEP, 16);
  const activeIdx = (() => {
    for (let i = N - 1; i >= 0; i--) if (f >= landAt(i)) return i;
    return -1;
  })();
  const activeRef = activeIdx >= 0 ? ORDER[activeIdx] : null;
  const allDone = f >= T0 + N * STEP;

  return (
    <>
      {/* 左：真实板图 + 逐器件落位遮罩 */}
      <Card style={{ left: 60, top: 196, width: 1090, height: 650, overflow: "hidden", padding: 0, opacity: imIn, transform: `scale(${0.985 + 0.015 * imIn})` }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1090, height: 650, background: "radial-gradient(800px 460px at 50% 50%, rgba(16,26,46,0.9) 0%, rgba(5,8,14,0.98) 80%)" }} />
        <div style={{ position: "absolute", left: 0, top: 30, width: 1090, height: 595 }}>
          <svg width={1090} height={595} viewBox={`0 0 ${PCB_IMG_W} ${PCB_IMG_H}`} style={{ display: "block" }}>
            <defs>
              <filter id="placeSoft" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="9" />
              </filter>
              <mask id="placeMask" maskUnits="userSpaceOnUse" x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H}>
                <rect x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H} fill="#000" />
                <g filter="url(#placeSoft)">
                  {ORDER.map((ref, i) => {
                    const p = easeOut(ramp(f, landAt(i), 9));
                    if (p <= 0) return null;
                    const t = V4.place.placed[ref];
                    if (!t) return null;
                    const r = (radiusOf(ref) + 4) * p;
                    return <circle key={ref} cx={pcbPx(t.x)} cy={pcbPy(t.y)} r={r} fill="#fff" />;
                  })}
                </g>
              </mask>
            </defs>
            {/* 摆位前先留一张暗底板框感（真实放置后截图由遮罩逐器件揭开） */}
            <rect x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H} fill="#070B12" />
            <image
              href={staticFile("images/v4/v4-placed-top.png")}
              x={0}
              y={0}
              width={PCB_IMG_W}
              height={PCB_IMG_H}
              mask="url(#placeMask)"
            />
            <image
              href={staticFile("images/v4/v4-placed-top.png")}
              x={0}
              y={0}
              width={PCB_IMG_W}
              height={PCB_IMG_H}
              opacity={fullOp}
            />

            {/* 落位框与位号标签 */}
            {ORDER.map((ref, i) => {
              const at = landAt(i);
              const p = easeOut(ramp(f, at, 8));
              if (p <= 0) return null;
              const t = V4.place.placed[ref];
              if (!t) return null;
              const cx = pcbPx(t.x);
              const cy = pcbPy(t.y);
              const r = radiusOf(ref);
              const isActive = i === activeIdx && !allDone;
              const glow = isActive ? 1 : 1 - ramp(f, at + 16, 30);
              return (
                <g key={ref} opacity={Math.min(1, p * 1.4)}>
                  <circle cx={cx} cy={cy} r={r * (0.85 + 0.15 * p)} fill="none" stroke={isActive ? "#35E0C2" : "#3E86FF"} strokeWidth={isActive ? 2.6 : 1.5} opacity={0.28 + 0.55 * glow} />
                  <g transform={`translate(${Math.min(PCB_IMG_W - 76, Math.max(8, cx + r * 0.55))},${Math.max(18, cy - r * 0.7)})`}>
                    <rect x={0} y={0} width={ref.length * 10 + 14} height={20} rx={5} fill="rgba(6,10,18,0.88)" stroke={isActive ? "#35E0C2" : "rgba(90,130,190,0.6)"} strokeWidth={1} />
                    <text x={7} y={14.5} fontFamily="Cascadia Code, monospace" fontSize={13.5} fontWeight={700} fill={isActive ? "#9FF7E8" : "#BFD8FF"}>
                      {ref}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* 从板框外飞入的落位芯片 */}
            {ORDER.map((ref, i) => {
              const at = landAt(i);
              const raw = ramp(f, at - 3, 9);
              if (raw <= 0 || raw >= 1) return null;
              const t = V4.place.placed[ref];
              if (!t) return null;
              const p = easeOut(raw);
              const tx = pcbPx(t.x);
              const ty = pcbPy(t.y);
              const sx = tx + (ref.charCodeAt(0) % 5 - 2) * 26;
              const sy = PCB_IMG_H + 26;
              const x = lerp(sx, tx, p);
              const y = lerp(sy, ty, p);
              return (
                <g key={`fly-${ref}`} opacity={1 - ramp(f, at + 5, 4)}>
                  <circle cx={x} cy={y} r={15} fill="rgba(53,224,194,0.16)" stroke="#35E0C2" strokeWidth={2} />
                  <text x={x} y={y + 4.5} textAnchor="middle" fontFamily="Cascadia Code, monospace" fontSize={10.5} fontWeight={700} fill="#D9FFF8">
                    {ref}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {!allDone ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 20,
              textAlign: "center",
              fontFamily: MONO,
              fontSize: 17,
              color: "#9FD8FF",
              opacity: easeOut(ramp(f, 2, 12)),
            }}
          >
            importChanges 已完成 · 19 个器件仍在板框外 → 按坐标表 modify 逐个落位（{landed} / 19）
          </div>
        ) : (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 20,
              textAlign: "center",
              fontFamily: MONO,
              fontSize: 17,
              color: C.green,
              opacity: easeOut(ramp(f, T0 + N * STEP, 10)),
            }}
          >
            ✓ moved 19 · 19 个器件全部落位，飞线 {V4.place.ratlinesPlaced} 根待布
          </div>
        )}

        <ShotTag style={{ left: 16, top: 16 }}>V4Shots555 · 摆位后板图（ZoomToBoardOutline 真实截图 · 逐器件遮罩落地）</ShotTag>
      </Card>

      {/* 右：坐标回读 + 落位日志 */}
      <Card style={{ left: 1175, top: 196, width: 685, height: 650, padding: "22px 26px", opacity: cIn, transform: `translateY(${(1 - cIn) * 16}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 26, fontWeight: 800, color: C.text }}>pcb_Document.importChanges → modify 落位</span>
          <Badge color={C.green}>moved {allDone ? 19 : landed} / 19</Badge>
        </div>

        <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
          {[
            { v: "19", u: "器件导入", c: C.cyan },
            { v: String(V4.place.ratlinesPlaced), u: "摆位后飞线", c: C.blueSoft },
            { v: String(N), u: "坐标修改", c: C.green },
          ].map((x) => (
            <div key={x.u} style={{ flex: 1, borderRadius: 12, border: "1px solid rgba(62,88,126,0.55)", background: "rgba(8,14,24,0.65)", padding: "10px 14px" }}>
              <div style={{ fontFamily: MONO, fontSize: 42, fontWeight: 800, color: x.c, lineHeight: 1 }}>{x.v}</div>
              <div style={{ fontSize: 17.5, color: "#A9BBD4", marginTop: 4 }}>{x.u}</div>
            </div>
          ))}
        </div>

        {/* 实时 modify 日志（坐标来自真实回读） */}
        <div
          style={{
            marginTop: 12,
            height: 272,
            borderRadius: 12,
            padding: "10px 12px",
            background: "linear-gradient(180deg, rgba(10,15,26,0.98) 0%, rgba(7,11,19,0.98) 100%)",
            border: "1px solid rgba(56,80,120,0.55)",
            fontFamily: MONO,
            fontSize: 15,
            lineHeight: 1.58,
            overflow: "hidden",
          }}
        >
          {ORDER.filter((_, i) => f >= landAt(i) - 2)
            .slice(-9)
            .map((ref, idx, arr) => {
              const i = ORDER.indexOf(ref);
              const before = V4.place.imported[ref];
              const after = V4.place.placed[ref];
              const isLast = ref === arr[arr.length - 1];
              return (
                <div key={ref} style={{ display: "flex", alignItems: "baseline", gap: 8, opacity: isLast ? 1 : 0.72, whiteSpace: "nowrap" }}>
                  <span style={{ color: "#5F7392", width: 24 }}>{String(i + 1).padStart(2, "0")}</span>
                  <span style={{ color: isLast ? "#9FF7E8" : "#BFD8FF", fontWeight: 700, width: 44 }}>{ref}</span>
                  <span style={{ color: "#7F93AF" }}>
                    {before ? `(${before.x.toFixed(0)},${before.y.toFixed(0)})` : "?"}
                  </span>
                  <span style={{ color: C.cyan }}>→</span>
                  <span style={{ color: "#EAF2FF" }}>
                    ({after.x.toFixed(0)},{after.y.toFixed(0)}) rot {after.rotation ?? 0}
                  </span>
                </div>
              );
            })}
        </div>

        <div style={{ marginTop: 10, fontSize: 17.5, color: "#9DB0C9", lineHeight: 1.5, whiteSpace: "nowrap" }}>
          左 <span style={{ fontFamily: MONO, color: "#B7D3FF" }}>importChanges</span> 回归坐标 → 右 <span style={{ fontFamily: MONO, color: "#B7D3FF" }}>modify</span> 落位目标 · 坐标表 build-board555.ps1
        </div>
        <div style={{ position: "absolute", left: 26, right: 26, bottom: 16 }}>
          <RichText text={"先摆位、后走线；[[c:布局定稿后再进布线]]"} />
        </div>
      </Card>
    </>
  );
};

// ---------------- S9 布线（v4） ----------------
type NetGroup = { net: string; segs: { net: string; layer: number; x1: number; y1: number; x2: number; y2: number; w: number }[] };
const ROUTE_GROUPS: NetGroup[] = (() => {
  const map = new Map<string, NetGroup>();
  for (const s of V4.route.segments) {
    if (!map.has(s.net)) map.set(s.net, { net: s.net, segs: [] });
    map.get(s.net)!.segs.push(s);
  }
  return Array.from(map.values());
})();
const FLAT_SEGS = ROUTE_GROUPS.flatMap((g) => g.segs.map((s) => ({ ...s, net: g.net })));
const ROUTE_T0 = 20;
const ROUTE_T1 = 286;

export const Route: React.FC = () => {
  const f = useCurrentFrame();
  const imIn = easeOut(ramp(f, 0, 14));
  const zoom = 1.02 + 0.08 * easeInOut(ramp(f, 0, 360));
  const cIn = easeOut(ramp(f, 8, 14));
  const R = V4.route;
  const NSEG = FLAT_SEGS.length;
  const segAt = (i: number) => ROUTE_T0 + (i / Math.max(1, NSEG - 1)) * (ROUTE_T1 - ROUTE_T0);
  const fullOp = ramp(f, ROUTE_T1 + 2, 14);

  // 已画到第几段
  let curSeg = -1;
  for (let i = 0; i < NSEG; i++) if (f >= segAt(i)) curSeg = i;
  const curNet = curSeg >= 0 ? FLAT_SEGS[curSeg].net : null;
  const segsDrawn = curSeg + 1;

  // 用真实快照时间轴驱动右上进度/日志
  const snaps = R.snapshots || [];
  const realT = clamp01((f - 10) / (ROUTE_T1 - 10)) * R.durationMs;
  let snap = snaps.length ? snaps[0] : { t: 0, logCount: 0, progress: 0, state: "running" };
  for (const s of snaps) if (realT >= s.t) snap = s;
  const logCount = Math.max(1, Math.min(R.logs.length, snap.logCount || Math.round((realT / Math.max(1, R.durationMs)) * R.logs.length)));
  const WIN = 16;
  const logStart = Math.max(0, logCount - WIN);
  const logSlice = R.logs.slice(logStart, logStart + WIN);
  const finished = f >= ROUTE_T1 + 2;
  const progressShown = f >= ROUTE_T1 + 2 ? 100 : Math.round(clamp01((snap.progress || 0) / 100) * 100);

  return (
    <>
      {/* 左：摆位板图打底 + 真实布线截图按走线逐段生长 */}
      <Card style={{ left: 60, top: 196, width: 1090, height: 650, overflow: "hidden", padding: 0, opacity: imIn }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1090, height: 650, background: "radial-gradient(800px 460px at 50% 50%, rgba(16,26,46,0.9) 0%, rgba(5,8,14,0.98) 80%)" }} />
        <div style={{ position: "absolute", left: 0, top: 30, width: 1090, height: 595 }}>
          <svg width={1090} height={595} viewBox={`0 0 ${PCB_IMG_W} ${PCB_IMG_H}`} style={{ display: "block" }}>
            <defs>
              <mask id="routeMask" maskUnits="userSpaceOnUse" x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H}>
                <rect x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H} fill="#000" />
                {FLAT_SEGS.map((s, i) => {
                  const p = easeOut(ramp(f, segAt(i), 6));
                  if (p <= 0) return null;
                  const x1 = pcbPx(s.x1);
                  const y1 = pcbPy(s.y1);
                  const x2 = pcbPx(s.x2);
                  const y2 = pcbPy(s.y2);
                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#fff"
                      strokeWidth={s.layer === 1 ? 9 : 11}
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray={1}
                      strokeDashoffset={1 - p}
                    />
                  );
                })}
              </mask>
              <mask id="routeGlowMask" maskUnits="userSpaceOnUse" x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H}>
                <rect x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H} fill="#000" />
                {FLAT_SEGS.map((s, i) => {
                  const p = easeOut(ramp(f, segAt(i), 6));
                  if (p <= 0 || s.net !== curNet) return null;
                  return (
                    <line
                      key={i}
                      x1={pcbPx(s.x1)}
                      y1={pcbPy(s.y1)}
                      x2={pcbPx(s.x2)}
                      y2={pcbPy(s.y2)}
                      stroke="#fff"
                      strokeWidth={s.layer === 1 ? 11 : 13}
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray={1}
                      strokeDashoffset={1 - p}
                    />
                  );
                })}
              </mask>
            </defs>

            {/* 底图：摆位后真实板图（含飞线） */}
            <image href={staticFile("images/v4/v4-placed-top.png")} x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H} opacity={0.88} />
            {/* 布线结果截图按走线坐标逐段遮罩显现 */}
            <image href={staticFile("images/v4/v4-routed-top.png")} x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H} mask="url(#routeMask)" />
            <image href={staticFile("images/v4/v4-routed-top.png")} x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H} opacity={fullOp} />
            {/* 当前网络高亮描边（真实坐标 + 真实层颜色感） */}
            {curNet && !finished ? (
              <image href={staticFile("images/v4/v4-routed-top.png")} x={0} y={0} width={PCB_IMG_W} height={PCB_IMG_H} mask="url(#routeGlowMask)" opacity={0.22} />
            ) : null}
            {/* 当前笔尖 */}
            {curSeg >= 0 && !finished
              ? (() => {
                  const s = FLAT_SEGS[curSeg];
                  const p = easeOut(ramp(f, segAt(curSeg), 6));
                  const x = lerp(pcbPx(s.x1), pcbPx(s.x2), p);
                  const y = lerp(pcbPy(s.y1), pcbPy(s.y2), p);
                  return (
                    <g>
                      <circle cx={x} cy={y} r={12} fill="rgba(53,224,194,0.25)" />
                      <circle cx={x} cy={y} r={4.2} fill="#B9FFF4" />
                    </g>
                  );
                })()
              : null}
          </svg>
        </div>

        {/* 叠层 API/状态条 */}
        <div
          style={{
            position: "absolute",
            left: 16,
            top: 14,
            right: 16,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "8px 12px",
            borderRadius: 9,
            background: "rgba(7,11,19,0.86)",
            border: "1px solid rgba(90,120,170,0.32)",
            fontFamily: MONO,
            fontSize: 15.5,
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ color: "#A9BBD4" }}>
            <span style={{ color: C.cyan, fontWeight: 700 }}>API</span> pcb_Document.startAutoRouting → getAutoJobStatus → getAutoJobLog
          </span>
          <span style={{ color: curNet ? "#9FF7E8" : "#7F93AF" }}>
            {finished ? "✓ completed" : curNet ? `net ${curNet} · 第 ${segsDrawn}/${NSEG} 段` : "starting…"}
          </span>
        </div>

        <div style={{ position: "absolute", left: 16, bottom: 16, fontFamily: MONO, fontSize: 15, color: finished ? C.green : "#8FA6C4", background: "rgba(7,11,19,0.82)", padding: "6px 10px", borderRadius: 8, border: "1px solid rgba(90,120,170,0.28)" }}>
          {finished ? `✓ 走线 ${R.lineCount} 段 · 过孔 ${R.viaCount} 个 · 飞线 ${R.ratlinesBefore} → ${R.ratlinesAfter}` : `正在按网络生长走线：${segsDrawn} / ${NSEG} 段`}
        </div>
      </Card>

      {/* 右：真实 getAutoJobLog 终端 */}
      <Card style={{ left: 1175, top: 196, width: 685, height: 650, padding: 0, opacity: cIn, transform: `translateY(${(1 - cIn) * 16}px)`, overflow: "hidden", background: "linear-gradient(180deg, rgba(10,15,26,0.98) 0%, rgba(7,11,19,0.98) 100%)" }}>
        <div style={{ height: 46, display: "flex", alignItems: "center", gap: 9, padding: "0 16px", borderBottom: "1px solid rgba(45,64,96,0.7)", background: "rgba(15,22,38,0.8)" }}>
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#FF5F57" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#FEBC2E" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#28C840" }} />
          <span style={{ marginLeft: 8, fontFamily: MONO, fontSize: 15.5, color: "#A9BBD4" }}>getAutoJobLog("{R.jobId}") · 真实日志 {R.logs.length} 条</span>
          <span style={{ flex: 1 }} />
          <Badge color={finished ? C.green : C.cyan}>{finished ? "completed" : "running"}</Badge>
        </div>

        <div style={{ padding: "10px 16px 0", display: "flex", gap: 10, fontFamily: MONO, fontSize: 14.5, color: "#9DB0C9" }}>
          <span>progress <b style={{ color: C.cyan }}>{progressShown}%</b></span>
          <span>· t <b style={{ color: "#DCE8F8" }}>{Math.min(R.durationMs, Math.round(realT))} ms</b></span>
          <span>· logs <b style={{ color: "#DCE8F8" }}>{logCount}</b> / {R.logs.length}</span>
        </div>
        <div style={{ margin: "8px 16px 0", height: 4, borderRadius: 2, background: "rgba(40,58,86,0.8)", overflow: "hidden" }}>
          <div style={{ width: `${progressShown}%`, height: "100%", background: `linear-gradient(90deg, ${C.blue}, ${C.cyan})` }} />
        </div>

        <div style={{ padding: "10px 16px 0", fontFamily: MONO, fontSize: 14, lineHeight: 1.55, height: 358, overflow: "hidden" }}>
          {logSlice.map((line, i) => {
            const s = line.toLowerCase();
            const col = s.includes("[error]") ? C.red : s.includes("[warning]") || s.includes("[warn]") ? C.amber : s.includes("completed") || s.includes("100.000000%") ? "#B9F5D0" : "#A9BBD4";
            return (
              <div key={`${logStart + i}`} style={{ display: "flex", gap: 8, whiteSpace: "nowrap", overflow: "hidden", opacity: i === logSlice.length - 1 ? 1 : 0.78 }}>
                <span style={{ color: "#5F7392", flexShrink: 0 }}>{String(logStart + i + 1).padStart(3, "0")}</span>
                <span style={{ color: col, overflow: "hidden", textOverflow: "ellipsis" }}>{line}</span>
              </div>
            );
          })}
        </div>

        <div style={{ position: "absolute", left: 16, right: 16, bottom: 14, borderTop: "1px solid rgba(56,80,128,0.5)", paddingTop: 10, fontFamily: MONO, fontSize: 14.5, lineHeight: 1.55 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", color: "#C9D8EB" }}>
            <span>lineCount <b style={{ color: C.cyan }}>{R.lineCount}</b></span>
            <span>viaCount <b style={{ color: C.cyan }}>{R.viaCount}</b></span>
            <span>linesByLayer <b style={{ color: C.cyan }}>1:{R.linesByLayer["1"] ?? 0} · 2:{R.linesByLayer["2"] ?? 0}</b></span>
            <span>ratlines <b style={{ color: C.green }}>{R.ratlinesBefore} → {R.ratlinesAfter}</b></span>
          </div>
          <div style={{ marginTop: 4, color: C.amber, fontSize: 14, whiteSpace: "normal" }}>
            这是自动布线初版（引擎 beta，不同轮次段数/孔数略有差异）：能走通 ≠ 好看，后面还要人工去直角、加宽电源、铺铜整改。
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
  "云端 API 未测：仅桌面客户端会话内实测豆包 + DeepSeek",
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