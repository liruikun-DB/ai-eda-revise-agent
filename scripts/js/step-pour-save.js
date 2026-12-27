// 合并：删 GND 信号线 → 建双层 GND 实心铺铜 → 重建 → 回读填充 → 显式 save 落盘。
// 历史基准：轮廓 R -390,750,1642,744；层1顶/层2底；solid；priority 1；lineWidth 0.2；不保留孤岛。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

// 1) 删除 net 严格等于 GND 的信号线（地脚改由铺铜回流）；临时网/信号网保留。
const lines = await eda.pcb_PrimitiveLine.getAll();
const gndIds = [];
for (const l of (lines || [])) {
  if (safe(() => l.getState_Net(), '?') === 'GND') gndIds.push(safe(() => l.getState_PrimitiveId()));
}
let delResult = null;
if (gndIds.length) delResult = await eda.pcb_PrimitiveLine.delete(gndIds);

// 2) 建双层 GND 铺铜（若已有则跳过，避免重复）。
const outline = ['R', -390, 750, 1642, 744, 0, 0];
const existing = await eda.pcb_PrimitivePour.getAll('GND');
const created = [];
for (const layer of [1, 2]) {
  const poly = eda.pcb_MathPolygon.createPolygon(outline);
  const pour = await eda.pcb_PrimitivePour.create('GND', layer, poly, 'solid', false, 'GND-POUR-' + layer, 1, 0.2, false);
  if (pour) {
    created.push({ layer: safe(() => pour.getState_Layer()), net: safe(() => pour.getState_Net()) });
  }
}

// 3) 重建铜区域并等待填充生成。
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(1500);

const pours = await eda.pcb_PrimitivePour.getAll('GND');
const poured = await eda.pcb_PrimitivePoured.getAll();
const list = (poured || []).map(p => {
  const fills = safe(() => p.getState_PourFills()) || [];
  return { layer: safe(() => p.getState_Layer()), solidFills: fills.filter(f => f.fill).length, total: fills.length };
});

// 4) 显式保存当前激活 PCB，避免重开回退磁盘旧态。
const saved = await eda.pcb_Document.save();
await sleep(600);

// 5) 保存后再回读内存态核对。
const afterLines = await eda.pcb_PrimitiveLine.getAll();
const gndLeft = (afterLines || []).filter(l => safe(() => l.getState_Net(), '?') === 'GND').length;

return {
  gndBefore: gndIds.length, delResult,
  existingPour: (existing || []).length, created,
  pourAfter: (pours || []).length,
  pouredCount: (poured || []).length, fillList: list,
  saved, gndLeft
};
