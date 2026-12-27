// v4 刚导入未摆位状态截图：建板框 → importChanges → 把视图缩到 19 个默认落点器件所在区域截图。
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const outlineCfg = args.outline || { x: -410, y: 770, w: 1682, h: 784 };

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb || !board.pcb.uuid) { throw new Error('工程树里找不到关联原理图的 PCB 文档'); }
const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(400);

try {
  const polys = await eda.pcb_PrimitivePolyline.getAll();
  const existing = (polys || []).filter(p => safe(() => p.getState_Layer()) === 11);
  if (!existing.length) {
    const polygon = eda.pcb_MathPolygon.createPolygon(['R', outlineCfg.x, outlineCfg.y, outlineCfg.w, outlineCfg.h, 0, 0]);
    if (polygon) { await eda.pcb_PrimitivePolyline.create('', 11, polygon, 10, false); }
  }
} catch (e) {}
await sleep(300);

const importOk = await eda.pcb_Document.importChanges(undefined, true);
if (!importOk) { throw new Error('importChanges 返回 false'); }
await sleep(700);

const imported = {};
const comps = await eda.pcb_PrimitiveComponent.getAll();
let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  if (!des) { continue; }
  const x = safe(() => c.getState_X());
  const y = safe(() => c.getState_Y());
  imported[des] = { x, y, rotation: safe(() => c.getState_Rotation()) };
  if (typeof x === 'number') { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  if (typeof y === 'number') { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
}
const bbox = { minX, maxX, minY, maxY };
const pad = 120;
try {
  await eda.pcb_Layer.setLayerVisible(1); await eda.pcb_Layer.setLayerVisible(3);
  await eda.pcb_Layer.setLayerVisible(2); await eda.pcb_Layer.setLayerVisible(4);
  await eda.pcb_Document.triggerCanvasUpdateCalculation();
  await sleep(600);
  // zoomToRegion 以 mm 为单位（画布内部按 mil 显示）：把板框与板框外 19 个未摆位器件一起框进来
  await eda.dmt_EditorControl.zoomToRegion((minX - 200) / 10, (maxX + 200) / 10, (maxY + 200) / 10, (minY - 200) / 10, tabId);
  await sleep(1200);
} catch (e) {}
let shot = { saved: false, error: null };
try {
  const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
  if (img && outDir) {
    try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); } catch (e) {}
    const ok = await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', img, args.fileName || 'v4-import-parts-top.png');
    shot = { saved: !!ok, size: img.size || null };
  } else { shot.error = 'no-image'; }
} catch (e) { shot.error = String((e && e.message) || e); }

return { imported, bbox, shot };