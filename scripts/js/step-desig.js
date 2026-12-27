// 丝印位号回正：把历史成品位号文字的 rotation / 锚点 x,y 照搬当前板（器件本体坐标已照搬历史）。
// 目标值取自历史 555Breath.eprj3 的 Designator 属性回读。
const TARGET = {
  C1:  { rot: -90, x: 146.425, y: 57.8 },
  C2:  { rot: -90, x: 678.575, y: 93 },
  C3:  { rot: 0,   x: 1018,    y: 677.5 },
  C4:  { rot: 0,   x: 902.8,   y: 506.05 },
  J1:  { rot: 0,   x: -330,    y: 55 },
  J2:  { rot: 90,  x: 1025,    y: 76.89 },
  LED1:{ rot: 0,   x: -259.6,   y: 600 },
  LED2:{ rot: 0,   x: 36.469,  y: 590 },
  LED3:{ rot: 0,   x: 307.469, y: 590 },
  R1:  { rot: 90,  x: 165.992, y: 257.469 },
  R2:  { rot: 0,   x: -367.531,y: 610 },
  R3:  { rot: 0,   x: -40,     y: 590 },
  R4:  { rot: 0,   x: 174.469, y: 590 },
  R5:  { rot: 0,   x: 597.469, y: 700.008 },
  R6:  { rot: 0,   x: 717,     y: 699 },
  R7:  { rot: 0,   x: 57.531,  y: 363.992 },
  R8:  { rot: 0,   x: 57.531,  y: 287.992 },
  U1:  { rot: 0,   x: 340,     y: 80 },
  U2:  { rot: 0,   x: 650,     y: 275 }
};

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const changed = [], skipped = [];
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  if (!des || !TARGET[des]) { continue; }
  const compId = safe(() => c.getState_PrimitiveId());
  const t = TARGET[des];
  try {
    const ids = await eda.pcb_PrimitiveAttribute.getAllPrimitiveId(compId);
    const attrs = await eda.pcb_PrimitiveAttribute.get(ids);
    const a = (attrs || []).find(x => x.getState_Key() === 'Designator');
    if (!a) { skipped.push({ des, reason: 'no-designator-attr' }); continue; }
    const before = {
      rot: safe(() => a.getState_Rotation()),
      x: safe(() => a.getState_X()), y: safe(() => a.getState_Y())
    };
    const asyncAttr = a.toAsync();
    asyncAttr.setState_Rotation(t.rot);
    asyncAttr.setState_X(t.x);
    asyncAttr.setState_Y(t.y);
    await asyncAttr.done();
    const ref = await eda.pcb_PrimitiveAttribute.get(a.getState_PrimitiveId());
    const after = {
      rot: safe(() => ref.getState_Rotation()),
      x: safe(() => ref.getState_X()), y: safe(() => ref.getState_Y())
    };
    changed.push({ des, before, after });
  } catch (e) { skipped.push({ des, reason: String((e && e.message) || e) }); }
}

const saved = await eda.pcb_Document.save();
await sleep(600);

return { changedCount: changed.length, changed, skipped, saved };
