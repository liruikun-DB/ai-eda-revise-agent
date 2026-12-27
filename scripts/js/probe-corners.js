// 只读拐角审计：同层 H/V 配对判直角；非 45° 斜线单列。跨层换层不算直角。
const T = 1.5;
function segDir(s) {
  const dx = s.ex - s.sx, dy = s.ey - s.sy;
  if (Math.abs(dx) <= T && Math.abs(dy) > T) return 'V';
  if (Math.abs(dy) <= T && Math.abs(dx) > T) return 'H';
  if (Math.abs(Math.abs(dx) - Math.abs(dy)) <= T) return 'D45';
  return 'SLOPE';
}
function segKey(x, y) { return Math.round(x / 2) * 2 + ',' + Math.round(y / 2) * 2; }

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const lines = await eda.pcb_PrimitiveLine.getAll();
const segs = (lines || []).map(l => ({
  net: safe(()=>l.getState_Net()), layer: Number(safe(()=>l.getState_Layer())),
  sx: safe(()=>l.getState_StartX()), sy: safe(()=>l.getState_StartY()),
  ex: safe(()=>l.getState_EndX()), ey: safe(()=>l.getState_EndY())
})).filter(s => s.sx !== undefined && s.ex !== undefined);
for (const s of segs) s.d = segDir(s);

const by = {};
for (const s of segs) for (const p of [[s.sx,s.sy],[s.ex,s.ey]]) {
  const k = segKey(p[0], p[1]); (by[k] = by[k] || []).push(s);
}
const rightAngles = [];
for (const k in by) {
  const g = by[k]; if (g.length < 2) continue;
  const [x, y] = k.split(',').map(Number);
  for (let i=0;i<g.length;i++) for (let j=i+1;j<g.length;j++) {
    const a=g[i], b=g[j];
    if (a.layer !== b.layer) continue;
    if ((a.d==='H'&&b.d==='V')||(a.d==='V'&&b.d==='H'))
      rightAngles.push({ net:a.net+'/'+b.net, x, y, layer:a.layer, dir:a.d+'-'+b.d });
  }
}
const slopes = segs.filter(s=>s.d==='SLOPE').map(s=>({ net:s.net, layer:s.layer,
  p:[Math.round(s.sx*10)/10,Math.round(s.sy*10)/10,Math.round(s.ex*10)/10,Math.round(s.ey*10)/10] }));

return { totalSegments: segs.length, rightCount: rightAngles.length, rightAngles, slopeCount: slopes.length, slopes };
