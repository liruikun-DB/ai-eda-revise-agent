// 只读 dry-run：历史成品孔位搬到当前板，检测冲突（异网焊盘/走线/邻孔），不建孔。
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

// 焊盘：网络 + 坐标
const comps = await eda.pcb_PrimitiveComponent.getAll();
const pads = [];
for (const c of (comps || [])) {
  let pins = [];
  try { pins = await c.getAllPins(); } catch (e) { pins = []; }
  if (!Array.isArray(pins)) continue;
  for (const p of pins) {
    pads.push({ net: safe(()=>p.getState_Net(),'?'), x: safe(()=>p.getState_X()), y: safe(()=>p.getState_Y()) });
  }
}
// 走线：网络 + 两段端点
const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const lines = [];
for (const l of (linesRaw || [])) {
  lines.push({
    net: safe(()=>l.getState_Net(),'?'),
    x1: safe(()=>l.getState_StartX()), y1: safe(()=>l.getState_StartY()),
    x2: safe(()=>l.getState_EndX()), y2: safe(()=>l.getState_EndY())
  });
}
// 现有孔
const viasRaw = await eda.pcb_PrimitiveVia.getAll();
const vias = (viasRaw||[]).map(v => ({ net: safe(()=>v.getState_Net()), x: safe(()=>v.getState_X()), y: safe(()=>v.getState_Y()) }));

const dist = (x1,y1,x2,y2) => Math.hypot(x1-x2, y1-y2);
function assess(net, x, y) {
  let padHit = null, lineHit = null, viaHit = null;
  for (const p of pads) {
    if (p.net !== net && p.net !== '?' && dist(x,y,p.x,p.y) < CFG.padNet) { padHit = { net:p.net, x:Math.round(p.x), y:Math.round(p.y), d:Math.round(dist(x,y,p.x,p.y)) }; break; }
  }
  for (const ln of lines) {
    if (ln.net === net || ln.net === '?') continue;
    const d1 = dist(x,y,ln.x1,ln.y1), d2 = dist(x,y,ln.x2,ln.y2);
    if (Math.min(d1,d2) < CFG.lineNet) { lineHit = { net:ln.net, d:Math.round(Math.min(d1,d2)) }; break; }
  }
  for (const v of vias) {
    if (v.net !== net && dist(x,y,v.x,v.y) < CFG.via) { viaHit = { net:v.net, d:Math.round(dist(x,y,v.x,v.y)) }; break; }
  }
  const ok = !padHit && !lineHit && !viaHit;
  return { ok, padHit, lineHit, viaHit };
}

const plan = [];
for (const [x,y] of HIST_GND) plan.push({ net:'GND', x, y, hole:12, dia:24, ...assess('GND',x,y) });
for (const [x,y] of HIST_VIN) plan.push({ net:'VIN', x, y, hole:16, dia:32, ...assess('VIN',x,y) });
for (const [x,y] of HIST_TIMER) plan.push({ net:'TIMER', x, y, hole:12, dia:24, ...assess('TIMER',x,y) });

const ok = plan.filter(p=>p.ok);
const blocked = plan.filter(p=>!p.ok);
return { total: plan.length, okCount: ok.length, blockCount: blocked.length, ok, blocked };
