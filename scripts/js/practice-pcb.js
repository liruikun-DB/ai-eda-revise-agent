// 练习板1 · PCB 闭环：导入变更 → 板框确保 → 自动布局（本轮新尝试）→ 自动布线 → DRC → 保存截图。
// 基于 build-pcb.js，额外采集布局前后状态、按层走线计数，并在截图前缩放到板框。
// 说明：自动布局/布线为 beta 作业模型；脚本只如实采集状态与几何计数，不判“通过 / 可投产”。
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const prefix = args.screenshotPrefix || 'practice';
const routeTimeoutMs = args.routeTimeoutMs || 300000;
const layoutTimeoutMs = args.layoutTimeoutMs || 180000;
const skipLayout = !!args.skipLayout;
const skipRouting = !!args.skipRouting;
const skipDrc = !!args.skipDrc;
const outlineCfg = args.outline || { x: 0, y: 0, w: 1800, h: 800 };

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board');
if (!board || !board.pcb || !board.pcb.uuid) { throw new Error('工程树里找不到 PCB 文档'); }

const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

// 1. 导入变更（无头 force=true）
const importOk = await eda.pcb_Document.importChanges(undefined, true);
if (!importOk) { throw new Error('importChanges 返回 false，原理图变更未导入 PCB'); }
await sleep(500);

// 2. 回读 PCB 器件与焊盘网络
const pcb = {};
const pcbComps = await eda.pcb_PrimitiveComponent.getAll();
for (const c of (pcbComps || [])) {
  const des = safe(() => c.getState_Designator());
  if (!des) { continue; }
  const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  pcb[des] = {};
  for (const p of (pins || [])) { pcb[des][String(p.padNumber)] = p.net || null; }
}
const pcbDesignators = Object.keys(pcb).sort();

// 3. 与原理图网表核对位号
await activateDoc(board.schematic.page[0].uuid, 20000);
await sleep(300);
const schRaw = await eda.sch_Netlist.getNetlist('JLCEDA');
const sch = JSON.parse(schRaw);
const schDesignators = Object.keys(sch.components || {})
  .map(u => sch.components[u].props && sch.components[u].props.Designator)
  .filter(Boolean).sort();
const missingInPcb = schDesignators.filter(d => !pcb[d]);
const extraInPcb = pcbDesignators.filter(d => !schDesignators.includes(d));
if (missingInPcb.length) { throw new Error('导入后 PCB 缺器件：' + missingInPcb.join(', ')); }

// 4. 回 PCB，确保板框层（BOARD_OUTLINE=11）闭合轮廓
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);
const outline = { existed: false, created: false, layer: 11, source: null, error: null };
try {
  const polys = await eda.pcb_PrimitivePolyline.getAll();
  const existingOutline = (polys || []).filter(p => safe(() => p.getState_Layer()) === 11);
  outline.existed = existingOutline.length > 0;
  if (!outline.existed) {
    const polygon = eda.pcb_MathPolygon.createPolygon(
      ['R', outlineCfg.x, outlineCfg.y, outlineCfg.w, outlineCfg.h, 0, 0]
    );
    if (!polygon) { throw new Error('板框多边形构造失败'); }
    const poly = await eda.pcb_PrimitivePolyline.create('', 11, polygon, 10, false);
    outline.created = !!poly;
    outline.source = polygon.getSource();
  }
} catch (e) {
  outline.error = String((e && e.message) || e);
}

const layersAll = await eda.pcb_Layer.getAllLayers();
const signalLayers = (layersAll || []).filter(l => l.type === 'SIGNAL' && l.layerStatus === 1);

async function shot(name) {
  const rec = { saved: false, fileName: null, size: null, error: null };
  try {
    await eda.pcb_Document.zoomToBoardOutline();
    await sleep(400);
    const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
    if (!img) { rec.error = 'no-image-returned'; }
    else {
      rec.size = img.size || null;
      if (outDir) {
        try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); } catch (e) {}
        const ok = await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', img, name);
        rec.saved = !!ok;
        rec.fileName = ok ? name : null;
        if (!ok) { rec.error = 'saveFileToFileSystem returned false'; }
      }
    }
  } catch (e) { rec.error = String((e && e.message) || e); }
  return rec;
}

