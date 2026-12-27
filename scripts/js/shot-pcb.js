// 只读+截图：激活 PCB → 强制重绘 → 板框/区域适配 → 截顶层图保存。
// args: outDir, fileName, region={left,right,top,bottom}（可选，给则局部放大）
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const name = args.fileName || '555-shot.png';
const region = (args.left !== undefined) ? { left: +args.left, right: +args.right, top: +args.top, bottom: +args.bottom } : (args.region || null);
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(300);
try { await eda.pcb_Layer.setLayerVisible(1); await eda.pcb_Layer.setLayerVisible(3); } catch (e) {}
try { await eda.pcb_Layer.setLayerInvisible(2); await eda.pcb_Layer.setLayerInvisible(4); } catch (e) {}
await sleep(300);
try { await eda.pcb_Document.triggerCanvasUpdateCalculation(); } catch (e) {}
await sleep(800);
if (region) {
  try { await eda.dmt_EditorControl.zoomToRegion(region.left, region.right, region.top, region.bottom, tabId); } catch (e) {}
} else {
  try { await eda.pcb_Document.zoomToBoardOutline(); } catch (e) {}
}
await sleep(1000);
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
let saved = false, size = null;
if (outDir && img) {
  try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); } catch (e) {}
  saved = !!await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', img, name);
  size = img.size || null;
}
return { saved, fileName: saved ? name : null, size, tabId };
