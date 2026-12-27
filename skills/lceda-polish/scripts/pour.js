// PCB 步骤4：GND 网络在顶层/底层铺铜（板框内缩 30mil），重建填充并保存。
function g(o, m) { try { return o[m](); } catch (e) { return null; } }

const RECT = { x0: 100, y0: -1230, x1: 2030, y1: -370 };
const IN = 30;
const px0 = RECT.x0 + IN, py0 = RECT.y0 + IN;
const px1 = RECT.x1 - IN, py1 = RECT.y1 - IN;
const w = px1 - px0, h = py1 - py0;

const out = { pours: [] };
for (const layer of [1, 2]) {
  const poly = eda.pcb_MathPolygon.createPolygon(['R', px0, py0, w, h, 0, 0]);
  const p = await eda.pcb_PrimitivePour.create('GND', layer, poly, 'solid', false, 'GND pour', 5, 10, false);
  const id = g(p, 'getState_PrimitiveId');
  let filled = false, pouredId = null, fillErr = null;
  try {
    await new Promise(r => setTimeout(r, 600));
    const border = await eda.pcb_PrimitivePour.get(id);
    const poured = border && border.rebuildCopperRegion ? await border.rebuildCopperRegion() : null;
    filled = !!poured;
    pouredId = poured && g(poured, 'getState_PrimitiveId');
  } catch (e) { fillErr = String(e && e.message || e); }
  out.pours.push({ layer, id, filled, pouredId, fillErr });
}
await eda.pcb_Document.save();
out.saved = true;
return out;
