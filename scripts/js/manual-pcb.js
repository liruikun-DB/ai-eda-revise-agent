// 手动摆位基线：导入变更 → 按给定坐标就近摆位（modify x/y/rotation，跳过自动布局）→ 自动布线（COMPLETION）→ 拐角审计 → DRC → 纯顶层截图。
// 与自动布局板对照：走线数 / 过孔 / 换层 / 直角 / 就近程度。只如实采集，不判“可投产”。
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const prefix = args.screenshotPrefix || 'manual';
const routeTimeoutMs = args.routeTimeoutMs || 300000;
const skipRouting = !!args.skipRouting;
const skipDrc = !!args.skipDrc;
// 板框矩形：(x,y) 为左上角，Y 向上为正，下边 = y - h。
const outlineCfg = args.outline || { x: 20, y: -160, w: 880, h: 500 };
const positions = args.positions || {};   // { REF: {x,y,rotation} }
const optimization = args.optimization === undefined ? 1 : Number(args.optimization);

async function readRatlines() {
  try {
    const r = await eda.pcb_Document.getRatlines({ limit: 200 });
    return { total: r.total, count: (r.items || []).length, nets: (r.items || []).map(x => x.net || x.name) };
  } catch (e) { return { error: String((e && e.message) || e) }; }
}

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb || !board.pcb.uuid) { throw new Error('工程树里找不到关联原理图的 PCB 文档'); }

const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

// 1. 导入变更
const importOk = await eda.pcb_Document.importChanges(undefined, true);
if (!importOk) { throw new Error('importChanges 返回 false'); }
await sleep(500);

const pcb = {};
const pcbComps = await eda.pcb_PrimitiveComponent.getAll();
for (const c of (pcbComps || [])) {
  const des = safe(() => c.getState_Designator());
  if (!des) { continue; }
  const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  pcb[des] = { id: c.getState_PrimitiveId(), pins: {} };
  for (const p of (pins || [])) { pcb[des].pins[String(p.padNumber)] = p.net || null; }
}
const pcbDesignators = Object.keys(pcb).sort();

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
const netlistCheck = await compareSchematicPcbNetlist(board);
if (!netlistCheck.available) {
  throw new Error('原理图 ↔ PCB 网表比对失败：' + ((netlistCheck.error && netlistCheck.error.message) || '未知错误'));
}

// 2. 板框确保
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

// 3. 手动摆位（跳过自动布局）
const manual = { before: null, after: null, moved: [], skipped: [], error: null };
try {
  manual.before = await readCompPos();
  for (const des of Object.keys(positions)) {
    const target = positions[des];
    const entry = pcb[des];
    if (!entry) { manual.skipped.push({ des, reason: 'not-in-pcb' }); continue; }
    await eda.pcb_PrimitiveComponent.modify(entry.id, {
      x: target.x, y: target.y, rotation: target.rotation === undefined ? 0 : target.rotation
    });
    manual.moved.push({ des, target });
  }
  await sleep(500);
  manual.after = await readCompPos();
  // 摆位后重导网表、重算飞线，让布线器拿到新位置的待连网络
  try { await eda.pcb_Document.importChanges(undefined, true); } catch (e) {}
  try { await eda.pcb_Document.startCalculatingRatline(); } catch (e) {}
  await sleep(500);
  manual.ratlinesAfterPlace = await readRatlines();
} catch (e) {
  manual.error = String((e && e.message) || e);
}

