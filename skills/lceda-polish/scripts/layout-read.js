// 读取 PCB 器件、焊盘坐标与现有铜线统计，供布局规划。
function g(o, m) { try { return o[m](); } catch (e) { return null; } }

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo();
const tree = (info && info.data) ? info.data : (proj.data || []);
const board = tree.find(d => d.itemType === 'Board');
if (!board) throw new Error('工程树无 Board');
await activateDoc(board.pcb.uuid);

const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const parts = [];
for (const c of comps) {
  const des = g(c, 'getState_Designator');
  if (!des) continue;
  const pads = g(c, 'getState_Pads') || [];
  parts.push({
    des,
    x: g(c, 'getState_X'),
    y: g(c, 'getState_Y'),
    rotation: g(c, 'getState_Rotation'),
    layer: g(c, 'getState_Layer'),
    pads: (pads || []).map(p => ({ num: p.padNumber, net: p.net, x: p.x, y: p.y }))
  });
}
parts.sort((a, b) => a.des.localeCompare(b.des, undefined, { numeric: true }));

const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const pours = await eda.pcb_PrimitivePour.getAll();
const outlines = await eda.pcb_PrimitivePolyline.getAll();

return {
  board: { name: board.name, pcbUuid: board.pcb.uuid, schUuid: board.schematic && board.schematic.uuid },
  parts,
  copper: { lineCount: (lines || []).length, viaCount: (vias || []).length, pourCount: (pours || []).length, outlineCount: (outlines || []).length },
  pours: (pours || []).map(p => ({ id: g(p, 'getState_PrimitiveId'), layer: g(p, 'getState_Layer'), net: g(p, 'getState_Net'), name: g(p, 'getState_PourName') }))
};
