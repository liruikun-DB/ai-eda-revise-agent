// PCB 复用几何审计：器件占位/板框/拐角/焊盘-过孔距离/丝印朝向/铺铜与层向统计。
// 只做可由 CLI 图元稳定回读的几何检查；封装 bodyBBox/fullBBox、文字字形压盖、孤岛连通性等
// 本环境 getter 不稳定或不可推断的项进入 manualReview，不用近似结果替代 DRC/人工复核。
function g(o, m) {
  try { return o[m](); } catch (e) { return null; }
}
function num(v) { return v === undefined || v === null ? null : Number(v); }
function round1(v) { return v === null ? null : Math.round(v * 10) / 10; }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function waitProjectLoaded(maxMs) {
  const deadline = Date.now() + (maxMs || 30000);
  let lastErr = 'not-ready';
  while (Date.now() < deadline) {
    try {
      const p = await eda.dmt_Project.getCurrentProjectInfo();
      if (p && p.uuid) {
        const ready = await eda.dmt_Project.waitForReady().catch(() => false);
        if (ready) return p;
      }
    } catch (e) { lastErr = String(e && e.message || e); }
    await sleep(500);
  }
  throw new Error('工程在超时内未装载完成：' + lastErr);
}
async function getProjectInfo(projectUuid) {
  const p = await eda.dmt_Project.getCurrentProjectInfo();
  if (!p) throw new Error('当前没有打开的工程');
  return p;
}
async function activateDoc(documentUuid, timeoutMs) {
  const tabId = await eda.dmt_EditorControl.openDocument(documentUuid);
  if (tabId === undefined || tabId === null) throw new Error('openDocument 返回空，文档可能不存在：' + documentUuid);
  const ready = await eda.dmt_EditorControl.waitForDocumentReady(tabId, timeoutMs || 20000);
  if (!ready) throw new Error('文档未在超时内就绪：' + documentUuid);
  await sleep(300);
  return tabId;
}

const args = (typeof CLI_ARGS !== 'undefined' && CLI_ARGS) ? CLI_ARGS : {};
const T = {
  centerDistanceMil: Number(args.centerDistanceMil || 20),
  viaPadMil: Number(args.viaPadMil || 15),
  viaViaMil: Number(args.viaViaMil || 15),
  outlineMarginMil: Number(args.outlineMarginMil || 80),
  cornerTolerance: Number(args.cornerToleranceMil || 1.5)
};

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb) || tree.find(b => b && b.itemType === 'Board');
if (!board || !board.pcb || !board.pcb.uuid) {
  return { available: false, pass: false, error: { code: 'NO_PCB', message: '工程树里找不到 PCB 文档' } };
}
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const issues = [];
const manualReview = [];
function addIssue(code, severity, message, detail) {
  issues.push({ code, severity, message, detail: detail || {} });
}

// 1. 器件与焊盘
const comps = await eda.pcb_PrimitiveComponent.getAll();
const parts = [];
for (const c of (comps || [])) {
  const des = g(c, 'getState_Designator');
  if (!des) { continue; }
  const primId = g(c, 'getState_PrimitiveId');
  const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(primId);
  const pads = (pins || []).map(p => ({
    pad: g(p, 'getState_PadNumber'),
    net: g(p, 'getState_Net'),
    x: round1(num(g(p, 'getState_X'))),
    y: round1(num(g(p, 'getState_Y')))
  })).filter(p => p.x !== null && p.y !== null);

  const bbox = pads.length ? {
    minX: Math.min(...pads.map(p => p.x)), minY: Math.min(...pads.map(p => p.y)),
    maxX: Math.max(...pads.map(p => p.x)), maxY: Math.max(...pads.map(p => p.y))
  } : { minX: num(g(c, 'getState_X')), minY: num(g(c, 'getState_Y')), maxX: num(g(c, 'getState_X')), maxY: num(g(c, 'getState_Y')) };

  let silk = null;
  try {
    const attrIds = await eda.pcb_PrimitiveAttribute.getAllPrimitiveId(primId);
    const attrs = await eda.pcb_PrimitiveAttribute.get(attrIds || []);
    const desAttr = (attrs || []).find(a => g(a, 'getState_Key') === 'Designator');
    if (desAttr) {
      silk = {
        rotation: num(g(desAttr, 'getState_Rotation')),
        reverse: g(desAttr, 'getState_Reverse') === true,
        mirror: g(desAttr, 'getState_Mirror') === true,
        x: round1(num(g(desAttr, 'getState_X'))),
        y: round1(num(g(desAttr, 'getState_Y')))
      };
    }
  } catch (e) {
    manualReview.push({ code: 'SILK_ATTR_UNAVAILABLE', designator: des, message: '位号属性读取失败，需在客户端核对丝印方向与避让' });
  }

  parts.push({
    des, primId,
    x: round1(num(g(c, 'getState_X'))), y: round1(num(g(c, 'getState_Y'))),
    rotation: num(g(c, 'getState_Rotation')),
    footprint: g(c, 'getState_Footprint'),
    padCount: pads.length, pads, bbox, silk
  });

  if (silk && (silk.reverse || silk.mirror)) {
    addIssue('SILK_MIRRORED', 'error', `${des} 位号被镜像/反转，需核对正向可读`, silk);
  }
  if (silk && silk.rotation !== null && Math.abs(((silk.rotation % 360) + 360) % 360 - 180) < 1) {
    addIssue('SILK_UPSIDE_DOWN', 'warn', `${des} 位号 rotation=180，需截图确认是否倒字`, silk);
  }
}
parts.sort((a, b) => a.des.localeCompare(b.des, undefined, { numeric: true }));

