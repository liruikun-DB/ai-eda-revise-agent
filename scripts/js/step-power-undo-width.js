// 把指定 Track（压线违规）收窄回 10mil，重建铺铜并落盘。
const args = CLI_ARGS || {};
const ids = (args.ids || []);
const W = 10;
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const fixed = [];
for (const l of (linesRaw || [])) {
  const id = safe(()=>l.getState_PrimitiveId());
  if (!ids.includes(id)) continue;
  const oldW = safe(()=>l.getState_LineWidth());
  const a = l.toAsync();
  a.setState_LineWidth(W);
  await a.done();
  fixed.push({ id, net: safe(()=>l.getState_Net()), oldW, newW: W });
}

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(1500);
const saved = await eda.pcb_Document.save();
await sleep(600);
return { fixed, saved, requested: ids.length };
