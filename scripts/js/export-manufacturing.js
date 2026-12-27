// 导出制造资料 + DFM 探测：对指定工程导出 Gerber/BOM/坐标/356A/PDF，并采集 DFM 可用性。
// 只读工程，写出文件落到参数 outDir；不改动原理图/PCB 设计。
const args = CLI_ARGS || {};
const outDir = args.outDir;
const prefix = args.prefix || 'board';
if (!outDir) { throw new Error('缺少 outDir'); }

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board');
if (!board || !board.pcb || !board.pcb.uuid) { throw new Error('工程树里找不到 PCB 文档'); }

await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const dfm = await runDfm();
const manufacturing = await exportManufactureFiles(outDir, prefix);

return {
  exportedAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName },
  dfm: dfm,
  manufacturing: manufacturing
};