// 2. 走线与拐角
const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const segments = (linesRaw || []).map(l => {
  const s = {
    net: g(l, 'getState_Net'),
    layer: Number(g(l, 'getState_Layer')),
    sx: round1(num(g(l, 'getState_StartX'))), sy: round1(num(g(l, 'getState_StartY'))),
    ex: round1(num(g(l, 'getState_EndX'))), ey: round1(num(g(l, 'getState_EndY'))),
    width: num(g(l, 'getState_LineWidth'))
  };
  const dx = (s.ex || 0) - (s.sx || 0), dy = (s.ey || 0) - (s.sy || 0);
  if (Math.abs(dx) <= T.cornerTolerance && Math.abs(dy) > T.cornerTolerance) s.dir = 'V';
  else if (Math.abs(dy) <= T.cornerTolerance && Math.abs(dx) > T.cornerTolerance) s.dir = 'H';
  else if (Math.abs(Math.abs(dx) - Math.abs(dy)) <= T.cornerTolerance) s.dir = 'D45';
  else s.dir = 'SLOPE';
  return s;
}).filter(s => s.sx !== null && s.ex !== null);

const byCorner = {};
for (const s of segments) {
  for (const p of [[s.sx, s.sy], [s.ex, s.ey]]) {
    const k = Math.round(p[0] / 2) * 2 + ',' + Math.round(p[1] / 2) * 2;
    (byCorner[k] = byCorner[k] || []).push(s);
  }
}
const rightAngles = [], slopes = [];
for (const k of Object.keys(byCorner)) {
  const gseg = byCorner[k];
  if (gseg.length < 2) continue;
  const [x, y] = k.split(',').map(Number);
  for (let i = 0; i < gseg.length; i++) for (let j = i + 1; j < gseg.length; j++) {
    const a = gseg[i], b = gseg[j];
    if (a.layer !== b.layer) continue;
    if ((a.dir === 'H' && b.dir === 'V') || (a.dir === 'V' && b.dir === 'H')) {
      rightAngles.push({ net: a.net + '/' + b.net, x, y, layer: a.layer, dir: a.dir + '-' + b.dir });
    }
  }
}
for (const s of segments) {
  if (s.dir === 'SLOPE') slopes.push({ net: s.net, layer: s.layer, p: [s.sx, s.sy, s.ex, s.ey] });
}
if (rightAngles.length) addIssue('RIGHT_ANGLE_CORNER', 'warn', `发现 ${rightAngles.length} 个同层 90° 拐角，需逐条确认非换层合法拐角`, { rightAngles });
if (slopes.length) addIssue('NON_45_SLOPE', 'warn', `发现 ${slopes.length} 条非 45° 斜线`, { slopes });

const linesByLayer = {};
const widthsByNet = {};
for (const s of segments) {
  linesByLayer[s.layer] = (linesByLayer[s.layer] || 0) + 1;
  widthsByNet[s.net || '?'] = widthsByNet[s.net || '?'] || {};
  widthsByNet[s.net || '?'][s.width || '?'] = (widthsByNet[s.net || '?'][s.width || '?'] || 0) + 1;
}

