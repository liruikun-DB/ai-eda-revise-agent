// 读取工程：从 .eprj3 抽取器件、引脚、网络、BOM，并与画布图元（primitiveId）建立对应。
// 权威连接关系取自编辑器网表（JLCEDA 格式），画布只用来补 primitiveId / 页面归属。
const proj = await waitProjectLoaded(30000);
const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo();
if (!pages || !pages.length) { throw new Error('工程内没有原理图图页'); }

// 画布侧：designator -> {primitiveId, pageUuid, pageName, schematicName, x, y, rotation}
const canvas = {};
const pageList = [];
for (const page of pages) {
  await activateDoc(page.uuid);
  const comps = await eda.sch_PrimitiveComponent.getAll();
  const parts = (comps || []).filter(c => safe(() => c.getState_ComponentType()) === 'part');
  pageList.push({ pageUuid: page.uuid, pageName: page.name, schematicUuid: page.parentSchematicUuid, partCount: parts.length });
  for (const c of parts) {
    const des = safe(() => c.getState_Designator());
    if (!des) { continue; }
    canvas[des] = {
      primitiveId: safe(() => c.getState_PrimitiveId()),
      pageUuid: page.uuid,
      pageName: page.name,
      schematicUuid: page.parentSchematicUuid,
      x: safe(() => c.getState_X()),
      y: safe(() => c.getState_Y()),
      rotation: safe(() => c.getState_Rotation())
    };
  }
}

// 网表侧：权威连接关系
await activateDoc(pages[0].uuid);
const netlistRaw = await eda.sch_Netlist.getNetlist('JLCEDA');
const nl = JSON.parse(netlistRaw);

const schematicNameByUuid = {};
for (const b of (proj.data || [])) {
  if (b.itemType === 'Board' && b.schematic) { schematicNameByUuid[b.schematic.uuid] = b.schematic.name; }
}

const components = [];
const netMap = {};   // net -> [{ref, pin, pinName}]

for (const uid of Object.keys(nl.components || {})) {
  const c = nl.components[uid];
  const p = c.props || {};
  const des = p['Designator'];
  if (!des) { continue; }
  const cv = canvas[des] || {};
  const pins = [];
  const pinInfo = c.pinInfoMap || {};
  for (const pn of Object.keys(pinInfo)) {
    const pi = pinInfo[pn];
    pins.push({ number: pi.number, name: pi.name, net: pi.net || null });
    if (pi.net) {
      (netMap[pi.net] = netMap[pi.net] || []).push({ ref: des, pin: pi.number, pinName: pi.name });
    }
  }
  pins.sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true }));

  components.push({
    uid: uid,
    designator: des,
    deviceName: p['DeviceName'] || p['Name'] || '',
    lcsc: p['Supplier Part'] || '',
    manufacturer: p['Manufacturer'] || '',
    manufacturerPart: p['Manufacturer Part'] || '',
    supplierFootprint: p['Supplier Footprint'] || '',
    footprintName: p['FootprintName'] || '',
    footprintUuid: p['Footprint'] || '',
    symbolUuid: p['Symbol'] || '',
    deviceUuid: p['Device'] || '',
    partClass: p['JLCPCB Part Class'] || '',
    addIntoBom: p['Add into BOM'] === 'yes',
    addIntoPcb: p['Convert to PCB'] === 'yes',
    primitiveId: cv.primitiveId || null,
    pageUuid: cv.pageUuid || null,
    pageName: cv.pageName || null,
    schematicName: cv.schematicUuid ? (schematicNameByUuid[cv.schematicUuid] || null) : null,
    x: cv.x === undefined ? null : cv.x,
    y: cv.y === undefined ? null : cv.y,
    rotation: cv.rotation === undefined ? null : cv.rotation,
    pins: pins
  });
}

components.sort((a, b) => a.designator.localeCompare(b.designator, undefined, { numeric: true }));

const nets = Object.keys(netMap).sort().map(name => ({
  name: name,
  pinCount: netMap[name].length,
  pins: netMap[name].map(x => x.ref + '.' + x.pin).sort()
}));

// BOM：按 C 号归并（无 C 号时按厂商型号归并），数量按位号数
const bomMap = {};
for (const c of components) {
  if (!c.addIntoBom) { continue; }
  const key = c.lcsc || (c.manufacturerPart || c.deviceName) || c.designator;
  if (!bomMap[key]) {
    bomMap[key] = {
      lcsc: c.lcsc, manufacturerPart: c.manufacturerPart, manufacturer: c.manufacturer,
      deviceName: c.deviceName, supplierFootprint: c.supplierFootprint, partClass: c.partClass,
      designators: [], qty: 0
    };
  }
  bomMap[key].designators.push(c.designator);
  bomMap[key].qty += 1;
}
const bom = Object.keys(bomMap).sort().map(k => bomMap[k]);

return {
  readAt: new Date().toISOString(),
  project: { uuid: proj.uuid, friendlyName: proj.friendlyName, description: proj.description || '' },
  pages: pageList,
  componentCount: components.length,
  netCount: nets.length,
  components: components,
  nets: nets,
  bom: bom,
  netlistVersion: nl.version || null
};
