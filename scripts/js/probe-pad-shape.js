// 只读：悬空 GND 脚的焊盘外形/类型/层 + 所有接触图元；对照一个已连通 GND 脚。
const WANT = [
  { des:'C1', pad:'2' }, { des:'U1', pad:'1' }, { des:'U1', pad:'3' },
  { des:'U1', pad:'9' },   // 已连通 EP
  { des:'R8', pad:'1' }    // 已连通 GND
];
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const out = [];
for (const c of (comps || [])) {
  const des = safe(()=>c.getState_Designator());
  let pins=[]; try { pins = await c.getAllPins(); } catch(e){ pins=[]; }
  if (!Array.isArray(pins)) continue;
  for (const want of WANT) {
    if (want.des !== des) continue;
    const p = pins.find(p=>safe(()=>p.getState_PadNumber())===want.pad);
    if (!p) continue;
    let all=[];
    try { all = await p.getConnectedPrimitives(false); } catch(e){ all=[]; }
    const kinds = (all||[]).map(g=>({t:g.getState_PrimitiveType(), net:safe(()=>g.getState_Net(),'?'), x:safe(()=>g.getState_X()), y:safe(()=>g.getState_Y())}));
    out.push({ des, pad:want.pad, net:safe(()=>p.getState_Net()),
      x:safe(()=>p.getState_X()), y:safe(()=>p.getState_Y()),
      layer:safe(()=>p.getState_Layer()), padType:safe(()=>p.getState_PadType()),
      shape:safe(()=>p.getState_Pad()), hole:safe(()=>p.getState_Hole()),
      contactCount:(all||[]).length, contacts:kinds });
  }
}
return out;
