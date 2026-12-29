// B3 端到端最小闭环 · PCB 侧：原理图变更导入 PCB → 回读核对 → 自动布线（作业模型轮询）→ DRC 复核 → 保存 → 截图留证。
// 前置：工程已打开，原理图已放器件并组网（复用 build-fixture）。本脚本只补 PCB 链路。
// 说明：自动布线/布局为 beta 作业模型；布通率以实测为准，本脚本只如实采集状态与几何计数，
//       不替设计判“通过 / 可投产”。布线失败、取消或超时后，已算出的走线/过孔可能被丢弃。
const args = CLI_ARGS || {};
const outDir = args.outDir || null;
const screenshotName = args.screenshotName || 'pcb-top.png';
const routeTimeoutMs = args.routeTimeoutMs || 300000;
const skipRouting = !!args.skipRouting;
const skipDrc = !!args.skipDrc;
// 板框矩形（['R', x, y, w, h, 0, 0]，x/y 为左上角，Y 向上为正）；可由 args.outline 覆盖
const outlineCfg = args.outline || { x: 0, y: 0, w: 1600, h: 700 };

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board');
if (!board || !board.pcb || !board.pcb.uuid) { throw new Error('工程树里找不到 PCB 文档'); }

// 1. 激活 PCB 文档（自动布线要求目标 PCB 处于激活态，否则可能停在 fan-out 阶段）
const tabId = await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

// 2. 从原理图导入变更（无头 force=true：跳过确认并等待导入完成）
const importOk = await eda.pcb_Document.importChanges(undefined, true);
if (!importOk) { throw new Error('importChanges 返回 false，原理图变更未导入 PCB'); }
await sleep(500);

// 3. 回读 PCB 器件与焊盘网络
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

// 4. 读原理图网表，核对位号一致（缺器件是硬错误，抛出让上层感知）
await activateDoc(board.schematic.page[0].uuid, 20000);
await sleep(300);
const schRaw = await eda.sch_Netlist.getNetlist('JLCEDA');
const sch = JSON.parse(schRaw);
const schDesignators = Object.keys(sch.components || {})
  .map(u => sch.components[u].props && sch.components[u].props.Designator)
  .filter(Boolean).sort();
const missingInPcb = schDesignators.filter(d => !pcb[d]);
const extraInPcb = pcbDesignators.filter(d => !schDesignators.includes(d));
if (missingInPcb.length) {
  throw new Error('导入后 PCB 缺器件：' + missingInPcb.join(', '));
}
const netlistCheck = await compareSchematicPcbNetlist(board);
if (!netlistCheck.available) {
  throw new Error('原理图 ↔ PCB 网表比对失败：' + ((netlistCheck.error && netlistCheck.error.message) || '未知错误'));
}

// 5. 回 PCB 激活，确保板框层（BOARD_OUTLINE=11）有闭合轮廓；极速引擎读不到板框会直接拒布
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

// 6. 自动布线（极速引擎 ULTRA_FAST=2；作业模型立即返回 jobId，轮询到终态）
const routing = {
  started: false, state: null, progress: null, jobId: null,
  partial: null, lineCount: null, viaCount: null, error: null
};
if (!skipRouting) {
  try {
    const job = await eda.pcb_Document.startAutoRouting({
      optimization: 2, // EPCB_AutoRoutingOptimization.ULTRA_FAST
      engineConfig: {
        layers: signalLayers.map(l => ({ id: l.id }))
      }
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
    if (!status) { throw new Error('轮询超时：读不到布线作业状态'); }
    routing.state = status.state;
    routing.progress = status.progress;
    routing.partial = status.partial;
    routing.error = status.error || null;

    // 终态后回读几何计数（几何仅在正常结束 completed 时提交；失败/取消时走线可能被丢弃）
    await sleep(500);
    const lines = await eda.pcb_PrimitiveLine.getAll();
    routing.lineCount = (lines || []).length;
    try {
      const vias = await eda.pcb_PrimitiveVia.getAll();
      routing.viaCount = (vias || []).length;
    } catch (e) { routing.viaCount = null; }
  } catch (e) {
    routing.error = String((e && e.message) || e);
  }
}

// 7. DRC 复核（复用公共库；只采集，不判通过；耗时较长时可用 skipDrc 跳过）
const drc = skipDrc ? { skipped: true } : await runPcbDrc();

// 8. 保存 PCB（返回 true 仅表示保存链路未报错，落盘敏感流程另核文件）
await activateDoc(board.pcb.uuid, 20000);
const saved = await eda.pcb_Document.save();

// 9. 截图留证（当前渲染区；底层铜/丝印的显隐由调用侧或视图接口控制）
const screenshot = { saved: false, fileName: null, size: null, error: null };
try {
  const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
  if (!img) { screenshot.error = 'no-image-returned'; }
  else {
    screenshot.size = img.size || null;
    if (outDir) {
      try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); } catch (e) {}
      const ok = await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', img, screenshotName);
      screenshot.saved = !!ok;
      screenshot.fileName = ok ? screenshotName : null;
      if (!ok) { screenshot.error = 'saveFileToFileSystem returned false'; }
    }
  }
} catch (e) { screenshot.error = String((e && e.message) || e); }

return {
  builtAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName },
  pcb: { board: board.name, pcbUuid: board.pcb.uuid },
  importChanges: { ok: importOk, designators: pcbDesignators },
  schematic: { designators: schDesignators, missingInPcb, extraInPcb, netlistCheck },
  outline,
  layers: signalLayers.map(l => ({ id: l.id, name: l.name, type: l.type, status: l.layerStatus })),
  routing,
  drc,
  saved: !!saved,
  screenshot
};
