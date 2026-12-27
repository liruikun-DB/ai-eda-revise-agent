// Step2：删除 net 严格等于 GND 的信号线（地脚改由双层铺铜回流）；临时网/信号网保留。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const lines = await eda.pcb_PrimitiveLine.getAll();
const gnd = [];
const otherNetCount = {};
for (const l of (lines || [])) {
  const net = safe(() => l.getState_Net(), '?');
  if (net === 'GND') {
    gnd.push({
      id: safe(() => l.getState_PrimitiveId()),
      layer: safe(() => l.getState_Layer()),
      x1: safe(() => Math.round(l.getState_StartX() * 10) / 10),
      y1: safe(() => Math.round(l.getState_StartY() * 10) / 10),
      x2: safe(() => Math.round(l.getState_EndX() * 10) / 10),
      y2: safe(() => Math.round(l.getState_EndY() * 10) / 10)
    });
  } else {
    otherNetCount[net] = (otherNetCount[net] || 0) + 1;
  }
}

let deleted = false;
if (gnd.length) {
  deleted = await eda.pcb_PrimitiveLine.delete(gnd.map(g => g.id));
}

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(500);

const after = await eda.pcb_PrimitiveLine.getAll();
const gndLeft = (after || []).filter(l => safe(() => l.getState_Net(), '?') === 'GND').length;

return { gndBefore: gnd.length, deleted, gndLeft, sample: gnd.slice(0, 8), otherNetCount };