// 5. 自动布局（作业模型轮询）
const layout = { started: false, state: null, progress: null, jobId: null, partial: null, error: null, before: null, after: null };
async function readCompPos() {
  const out = {};
  const comps = await eda.pcb_PrimitiveComponent.getAll();
  for (const c of (comps || [])) {
    const des = safe(() => c.getState_Designator());
    if (!des) { continue; }
    out[des] = {
      x: safe(() => c.getState_X()), y: safe(() => c.getState_Y()),
      rotation: safe(() => c.getState_Rotation())
    };
  }
  return out;
}
if (!skipLayout) {
  layout.before = await readCompPos();
  try {
    const job = await eda.pcb_Document.startAutoLayout();
    if (!job || !job.jobId) { throw new Error('startAutoLayout 未返回 jobId'); }
    layout.jobId = job.jobId;
    layout.started = true;

    const deadline = Date.now() + layoutTimeoutMs;
    let status = null;
    while (Date.now() < deadline) {
      status = await eda.pcb_Document.getAutoJobStatus(job.jobId);
      if (status && ['completed', 'failed', 'canceled'].includes(status.state)) { break; }
      await sleep(1000);
    }
    if (!status) { throw new Error('布局轮询超时：读不到作业状态'); }
    layout.state = status.state;
    layout.progress = status.progress;
    layout.partial = status.partial;
    layout.error = status.error || null;
    await sleep(500);
    layout.after = await readCompPos();
  } catch (e) {
    layout.error = String((e && e.message) || e);
  }
}

const shotPreRoute = await shot(prefix + '-after-layout.png');

// 6. 自动布线（极速引擎 ULTRA_FAST=2；作业模型轮询）
const routing = {
  started: false, state: null, progress: null, jobId: null,
  partial: null, lineCount: null, viaCount: null, linesByLayer: null, error: null
};
if (!skipRouting) {
  try {
    const job = await eda.pcb_Document.startAutoRouting({
      optimization: 2,
      engineConfig: { layers: signalLayers.map(l => ({ id: l.id })) }
    });
    if (!job || !job.jobId) { throw new Error('startAutoRouting 未返回 jobId'); }
    routing.jobId = job.jobId;
    routing.started = true;

    const deadline = Date.now() + routeTimeoutMs;
    let status = null;
    while (Date.now() < deadline) {
      status = await eda.pcb_Document.getAutoJobStatus(job.jobId);
      if (status && ['completed', 'failed', 'canceled'].includes(status.state)) { break; }
      await sleep(1000);
    }
    if (!status) { throw new Error('布线轮询超时：读不到作业状态'); }
    routing.state = status.state;
    routing.progress = status.progress;
    routing.partial = status.partial;
    routing.error = status.error || null;

    await sleep(500);
    const lines = await eda.pcb_PrimitiveLine.getAll();
    routing.lineCount = (lines || []).length;
    routing.linesByLayer = {};
    for (const l of (lines || [])) {
      const lyr = safe(() => l.getState_Layer());
      const k = lyr === undefined ? '?' : String(lyr);
      routing.linesByLayer[k] = (routing.linesByLayer[k] || 0) + 1;
    }
    try {
      const vias = await eda.pcb_PrimitiveVia.getAll();
      routing.viaCount = (vias || []).length;
    } catch (e) { routing.viaCount = null; }
  } catch (e) {
    routing.error = String((e && e.message) || e);
  }
}

// 7. DRC 复核
const drc = skipDrc ? { skipped: true } : await runPcbDrc();

// 8. 保存
await activateDoc(board.pcb.uuid, 20000);
const saved = await eda.pcb_Document.save();

// 9. 布线后截图
const shotRouted = await shot(prefix + '-routed-top.png');

return {
  builtAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName },
  pcb: { board: board.name, pcbUuid: board.pcb.uuid },
  importChanges: { ok: importOk, designators: pcbDesignators },
  schematic: { designators: schDesignators, missingInPcb, extraInPcb },
  outline,
  layers: signalLayers.map(l => ({ id: l.id, name: l.name, type: l.type, status: l.layerStatus })),
  layout,
  routing,
  drc,
  saved: !!saved,
  screenshots: { afterLayout: shotPreRoute, routedTop: shotRouted }
};
