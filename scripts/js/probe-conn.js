// 只读：查三个悬空 GND 焊盘的连接图元，判断是否被铜/线包住。
const TARGET = ['60c824c6121c749be15', '1b8cc9fce7567e0ee13', '1b8cc9fce7567e0ee11'];
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const out = [];
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  let pins = [];
  try { pins = await c.getAllPins(); } catch (e) { pins = []; }
  if (!Array.isArray(pins)) continue;
  for (const p of pins) {
    const id = safe(() => p.getState_PrimitiveId());
    if (!TARGET.includes(id)) continue;
    let conn = [];
    try {
      const raw = await p.getConnectedPrimitives(true);
      conn = Array.isArray(raw) ? raw.map(x => ({
        type: safe(() => x.getState_PrimitiveType()),
        net: safe(() => x.getState_Net()),
        id: safe(() => x.getState_PrimitiveId())
      })) : raw;
    } catch (e) { conn = ['ERR:' + String(e && e.message || e)]; }
    out.push({ des, pad: safe(() => p.getState_PadNumber()), net: safe(() => p.getState_Net()), x: safe(()=>p.getState_X()), y: safe(()=>p.getState_Y()), conn });
  }
}
return out;
