// v4 布线采集（不先动画布层显隐）：导入/摆位兜底 → 自动布线并轮询真实作业日志 → 走线/过孔坐标 → 纯顶层截图。
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const prefix = args.screenshotPrefix || 'v4';
const routeTimeoutMs = args.routeTimeoutMs || 300000;
const positions = args.positions || {};
const optimization = args.optimization === undefined ? 1 : Number(args.optimization);
// 555 成品板框（mil）：x=-410,y=770,w=1682,h=784
const outlineCfg = args.outline || { x: -410, y: 770, w: 1682, h: 784 };

async function readRatlines() {
  try {
    const r = await eda.pcb_Document.getRatlines({ limit: 300 });
    return { total: r.total, count: (r.items || []).length, nets: (r.items || []).map(x => x.net || x.name) };
  } catch (e) { return { error: String((e && e.message) || e) }; }
}

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb || !board.pcb.uuid) { throw new Error('工程树里找不到关联原理图的 PCB 文档'); }
const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(500);
// 恢复所有信号层/丝印层可见，避免上次保存把底层留在隐藏态导致布线引擎拒绝
try {
  for (const id of [1, 2, 3, 4]) { await eda.pcb_Layer.setLayerVisible(id); }
} catch (e) {}
await sleep(400);
try { await eda.pcb_Document.triggerCanvasUpdateCalculation(); } catch (e) {}
await sleep(600);

// 板框确保（自动布线引擎依赖板框；与 manual-pcb.js 同一块 880×500 板框）
try {
  const polys = await eda.pcb_PrimitivePolyline.getAll();
  const existing = (polys || []).filter(p => safe(() => p.getState_Layer()) === 11);
  if (!existing.length) {
    const polygon = eda.pcb_MathPolygon.createPolygon(['R', outlineCfg.x, outlineCfg.y, outlineCfg.w, outlineCfg.h, 0, 0]);
    if (polygon) { await eda.pcb_PrimitivePolyline.create('', 11, polygon, 10, false); }
  }
} catch (e) {}
await sleep(300);

// 先导入变更让 PCB 器件出现，再按坐标表摆位（与 manual-pcb.js 顺序一致）
try { await eda.pcb_Document.importChanges(undefined, true); } catch (e) {}
await sleep(500);

// 确保 19 器件在目标坐标（幂等）
const comps = await eda.pcb_PrimitiveComponent.getAll();
const idByDes = {};
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  if (des) { idByDes[des] = c.getState_PrimitiveId(); }
}
let moved = 0;
for (const des of Object.keys(positions)) {
  const t = positions[des];
  if (!idByDes[des]) { continue; }
  await eda.pcb_PrimitiveComponent.modify(idByDes[des], { x: t.x, y: t.y, rotation: t.rotation === undefined ? 0 : t.rotation });
  moved++;
}
await sleep(500);
try { await eda.pcb_Document.importChanges(undefined, true); } catch (e) {}
try { await eda.pcb_Document.startCalculatingRatline(); } catch (e) {}
await sleep(800);

