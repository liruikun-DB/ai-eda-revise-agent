// v4 原理图离屏栅格化：用 renderRegion 对真实工程图页出透明底 PNG（供逐器件/逐导线遮罩显现）。
const args = CLI_ARGS || {};
const outDir = args.outDir || 'D:/LCEDA/ai-eda-revise-agent/video/public/images/v4';
const region = args.region || { minX: 20, minY: 200, maxX: 1090, maxY: 680 };
const width = args.width || 2400;

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board || !board.schematic) { throw new Error('工程树里找不到原理图'); }
const pages = (board.schematic.page || []);
const page = pages[0];
const activeUuid = await activateDoc(page.uuid, 20000);
await sleep(600);

const attempts = [];
const candidates = [];
try { candidates.push({ schematicName: 'Schematic1', pageName: page.name || 'P1' }); } catch (e) {}
for (const p of pages) {
  candidates.push({ schematicName: 'Schematic1', pageName: p.name });
}
candidates.push({ schematicName: 'Schematic', pageName: page.name || 'P1' });
candidates.push({ schematicName: '', pageName: page.name || 'P1' });

let savedName = null;
let okInfo = null;
for (const c of candidates) {
  try {
    const res = await eda.sch_Document.renderRegion({
      projectId: proj.uuid,
      schematicName: c.schematicName,
      pageName: c.pageName,
      region: region,
      width: width,
      format: 'png'
    });
    const file = (res && typeof res === 'object' && 'ok' in res) ? res.value : res;
    attempts.push({
      c, resOk: res && res.ok, resErr: res && res.error ? String(res.error) : null,
      valueType: typeof file,
      ctor: file && file.constructor ? file.constructor.name : null,
      valueKeys: file && typeof file === 'object' ? Object.keys(file).slice(0, 12) : null,
      strHead: typeof file === 'string' ? file.slice(0, 80) : null
    });
    if (file) {
      try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); } catch (e) {}
      const name = args.fileName || 'v4-schematic.png';
      const saved = await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', file, name);
      attempts[attempts.length - 1].saved = saved;
      if (saved) { savedName = name; okInfo = c; break; }
    }
  } catch (e) {
    attempts.push({ c, error: String((e && e.message) || e) });
  }
}
// 也尝试导出 SVG（如果 PNG 不成）
return {
  project: proj.uuid,
  pages: pages.map(p => ({ name: p.name, uuid: p.uuid })),
  activeUuid,
  region, width,
  savedName, okInfo, attempts
};