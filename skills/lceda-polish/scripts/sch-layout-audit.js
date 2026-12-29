// 原理图几何审计（lceda-polish 通用）。
// 在 EDA 进程内运行，回读全部图元绝对包围盒并做相交/贴边/近距/压线检查。
// 口径：坐标 y 向上为正，单位 10mil；包围盒来自 sch_Primitive.getPrimitivesBBox。
// 覆盖：标题压器件、标签压器件、标签贴器件本体(同轴近距)、标签压导线、标签压其他符号、标签贴/越边框、
//       标题进邻框、框互撞、标题互碰、器件/标签入框。

if (typeof CLI_ARGS === 'undefined') {
  globalThis.CLI_ARGS = (typeof __CLI__ !== 'undefined' && __CLI__.args) ? __CLI__.args : {};
}
if (typeof sleep !== 'function') {
  globalThis.sleep = async (ms) => new Promise(r => eda.sys_Timer.setTimeoutTimer('t' + Math.random(), ms, r));
}
if (typeof waitProjectLoaded !== 'function') {
  globalThis.waitProjectLoaded = async (maxMs = 30000) => {
    const deadline = Date.now() + maxMs;
    let lastErr = null;
    while (Date.now() < deadline) {
      try {
        const p = await eda.dmt_Project.getCurrentProjectInfo();
        if (p && p.uuid && await eda.dmt_Project.waitForReady().catch(() => false)) return p;
        lastErr = '工程树未就绪';
      } catch (e) { lastErr = String(e); }
      await sleep(500);
    }
    throw new Error('工程在超时内未装载完成：' + lastErr);
  };
}
if (typeof activateDoc !== 'function') {
  globalThis.activateDoc = async (documentUuid, timeoutMs = 20000) => {
    const tabId = await eda.dmt_EditorControl.openDocument(documentUuid);
    if (tabId === undefined || tabId === null) throw new Error('openDocument 返回空，文档不存在：' + documentUuid);
    const ready = await eda.dmt_EditorControl.waitForDocumentReady(tabId, timeoutMs);
    if (!ready) throw new Error('文档未在超时内就绪：' + documentUuid);
    await sleep(300);
    return tabId;
  };
}

await waitProjectLoaded(30000);
const startPages = await eda.dmt_Schematic.getAllSchematicPagesInfo();
if (!startPages || !startPages.length) throw new Error('工程内没有原理图图页');
await activateDoc(startPages[0].uuid);

const comps = await eda.sch_PrimitiveComponent.getAll();
const compIdSet = new Set();
const flagIdSet = new Set();
const compsOut = [];
const sheetComps = [];
const pins = [];
for (const c of comps) {
  const id = c.getState_PrimitiveId();
  const type = c.getState_ComponentType();
  if (type === 'sheet') { sheetComps.push({ id, bbox: await eda.sch_Primitive.getPrimitivesBBox([id]) }); continue; }
  compIdSet.add(id);
  if (type === 'netflag') flagIdSet.add(id);
  const des = c.getState_Designator();
  const net = c.getState_Net();
  const bb = await eda.sch_Primitive.getPrimitivesBBox([id]);
  compsOut.push({ id, ref: des, net, type, bbox: bb });
  const ps = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(id);
  for (const p of (ps || [])) pins.push({ ref: des, x: p.x, y: p.y });
}
const pinPointsByRef = new Map();
for (const p of pins) {
  if (!pinPointsByRef.has(p.ref)) pinPointsByRef.set(p.ref, []);
  pinPointsByRef.get(p.ref).push({ x: p.x, y: p.y });
}

const rects = await eda.sch_PrimitiveRectangle.getAll();
const rectsOut = [];
for (const r of rects) {
  rectsOut.push({ id: r.getState_PrimitiveId(), bb: await eda.sch_Primitive.getPrimitivesBBox([r.getState_PrimitiveId()]) });
}

