// 生成 src/v4/v4data.ts：把 v4 副本采集到的原理图放置日志、布局前后坐标、自动布线真实作业日志与走线坐标固化给 Remotion。
import fs from "node:fs";
import path from "node:path";

const root = "D:/LCEDA/ai-eda-revise-agent";
const v4 = path.join(root, "video/work/v4");
const manifest = JSON.parse(fs.readFileSync(path.join(v4, "rebuild/V4Rebuild555.manifest.json"), "utf8"));
const route = JSON.parse(fs.readFileSync(path.join(v4, "pcb-route-v4.json"), "utf8"));
const shots = JSON.parse(fs.readFileSync(path.join(v4, "pcb-shots-v4.json"), "utf8"));

const schLog = manifest.log.map((e) => {
  const o = { seq: e.seq, ms: e.ms, op: e.op };
  if (e.ref) o.ref = e.ref;
  if (e.net) o.net = e.net;
  if (e.x !== undefined) { o.x = Math.round(e.x * 100) / 100; o.y = Math.round(e.y * 100) / 100; }
  if (e.rotation !== undefined) o.rotation = e.rotation;
  if (e.line) o.line = e.line;
  return o;
});

const stripLog = (s) => String(s).replace(/^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\]\s*\[(\w+)\]:\s*/, "[$1] ");
const logs = (route.routing.logs || []).map((l) => stripLog(l.message || ""));

const segments = (route.segments || []).map((s) => ({
  net: s.net || "?",
  layer: s.layer,
  x1: Math.round(s.sx * 10) / 10,
  y1: Math.round(s.sy * 10) / 10,
  x2: Math.round(s.ex * 10) / 10,
  y2: Math.round(s.ey * 10) / 10,
  w: s.width || 0,
}));

const imported = {};
for (const [k, v] of Object.entries(shots.imported)) {
  imported[k] = { x: Math.round(v.x * 10) / 10, y: Math.round(v.y * 10) / 10, rotation: v.rotation };
}
const placed = {};
for (const [k, v] of Object.entries(shots.placed)) {
  placed[k] = { x: Math.round(v.x * 10) / 10, y: Math.round(v.y * 10) / 10, rotation: v.rotation };
}

const out = {
  source: {
    schProject: "V4Rebuild555",
    routeProject: "V4Route555",
    shotsProject: "V4Shots555",
    capturedAt: route.builtAt,
  },
  sch: {
    region: { minX: 20, minY: 200, maxX: 1090, maxY: 680, w: 2400, h: 1077 },
    log: schLog,
  },
  place: {
    order: (shots.moved || []).map((m) => m.des),
    imported,
    placed,
    ratlinesImported: shots.ratlinesImported.total,
    ratlinesPlaced: shots.ratlinesPlaced.total,
  },
  route: {
    jobId: route.routing.jobId,
    durationMs: route.routing.durationMs,
    state: route.routing.state,
    progress: route.routing.progress,
    lineCount: route.routing.lineCount,
    viaCount: route.routing.viaCount,
    linesByLayer: route.routing.linesByLayer,
    ratlinesBefore: route.routing.ratlinesBefore.total,
    ratlinesAfter: route.routing.ratlinesAfter.total,
    snapshots: route.routing.snapshots || [],
    logs,
    segments,
    vias: route.vias || [],
  },
};

const ts = `// 自动生成：video/work/v4/build-v4data.mjs（来源：V4Rebuild555 / V4Route555 / V4Shots555 副本真实回读）
export type SchEvent = { seq: number; ms: number; op: string; ref?: string; net?: string; x?: number; y?: number; rotation?: number; line?: number[] | number[][] };
export type PcbPos = { x: number; y: number; rotation: number };
export type RouteSeg = { net: string; layer: number; x1: number; y1: number; x2: number; y2: number; w: number };
export const V4 = ${JSON.stringify(out, null, 1)} as unknown as {
  source: { schProject: string; routeProject: string; shotsProject: string; capturedAt: string };
  sch: { region: { minX: number; minY: number; maxX: number; maxY: number; w: number; h: number }; log: SchEvent[] };
  place: { order: string[]; imported: Record<string, PcbPos>; placed: Record<string, PcbPos>; ratlinesImported: number; ratlinesPlaced: number };
  route: {
    jobId: string; durationMs: number; state: string; progress: number; lineCount: number; viaCount: number;
    linesByLayer: Record<string, number>; ratlinesBefore: number; ratlinesAfter: number;
    snapshots: { t: number; logCount: number; progress?: number; state?: string; last?: string | null }[];
    logs: string[]; segments: RouteSeg[]; vias: { x: number; y: number; drill?: number; diameter?: number }[];
  };
};
`;
fs.writeFileSync(path.join(root, "video/src/v4/v4data.ts"), ts, "utf8");
console.log("wrote v4data.ts", {
  schEvents: schLog.length,
  logs: logs.length,
  segments: segments.length,
  imported: Object.keys(imported).length,
  placed: Object.keys(placed).length,
  durationMs: route.routing.durationMs,
  lines: route.routing.lineCount,
  vias: route.routing.viaCount,
});