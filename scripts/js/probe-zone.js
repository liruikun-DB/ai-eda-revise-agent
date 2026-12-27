// 只读：U1/C1 区域 x[-120,520] y[60,380] 内全部焊盘/走线/孔，供 GND 短线避让规划。
const X0=-120, X1=520, Y0=60, Y1=380;
const inZ = (x,y)=> x>=X0&&x<=X1&&y>=Y0&&y<=Y1;
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const pads = [];
for (const c of (comps || [])) {
  const des = safe(()=>c.getState_Designator());
  let pins=[]; try { pins = await c.getAllPins(); } catch(e){ pins=[]; }
  if (!Array.isArray(pins)) continue;
  for (const p of pins) {
    const x=safe(()=>p.getState_X()), y=safe(()=>p.getState_Y());
    if (!inZ(x,y)) continue;
    pads.push({ des, pad:safe(()=>p.getState_PadNumber()), net:safe(()=>p.getState_Net(),'?'),
      x:Math.round(x*10)/10, y:Math.round(y*10)/10, shape:safe(()=>p.getState_Pad()) });
  }
}
const linesRaw = await eda.pcb_PrimitiveLine.getAll();
const lines=[];
for (const l of (linesRaw||[])) {
  const x1=safe(()=>l.getState_StartX()), y1=safe(()=>l.getState_StartY()), x2=safe(()=>l.getState_EndX()), y2=safe(()=>l.getState_EndY());
  if (!inZ((x1+x2)/2,(y1+y2)/2)) continue;
  lines.push({ net:safe(()=>l.getState_Net(),'?'), layer:safe(()=>l.getState_Layer()), w:safe(()=>l.getState_LineWidth()),
    x1:Math.round(x1*10)/10,y1:Math.round(y1*10)/10,x2:Math.round(x2*10)/10,y2:Math.round(y2*10)/10 });
}
const viasRaw = await eda.pcb_PrimitiveVia.getAll();
const vias=(viasRaw||[]).map(v=>({net:safe(()=>v.getState_Net()),x:Math.round(safe(()=>v.getState_X())*10)/10,y:Math.round(safe(()=>v.getState_Y())*10)/10}))
  .filter(v=>inZ(v.x,v.y));
return { pads, lines, vias };
