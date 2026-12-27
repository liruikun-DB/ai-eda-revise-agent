// 回退：删除单点验证孔 d40b9ec4cb445442，rebuild 铺铜 → save。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const ok = await eda.pcb_PrimitiveVia.delete(['d40b9ec4cb445442']);
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(1200);
const saved = await eda.pcb_Document.save();
await sleep(600);
const after = await eda.pcb_PrimitiveVia.getAll();
return { deleted: ok, saved, viaAfter: (after||[]).length };
