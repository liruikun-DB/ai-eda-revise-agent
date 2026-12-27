// 单点验证：U1.3 GND(265.5,205) 左侧紧邻补一个 GND 孔连底层铜。rebuild → save → 回读孔清单。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const x = 243, y = 205;
const before = await eda.pcb_PrimitiveVia.getAll();
const beforeIds = new Set((before||[]).map(v=>v.getState_PrimitiveId()));

const res = await eda.pcb_PrimitiveVia.create('GND', x, y, 12, 24, 0);
const id = res ? safe(()=>res.getState_PrimitiveId()) : null;

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(1200);
const saved = await eda.pcb_Document.save();
await sleep(600);

const after = await eda.pcb_PrimitiveVia.getAll();
return { createdId: id, saved, viaBefore: (before||[]).length, viaAfter: (after||[]).length,
  placed: { net:'GND', x, y, hole:12, dia:24 } };
