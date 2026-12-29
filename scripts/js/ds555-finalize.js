// 收尾复核：PCB DRC + 顶层（含铺铜）截图 + 原理图预览截图 + 计数统计。
// args: { outDir, prefix }
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const prefix = args.prefix || 'ds555';

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }

async function shot(name, tabId) {
  const rec = { saved: false, fileName: null, size: null, error: null };
  try {
    try { await eda.pcb_Document.triggerCanvasUpdateCalculation(); } catch (e) {}
    await sleep(800);
    try { await eda.pcb_Document.zoomToBoardOutline(); } catch (e) {}
    await sleep(1000);
    const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
    if (!img) { rec.error = 'no-image-returned'; return rec; }
    rec.size = img.size || null;
    if (outDir) {
      try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); } catch (e) {}
      const ok = await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', img, name);
      rec.saved = !!ok; rec.fileName = ok ? name : null;
      if (!ok) { rec.error = 'saveFileToFileSystem returned false'; }
    }
  } catch (e) { rec.error = String((e && e.message) || e); }
  return rec;
}

// 1) PCB 激活 + DRC
const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(400);
const drc = await runPcbDrc();

const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const pours = await eda.pcb_PrimitivePour.getAll();
const poured = await eda.pcb_PrimitivePoured.getAll();
const comps = await eda.pcb_PrimitiveComponent.getAll();
const outlines = (await eda.pcb_PrimitivePolyline.getAll() || []).filter(p => safe(() => p.getState_Layer(), -1) === 11);

const linesByLayer = {};
for (const l of (lines || [])) { const k = String(safe(() => l.getState_Layer(), '?')); linesByLayer[k] = (linesByLayer[k] || 0) + 1; }
const poursOut = (pours || []).map(p => {
  const ps = p.getState_PrimitiveId();
  const fills = safe(() => p.getState_PourFills()) || [];
  return { id: ps, layer: safe(() => p.getState_Layer()), net: safe(() => p.getState_Net()), fillMethod: safe(() => p.getState_PourFillMethod()), fills: fills.length };
});

// 2) 顶层（含铺铜）截图
await eda.pcb_Layer.setLayerVisible(1);
await eda.pcb_Layer.setLayerVisible(3);
await eda.pcb_Layer.setLayerInvisible(2);
await eda.pcb_Layer.setLayerInvisible(4);
await sleep(400);
const shotTop = await shot(prefix + '-poured-top.png', tabId);

// 3) 原理图预览截图
let shotSch = { saved: false, error: null };
try {
  const tabS = await activateDoc(board.schematic.page[0].uuid, 20000);
  await sleep(1200);
  try { await eda.sch_Document.zoomToFit(); } catch (e) {}
  await sleep(800);
  const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabS);
  if (img && outDir) {
    try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); } catch (e) {}
    const ok = await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', img, prefix + '-schematic.png');
    shotSch = { saved: !!ok, size: img.size || null, error: ok ? null : 'saveFileToFileSystem returned false' };
  }
} catch (e) { shotSch = { saved: false, error: String((e && e.message) || e) }; }

return {
  checkedAt: new Date().toISOString(),
  project: proj.friendlyName,
  counts: { components: (comps || []).length, lines: (lines || []).length, linesByLayer, vias: (vias || []).length, pours: (pours || []).length, poured: (poured || []).length, outlines: outlines.length },
  pours: poursOut,
  outlinePolys: outlines.map(p => safe(() => p.getState_Line ? p.getState_Line() : null)),
  drc,
  shots: { top: shotTop, schematic: shotSch }
};