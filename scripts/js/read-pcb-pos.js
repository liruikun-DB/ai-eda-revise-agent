// 只读：读当前工程 PCB 器件位号/坐标/旋转/层，供复刻摆位基准。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);
const comps = await eda.pcb_PrimitiveComponent.getAll();
const out = {};
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  if (!des) { continue; }
  out[des] = {
    x: safe(() => c.getState_X()), y: safe(() => c.getState_Y()),
    rotation: safe(() => c.getState_Rotation()),
    layer: safe(() => c.getState_Layer())
  };
}
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const pours = await eda.pcb_PrimitivePour.getAll();
return {
  board: board.name,
  positions: out,
  lineCount: (lines || []).length,
  viaCount: (vias || []).length,
  pourCount: (pours || []).length
};
