await waitProjectLoaded(30000);
const info = await getProjectInfo();
const tree = (info && info.data) ? info.data : (proj.data || []);
const board = tree.find(b => b.itemType === 'Board');

// 1. 原理图网表
await activateDoc(board.schematic.page[0].uuid, 20000);
await sleep(500);
const schRaw = await eda.sch_Netlist.getNetlist();
const sch = JSON.parse(schRaw);
const schMap = {};
for (const uid of Object.keys(sch.components || {})) {
  const c = sch.components[uid];
  const des = c.props && c.props.Designator;
  schMap[des] = {};
  const pm = c.pinInfoMap || {};
  for (const pad of Object.keys(pm)) {
    schMap[des][String(pm[pad].number || pad)] = pm[pad].net;
  }
}

// 2. PCB 焊盘
await activateDoc(board.pcb.uuid, 20000);
await sleep(500);
const comps = await eda.pcb_PrimitiveComponent.getAll();
const pcb = {};
for (const c of comps) {
  const des = c.getState_Designator();
  const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  pcb[des] = {};
  for (const p of (pins||[])) pcb[des][String(p.padNumber)] = p.net;
}

// 3. 比对
const schDes = Object.keys(schMap), pcbDes = Object.keys(pcb);
const missingInPcb = schDes.filter(d => !pcb[d]);
const extraInPcb = pcbDes.filter(d => !schMap[d]);
const diffs = [];

for (const des of schDes) {
  if (!pcb[des]) continue;
  for (const pad of Object.keys(schMap[des])) {
    const sNet = schMap[des][pad];
    const pNet = pcb[des][pad];
    if (pNet === undefined) { diffs.push({ des, pad, issue: 'PCB 缺焊盘', schNet: sNet }); continue; }
    if (/^\$1N/.test(sNet) && /^\$1N/.test(pNet)) continue; // 临时网络编号另核
    if (sNet !== pNet) diffs.push({ des, pad, issue: '网络不一致', schNet: sNet, pcbNet: pNet });
  }
  for (const pad of Object.keys(pcb[des])) {
    if (schMap[des][pad] === undefined) diffs.push({ des, pad, issue: 'PCB 多余焊盘', pcbNet: pcb[des][pad] });
  }
}

// 4. 临时网络连通性：按引脚集合比对（忽略编号）
const groupByNet = (map) => {
  const g = {};
  for (const des of Object.keys(map)) for (const pad of Object.keys(map[des])) {
    const n = map[des][pad];
    (g[n] = g[n] || []).push(des + '.' + pad);
  }
  return g;
};
const schGrp = groupByNet(schMap), pcbGrp = groupByNet(pcb);
const tmpMismatch = [];
for (const n of Object.keys(schGrp)) {
  if (!/^\$1N/.test(n)) continue;
  const sSet = [...schGrp[n]].sort().join('|');
  const hit = Object.values(pcbGrp).find(arr => [...arr].sort().join('|') === sSet);
  if (!hit) tmpMismatch.push({ schNet: n, pins: schGrp[n] });
}

return {
  schCompCount: schDes.length,
  pcbCompCount: pcbDes.length,
  schPadCount: Object.values(schMap).reduce((a,m)=>a+Object.keys(m).length,0),
  pcbPadCount: Object.values(pcb).reduce((a,m)=>a+Object.keys(m).length,0),
  missingInPcb, extraInPcb,
  diffCount: diffs.length, diffs,
  tmpNetCount: Object.keys(schGrp).filter(n=>/^\$1N/.test(n)).length,
  tmpMismatch
};