const texts = await eda.sch_PrimitiveText.getAll();
const textsOut = [];
for (const t of texts) {
  let bb = null;
  try { bb = await eda.sch_Primitive.getPrimitivesBBox([t.getState_PrimitiveId()]); } catch (e) { bb = { err: String(e) }; }
  textsOut.push({ id: t.getState_PrimitiveId(), value: t.getState_Content(), x: t.getState_X(), y: t.getState_Y(), bb });
}

let pageInfo = null;
try {
  const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo();
  if (pages && pages.length) { pageInfo = await eda.dmt_Schematic.getSchematicPageInfo(pages[0].uuid); }
} catch (e) { pageInfo = { error: String(e) }; }
const expectedBlocks = (CLI_ARGS.spec && CLI_ARGS.spec.blocks) || [];
const expectedTitles = expectedBlocks.map(b => b.title);
const blockRefs = new Map();
for (const b of expectedBlocks) {
  for (const ref of (b.refs || [])) blockRefs.set(ref, b.title);
}
const specNets = (CLI_ARGS.spec && CLI_ARGS.spec.nets) || [];
const groundNets = new Set((CLI_ARGS.spec && CLI_ARGS.spec.groundNets) || ['GND', 'AGND', 'DGND', 'PGND', 'Earth']);
const powerNets = new Set((CLI_ARGS.spec && CLI_ARGS.spec.powerNets) || ['VCC', 'VDD', 'VIN', 'VBAT', 'BAT', 'VBUS', 'VB']);
const GROUND_RE = /^(GND|AGND|DGND|PGND|Earth)$/i;
const POWER_RE = /^(VCC|VDD|VIN|VBAT|BAT|VBUS|VB|VPP|\+?\d+(\.\d+)?V)$/i;

// 导线：line 扁平 [x1,y1,x2,y2]，水平或竖直
const wires = await eda.sch_PrimitiveWire.getAll();
const wiresOut = [];
for (const w of wires) {
  const line = w.getState_Line();
  if (!line || line.length < 4) continue;
  wiresOut.push({ id: w.getState_PrimitiveId(), net: w.getState_Net(), line: [line[0], line[1], line[2], line[3]] });
}

const attrs = await eda.sch_PrimitiveAttribute.getAll();
const floating = [];    // 独立网络标签（parent 不属于任何器件/符号）
const flagLabels = [];  // netflag 符号自带标签（parent 属于符号）
const deviceLabels = []; // 器件绑定标签（位号 Designator / 料号 Name / Value）
const pinLabels = [];   // 引脚标注 Pin Number / Pin Name（紧贴本体属正常画法，不做本体/框边判定）
const PIN_KEYS = new Set(['Pin Number', 'Pin Name']);
for (const a of attrs) {
  const parent = a.getState_ParentPrimitiveId();
  const ax = a.getState_X(), ay = a.getState_Y();
  if (ax === null || ax === undefined) continue;
  let bb = null;
  try { bb = await eda.sch_Primitive.getPrimitivesBBox([a.getState_PrimitiveId()]); } catch (e) { bb = { err: String(e) }; }
  if (!bb || bb.minX === undefined) continue;
  if (bb.minX === 0 && bb.maxX === 0 && bb.minY === 0 && bb.maxY === 0) continue;
  const item = { id: a.getState_PrimitiveId(), parent, key: a.getState_Key(), value: a.getState_Value(), x: ax, y: ay, bb };
  if (flagIdSet.has(parent)) flagLabels.push(item);
  else if (PIN_KEYS.has(a.getState_Key())) pinLabels.push(item);
  else if (compIdSet.has(parent)) deviceLabels.push(item);
  else floating.push(item);
}

