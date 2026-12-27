// Step1：在当前工程 PCB 建双层 GND 实心铺铜（轮廓照搬历史成品），重建铺铜并回读确认。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

// 历史成品基准：R -390,750,1642,744；层1顶/层2底；solid；priority 1；lineWidth 0.2；不保留孤岛
const outline = ['R', -390, 750, 1642, 744, 0, 0];
const existing = await eda.pcb_PrimitivePour.getAll('GND');
const beforeCount = (existing || []).length;
const created = [];
for (const layer of [1, 2]) {
  const poly = eda.pcb_MathPolygon.createPolygon(outline);
  const pour = await eda.pcb_PrimitivePour.create('GND', layer, poly, 'solid', false, 'GND-POUR-' + layer, 1, 0.2, false);
  if (pour) {
    created.push({
      id: safe(() => pour.getState_PrimitiveId()),
      net: safe(() => pour.getState_Net()),
      layer: safe(() => pour.getState_Layer()),
      fill: safe(() => pour.getState_PourFillMethod()),
      poly: safe(() => pour.getState_ComplexPolygon().getSource())
    });
  }
}

const rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(500);

const after = await eda.pcb_PrimitivePour.getAll('GND');
const afterState = (after || []).map(p => ({
  net: safe(() => p.getState_Net()),
  layer: safe(() => p.getState_Layer()),
  fill: safe(() => p.getState_PourFillMethod()),
  poly: safe(() => p.getState_ComplexPolygon().getSource())
}));

return { beforeCount, created, rebuiltCount: (rebuilt || []).length, afterCount: after.length, afterState };