const routing = { started: false, jobId: null, state: null, progress: null, error: null, snapshots: [], logs: [] };
let segs = [];
let vias = [];
try {
  try { await eda.pcb_Document.clearRouting('all'); } catch (e) {}
  await sleep(500);
  routing.ratlinesBefore = await readRatlines();
  const layersAll = await eda.pcb_Layer.getAllLayers();
  const signalLayers = (layersAll || []).filter(l => l.type === 'SIGNAL' && l.layerStatus === 1 && (l.id === 1 || l.id === 2));
  routing.layers = signalLayers.map(l => ({ id: l.id, name: l.name }));
  if (!signalLayers.length) { throw new Error('未找到可用信号层'); }
  const job = await eda.pcb_Document.startAutoRouting({
    optimization,
    engineConfig: { layers: signalLayers.map(l => ({ id: l.id })) }
  });
  if (!job || !job.jobId) { throw new Error('startAutoRouting 未返回 jobId'); }
  routing.jobId = job.jobId;
  routing.started = true;
  const tStart = Date.now();
  const deadline = tStart + routeTimeoutMs;
  let status = null;
  let lastLogCount = -1;
  while (Date.now() < deadline) {
    status = await eda.pcb_Document.getAutoJobStatus(job.jobId);
    let snap = null;
    try { snap = await eda.pcb_Document.getAutoJobLog(job.jobId); } catch (e) { snap = { error: String((e && e.message) || e) }; }
    if (snap && Array.isArray(snap.logs)) {
      routing.logs = snap.logs;
      routing.logResult = snap.result === undefined ? null : snap.result;
      routing.logProgress = snap.progress === undefined ? null : snap.progress;
      if (snap.logs.length !== lastLogCount) {
        lastLogCount = snap.logs.length;
        routing.snapshots.push({
          t: Date.now() - tStart,
          state: status && status.state, progress: status && status.progress,
          logCount: snap.logs.length,
          last: snap.logs.length ? snap.logs[snap.logs.length - 1].message : null
        });
      }
    }
    if (status && ['completed', 'failed', 'canceled'].includes(status.state)) { break; }
    await sleep(350);
  }
  if (!status) { throw new Error('布线轮询超时'); }
  routing.durationMs = Date.now() - tStart;
  routing.state = status.state;
  routing.progress = status.progress;
  routing.partial = status.partial;
  routing.error = status.error || null;
  await sleep(500);
  try {
    const finalSnap = await eda.pcb_Document.getAutoJobLog(job.jobId);
    if (finalSnap && Array.isArray(finalSnap.logs)) {
      routing.logs = finalSnap.logs;
      routing.logResult = finalSnap.result === undefined ? null : finalSnap.result;
      routing.logProgress = finalSnap.progress === undefined ? null : finalSnap.progress;
      routing.snapshots.push({ t: Date.now() - tStart, state: 'final', progress: status.progress, logCount: finalSnap.logs.length, last: null });
    }
  } catch (e) {}
  const lines = await eda.pcb_PrimitiveLine.getAll();
  segs = (lines || []).map(l => ({
    net: safe(() => l.getState_Net()),
    layer: Number(safe(() => l.getState_Layer())),
    sx: safe(() => l.getState_StartX()), sy: safe(() => l.getState_StartY()),
    ex: safe(() => l.getState_EndX()), ey: safe(() => l.getState_EndY()),
    width: safe(() => l.getState_Width())
  })).filter(s => s.sx !== undefined && s.ex !== undefined);
  routing.lineCount = (lines || []).length;
  routing.linesByLayer = {};
  for (const s of segs) { const k = String(s.layer); routing.linesByLayer[k] = (routing.linesByLayer[k] || 0) + 1; }
  const rawVias = await eda.pcb_PrimitiveVia.getAll();
  vias = (rawVias || []).map(v => ({
    x: safe(() => v.getState_X()), y: safe(() => v.getState_Y()),
    drill: safe(() => v.getState_DrillSize ? v.getState_DrillSize() : undefined),
    diameter: safe(() => v.getState_Diameter ? v.getState_Diameter() : undefined)
  }));
  routing.viaCount = (rawVias || []).length;
  routing.ratlinesAfter = await readRatlines();
} catch (e) { routing.error = String((e && e.message) || e); }

// 纯顶层截图（布线完成后再动层显隐）
async function shotTopOnly(name) {
  const rec = { saved: false, fileName: null, size: null, error: null };
  try {
    await eda.pcb_Layer.setLayerVisible(1);
    await eda.pcb_Layer.setLayerVisible(3);
    await eda.pcb_Layer.setLayerInvisible(2);
    await eda.pcb_Layer.setLayerInvisible(4);
    await sleep(300);
    try { await eda.pcb_Document.triggerCanvasUpdateCalculation(); } catch (e) {}
    await sleep(800);
    try { await eda.pcb_Document.zoomToBoardOutline(); } catch (e) {}
    await sleep(1000);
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
const shotRouted = await shotTopOnly(prefix + '-routed-top.png');
const saved = await eda.pcb_Document.save();

return {
  builtAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName },
  pcb: { board: board.name, pcbUuid: board.pcb.uuid },
  moved,
  routing,
  segments: segs,
  vias,
  screenshots: { routed: shotRouted },
  saved
};