const overlap = (a, b) => !(a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY);
// 同轴贴边近距：x 重叠则看竖向间隙，y 重叠则看横向间隙；角对角(corner)不算贴边
const nearEdge = (a, b) => {
  const xOv = !(a.maxX <= b.minX || b.maxX <= a.minX);
  const yOv = !(a.maxY <= b.minY || b.maxY <= a.minY);
  if (xOv && yOv) return { near: false, overlap: true };
  if (xOv) { const d = a.minY > b.maxY ? a.minY - b.maxY : b.minY - a.maxY; return { near: d <= NEAR, overlap: false, d, dir: 'v' }; }
  if (yOv) { const d = a.minX > b.maxX ? a.minX - b.maxX : b.minX - a.maxX; return { near: d <= NEAR, overlap: false, d, dir: 'h' }; }
  return { near: false, overlap: false, dir: 'corner' };
};
const segBox = (seg, bb) => {
  const [x1, y1, x2, y2] = seg;
  return !(Math.max(x1, x2) <= bb.minX || bb.maxX <= Math.min(x1, x2) ||
           Math.max(y1, y2) <= bb.minY || bb.maxY <= Math.min(y1, y2));
};
const owner = (x, y) => rectsOut.find(b => x >= b.bb.minX - 0.01 && x <= b.bb.maxX + 0.01 && y >= b.bb.minY - 0.01 && y <= b.bb.maxY + 0.01) || null;

const issues = {
  missingSheetFrame: [], missingModuleBox: [], missingModuleTitle: [],
  titleOverlapComp: [], labelOverlapComp: [], labelNearComp: [], labelOverlapWire: [],
  labelOverlapFlag: [], labelOverlapLabel: [], labelBorderTight: [], labelOutsideBox: [],
  compOutsideBox: [], titleInOtherBox: [], boxOverlapBox: [], titleOverlapTitle: [],
  ownLabelOverlapComp: [], ownLabelBorderTight: [], ownLabelOutsideBox: [],
  titleBarMissing: [], duplicateDesignator: [], missingDesignator: [], blockRefMismatch: [],
  missingPowerGroundSymbol: [], internalBlockNetLabel: []
};
const MARGIN = 6;    // 标签到模块框边的贴边阈值（10mil 单位）
const NEAR = 2;      // 标签到器件本体同轴贴边阈值（≤2 单位约 20mil）
const blank = (v) => v === undefined || v === null || String(v).trim() === '';

// 标题 × 器件；标题 × 邻框
for (const t of textsOut) {
  for (const c of compsOut) {
    if (t.bb && c.bbox && overlap(t.bb, c.bbox)) issues.titleOverlapComp.push(`"${t.value}" × ${c.ref}`);
  }
  for (const bx of rectsOut) {
    if (t.bb && bx.bb && overlap(t.bb, bx.bb)) issues.titleInOtherBox.push(`"${t.value}" in box ${bx.id.slice(0, 8)}`);
  }
}
for (let i = 0; i < textsOut.length; i++) for (let j = i + 1; j < textsOut.length; j++) {
  if (textsOut[i].bb && textsOut[j].bb && overlap(textsOut[i].bb, textsOut[j].bb)) issues.titleOverlapTitle.push(`"${textsOut[i].value}" × "${textsOut[j].value}"`);
}

// 器件本体（非符号），用于标签近距/相交判定
const bodyComps = compsOut.filter(c => c.type !== 'netflag');
const allLabels = [...floating, ...flagLabels, ...deviceLabels, ...pinLabels];