// 4. 自动布线（COMPLETION 优先布通）
const routing = { started: false, state: null, progress: null, jobId: null, partial: null, lineCount: null, viaCount: null, linesByLayer: null, optimization, error: null };
if (!skipRouting) {
  try {
    try { await eda.pcb_Document.clearRouting('all'); } catch (e) {}
    await sleep(300);
    routing.ratlinesBefore = await readRatlines();
    const job = await eda.pcb_Document.startAutoRouting({
      optimization,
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
    if (!status) { throw new Error('布线轮询超时'); }
    routing.state = status.state;
    routing.progress = status.progress;
    routing.partial = status.partial;
    routing.error = status.error || null;
    await sleep(500);
    const lines = await eda.pcb_PrimitiveLine.getAll();
    routing.lineCount = (lines || []).length;
    routing.linesByLayer = {};
    for (const l of (lines || [])) {
      const lyr = Number(safe(() => l.getState_Layer()));
      const k = lyr === undefined ? '?' : String(lyr);
      routing.linesByLayer[k] = (routing.linesByLayer[k] || 0) + 1;
    }
    routing.ratlinesAfter = await readRatlines();
  } catch (e) {
    routing.error = String((e && e.message) || e);
  }
}

// 5. 拐角量化审计（同层配对；跨层换层不算直角）
const T = 1.5;
function segDir(s) {
  const dx = s.ex - s.sx, dy = s.ey - s.sy;
  if (Math.abs(dx) <= T && Math.abs(dy) > T) { return 'V'; }
  if (Math.abs(dy) <= T && Math.abs(dx) > T) { return 'H'; }
  if (Math.abs(Math.abs(dx) - Math.abs(dy)) <= T) { return 'D45'; }
  return 'SLOPE';
}
function segKey(x, y) { return Math.round(x / 2) * 2 + ',' + Math.round(y / 2) * 2; }

const audit = { totalSegments: 0, byLayer: {}, rightAngles: [], slopes: [], sameLayerRightCount: 0 };
try {
  const lines = await eda.pcb_PrimitiveLine.getAll();
  const segs = (lines || []).map(l => ({
    net: safe(() => l.getState_Net()),
    layer: Number(safe(() => l.getState_Layer())),
    sx: safe(() => l.getState_StartX()), sy: safe(() => l.getState_StartY()),
    ex: safe(() => l.getState_EndX()), ey: safe(() => l.getState_EndY())
  })).filter(s => s.sx !== undefined && s.ex !== undefined);
  for (const s of segs) {
    s.d = segDir(s);
    audit.byLayer[s.layer] = (audit.byLayer[s.layer] || 0) + 1;
  }
  audit.totalSegments = segs.length;
  const by = {};
  for (const s of segs) {
    for (const p of [[s.sx, s.sy], [s.ex, s.ey]]) {
      const k = segKey(p[0], p[1]);
      (by[k] = by[k] || []).push(s);
    }
  }
  for (const k in by) {
    const g = by[k];
    if (g.length < 2) { continue; }
    const [x, y] = k.split(',').map(Number);
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
      const a = g[i], b = g[j];
      if (a.layer !== b.layer) { continue; }
      if ((a.d === 'H' && b.d === 'V') || (a.d === 'V' && b.d === 'H')) {
        audit.rightAngles.push({ net: a.net + '/' + b.net, x, y, layer: a.layer, dir: a.d + '-' + b.d });
      }
    }
  }
  audit.sameLayerRightCount = audit.rightAngles.length;
  audit.slopes = segs.filter(s => s.d === 'SLOPE').map(s => ({
    net: s.net, layer: s.layer,
    p: [Math.round(s.sx * 10) / 10, Math.round(s.sy * 10) / 10, Math.round(s.ex * 10) / 10, Math.round(s.ey * 10) / 10]
  }));
} catch (e) {
  audit.error = String((e && e.message) || e);
}

try {
  const vias = await eda.pcb_PrimitiveVia.getAll();
  routing.viaCount = (vias || []).length;
} catch (e) { routing.viaCount = null; }

// 6. DRC
const drc = skipDrc ? { skipped: true } : await runPcbDrc();

// 7. 保存
await activateDoc(board.pcb.uuid, 20000);
const saved = await eda.pcb_Document.save();

// 8. 纯顶层截图
async function shotTopOnly(name) {
  const rec = { saved: false, fileName: null, size: null, layerStatus: null, error: null };
  try {
    await eda.pcb_Layer.setLayerVisible(1);
    await eda.pcb_Layer.setLayerVisible(3);
    await eda.pcb_Layer.setLayerInvisible(2);
    await eda.pcb_Layer.setLayerInvisible(4);
    await sleep(300);
    rec.layerStatus = (await eda.pcb_Layer.getAllLayers()).filter(l => [1, 2, 3, 4].includes(l.id))
      .map(l => ({ id: l.id, status: l.layerStatus }));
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

return {
  builtAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName },
  pcb: { board: board.name, pcbUuid: board.pcb.uuid },
  importChanges: { ok: importOk, designators: pcbDesignators },
  schematic: { designators: schDesignators, missingInPcb, extraInPcb, netlistCheck },
  outline,
  layers: signalLayers.map(l => ({ id: l.id, name: l.name, type: l.type, status: l.layerStatus })),
  manual,
  routing,
  audit,
  drc,
  saved: !!saved,
  screenshots: { routedTop: shotRouted }
};
