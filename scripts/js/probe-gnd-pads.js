// 只读：列出所有 GND 焊盘坐标、现有 GND 孔坐标，供缝合孔规划。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const gndPads = [];
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  let pins = [];
  try { pins = await c.getAllPins(); } catch (e) { pins = []; }
  if (!Array.isArray(pins)) continue;
  for (const p of pins) {
    if (safe(() => p.getState_Net(), '?') !== 'GND') continue;
    gndPads.push({
      des, pad: safe(() => p.getState_PadNumber()),
      x: Math.round(safe(()=>p.getState_X())*10)/10,
      y: Math.round(safe(()=>p.getState_Y())*10)/10
    });
  }
}
const vias = await eda.pcb_PrimitiveVia.getAll();
const viaList = (vias || []).map(v => ({
  net: safe(()=>v.getState_Net()), x: Math.round(safe(()=>v.getState_X())*10)/10, y: Math.round(safe(()=>v.getState_Y())*10)/10
}));
return { gndPads, vias: viaList };