for (const l of allLabels) {
  // 引脚标注不做器件本体近距/相交判定
  const isPin = PIN_KEYS.has(l.key);
  // 标签 × 器件本体相交 / 同轴近距（跳过标签自身所属器件）
  for (const c of bodyComps) {
    if (isPin || c.id === l.parent) continue;
    if (!l.bb || !c.bbox) continue;
    const r = nearEdge(l.bb, c.bbox);
    if (r.overlap) issues.labelOverlapComp.push(`${l.value} × ${c.ref}`);
    else if (r.near) issues.labelNearComp.push(`${l.value} 贴 ${c.ref} ${r.dir} gap=${r.d.toFixed(1)}`);
  }
  // 标签压导线
  for (const w of wiresOut) {
    if (l.bb && segBox(w.line, l.bb)) issues.labelOverlapWire.push(`${l.value} 压线 ${w.id.slice(0, 8)} net=${w.net || '(跟随)'}`);
  }
  // 标签压其他符号本体（排除自身所属符号）
  for (const f of compsOut.filter(c => c.type === 'netflag')) {
    if (f.id === l.parent) continue;
    if (l.bb && f.bbox && overlap(l.bb, f.bbox)) issues.labelOverlapFlag.push(`${l.value}(${l.parent.slice(0,8)}) × ${f.net || '?'} ${f.id.slice(0, 8)}`);
  }
  // 独立标签：越框 / 贴框边
  if (floating.includes(l)) {
    const bx = owner(l.x, l.y);
    if (!bx) { issues.labelOutsideBox.push(`${l.value} anchor=(${l.x},${l.y})`); continue; }
    if (l.bb) {
      const m = { left: l.bb.minX - bx.bb.minX, right: bx.bb.maxX - l.bb.maxX, bottom: l.bb.minY - bx.bb.minY, top: bx.bb.maxY - l.bb.maxY };
      if (m.left < MARGIN || m.right < MARGIN || m.bottom < MARGIN || m.top < MARGIN) issues.labelBorderTight.push(`${l.value} margin=${JSON.stringify(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, +v.toFixed(1)])))}`);
    }
  }
}

// 器件绑定标签：压自身器件本体 / 越框 / 贴框边
for (const l of deviceLabels) {
  const own = compsOut.find(c => c.id === l.parent);
  if (!own || !l.bb) continue;
  if (own.bbox && overlap(l.bb, own.bbox)) issues.ownLabelOverlapComp.push(`${l.key} "${l.value}" × ${own.ref} 本体`);
  const bx = owner(l.x, l.y);
  if (!bx) { issues.ownLabelOutsideBox.push(`${l.key} "${l.value}" ${own.ref} anchor=(${l.x},${l.y})`); continue; }
  const m = { left: l.bb.minX - bx.bb.minX, right: bx.bb.maxX - l.bb.maxX, bottom: l.bb.minY - bx.bb.minY, top: bx.bb.maxY - l.bb.maxY };
  if (m.left < MARGIN || m.right < MARGIN || m.bottom < MARGIN || m.top < MARGIN) issues.ownLabelBorderTight.push(`${l.key} "${l.value}" ${own.ref} margin=${JSON.stringify(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, +v.toFixed(1)])))}`);
}
for (const c of compsOut) {
  if (c.bbox && !owner(c.bbox.minX, c.bbox.minY) && !owner(c.bbox.maxX, c.bbox.maxY)) issues.compOutsideBox.push(c.ref);
}
for (let i = 0; i < rectsOut.length; i++) for (let j = i + 1; j < rectsOut.length; j++) {
  if (rectsOut[i].bb && rectsOut[j].bb && overlap(rectsOut[i].bb, rectsOut[j].bb)) issues.boxOverlapBox.push(`${rectsOut[i].id.slice(0, 8)} × ${rectsOut[j].id.slice(0, 8)}`);
}

// 存在性门禁：图纸图框、模块框、模块标题缺失时直接报问题，不能只做已有框体的几何相交检查。
const frameFields = (pageInfo && pageInfo.titleBlockData) || {};
const frameEmpty = !pageInfo || pageInfo.showTitleBlock === false || !Object.keys(frameFields).length;
if (sheetComps.length === 0 || frameEmpty) {
  issues.missingSheetFrame.push('图纸图框/标题栏未初始化：sheet 图框缺失或 showTitleBlock/titleBlockData 为空');
}
if (expectedTitles.length === 0) {
  if (compsOut.length >= 4 && rectsOut.length === 0) {
    issues.missingModuleBox.push('器件≥4 个但没有独立模块矩形框');
  }
} else {
  if (rectsOut.length < expectedTitles.length) {
    issues.missingModuleBox.push(`期望 ${expectedTitles.length} 个模块框，实际 ${rectsOut.length}`);
  }
  const existingTitles = new Set(textsOut.map(t => t.value));
  for (const title of expectedTitles) {
    if (!existingTitles.has(title)) { issues.missingModuleTitle.push(`缺模块标题："${title}"`); }
  }
}
if (rectsOut.length > 0 && textsOut.length === 0) {
  issues.missingModuleTitle.push('有模块框但没有模块标题文字');
}

