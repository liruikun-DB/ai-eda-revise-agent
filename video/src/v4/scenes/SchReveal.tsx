import React from "react";
import { staticFile, useCurrentFrame } from "remotion";
import { C, MONO } from "../theme";
import { easeInOut, easeOut, hexA, lerp, ramp } from "../ui";
import { ShotTag, StatPill } from "../Chrome";
import { V4, SchEvent } from "../v4data";

// 视图框（1920×1080 内）
const VX = 60;
const VY = 196;
const VW = 1500;
const VH = 660;

const R = V4.sch.region;
const S = Math.min((VW - 30) / R.w, (VH - 20) / R.h); // 像素/源像素
const UNIT_X = R.w / (R.maxX - R.minX); // 源像素/原理图单位
const UNIT_PX = UNIT_X * S; // 屏幕像素/原理图单位
const COMP_BOX: Record<string, [number, number]> = {
  J1: [170, 190],
  U1: [160, 160],
  U2: [165, 165],
  J2: [135, 150],
  LED1: [140, 70],
  LED2: [140, 70],
  LED3: [140, 70],
  C1: [120, 85],
  C2: [120, 85],
  C3: [120, 85],
  C4: [120, 80],
};
const compBox = (ref?: string): [number, number] => (ref && COMP_BOX[ref]) || [125, 75];
const DRAW_W = R.w * S;
const DRAW_H = R.h * S;
const OFF_X = (VW - DRAW_W) / 2;
const OFF_Y = (VH - DRAW_H) / 2;

const sxOf = (x: number) => OFF_X + ((x - R.minX) / (R.maxX - R.minX)) * R.w * S;
const syOf = (y: number) => OFF_Y + ((R.maxY - y) / (R.maxY - R.minY)) * R.h * S;

const LOG = V4.sch.log;
const EVENTS = LOG.filter((e) => e.op !== "save");
const FIRST_WIRE = 38; // seq 0..37 = 19 器件 + 19 位号
const WIRE_COUNT = LOG.filter((e) => e.op === "wire" || e.op === "netlabel").length;
const T_COMP0 = 20;
const T_COMP1 = 150;
const T_WIRE0 = 156;
const T_WIRE1 = 306;

// 把真实日志顺序映射为场景帧时刻
const atOf = (e: SchEvent): number => {
  if (e.op === "component" || e.op === "designator") {
    return T_COMP0 + (e.seq / 38) * (T_COMP1 - T_COMP0);
  }
  if (e.op === "wire" || e.op === "netlabel") {
    const k = e.seq - FIRST_WIRE;
    return T_WIRE0 + (k / Math.max(1, WIRE_COUNT)) * (T_WIRE1 - T_WIRE0);
  }
  if (e.op === "save") return 314 + (e.seq - 142) * 5;
  return 20;
};

const EV_AT = new Map<number, number>();
LOG.forEach((e) => EV_AT.set(e.seq, atOf(e)));
const SAVE_EVENTS = LOG.filter((e) => e.op === "save");

const COMP_REF = new Map<string, { x: number; y: number }>();
LOG.forEach((e) => {
  if (e.op === "component" && e.ref && e.x !== undefined && e.y !== undefined) COMP_REF.set(e.ref, { x: e.x, y: e.y });
});

const toLines = (line: number[] | number[][] | undefined): number[][] => {
  if (!line || !line.length) return [];
  if (typeof line[0] === "number") return [line as number[]];
  return line as number[][];
};

const CURSOR_COLORS = ["#3E86FF", "#35E0C2", "#3DDC84", "#FFB224", "#FF7A45", "#FF5D5D", "#A78BFA", "#F472B6"];

const apiOf = (e: SchEvent): { api: string; args: string } => {
  if (e.op === "component") return { api: "eda.sch_PrimitiveComponent.create", args: `x:${e.x}, y:${e.y}, rot:${e.rotation ?? 0}` };
  if (e.op === "designator") return { api: "eda.sch_PrimitiveComponent.modify", args: `designator: "${e.ref}"` };
  if (e.op === "wire") {
    const ls = toLines(e.line);
    return { api: "eda.sch_PrimitiveWire.create", args: `[${ls[0]?.map((n) => Math.round(n)).join(", ")}] · ${e.net}` };
  }
  if (e.op === "netlabel") return { api: "eda.sch_PrimitiveAttribute.createNetLabel", args: `${e.x}, ${e.y}, "${e.net}"` };
  if (e.op === "save") return { api: "eda.sch_Document.save", args: "统一保存落盘" };
  return { api: "", args: "" };
};

