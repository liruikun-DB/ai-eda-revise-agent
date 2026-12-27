// 只读：候选 GND 孔位到异网焊盘/走线/邻孔的最小距离，判断能否落孔。
const CAND = [
  { tag:'U1.3-left', x:238, y:205, pad:'U1.3', px:265.5, py:205 },
  { tag:'U1.1-left', x:238, y:305, pad:'U1.1', px:265.5, py:305 },
  { tag:'C1.2-left', x:162, y:186, pad:'C1.2', px:190, py:186.4 }
];
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const pads = [];
for (const c of (comps || [])) {
  let pins = []; try { pins = await c.getAllPins(); } catch(e){ pins=[]; }
  if (!Array.isArray(pins)) continue;
  const des = safe(()=>c.getState_Designator());
  for (const p of pins) pads.push({ des, net: safe(()=>p.getState_Net(),'?'), x:safe(()=>p.getState_X()), y:safe(()=>p.getState_Y()) });
}
const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const lines = [];
for (const l of (linesRaw||[])) lines.push({ net:safe(()=>l.getState_Net(),'?'), x1:safe(()=>l.getState_StartX()), y1:safe(()=>l.getState_StartY()), x2:safe(()=>l.getState_EndX()), y2:safe(()=>l.getState_EndY()) });
const viasRaw = await eda.pcb_PrimitiveVia.getAll();
const vias = (viasRaw||[]).map(v=>({net:safe(()=>v.getState_Net()),x:safe(()=>v.getState_X()),y:safe(()=>v.getState_Y())}));

const dist=(x1,y1,x2,y2)=>Math.hypot(x1-x2,y1-y2);
function nearLine(x,y,ln){ const d1=dist(x,y,ln.x1,ln.y1),d2=dist(x,y,ln.x2,ln.y2); return Math.min(d1,d2); }
const out = CAND.map(c=>{
  const padHits = pads.filter(p=>p.net!=='GND'&&p.net!=='?').map(p=>({des:p.des,net:p.net,d:Math.round(dist(c.x,c.y,p.x,p.y)*10)/10}))
    .sort((a,b)=>a.d-b.d).slice(0,3);
  const lineHits = lines.filter(l=>l.net!=='GND'&&l.net!=='?').map(l=>({net:l.net,d:Math.round(nearLine(c.x,c.y,l)*10)/10})).sort((a,b)=>a.d-b.d).slice(0,3);
  const viaHits = vias.filter(v=>v.net!=='GND').map(v=>({net:v.net,d:Math.round(dist(c.x,c.y,v.x,v.y)*10)/10})).sort((a,b)=>a.d-b.d).slice(0,3);
  const toPad = Math.round(dist(c.x,c.y,c.px,c.py)*10)/10;
  return { ...c, toPad, padHits, lineHits, viaHits };
});
return out;
