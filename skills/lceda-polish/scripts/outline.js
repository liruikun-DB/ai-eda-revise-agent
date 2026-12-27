// PCB 步骤2：按器件包围盒 + 80mil 余量绘制板框（层 11 Board Outline），保存 PCB。
function g(o, m) { try { return o[m](); } catch (e) { return null; } }

const pads = await eda.pcb_PrimitivePad.getAll();
let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
for (const p of pads) {
  const x = g(p, 'getState_X'), y = g(p, 'getState_Y');
  if (x === null) { continue; }
  minX = Math.min(minX, x); maxX = Math.max(maxX, x);
  minY = Math.min(minY, y); maxY = Math.max(maxY, y);
}
const M = 80;
const x0 = Math.round(minX - M), y0 = Math.round(minY - M);
const x1 = Math.round(maxX + M), y1 = Math.round(maxY + M);

const polygon = eda.pcb_MathPolygon.createPolygon([x0, y0, 'L', x1, y0, 'L', x1, y1, 'L', x0, y1, 'L', x0, y0]);
const outline = await eda.pcb_PrimitivePolyline.create('', 11, polygon, 10, false);
await eda.pcb_Document.save();

return { outline: g(outline, 'getState_PrimitiveId'), rect: { x0, y0, x1, y1 }, widthMil: x1 - x0, heightMil: y1 - y0 };
