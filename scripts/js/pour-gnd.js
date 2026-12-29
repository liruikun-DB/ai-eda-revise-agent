// 在 PCB 指定板框内缩后建双层 GND 实心铺铜（可选先删 GND 信号线），重建铜区填充并保存，回读填充数量。
// args: { outline:{x,y,w,h}, inset:30, net:'GND', layers:[1,2], removeGndLines:false }
const args = CLI_ARGS || {};
const ov = args.outline || { x: -410, y: 770, w: 1682, h: 784 };
const inset = args.inset === undefined ? 30 : Number(args.inset);
const net = args.net || 'GND';
const layers = args.layers || [1, 2];
const removeGndLines = !!args.removeGndLines;

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

let delResult = null;
let gndBefore = 0;
if (removeGndLines) {
  const lines = await eda.pcb_PrimitiveLine.getAll();
  const gndIds = [];
  for (const l of (lines || [])) {
    if (safe(() => l.getState_Net(), '?') === net) gndIds.push(safe(() => l.getState_PrimitiveId(), null));
  }
  gndBefore = gndIds.length;
  if (gndIds.length) delResult = await eda.pcb_PrimitiveLine.delete(gndIds);
  await sleep(300);
}

const px = ov.x + inset;
const py = ov.y - inset;
const pw = ov.w - 2 * inset;
const ph = ov.h - 2 * inset;

const existing = await eda.pcb_PrimitivePour.getAll(net);
const beforeCount = (existing || []).length;
const created = [];
for (const layer of layers) {
  const poly = eda.pcb_MathPolygon.createPolygon(['R', px, py, pw, ph, 0, 0]);
  const pour = await eda.pcb_PrimitivePour.create(net, layer, poly, 'solid', false, 'GND-POUR-' + layer, 1, 10, false);
  if (pour) {
    created.push({
      id: safe(() => pour.getState_PrimitiveId()),
      layer: safe(() => pour.getState_Layer()),
      net: safe(() => pour.getState_Net()),
      fill: safe(() => pour.getState_PourFillMethod())
    });
  }
}

let rebuildErr = null;
let rebuiltCount = null;
try {
  const rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  rebuiltCount = (rebuilt || []).length;
} catch (e) { rebuildErr = String((e && e.message) || e); }
await sleep(1500);

const poursAfter = (await eda.pcb_PrimitivePour.getAll(net) || []).map(p => ({
  id: safe(() => p.getState_PrimitiveId()),
  layer: safe(() => p.getState_Layer()),
  net: safe(() => p.getState_Net()),
  fillMethod: safe(() => p.getState_PourFillMethod()),
  poly: safe(() => p.getState_ComplexPolygon().getSource())
}));
const poured = await eda.pcb_PrimitivePoured.getAll();
const fills = (poured || []).map(p => {
  const arr = safe(() => p.getState_PourFills()) || [];
  return { layer: safe(() => p.getState_Layer()), total: arr.length, solid: arr.filter(f => f && f.fill).length };
});

const saved = await eda.pcb_Document.save();
await sleep(600);
const linesAfter = await eda.pcb_PrimitiveLine.getAll();
const gndLeft = (linesAfter || []).filter(l => safe(() => l.getState_Net(), '?') === net).length;
const viasAfter = await eda.pcb_PrimitiveVia.getAll();

return {
  region: { x: px, y: py, w: pw, h: ph },
  gndBefore, delResult,
  existingPour: beforeCount,
  created,
  rebuildErr, rebuiltCount,
  poursAfter,
  pouredCount: (poured || []).length,
  fills,
  saved: !!saved,
  gndLinesLeft: gndLeft,
  lineCount: (linesAfter || []).length,
  viaCount: (viasAfter || []).length
};