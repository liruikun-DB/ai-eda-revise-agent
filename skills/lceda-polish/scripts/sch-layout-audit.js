// 原理图几何审计（lceda-polish 通用）。
// 在 EDA 进程内运行，回读全部图元绝对包围盒并做相交/贴边/近距/压线检查。
// 口径：坐标 y 向上为正，单位 10mil；包围盒来自 sch_Primitive.getPrimitivesBBox。
// 覆盖：标题压器件、标签压器件、标签贴器件本体(同轴近距)、标签压导线、标签压其他符号、标签贴/越边框、
//       标题进邻框、框互撞、标题互碰、器件/标签入框。

const comps = await eda.sch_PrimitiveComponent.getAll();
const compIdSet = new Set();
const flagIdSet = new Set();
const compsOut = [];
const pins = [];
for (const c of comps) {
  const id = c.getState_PrimitiveId();
  const type = c.getState_ComponentType();
  if (type === 'sheet') continue;
  compIdSet.add(id);
  if (type === 'netflag') flagIdSet.add(id);
  const des = c.getState_Designator();
  const net = c.getState_Net();
  const bb = await eda.sch_Primitive.getPrimitivesBBox([id]);
  compsOut.push({ id, ref: des, net, type, bbox: bb });
  const ps = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(id);
  for (const p of (ps || [])) pins.push({ ref: des, x: p.x, y: p.y });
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
  titleOverlapComp: [], labelOverlapComp: [], labelNearComp: [], labelOverlapWire: [],
  labelOverlapFlag: [], labelOverlapLabel: [], labelBorderTight: [], labelOutsideBox: [],
  compOutsideBox: [], titleInOtherBox: [], boxOverlapBox: [], titleOverlapTitle: [],
  ownLabelOverlapComp: [], ownLabelBorderTight: [], ownLabelOutsideBox: []
};
const MARGIN = 6;    // 标签到模块框边的贴边阈值（10mil 单位）
const NEAR = 2;      // 标签到器件本体同轴贴边阈值（≤2 单位约 20mil）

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

return {
  counts: { comps: compsOut.length, boxes: rectsOut.length, titles: textsOut.length, labels: floating.length, flagLabels: flagLabels.length, deviceLabels: deviceLabels.length, pinLabels: pinLabels.length, wires: wiresOut.length },
  issues,
  geometry: { comps: compsOut, boxes: rectsOut, titles: textsOut, labels: floating, flagLabels, deviceLabels, pinLabels, wires: wiresOut }
};
