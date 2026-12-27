// 自包含 DRC：等待工程就绪 → 激活 PCB → checkDetailed，结构化回读。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.pcb);
if (!board || !board.pcb || !board.pcb.uuid) { throw new Error('找不到 PCB 文档'); }
await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const res = await eda.pcb_Drc.checkDetailed({ includeGroups: true });
const violations = (res && res.violations) || [];
return {
  available: true,
  state: res.state || null,
  totalCount: res.totalCount === undefined ? null : res.totalCount,
  failedItems: res.failedItems === undefined ? null : res.failedItems,
  violationCount: violations.length,
  groups: (res.groups || []).map(g => ({ name: g.name, count: g.count })),
  violations: violations.slice(0, 60).map(v => ({
    ruleName: v.ruleName || '', errorType: v.errorType || '', explanation: v.explanation || '',
    obj1: v.obj1 || '', obj1Type: v.obj1Type || '', obj2: v.obj2 || '', obj2Type: v.obj2Type || '',
    position: v.position || null
  }))
};
