const out = { step: 'start' };
const dir = 'D:/LCEDA/ad-import-lm2596';
const src = 'D:/LCEDA/ad-samples/lm2596/PCB_Project1.PrjPCB';

try { await eda.sys_FileSystem.createDirectoryInFileSystem(dir); } catch (e) { out.mkdirErr = String(e && e.message || e); }

let f;
try {
  f = await eda.sys_FileSystem.readFileFromFileSystem(src);
  out.fileOk = !!f;
  out.fileName = f && f.name;
  out.fileSize = f && f.size;
} catch (e) { out.readErr = String(e && e.message || e); return out; }
if (!f) { return out; }

const props = {
  importOption: 'ImportDocument',
  associateFootprint: true,
  associate3DModel: false,
  importFootprintNotesLayer: false
};
const saveTo = { operation: 'Offline Client Local Path', folderPath: dir };

try {
  const res = await eda.sys_FileManager.importProjectByProjectFile(f, 'Altium Designer', props, saveTo, undefined);
  out.res = res;
} catch (e) {
  out.importErr = String(e && e.message || e);
  out.errName = e && e.name;
  out.errStack = e && e.stack;
}
return out;
