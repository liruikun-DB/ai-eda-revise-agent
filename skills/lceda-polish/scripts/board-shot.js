// 步骤6：PCB 截图 → base64。
function g(o, m) { try { return o[m](); } catch (e) { return null; } }

const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : ((proj && proj.data) || []);
const board = tree.find(d => d && d.itemType === 'Board' && d.pcb);
if (!board || !board.pcb) throw new Error('工程树无 PCB 文档');
const pcbUuid = board.pcb.uuid;
const tab = await activateDoc(pcbUuid, 20000);
await sleep(600);
try { await eda.pcb_Document.zoomToBoardOutline(); } catch (e) { }
await sleep(900);
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tab);
if (!img) throw new Error('no image');
const buf = new Uint8Array(await img.arrayBuffer());
let bin = ''; const CH = 0x8000;
for (let i = 0; i < buf.length; i += CH) bin += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
return { size: img.size, base64: btoa(bin) };