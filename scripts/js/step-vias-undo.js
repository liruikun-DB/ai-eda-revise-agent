// 回退：删除本次照搬历史位置新建的缝合孔，保留原有 9 孔。
const NEW_VIAS = [
  ['GND',380,230],['GND',630,365],['GND',530,60],['GND',1060,320],['GND',-100,535],
  ['GND',-120,190],['GND',125,330],['GND',380,185],['GND',380,270],['GND',-330,345],
  ['GND',-340,35],['GND',-55,60],['GND',1175,55],['GND',1175,175],['GND',1175,345],
  ['GND',1175,510],['GND',1170,670],['GND',545,710],['GND',-291.8,476.6],['GND',-250,640],
  ['GND',180,535],['GND',70,210],['GND',280,45],['GND',750,235],['GND',630,235],['GND',815,515],
  ['VIN',235,107.5],['TIMER',795,700],['TIMER',755,315]
];
const KEEP = [
  [419.7,725.2],[-104.7,691.5],[79,492.8],[681.7,423.3],[635.8,488.2],
  [764.9,431],[274.3,130.3],[457.7,305],[-149.4,615.6]
];
const near = (x1,y1,x2,y2,t=2) => Math.abs(x1-x2)<t && Math.abs(y1-y2)<t;

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const vias = await eda.pcb_PrimitiveVia.getAll();
const toDelete = [];
const kept = [];
for (const v of (vias || [])) {
  const net = safe(()=>v.getState_Net()); const x = safe(()=>v.getState_X()); const y = safe(()=>v.getState_Y());
  if (KEEP.some(k => near(x,y,k[0],k[1]))) { kept.push({ net, x, y }); continue; }
  if (NEW_VIAS.some(n => n[0]===net && near(x,y,n[1],n[2]))) toDelete.push(safe(()=>v.getState_PrimitiveId()));
}
let delRes = null;
if (toDelete.length) delRes = await eda.pcb_PrimitiveVia.delete(toDelete);

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await sleep(1000);
const saved = await eda.pcb_Document.save();
await sleep(600);
const after = await eda.pcb_PrimitiveVia.getAll();
return { deleteCount: toDelete.length, delRes, keptCount: kept.length, saved, viaAfter: (after||[]).length, kept };
