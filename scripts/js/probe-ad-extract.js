function plainErr(e) {
  if (e == null) return String(e);
  const o = { rawKeys: Object.keys(e || {}), name: e.name };
  for (const k of ['code', 'message', 'msg', 'error', 'details', 'data', 'reason', 'hint']) {
    if (e[k] != null) o[k] = safeClone(e[k]);
  }
  if (e.stack) o.stack = e.stack;
  return o;
}
function safeClone(v) {
  try { return JSON.parse(JSON.stringify(v)); } catch (e) { return { stringifyErr: String(e), raw: String(v) }; }
}

const out = {};
out.fm = typeof eda.sys_FileManager;
out.imp = eda.sys_FileManager ? typeof eda.sys_FileManager.importProjectByProjectFile : 'no-fm';
out.extract = eda.sys_FileManager ? typeof eda.sys_FileManager.extractProjectInfo : 'no-fm';

const dir = 'D:/LCEDA/ad-samples/lm2596/';
const files = ['PCB_Project1.PrjPCB', 'LM2596.PcbDoc', 'LM2596.SchDoc'];
for (const n of files) {
  try {
    const f = await eda.sys_FileSystem.readFileFromFileSystem(dir + n);
    if (!f) { out[n] = { file: false }; continue; }
    const info = await eda.sys_FileManager.extractProjectInfo(f);
    out[n] = { file: true, info: safeClone(info) };
  } catch (e) { out[n] = { err: plainErr(e) }; }
}
return out;
