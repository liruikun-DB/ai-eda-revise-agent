// 只读：按坐标匹配 DRC 报 No Connection 的焊盘，读位号/脚号/网络/坐标。
const NEAR = [ { id:'60c824c6121c749be15', x:190, y:186.37 }, { id:'1b8cc9fce7567e0ee13', x:265.5, y:205 }, { id:'1b8cc9fce7567e0ee11', x:265.5, y:305 } ];

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const matched = [];
const allPads = [];
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  let pins = [];
  try { pins = await c.getAllPins(); } catch (e) { pins = []; }
  if (!Array.isArray(pins)) { continue; }
  for (const p of pins) {
    const rec = {
      des, pad: safe(() => p.getState_PadNumber()), net: safe(() => p.getState_Net(), '?'),
      x: safe(() => Math.round(p.getState_X()*10)/10), y: safe(() => Math.round(p.getState_Y()*10)/10),
      id: safe(() => p.getState_PrimitiveId())
    };
    allPads.push(rec);
    for (const n of NEAR) {
      if (rec.id === n.id || (Math.abs(rec.x - n.x) < 10 && Math.abs(rec.y - n.y) < 10)) matched.push({ ...rec, target: n.id });
    }
  }
}
return { totalPads: allPads.length, matched };