// 标题栏完整性：Company/Version/Size/Width/Height/Border 必须有回读值。
const requiredTitleFields = ['Company', 'Version', 'Size', 'Width', 'Height', 'Border'];
for (const key of requiredTitleFields) {
  const item = frameFields[key];
  if (blank(item && item.value)) issues.titleBarMissing.push(key);
}

// 位号完整性与重复位号检查。
const designatorGroups = new Map();
for (const c of compsOut) {
  if (blank(c.ref)) {
    if (c.type !== 'netflag') issues.missingDesignator.push(`${c.id.slice(0, 8)} 缺位号`);
    continue;
  }
  if (!designatorGroups.has(c.ref)) designatorGroups.set(c.ref, []);
  designatorGroups.get(c.ref).push(c.id.slice(0, 8));
}
for (const [ref, ids] of designatorGroups) {
  if (ids.length > 1) issues.duplicateDesignator.push(`${ref} × ${ids.length}：${ids.join(', ')}`);
}

// spec 模块归属核对：期望位号必须落在对应模块框内；无 spec 归属的普通器件单独列出。
const specBlockRefs = new Set();
const rectForBlock = (b) => {
  const box = b && b.box;
  if (!box) return null;
  const topY = box.y + box.h;
  return rectsOut.find(r => {
    if (!r.bb) return false;
    return Math.abs(r.bb.minX - box.x) <= 1 && Math.abs(r.bb.maxY - topY) <= 1 &&
      Math.abs(r.bb.maxX - (box.x + box.w)) <= 1 && Math.abs(r.bb.minY - box.y) <= 1;
  }) || null;
};
const bboxInside = (c, box) => c.bbox.minX >= box.minX - MARGIN && c.bbox.maxX <= box.maxX + MARGIN &&
  c.bbox.minY >= box.minY - MARGIN && c.bbox.maxY <= box.maxY + MARGIN;
for (const b of expectedBlocks) {
  const rect = rectForBlock(b);
  for (const ref of (b.refs || [])) {
    specBlockRefs.add(ref);
    const comp = compsOut.find(c => c.ref === ref);
    if (!comp) { issues.blockRefMismatch.push(`"${b.title}" 缺期望位号 ${ref}`); continue; }
    if (!rect) continue;
    if (!bboxInside(comp, rect.bb)) issues.blockRefMismatch.push(`${ref} 未落在"${b.title}"框内`);
  }
}
for (const c of compsOut) {
  if (c.type !== 'netflag' && c.ref && !specBlockRefs.has(c.ref)) {
    issues.blockRefMismatch.push(`${c.ref} 未出现在任何 spec 模块归属中`);
  }
}

// 电源/地符号门禁：GND/AGND/VCC/VDD/VIN/BAT/VBUS 等导轨网络应使用 Power/Ground 符号，
// 不能只留普通 NetLabel；符号网络名同时匹配 comp.net 与符号标签值。
const flagNetSet = new Set();
const flagValueSet = new Set();
for (const f of compsOut.filter(c => c.type === 'netflag')) {
  if (f.net) flagNetSet.add(String(f.net));
}
for (const l of flagLabels) { if (l.value) flagValueSet.add(String(l.value)); }
const hasFlagFor = (v) => flagNetSet.has(v) || flagValueSet.has(v);
const isGroundNet = (v) => groundNets.has(v) || GROUND_RE.test(v);
const isPowerNet = (v) => powerNets.has(v) || POWER_RE.test(v);
const missingSymbolNets = new Set();
for (const l of floating) {
  const v = String(l.value || '');
  if (!v) continue;
  if (isGroundNet(v) && !hasFlagFor(v)) missingSymbolNets.add(`地网络 ${v} 未使用 Ground 符号`);
  else if (isPowerNet(v) && !hasFlagFor(v)) missingSymbolNets.add(`电源网络 ${v} 未使用 Power 符号`);
}
for (const msg of missingSymbolNets) issues.missingPowerGroundSymbol.push(msg);

