// 电源线分档加宽：对照样板主干/中段/贴盘三档逻辑，按当前线长定级。保守起步：主干20、中段15、短线10。
// 改完重建铺铜并落盘；返回每条线的定级与新旧线宽，供 DRC 复核压线情况。
const args = CLI_ARGS || {};
const nets = (args.nets || ['VIN', 'BAT']);
const W_MAIN = args.wMain || 20;
const W_MID = args.wMid || 15;
const W_TAIL = 10;
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const changes = [];
for (const l of (linesRaw || [])) {
  const net = safe(() => l.getState_Net(), '?');
  if (!nets.includes(net)) continue;
  const x1=safe(()=>l.getState_StartX()), y1=safe(()=>l.getState_StartY());
  const x2=safe(()=>l.getState_EndX()), y2=safe(()=>l.getState_EndY());
  const len = Math.hypot(x2-x1, y2-y1);
  const oldW = safe(()=>l.getState_LineWidth());
  let target = W_TAIL;
  if (len >= 150) target = W_MAIN;
  else if (len >= 60) target = W_MID;
  if (Math.abs(target - oldW) < 0.01) {
    changes.push({ net, len: Math.round(len*10)/10, oldW, newW: oldW, kept: true });
    continue;
  }
  const a = l.toAsync();
  a.setState_LineWidth(target);
  await a.done();
  changes.push({ net, len: Math.round(len*10)/10, oldW, newW: target, kept: false });
}

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(1500);
const saved = await eda.pcb_Document.save();
await sleep(600);

// 回读线宽核对。
const after = await eda.pcb_PrimitiveLine.getAll();
const widths = {};
for (const l of (after || [])) {
  const net = safe(()=>l.getState_Net(),'?');
  if (!nets.includes(net)) continue;
  (widths[net] = widths[net] || []).push(safe(()=>l.getState_LineWidth()));
}
return { changes, saved, widths };
