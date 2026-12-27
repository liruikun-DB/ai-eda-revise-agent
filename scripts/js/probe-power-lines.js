// 只读：dump 全板指定网络（默认 VIN/BAT）走线端点、层、线宽、长度，供电源线加宽对照。
const args = CLI_ARGS || {};
const nets = (args.nets || ['VIN', 'BAT']);
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const out = [];
for (const l of (linesRaw || [])) {
  const net = safe(() => l.getState_Net(), '?');
  if (!nets.includes(net)) continue;
  const x1=safe(()=>l.getState_StartX()), y1=safe(()=>l.getState_StartY());
  const x2=safe(()=>l.getState_EndX()), y2=safe(()=>l.getState_EndY());
  const len = Math.hypot(x2-x1, y2-y1);
  out.push({ net, layer: safe(()=>l.getState_Layer()), w: safe(()=>l.getState_LineWidth()),
    x1:Math.round(x1*10)/10, y1:Math.round(y1*10)/10, x2:Math.round(x2*10)/10, y2:Math.round(y2*10)/10,
    len: Math.round(len*10)/10 });
}
out.sort((a,b)=> a.net.localeCompare(b.net) || b.len-a.len);
const byNet = {};
for (const o of out) { (byNet[o.net] = byNet[o.net] || []).push(o.w); }
return { lines: out, widths: byNet, total: out.length };
