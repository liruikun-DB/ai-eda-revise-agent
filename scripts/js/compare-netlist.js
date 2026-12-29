// 定稿复核：原理图 ↔ PCB 逐脚网表比对。
// 复用 _lib-design.js 的 compareSchematicPcbNetlist()，临时网络按引脚集合比对，不按 $1Nxxx 字面编号比对。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb)
  || tree.find(b => b && b.itemType === 'Board');

const netlistCheck = await compareSchematicPcbNetlist(board);
return {
  checkedAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName },
  netlistCheck
};
