// 缝合孔：历史成品孔位搬到当前板，冲突过滤后建孔；重建铺铜 → save 落盘。
const HIST_GND = [
  [380,230],[630,365],[530,60],[1060,320],[-100,535],[-120,190],[125,330],[380,185],[380,270],
  [645,485],[430,480],[-330,345],[-340,35],[-55,60],[1175,55],[1175,175],[1175,345],[1175,510],
  [1170,670],[545,710],[695,725],[-291.8,476.6],[-250,640],[180,535],[70,210],[280,45],[750,235],
  [630,235],[815,515]
];
const HIST_VIN = [[530,305],[235,107.5]];
const HIST_TIMER = [[795,700],[755,315]];
const CFG = { padNet: 60, lineNet: 30, via: 25 };

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const pads = [];
for (const c of (comps || [])) {
  let pins = [];
  try { pins = await c.getAllPins(); } catch (e) { pins = []; }
  if (!Array.isArray(pins)) continue;
  for (const p of pins) pads.push({ net: safe(()=>p.getState_Net(),'?'), x: safe(()=>p.getState_X()), y: safe(()=>p.getState_Y()) });
}
const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const lines = [];
for (const l of (linesRaw || [])) {
  lines.push({ net: safe(()=>l.getState_Net(),'?'), x1: safe(()=>l.getState_StartX()), y1: safe(()=>l.getState_StartY()), x2: safe(()=>l.getState_EndX()), y2: safe(()=>l.getState_EndY()) });
}
const viasRaw = await eda.pcb_PrimitiveVia.getAll();
const vias = (viasRaw||[]).map(v => ({ net: safe(()=>v.getState_Net()), x: safe(()=>v.getState_X()), y: safe(()=>v.getState_Y()) }));

const dist = (x1,y1,x2,y2) => Math.hypot(x1-x2, y1-y2);
function blocked(net, x, y) {
  for (const p of pads) if (p.net!==net && p.net!=='?' && dist(x,y,p.x,p.y)<CFG.padNet) return 'pad:'+p.net;
  for (const ln of lines) { if (ln.net===net||ln.net==='?') continue; if (Math.min(dist(x,y,ln.x1,ln.y1),dist(x,y,ln.x2,ln.y2))<CFG.lineNet) return 'line:'+ln.net; }
  for (const v of vias) if (v.net!==net && dist(x,y,v.x,v.y)<CFG.via) return 'via:'+v.net;
  return null;
}

const plan = [];
for (const [x,y] of HIST_GND) plan.push({ net:'GND', x, y, hole:12, dia:24 });
for (const [x,y] of HIST_VIN) plan.push({ net:'VIN', x, y, hole:16, dia:32 });
for (const [x,y] of HIST_TIMER) plan.push({ net:'TIMER', x, y, hole:12, dia:24 });

const created = [], skipped = [];
for (const v of plan) {
  const blk = blocked(v.net, v.x, v.y);
  if (blk) { skipped.push({ ...v, reason: blk }); continue; }
  const res = await eda.pcb_PrimitiveVia.create(v.net, v.x, v.y, v.hole, v.dia, 0);
  if (res) created.push({ net: v.net, x: v.x, y: v.y, id: safe(()=>res.getState_PrimitiveId()) });
  else skipped.push({ ...v, reason: 'create-returned-undef' });
}

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(1200);
const saved = await eda.pcb_Document.save();
await sleep(600);

const after = await eda.pcb_PrimitiveVia.getAll();
return { planCount: plan.length, createdCount: created.length, created, skipped, saved, viaAfter: (after||[]).length };