export const SchReveal: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = 1 + 0.035 * easeInOut(ramp(f, 210, 150));
  const boxIn = easeOut(ramp(f, 0, 10));

  // 当前正在执行的日志事件
  let cur: SchEvent | null = null;
  let curAt = -1;
  for (const e of LOG) {
    const a = EV_AT.get(e.seq) ?? 0;
    if (f >= a) {
      if (a >= curAt) {
        cur = e;
        curAt = a;
      }
    }
  }
  const curApi = cur ? apiOf(cur) : null;

  // 最近 4 条日志做顶部滚动条
  const doneEvents = LOG.filter((e) => f >= (EV_AT.get(e.seq) ?? 0));
  const ticker = doneEvents.slice(-4);

  // 8 个光标：各自负责 seq%8 的事件
  const cursors = CURSOR_COLORS.map((color, i) => {
    const mine = LOG.filter((e) => e.seq % 8 === i && f >= (EV_AT.get(e.seq) ?? 0));
    if (!mine.length) return null;
    const last = mine[mine.length - 1];
    const prev = mine.length >= 2 ? mine[mine.length - 2] : null;
    const posOf = (e: SchEvent): [number, number] => {
      if (e.op === "component" && e.x !== undefined && e.y !== undefined) return [e.x, e.y];
      if (e.op === "wire") {
        const ls = toLines(e.line);
        const l = ls[ls.length - 1];
        return [l[2] ?? l[0], l[3] ?? l[1]];
      }
      if (e.op === "netlabel" && e.x !== undefined && e.y !== undefined) return [e.x, e.y];
      if (e.op === "designator" && e.ref) {
        const p = COMP_REF.get(e.ref);
        if (p) return [p.x, p.y];
      }
      return [R.minX + 100, R.maxY - 60];
    };
    const pNow = posOf(last);
    const pPrev = prev ? posOf(prev) : pNow;
    const a = EV_AT.get(last.seq) ?? 0;
    const k = easeOut(ramp(f, a, 7));
    const x = lerp(pPrev[0], pNow[0], k);
    const y = lerp(pPrev[1], pNow[1], k);
    const active = f - a < 15;
    return { i, color, x: sxOf(x), y: syOf(y), active, opacity: active ? 1 : 0.5 };
  }).filter(Boolean) as { i: number; color: string; x: number; y: number; active: boolean; opacity: number }[];

  const stats = [
    { v: "19", label: "器件", c: C.blue, at: 320 },
    { v: "59", label: "引脚", c: C.cyan, at: 332 },
    { v: "15", label: "网络", c: C.green, at: 344 },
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
          border: "1px solid rgba(80,112,165,0.32)",
          background: "radial-gradient(1000px 560px at 50% 46%, rgba(21,34,62,0.62) 0%, rgba(6,9,16,0.96) 78%)",
          boxShadow: "0 24px 70px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.04)",
          opacity: boxIn,
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, width: VW, height: VH, transform: `scale(${zoom})`, transformOrigin: "50% 52%" }}>
          <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ position: "absolute", left: 0, top: 0 }}>
            <defs>
              <filter id="schShadow" x="-5%" y="-5%" width="110%" height="110%">
                <feDropShadow dx="0" dy="10" stdDeviation="14" floodColor="#000000" floodOpacity="0.5" />
              </filter>
              <mask id="schMask" maskUnits="userSpaceOnUse" x={0} y={0} width={VW} height={VH}>
                <rect x={0} y={0} width={VW} height={VH} fill="#000" />
                {EVENTS.map((e) => {
                  const at = EV_AT.get(e.seq) ?? 0;
                  if (f < at) return null;
                  if (e.op === "component" && e.x !== undefined && e.y !== undefined) {
                    const p = easeOut(ramp(f, at, 13));
                    if (p <= 0) return null;
                    const [bw, bh] = compBox(e.ref);
                    const cx = sxOf(e.x);
                    const cy = syOf(e.y);
                    const wPx = bw * UNIT_PX * p;
                    const hPx = bh * UNIT_PX * p;
                    return <rect key={e.seq} x={cx - wPx / 2} y={cy - hPx / 2} width={wPx} height={hPx} rx={8} fill="#fff" />;
                  }
                  if (e.op === "designator" && e.ref) {
                    const c = COMP_REF.get(e.ref);
                    if (!c) return null;
                    const p = easeOut(ramp(f, at + 1, 8));
                    if (p <= 0) return null;
                    const [bw, bh] = compBox(e.ref);
                    const cx = sxOf(c.x);
                    const cy = syOf(c.y);
                    return (
                      <rect
                        key={e.seq}
                        x={cx - (bw * UNIT_PX * p) / 2}
                        y={cy - (bh * UNIT_PX * p) / 2}
                        width={bw * UNIT_PX * p}
                        height={bh * UNIT_PX * p}
                        rx={8}
                        fill="#fff"
                      />
                    );
                  }
                  if (e.op === "wire") {
                    const p = easeOut(ramp(f, at, 7));
                    if (p <= 0) return null;
                    const ls = toLines(e.line);
                    return (
                      <g key={e.seq}>
                        {ls.map((l, i) => (
                          <line
                            key={i}
                            x1={sxOf(l[0])}
                            y1={syOf(l[1])}
                            x2={sxOf(l[2])}
                            y2={syOf(l[3])}
                            stroke="#fff"
                            strokeWidth={9 * S + 2}
                            strokeLinecap="round"
                            pathLength={1}
                            strokeDasharray={1}
                            strokeDashoffset={1 - p}
                          />
                        ))}
                      </g>
                    );
                  }
                  if (e.op === "netlabel" && e.x !== undefined && e.y !== undefined) {
                    const p = easeOut(ramp(f, at, 7));
                    return (
                      <ellipse
                        key={e.seq}
                        cx={sxOf(e.x) + 16 * S}
                        cy={syOf(e.y)}
                        rx={(56 * S + 4) * p}
                        ry={(20 * S + 3) * p}
                        fill="#fff"
                      />
                    );
                  }
                  return null;
                })}
              </mask>
            </defs>

            {/* 图纸底：真实 renderRegion 透明底渲染叠加在浅色图纸上，由 SVG mask 按落点逐渐揭开 */}
            <g filter="url(#schShadow)">
              <rect x={OFF_X - 5} y={OFF_Y - 5} width={DRAW_W + 10} height={DRAW_H + 10} rx={10} fill="#F4F1E8" />
            </g>
            <image
              href={staticFile("images/v4/v4-schematic.png")}
              x={OFF_X}
              y={OFF_Y}
              width={DRAW_W}
              height={DRAW_H}
              mask="url(#schMask)"
              preserveAspectRatio="none"
            />
            <image
              href={staticFile("images/v4/v4-schematic.png")}
              x={OFF_X}
              y={OFF_Y}
              width={DRAW_W}
              height={DRAW_H}
              opacity={easeOut(ramp(f, 304, 12))}
              preserveAspectRatio="none"
            />

            {/* 当前落点波纹 */}
            {cur && f - curAt < 12
              ? (() => {
                  const pos = (() => {
                    if (cur.op === "component" && cur.x !== undefined && cur.y !== undefined) return [cur.x, cur.y];
                    if (cur.op === "wire") {
                      const ls = toLines(cur.line);
                      const l = ls[ls.length - 1];
                      return [l[2] ?? l[0], l[3] ?? l[1]];
                    }
                    if (cur.op === "netlabel" && cur.x !== undefined && cur.y !== undefined) return [cur.x, cur.y];
                    if (cur.op === "designator" && cur.ref) return COMP_REF.get(cur.ref) ? [COMP_REF.get(cur.ref)!.x, COMP_REF.get(cur.ref)!.y] : [R.minX, R.maxY];
                    return [R.minX, R.maxY];
                  })();
                  const t = ramp(f, curAt, 12);
                  return (
                    <circle
                      cx={sxOf(pos[0])}
                      cy={syOf(pos[1])}
                      r={10 + 36 * easeOut(t)}
                      fill="none"
                      stroke={cur.op === "wire" || cur.op === "netlabel" ? C.green : C.blue}
                      strokeWidth={2.5}
                      opacity={1 - t}
                    />
                  );
                })()
              : null}

            {/* 8 个 Agent 光标 */}
            {cursors.map((c) => (
              <g key={c.i} transform={`translate(${c.x},${c.y})`} opacity={c.opacity}>
                <path
                  d="M0 0 L0 17 L4 13 L7 20 L9.6 18.8 L6.6 12 L12 12 Z"
                  fill={c.color}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                  style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.55))" }}
                />
                {c.active ? <circle r={15} fill="none" stroke={c.color} strokeWidth={1.5} opacity={0.55} /> : null}
              </g>
            ))}
          </svg>
        </div>

        {/* 顶部 API 条：显示本步真实接口调用 */}
        <div
          style={{
            position: "absolute",
            left: 18,
            top: 16,
            right: 18,
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "9px 14px",
            borderRadius: 10,
            background: "rgba(7,11,19,0.88)",
            border: "1px solid rgba(90,120,170,0.34)",
            fontFamily: MONO,
            fontSize: 17,
            overflow: "hidden",
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ color: C.cyan, fontWeight: 700, flexShrink: 0 }}>API</span>
          {curApi ? (
            <>
              <span style={{ color: "#EAF2FF", fontWeight: 700 }}>{curApi.api}</span>
              <span style={{ color: "#8FA6C4", overflow: "hidden", textOverflow: "ellipsis" }}>({curApi.args})</span>
            </>
          ) : (
            <span style={{ color: "#8FA6C4" }}>准备调用…</span>
          )}
        </div>
        </div>

      {/* 右侧：真实放置日志滚动面板 */}
      <div
        style={{
          position: "absolute",
          left: 1582,
          top: 196,
          width: 278,
          height: 660,
          borderRadius: 16,
          padding: "18px 16px",
          boxSizing: "border-box",
          background: "linear-gradient(180deg, rgba(10,15,26,0.97) 0%, rgba(7,11,19,0.97) 100%)",
          border: "1px solid rgba(56,80,120,0.6)",
          boxShadow: "0 24px 70px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)",
          opacity: boxIn,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontFamily: MONO, fontSize: 15.5, color: "#A9BBD4" }}>真实放置日志</span>
          <span style={{ fontFamily: MONO, fontSize: 14, color: C.cyan }}>{LOG.length} 条</span>
        </div>
        <div style={{ height: 1, background: "rgba(45,64,96,0.7)", margin: "12px 0 10px" }} />
        <div style={{ fontFamily: MONO, fontSize: 13.5, lineHeight: 1.5 }}>
          {doneEvents.slice(-17).map((e) => (
            <div
              key={e.seq}
              style={{
                display: "flex",
                gap: 7,
                padding: "4px 0",
                opacity: e === cur ? 1 : 0.62,
                color: e === cur ? "#FFFFFF" : "#A9BBD4",
                whiteSpace: "nowrap",
                overflow: "hidden",
              }}
            >
              <span style={{ color: "#5F7392", flexShrink: 0 }}>#{String(e.seq).padStart(3, "0")}</span>
              <span style={{ color: e.op === "netlabel" ? C.green : e.op === "wire" ? C.cyan : C.blueSoft, flexShrink: 0 }}>{e.op}</span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{e.ref || e.net || ""}</span>
            </div>
          ))}
        </div>
        <div
          style={{
            position: "absolute",
            left: 14,
            right: 14,
            bottom: 14,
            borderRadius: 10,
            padding: "9px 10px",
            border: `1px solid ${f >= 314 ? hexA(C.green, 0.45) : "rgba(90,120,170,0.3)"}`,
            background: f >= 314 ? hexA(C.green, 0.08) : "rgba(8,13,24,0.8)",
            fontFamily: MONO,
            fontSize: 13.5,
            lineHeight: 1.45,
            color: f >= 314 ? "#B9F5D0" : "#7F93AF",
          }}
        >
          {f >= 314 ? `✓ sch_Document.save()\n${SAVE_EVENTS.length} 次调用 · 保存成功` : "… 逐条调用接口落点"}
        </div>
      </div>

      {/* 统计条 */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 912, display: "flex", justifyContent: "center", gap: 22 }}>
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