// PCB 返工：清空旧铜线/板框/铺铜，按紧凑分组布局重排器件，保存。
// 注意：下方 POS 坐标是样板示例，换板必须先按信号流重新规划每组位置，再做两两重叠检查。
function g(o, m) { try { return o[m](); } catch (e) { return null; } }

const POS = {
  J1:  [350, -850],
  U1:  [780, -850],
  C1:  [640, -1080],
  R1:  [780, -1150],
  C2:  [640, -640],
  R2:  [1080, -1050],
  LED1:[1200, -1050],
  R3:  [1080, -650],
  LED2:[1200, -650],
  J2:  [350, -450],
  U2:  [1500, -850],
  R5:  [1320, -1150],
  R6:  [1320, -600],
  C3:  [1680, -600],
  C4:  [1680, -1150],
  R4:  [1800, -850],
  LED3:[1920, -850],
};

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo();
const tree = (info && info.data) ? info.data : (proj.data || []);
const board = tree.find(d => d.itemType === 'Board');
if (!board) throw new Error('工程树无 Board');
await activateDoc(board.pcb.uuid);

// 1. 清空旧走线、过孔、板框、铺铜（保留器件）
const del = async (cls, label) => {
  const arr = await cls.getAll();
  const ids = (arr || []).map(p => g(p, 'getState_PrimitiveId')).filter(Boolean);
  if (ids.length) { await cls.delete(ids); }
  return ids.length;
};
const nLine = await del(eda.pcb_PrimitiveLine, 'line');
const nVia = await del(eda.pcb_PrimitiveVia, 'via');
const nOutline = await del(eda.pcb_PrimitivePolyline, 'outline');
const nPour = await del(eda.pcb_PrimitivePour, 'pour');

// 2. 按目标位置重排器件
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const moved = [];
const missing = [];
for (const c of comps) {
  const des = g(c, 'getState_Designator');
  if (!des) continue;
  const target = POS[des];
  if (!target) { missing.push(des); continue; }
  const compId = g(c, 'getState_PrimitiveId');
  await eda.pcb_PrimitiveComponent.modify(compId, { x: target[0], y: target[1], rotation: 0 });
  moved.push({ des, x: target[0], y: target[1] });
}

await eda.pcb_Document.save();
return { cleared: { lines: nLine, vias: nVia, outlines: nOutline, pours: nPour }, moved, missing };