// 同框内部网络门禁：同一模块内的两端/多端网络应优先引脚到引脚导线直连；
// 只有跨框连接、重复导轨或电源/地符号才使用网络标号。
const endpointNear = (p, q) => Math.abs(p.x - q.x) <= 2 && Math.abs(p.y - q.y) <= 2;
const wireEndpoints = (line) => {
  if (!line || !line.length) return [];
  if (typeof line[0] === 'number') return [{ x: line[0], y: line[1] }, { x: line[2], y: line[3] }];
  return line.map(pt => ({ x: pt[0], y: pt[1] }));
};
const refOf = (pinRef) => String(pinRef).split('.')[0];
for (const n of specNets) {
  const refs = (n.pins || []).map(refOf);
  const titles = refs.map(r => blockRefs.get(r)).filter(Boolean);
  if (!refs.length || titles.length !== refs.length) continue;
  const title = titles[0];
  if (!titles.every(t => t === title)) continue;
  const pinCandidates = refs.map(r => ({ ref: r, points: pinPointsByRef.get(r) || [] }));
  const hitRefs = new Set();
  for (const w of wiresOut) {
    if (w.net && String(w.net) !== n.net) continue;
    const pts = wireEndpoints(w.line);
    if (pts.length < 2) continue;
    for (const pt of pts) {
      for (const cand of pinCandidates) {
        if (cand.points.some(p => endpointNear(pt, p))) hitRefs.add(cand.ref);
      }
    }
  }
  const direct = hitRefs.size >= 2;
  if (!direct) issues.internalBlockNetLabel.push(`${n.net} 同框“${title}”未引脚到引脚直连：${refs.join(',')}`);
}

// 原理图 ERC/DRC 汇总；接口不可用或报错时只落原因，不把它误判为通过。
let erc = { available: false, error: null, total: 0, types: {}, byRule: {}, details: [] };
try {
  const drc = await eda.sch_Drc.check(true, false, true);
  erc.available = true;
  erc.details = Array.isArray(drc) ? drc : [];
  erc.total = erc.details.length;
  for (const d of erc.details) {
    const rule = d.rule || d.ruleName || '(未知规则)';
    const type = d.type || d.errorType || '(未知类型)';
    erc.byRule[rule] = (erc.byRule[rule] || 0) + 1;
    erc.types[type] = (erc.types[type] || 0) + 1;
  }
} catch (e) {
  erc.error = String((e && e.message) || e);
}

const manualReview = [
  '核对 datasheet：充电电流、振荡周期、LED 限流、电容耐压、分压/上拉下拉阻值与规格范围一致',
  '核对原理图符号引脚编号、引脚名与 PCB 封装焊盘一一对应',
  '核对极性器件（LED、二极管、电解电容、电池座）方向与网络未反接',
  'BOM 补齐型号、参数、封装、LCSC/厂商编号；关键料标注替代料或兼容封装',
  '关键测试点、调试接口、电源/地符号与指示符号已在原理图清楚标注',
  '图纸版本号、日期、变更记录、交付说明与本板器件/BOM/PCB 版本一致'
];

return {
  counts: {
    comps: compsOut.length, sheetComponents: sheetComps.length,
    boxes: rectsOut.length, titles: textsOut.length, expectedBlocks: expectedBlocks.length,
    labels: floating.length, flagLabels: flagLabels.length, deviceLabels: deviceLabels.length, pinLabels: pinLabels.length, wires: wiresOut.length
  },
  page: {
    showTitleBlock: pageInfo && pageInfo.showTitleBlock,
    titleBlockKeys: Object.keys(frameFields)
  },
  erc,
  manualReview,
  issues,
  geometry: { comps: compsOut, boxes: rectsOut, titles: textsOut, labels: floating, flagLabels, deviceLabels, pinLabels, wires: wiresOut }
};
