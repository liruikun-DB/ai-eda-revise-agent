// 只读：统计全板过孔数量与网络分布。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const viasRaw = await eda.pcb_PrimitiveVia.getAll();
const vias = (viasRaw || []).map(v => ({
  net: safe(()=>v.getState_Net()), x: safe(()=>v.getState_X()), y: safe(()=>v.getState_Y())
}));
const byNet = {};
for (const v of vias) { byNet[v.net] = (byNet[v.net] || 0) + 1; }
return { total: vias.length, byNet, vias };
