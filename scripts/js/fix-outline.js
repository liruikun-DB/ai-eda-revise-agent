// 修正板框：删除层 11 旧板框 → 按给定矩形重建 → 截图。
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const name = args.fileName || '555-outline.png';
const o = args.outline || { x: -350, y: 740, w: 1450, h: 660 };
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

// 删除旧层 11 折线
const old = await eda.pcb_PrimitivePolyline.getAll();
const oldIds = (old || []).filter(p => safe(() => p.getState_Layer()) === 11)
  .map(p => p.getState_PrimitiveId());
let deleted = false;
if (oldIds.length) { deleted = await eda.pcb_PrimitivePolyline.delete(oldIds); }

const polygon = eda.pcb_MathPolygon.createPolygon(['R', o.x, o.y, o.w, o.h, 0, 0]);
const poly = await eda.pcb_PrimitivePolyline.create('', 11, polygon, 10, false);
await sleep(300);
await eda.pcb_Document.save();
await sleep(300);

try { await eda.dmt_EditorControl.zoomToAllPrimitives(tabId); } catch (e) {}
await sleep(600);
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
let saved = false;
if (outDir && img) {
  try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); } catch (e) {}
  saved = !!await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', img, name);
}
return { deleted, oldCount: oldIds.length, created: !!poly, outline: o, saved };
