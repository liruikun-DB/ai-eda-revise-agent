// 第二步：走线改动后重算现有双层 GND 铺铜，等待填充并落盘。不新建铺铜、不删信号线。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(1500);

const pours = await eda.pcb_PrimitivePour.getAll('GND');
const poured = await eda.pcb_PrimitivePoured.getAll();
const list = (poured || []).map(p => {
  const fills = safe(() => p.getState_PourFills()) || [];
  return { layer: safe(() => p.getState_Layer()), solidFills: fills.filter(f => f.fill).length, total: fills.length };
});

const saved = await eda.pcb_Document.save();
await sleep(600);

const afterLines = await eda.pcb_PrimitiveLine.getAll();
const gndLeft = (afterLines || []).filter(l => safe(() => l.getState_Net(), '?') === 'GND').length;

return { pourAfter: (pours || []).length, pouredCount: (poured || []).length, fillList: list, saved, gndLeft };
