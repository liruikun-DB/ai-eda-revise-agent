// 只读：铺铜轮廓/地孔/按网线宽分布，供复刻铺铜与电源加宽基准。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const poursRaw = await eda.pcb_PrimitivePour.getAll();
const pours = (poursRaw || []).map(p => ({
  net: safe(() => p.getState_Net()),
  layer: safe(() => p.getState_Layer()),
  fill: safe(() => p.getState_PourFillMethod()),
  priority: safe(() => p.getState_PourPriority()),
  lineWidth: safe(() => p.getState_LineWidth()),
  silos: safe(() => p.getState_PreserveSilos()),
  poly: safe(() => p.getState_ComplexPolygon().getSource())
}));

const viasRaw = await eda.pcb_PrimitiveVia.getAll();
const vias = (viasRaw || []).map(v => ({
  net: safe(() => v.getState_Net()),
  x: safe(() => Math.round(v.getState_X() * 10) / 10),
  y: safe(() => Math.round(v.getState_Y() * 10) / 10),
  hole: safe(() => v.getState_HoleDiameter()),
  dia: safe(() => v.getState_Diameter()),
  type: safe(() => v.getState_ViaType())
}));

const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const byNet = {};
for (const l of (linesRaw || [])) {
  const net = safe(() => l.getState_Net(), '?');
  const w = safe(() => Math.round(l.getState_LineWidth() * 100) / 100);
  if (!byNet[net]) { byNet[net] = { count: 0, widths: {} }; }
  byNet[net].count++;
  byNet[net].widths[w] = (byNet[net].widths[w] || 0) + 1;
}

return { board: board.name, pours, vias, lineByNet: byNet };