// 3. 过孔
const viasRaw = await eda.pcb_PrimitiveVia.getAll();
const vias = (viasRaw || []).map(v => ({
  net: g(v, 'getState_Net'),
  x: round1(num(g(v, 'getState_X'))), y: round1(num(g(v, 'getState_Y'))),
  hole: num(g(v, 'getState_HoleDiameter')), diameter: num(g(v, 'getState_Diameter'))
})).filter(v => v.x !== null && v.y !== null);

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const viaPadNear = [], viaViaNear = [];
for (const v of vias) {
  for (const p of parts) {
    for (const pad of p.pads) {
      if (v.net !== pad.net && dist(v, pad) < T.viaPadMil) {
        viaPadNear.push({ via: v, pad: `${p.des}.${pad.pad}`, padNet: pad.net, distance: round1(dist(v, pad)) });
      }
    }
  }
}
for (let i = 0; i < vias.length; i++) for (let j = i + 1; j < vias.length; j++) {
  if (vias[i].net !== vias[j].net && dist(vias[i], vias[j]) < T.viaViaMil) {
    viaViaNear.push({ a: vias[i], b: vias[j], distance: round1(dist(vias[i], vias[j])) });
  }
}
if (viaPadNear.length) addIssue('VIA_NEAR_PAD', 'warn', `${viaPadNear.length} 个过孔靠近异网焊盘，需复核净空`, { viaPadNear });
if (viaViaNear.length) addIssue('VIA_NEAR_VIA', 'warn', `${viaViaNear.length} 个过孔相互靠近异网，需复核净空`, { viaViaNear });

// 4. 板框与器件占位
const outlines = await eda.pcb_PrimitivePolyline.getAll();
const outlineRaw = (outlines || []).filter(p => Number(g(p, 'getState_Layer')) === 11);
const outsideOutline = [];
// 板框坐标 getter 随封装/多边形类型变化；此处只输出器件焊盘范围，越界判定进入人工复核。
manualReview.push({
  code: 'OUTLINE_BOUNDS_REVIEW',
  message: '板框闭合、器件 fullBBox 是否越框与余量 ≥25–30mil，需结合封装几何和客户端目视复核',
  outlineCount: outlineRaw.length
});

// 器件焊盘外接框两两重叠（近似，不替代封装 bodyBBox/DRC）
const padOverlap = [], closePairs = [];
for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
  const a = parts[i], b = parts[j];
  const overlap = a.bbox.minX < b.bbox.maxX && b.bbox.minX < a.bbox.maxX &&
    a.bbox.minY < b.bbox.maxY && b.bbox.minY < a.bbox.maxY;
  const d = Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0));
  if (d < T.centerDistanceMil) closePairs.push({ a: a.des, b: b.des, distance: round1(d) });
  if (overlap) padOverlap.push({ a: a.des, b: b.des, a: a.bbox, b: b.bbox });
}
if (padOverlap.length) addIssue('PAD_BBOX_OVERLAP', 'warn', `${padOverlap.length} 对器件焊盘外接框相交；这是近似占位提示，需用封装几何/DRC 确认是否真干涉`, { padOverlap });
if (closePairs.length) manualReview.push({ code: 'CLOSE_COMPONENTS', message: '相邻器件中心距小于阈值，需复核贴片间距与本体净空', closePairs });

// 5. 铺铜
const poursRaw = await eda.pcb_PrimitivePour.getAll();
const pours = (poursRaw || []).map(p => ({
  net: g(p, 'getState_Net'), layer: Number(g(p, 'getState_Layer')),
  fill: g(p, 'getState_PourFillMethod'), priority: num(g(p, 'getState_PourPriority')),
  lineWidth: num(g(p, 'getState_LineWidth')), silos: g(p, 'getState_PreserveSilos')
}));
const pourNets = [...new Set(pours.map(p => p.net).filter(Boolean))];
for (const net of pourNets) {
  const padsOnNet = parts.flatMap(p => p.pads.filter(x => x.net === net).map(x => `${p.des}.${x.pad}`));
  manualReview.push({ code: 'POUR_CONNECTIVITY', net, message: `复核 ${net} 铺铜是否真正连通目标焊盘、是否存在孤岛；本脚本只汇总铺铜边框与目标焊盘数量`, padCount: padsOnNet.length });
}

let ratlines = null;
try { ratlines = await eda.pcb_Document.getRatlines({ limit: 200 }); } catch (e) { ratlines = { error: String((e && e.message) || e) }; }

const errors = issues.filter(i => i.severity === 'error');
return {
  available: true,
  checkedAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName },
  thresholds: T,
  counts: {
    components: parts.length,
    pads: parts.reduce((n, p) => n + p.pads.length, 0),
    lines: segments.length,
    vias: vias.length,
    pours: pours.length,
    rightAngles: rightAngles.length,
    slopes: slopes.length
  },
  layers: { linesByLayer, widthsByNet },
  parts: parts.map(({ des, x, y, rotation, footprint, padCount, bbox, silk }) => ({ des, x, y, rotation, footprint, padCount, bbox, silk })),
  vias, pours, ratlines,
  issues,
  manualReview,
  pass: errors.length === 0
};
