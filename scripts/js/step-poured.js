// 只读：重建铺铜后用 poured.getAll 列每片填充的层与子区域数，判断铜面是否生成。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(1200);

const pours = await eda.pcb_PrimitivePour.getAll('GND');
const poured = await eda.pcb_PrimitivePoured.getAll();
const pourState = (pours || []).map(p => ({
  net: safe(() => p.getState_Net()), layer: safe(() => p.getState_Layer()),
  fill: safe(() => p.getState_PourFillMethod()), poly: safe(() => p.getState_ComplexPolygon().getSource())
}));
const list = (poured || []).map(p => {
  const fills = safe(() => p.getState_PourFills()) || [];
  return {
    layer: safe(() => p.getState_Layer()),
    pourId: safe(() => p.getState_PourPrimitiveId()),
    fillCount: fills.length,
    solidFills: fills.filter(f => f.fill).length
  };
});
return { pourBorderCount: (pours || []).length, pourState, pouredCount: (poured || []).length, list };
