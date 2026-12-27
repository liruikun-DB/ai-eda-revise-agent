// 只读：逐器件读 Designator 位号属性（rotation/reverse/mirror/x/y），供复刻丝印朝向基准。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.pcb) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const comps = await eda.pcb_PrimitiveComponent.getAll();
const out = {};
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  if (!des) { continue; }
  const compId = safe(() => c.getState_PrimitiveId());
  let d = null;
  try {
    const ids = await eda.pcb_PrimitiveAttribute.getAllPrimitiveId(compId);
    const attrs = await eda.pcb_PrimitiveAttribute.get(ids);
    const a = (attrs || []).find(x => x.getState_Key() === 'Designator');
    if (a) {
      d = {
        rotation: safe(() => Math.round(a.getState_Rotation() * 100) / 100),
        reverse: safe(() => a.getState_Reverse()),
        mirror: safe(() => a.getState_Mirror()),
        x: safe(() => a.getState_X()),
        y: safe(() => a.getState_Y())
      };
    }
  } catch (e) { d = { err: String(e) }; }
  out[des] = { compRot: safe(() => Math.round(c.getState_Rotation() * 100) / 100), desig: d };
}
return { board: board.name, desigs: out };
