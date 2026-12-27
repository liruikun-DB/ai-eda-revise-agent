// 对照样板重布 PROG：删除当前绕大圈的 PROG 信号线，按历史样板就近短连 U1.2→R1.1，重建铺铜并落盘。
// 样板两段：(265.5,255)->(230.3,255)->(200,285.3)，层1，10mil。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

// 1) 收集并删除 net === 'PROG' 的全部信号线。
const lines = await eda.pcb_PrimitiveLine.getAll();
const progIds = [];
const progBefore = [];
for (const l of (lines || [])) {
  const net = safe(() => l.getState_Net(), '?');
  if (net === 'PROG') {
    progIds.push(safe(() => l.getState_PrimitiveId()));
    progBefore.push({
      x1: safe(() => l.getState_StartX()), y1: safe(() => l.getState_StartY()),
      x2: safe(() => l.getState_EndX()), y2: safe(() => l.getState_EndY()),
      layer: safe(() => l.getState_Layer())
    });
  }
}
let delResult = null;
if (progIds.length) delResult = await eda.pcb_PrimitiveLine.delete(progIds);
await sleep(300);

// 2) 按样板新建两段 PROG 短线。
const seg1 = [265.5, 255, 230.3, 255];
const seg2 = [230.3, 255, 200, 285.3];
const created = [];
for (const [x1, y1, x2, y2] of [seg1, seg2]) {
  const nl = await eda.pcb_PrimitiveLine.create('PROG', 1, x1, y1, x2, y2, 10);
  if (nl) created.push({
    id: safe(() => nl.getState_PrimitiveId()),
    x1: safe(() => nl.getState_StartX()), y1: safe(() => nl.getState_StartY()),
    x2: safe(() => nl.getState_EndX()), y2: safe(() => nl.getState_EndY()),
    net: safe(() => nl.getState_Net()), layer: safe(() => nl.getState_Layer()),
    w: safe(() => nl.getState_LineWidth())
  });
}
await sleep(300);

// 3) 先落盘走线改动（铺铜重建在下一步单独执行，缩短单步耗时）。
const saved = await eda.pcb_Document.save();
await sleep(600);

// 4) 回读核对。
const after = await eda.pcb_PrimitiveLine.getAll();
const progAfter = (after || []).filter(l => safe(() => l.getState_Net(), '?') === 'PROG')
  .map(l => ({
    x1: safe(() => l.getState_StartX()), y1: safe(() => l.getState_StartY()),
    x2: safe(() => l.getState_EndX()), y2: safe(() => l.getState_EndY()),
    layer: safe(() => l.getState_Layer()), w: safe(() => l.getState_LineWidth())
  }));
const gndLeft = (after || []).filter(l => safe(() => l.getState_Net(), '?') === 'GND').length;

return { progBeforeCount: progIds.length, progBefore, delResult, created, saved, progAfter, gndLeft };
