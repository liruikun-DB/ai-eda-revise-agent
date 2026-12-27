// v4 布局两态截图：建板框 → 刚导入变更（未摆位）截图 → 按历史成品坐标表摆位 → 摆位后截图。
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const prefix = args.screenshotPrefix || 'v4';
const positions = args.positions || {};
const outlineCfg = args.outline || { x: -410, y: 770, w: 1682, h: 784 };

async function readRatlines() {
  try {
    const r = await eda.pcb_Document.getRatlines({ limit: 300 });
    return { total: r.total, count: (r.items || []).length };
  } catch (e) { return { error: String((e && e.message) || e) }; }
}
async function readCompPos() {
  const out = {};
  const comps = await eda.pcb_PrimitiveComponent.getAll();
  for (const c of (comps || [])) {
    const des = safe(() => c.getState_Designator());
    if (!des) { continue; }
    out[des] = { x: safe(() => c.getState_X()), y: safe(() => c.getState_Y()), rotation: safe(() => c.getState_Rotation()) };
  }
  return out;
}

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb || !board.pcb.uuid) { throw new Error('工程树里找不到关联原理图的 PCB 文档'); }
const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(400);

// 板框确保
try {
  const polys = await eda.pcb_PrimitivePolyline.getAll();
  const existing = (polys || []).filter(p => safe(() => p.getState_Layer()) === 11);
  if (!existing.length) {
    const polygon = eda.pcb_MathPolygon.createPolygon(['R', outlineCfg.x, outlineCfg.y, outlineCfg.w, outlineCfg.h, 0, 0]);
    if (polygon) { await eda.pcb_PrimitivePolyline.create('', 11, polygon, 10, false); }
  }
} catch (e) {}
await sleep(300);

async function shotTopOnly(name) {
  const rec = { saved: false, fileName: null, size: null, error: null };
  try {
    await eda.pcb_Layer.setLayerVisible(1);
    await eda.pcb_Layer.setLayerVisible(3);
    await eda.pcb_Layer.setLayerVisible(2);
    await eda.pcb_Layer.setLayerVisible(4);
    await sleep(250);
    try { await eda.pcb_Document.triggerCanvasUpdateCalculation(); } catch (e) {}
    await sleep(700);
    try { await eda.pcb_Document.zoomToBoardOutline(); } catch (e) {}
    await sleep(1000);
    const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
    if (!img) { rec.error = 'no-image-returned'; }
    else {
      rec.size = img.size || null;
      if (outDir) {
        try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); } catch (e) {}
        const ok = await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', img, name);
        rec.saved = !!ok; rec.fileName = ok ? name : null;
      }
    }
  } catch (e) { rec.error = String((e && e.message) || e); }
  return rec;
}

// 导入变更
const importOk = await eda.pcb_Document.importChanges(undefined, true);
if (!importOk) { throw new Error('importChanges 返回 false'); }
await sleep(700);
const imported = await readCompPos();
const ratlinesImported = await readRatlines();
const shotImport = await shotTopOnly(prefix + '-import-top.png');

// 摆位
const comps = await eda.pcb_PrimitiveComponent.getAll();
const idByDes = {};
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  if (des) { idByDes[des] = c.getState_PrimitiveId(); }
}
const moved = [];
for (const des of Object.keys(positions)) {
  const t = positions[des];
  if (!idByDes[des]) { continue; }
  await eda.pcb_PrimitiveComponent.modify(idByDes[des], { x: t.x, y: t.y, rotation: t.rotation === undefined ? 0 : t.rotation });
  moved.push({ des, target: t });
}
await sleep(600);
const placed = await readCompPos();
try { await eda.pcb_Document.importChanges(undefined, true); } catch (e) {}
try { await eda.pcb_Document.startCalculatingRatline(); } catch (e) {}
await sleep(600);
const ratlinesPlaced = await readRatlines();
const shotPlaced = await shotTopOnly(prefix + '-placed-top.png');

return {
  builtAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName },
  imported, placed, moved,
  ratlinesImported, ratlinesPlaced,
  screenshots: { import: shotImport, placed: shotPlaced }
};