// v4 过程段采集：导入后原态截图 → 19 器件摆位（前后坐标）→ 自动布线（轮询 getAutoJobLog 真实作业日志 + 走线/过孔坐标）→ 三张纯顶层同取景截图。
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const prefix = args.screenshotPrefix || 'v4';
const routeTimeoutMs = args.routeTimeoutMs || 300000;
const positions = args.positions || {};
const optimization = args.optimization === undefined ? 1 : Number(args.optimization);

async function readRatlines() {
  try {
    const r = await eda.pcb_Document.getRatlines({ limit: 300 });
    return { total: r.total, count: (r.items || []).length, nets: (r.items || []).map(x => x.net || x.name) };
  } catch (e) { return { error: String((e && e.message) || e) }; }
}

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

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb || !board.pcb.uuid) { throw new Error('工程树里找不到关联原理图的 PCB 文档'); }
const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

// 截图：仅顶层铜+顶层丝印，统一 zoomToBoardOutline 取景
async function shotTopOnly(name) {
  const rec = { saved: false, fileName: null, size: null, error: null };
  try {
    await eda.pcb_Layer.setLayerVisible(1);
    await eda.pcb_Layer.setLayerVisible(3);
    await eda.pcb_Layer.setLayerInvisible(2);
    await eda.pcb_Layer.setLayerInvisible(4);
    await sleep(250);
    try { await eda.pcb_Document.triggerCanvasUpdateCalculation(); } catch (e) {}
    await sleep(600);
    try { await eda.pcb_Document.zoomToBoardOutline(); } catch (e) {}
    await sleep(900);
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

// 1. 刚导入变更：原态
const importOk = await eda.pcb_Document.importChanges(undefined, true);
if (!importOk) { throw new Error('importChanges 返回 false'); }
await sleep(600);
const imported = await readCompPos();
const ratlinesImported = await readRatlines();
const importedDesignators = Object.keys(imported).sort();
const shotImport = await shotTopOnly(prefix + '-import-top.png');

// 2. 摆位
const comps = await eda.pcb_PrimitiveComponent.getAll();
const idByDes = {};
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  if (des) { idByDes[des] = c.getState_PrimitiveId(); }
}
const moved = [];
const skipped = [];
for (const des of Object.keys(positions)) {
  const target = positions[des];
  if (!idByDes[des]) { skipped.push({ des, reason: 'not-in-pcb' }); continue; }
  await eda.pcb_PrimitiveComponent.modify(idByDes[des], {
    x: target.x, y: target.y, rotation: target.rotation === undefined ? 0 : target.rotation
  });
  moved.push({ des, target });
}
await sleep(500);
const placed = await readCompPos();
try { await eda.pcb_Document.importChanges(undefined, true); } catch (e) {}
try { await eda.pcb_Document.startCalculatingRatline(); } catch (e) {}
await sleep(500);
const ratlinesPlaced = await readRatlines();
const shotPlaced = await shotTopOnly(prefix + '-placed-top.png');

// 3. 自动布线 + 作业日志轮询
const routing = { started: false, jobId: null, state: null, progress: null, error: null, snapshots: [], logs: [] };
let segs = [];
let vias = [];
try {
  try { await eda.pcb_Document.clearRouting('all'); } catch (e) {}
  await sleep(300);
  routing.ratlinesBefore = await readRatlines();
  // 截图阶段把底层设为不可见，布线前恢复底层可见，避免引擎/画布状态异常
  try { await eda.pcb_Layer.setLayerVisible(2); await eda.pcb_Layer.setLayerVisible(4); } catch (e) {}
  await sleep(300);
  try { await eda.pcb_Document.triggerCanvasUpdateCalculation(); } catch (e) {}
  await sleep(400);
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
    await sleep(400);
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

const shotRouted = await shotTopOnly(prefix + '-routed-top.png');
const saved = await eda.pcb_Document.save();

return {
  builtAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName },
  pcb: { board: board.name, pcbUuid: board.pcb.uuid },
  schematicPages: board.schematic.page,
  imported,
  importedDesignators,
  moved,
  skipped,
  placed,
  ratlinesImported,
  ratlinesPlaced,
  routing,
  segments: segs,
  vias,
  screenshots: { import: shotImport, placed: shotPlaced, routed: shotRouted },
  saved
};