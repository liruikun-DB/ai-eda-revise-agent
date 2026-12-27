// 调试：读指定器件的引脚几何（坐标/方向/名）与当前网络归属。
const proj = await waitProjectLoaded(30000);
const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo();
await activateDoc(pages[0].uuid);
const targets = (CLI_ARGS.refs || ['R1', 'U1', 'R5', 'U2']);
const comps = await eda.sch_PrimitiveComponent.getAll();
const out = {};
for (const c of comps) {
  const des = safe(() => c.getState_Designator());
  if (!targets.includes(des)) { continue; }
  const id = c.getState_PrimitiveId();
  const pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(id);
  out[des] = {
    x: safe(() => c.getState_X()), y: safe(() => c.getState_Y()), rotation: safe(() => c.getState_Rotation()),
    pins: (pins || []).map(p => ({ number: p.pinNumber, name: p.pinName, x: p.x, y: p.y, rotation: p.rotation }))
  };
}
const nl = JSON.parse(await eda.sch_Netlist.getNetlist('JLCEDA'));
const netByRef = {};
for (const uid of Object.keys(nl.components || {})) {
  const c = nl.components[uid];
  const des = (c.props || {})['Designator'];
  if (!targets.includes(des)) { continue; }
  netByRef[des] = {};
  for (const pn of Object.keys(c.pinInfoMap || {})) {
    const pi = c.pinInfoMap[pn];
    netByRef[des][pi.number] = pi.net || null;
  }
}
return { out, netByRef };
