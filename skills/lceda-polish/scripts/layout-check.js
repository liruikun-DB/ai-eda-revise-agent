// PCB 布局核对：焊盘按最近器件中心归组，输出每器件 bbox 与两两重叠提示。
function g(o, m) { try { return o[m](); } catch (e) { return null; } }

const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const parts = [];
for (const c of comps) {
  const des = g(c, 'getState_Designator');
  if (!des) { continue; }
  parts.push({ des, x: g(c, 'getState_X'), y: g(c, 'getState_Y'), rotation: g(c, 'getState_Rotation'), prim: g(c, 'getState_PrimitiveId') });
}
parts.sort((a, b) => a.des.localeCompare(b.des, undefined, { numeric: true }));

const pads = await eda.pcb_PrimitivePad.getAll();
const bbox = {};
for (const p of parts) { bbox[p.des] = { minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9, nets: [] }; }
for (const pad of pads) {
  const x = g(pad, 'getState_X'), y = g(pad, 'getState_Y');
  if (x === null) { continue; }
  let best = null, bd = 1e18;
  for (const p of parts) {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  const b = bbox[best.des];
  b.minX = Math.min(b.minX, x); b.maxX = Math.max(b.maxX, x);
  b.minY = Math.min(b.minY, y); b.maxY = Math.max(b.maxY, y);
  b.nets.push(g(pad, 'getState_Net'));
}

const overlap = [];
for (let i = 0; i < parts.length; i++) {
  for (let j = i + 1; j < parts.length; j++) {
    const a = bbox[parts[i].des], b = bbox[parts[j].des];
    if (a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY) {
      overlap.push([parts[i].des, parts[j].des]);
    }
  }
}

let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
for (const k of Object.keys(bbox)) {
  const b = bbox[k];
  minX = Math.min(minX, b.minX); maxX = Math.max(maxX, b.maxX);
  minY = Math.min(minY, b.minY); maxY = Math.max(maxY, b.maxY);
}

return {
  parts: parts.map(p => ({ des: p.des, x: Math.round(p.x), y: Math.round(p.y), rotation: p.rotation, bbox: { minX: Math.round(bbox[p.des].minX), minY: Math.round(bbox[p.des].minY), maxX: Math.round(bbox[p.des].maxX), maxY: Math.round(bbox[p.des].maxY) } })),
  bounds: { minX: Math.round(minX), minY: Math.round(minY), maxX: Math.round(maxX), maxY: Math.round(maxY) },
  overlap
};
