// 在已打开的工程里创建一块板（自动生成原理图 + PCB 并关联），返回板/原理图/图页/PCB 标识。
// 前置：会话必须已通过 open --path 打开工程（否则没有「当前工程」）。
const proj0 = await waitProjectLoaded(30000);

const boardName = await eda.dmt_Board.createBoard();
if (!boardName) { throw new Error('createBoard 返回空'); }

let board = null;
let proj = proj0;
const deadline = Date.now() + 30000;
while (Date.now() < deadline && !board) {
  try { proj = await eda.dmt_Project.getCurrentProjectInfo() || proj; } catch (e) { }
  if (proj && proj.data) {
    board = (proj.data || []).find(d => d.itemType === 'Board' && d.name === boardName) || null;
  }
  if (!board) { await sleep(500); }
}
if (!board) { throw new Error('工程树中找不到新建的板：' + boardName); }

// 清理游离空板：新建工程可能自带一块无原理图关联的板；只保留有关联 schematic 的板。
// 探针实测：游离板 0 器件/0 走线/0 板框，删除不影响设计。
let boardsAll = await eda.dmt_Board.getAllBoardsInfo();
const orphans = (boardsAll || []).filter(b => b && !b.schematic);
for (const o of orphans) {
  try { await eda.dmt_Board.deleteBoard(o.name); } catch (e) {}
}
if (orphans.length) {
  await eda.dmt_Project.waitForReady(proj.uuid, 15000);
  boardsAll = await eda.dmt_Board.getAllBoardsInfo();
  const kept = (boardsAll || []).find(b => b && b.schematic);
  if (kept) { board = kept; }
}

const page = (board.schematic.page || [])[0];
return {
  projectUuid: proj.uuid,
  friendlyName: proj.friendlyName,
  boardName: board.name,
  schematicName: board.schematic.name,
  schematicUuid: board.schematic.uuid,
  pageName: page.name,
  pageUuid: page.uuid,
  pcbName: board.pcb ? board.pcb.name : null,
  pcbUuid: board.pcb ? board.pcb.uuid : null
};
