// 只读：dump 指定器件焊盘 + 板上走线/孔坐标网络，规划 GND 就近闭环。
const WANT = ['U1','C1'];
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const pads = {};
for (const c of (comps || [])) {
  const des = safe(()=>c.getState_Designator());
  if (!WANT.includes(des)) continue;
  let pins = [];
  try { pins = await c.getAllPins(); } catch (e) { pins = []; }
  pads[des] = [];
  if (!Array.isArray(pins)) continue;
  for (const p of pins) pads[des].push({
    pad: safe(()=>p.getState_PadNumber()), net: safe(()=>p.getState_Net(),'?'),
    x: Math.round(safe(()=>p.getState_X())*10)/10, y: Math.round(safe(()=>p.getState_Y())*10)/10,
    layer: safe(()=>p.getState_Layer())
  });
}
// 周边走线（U1/C1 区域 x 0..450, y 80..360）
const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const region = [];
for (const l of (linesRaw||[])) {
  const x1=safe(()=>l.getState_StartX()), y1=safe(()=>l.getState_StartY()), x2=safe(()=>l.getState_EndX()), y2=safe(()=>l.getState_EndY());
  if (Math.max(x1,x2)<0||Math.min(x1,x2)>450||Math.max(y1,y2)<80||Math.min(y1,y2)>360) continue;
  region.push({ net: safe(()=>l.getState_Net(),'?'), w: safe(()=>l.getState_LineWidth()), layer: safe(()=>l.getState_Layer()),
    x1:Math.round(x1*10)/10,y1:Math.round(y1*10)/10,x2:Math.round(x2*10)/10,y2:Math.round(y2*10)/10 });
}
return { pads, regionLines: region };
