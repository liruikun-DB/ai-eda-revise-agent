// 业务库：工程读取、库器件查询、引脚映射比较。被所有业务脚本共享。

// 读工程 → 设计模型（器件 / 引脚 / 网络 / BOM / 画布定位）
async function readDesign() {
  const proj = await waitProjectLoaded(30000);
  const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo();
  if (!pages || !pages.length) { throw new Error('工程内没有原理图图页'); }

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
        pageUuid: page.uuid, pageName: page.name, schematicUuid: page.parentSchematicUuid,
        x: safe(() => c.getState_X()), y: safe(() => c.getState_Y()), rotation: safe(() => c.getState_Rotation())
      };
    }
  }

  await activateDoc(pages[0].uuid);
  const netlistRaw = await eda.sch_Netlist.getNetlist('JLCEDA');
  const nl = JSON.parse(netlistRaw);

  const schematicNameByUuid = {};
  const info = await getProjectInfo(proj.uuid);
  const tree = (info && info.data) ? info.data : (proj.data || []);
  for (const b of tree) {
    if (b.itemType === 'Board' && b.schematic && b.schematic.uuid) {
      schematicNameByUuid[b.schematic.uuid] = b.schematic.name;
    }
  }

  const components = [];
  const netMap = {};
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
      if (pi.net) { (netMap[pi.net] = netMap[pi.net] || []).push(des + '.' + pi.number); }
    }
    pins.sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true }));
    components.push({
      uid: uid, designator: des,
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
      pageUuid: cv.pageUuid || null, pageName: cv.pageName || null,
      schematicName: cv.schematicUuid ? (schematicNameByUuid[cv.schematicUuid] || null) : null,
      x: cv.x === undefined ? null : cv.x, y: cv.y === undefined ? null : cv.y,
      rotation: cv.rotation === undefined ? null : cv.rotation,
      pins: pins
    });
  }
  components.sort((a, b) => a.designator.localeCompare(b.designator, undefined, { numeric: true }));

  const nets = Object.keys(netMap).sort().map(name => ({
    name: name, pinCount: netMap[name].length, pins: netMap[name].sort()
  }));

  const bomMap = {};
  for (const c of components) {
    if (!c.addIntoBom) { continue; }
    const key = c.lcsc || c.manufacturerPart || c.deviceName || c.designator;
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
}

// 从库属性里挑出「换料决策要看」的电气/工艺参数，去掉符号/封装/3D 等内部字段
const PARAM_KEYS = [
  'Voltage - Supply', 'Output Voltage', 'Output Current', 'Output Type', 'Number of Outputs',
  'Power Supply Rejection Ratio (PSRR)', 'Voltage Dropout', 'standby current', 'Noise',
  'Operating Temperature', 'Features', 'Output Configuration', 'LCSC Part Name'
];
function pickParams(op) {
  const p = {};
  if (!op) { return p; }
  for (const k of PARAM_KEYS) {
    if (op[k] !== undefined && op[k] !== '') { p[k] = op[k]; }
  }
  return p;
}

// 按 C 号取库器件 + 引脚（名称、序号、所在边），用于映射比较与替换候选
async function loadLibraryPart(lcsc) {
  const dev = await eda.lib_Device.getByLcscIds(lcsc);
  if (!dev) { return null; }
  const op = dev.otherProperty || {};
  const rec = {
    lcsc: lcsc,
    name: dev.name,
    deviceUuid: dev.uuid,
    libraryUuid: dev.libraryUuid,
    symbolUuid: dev.symbol ? dev.symbol.uuid : null,
    symbolLibraryUuid: dev.symbol ? dev.symbol.libraryUuid : null,
    footprintUuid: dev.footprint ? dev.footprint.uuid : null,
    footprintName: dev.footprint ? dev.footprint.name : null,
    manufacturer: op['Manufacturer'] || '',
    manufacturerPart: op['Manufacturer Part'] || '',
    supplierFootprint: op['Supplier Footprint'] || '',
    partClass: op['JLCPCB Part Class'] || '',
    datasheet: op['Datasheet'] || '',
    description: op['Description'] || op['LCSC Part Name'] || '',
    params: pickParams(op),
    pins: []
  };
  if (rec.symbolUuid) {
    const geo = await eda.lib_Symbol.getGeometry(rec.symbolUuid, rec.symbolLibraryUuid);
    if (geo && geo.pins) {
      rec.pins = geo.pins.map(p => ({ number: String(p.pinNumber), name: p.pinName || '', side: p.side || '', x: p.x, y: p.y }));
    }
  }
  return rec;
}

// 引脚名归一化：去掉常见极性/描述差异，只用于「是否同义」的初判
function normPin(name) {
  if (!name) { return ''; }
  return String(name).toUpperCase().replace(/[\s_\-()/]/g, '')
    .replace(/^ADJ$/, 'ADJGND').replace(/^ADJVSS$/, 'ADJGND')
    .replace(/^VOUT$/, 'VOUT').replace(/^VOUT\d*$/, 'VOUT')
    .replace(/^VIN$/, 'VIN').replace(/^VIN\d*$/, 'VIN');
}

// 两个设计快照的差异：器件增删改、网络连线变化、BOM 变化
function diffDesign(before, after) {
  const b = {};
  for (const c of before.components) { b[c.designator] = c; }
  const a = {};
  for (const c of after.components) { a[c.designator] = c; }

  const added = [], removed = [], changed = [];
  for (const d of Object.keys(a)) {
    if (!b[d]) { added.push({ designator: d, lcsc: a[d].lcsc, deviceName: a[d].deviceName }); }
  }
  for (const d of Object.keys(b)) {
    if (!a[d]) { removed.push({ designator: d, lcsc: b[d].lcsc, deviceName: b[d].deviceName }); }
  }
  const cmpFields = ['lcsc', 'deviceName', 'manufacturerPart', 'manufacturer', 'supplierFootprint', 'footprintName', 'partClass', 'symbolUuid', 'footprintUuid'];
  for (const d of Object.keys(a)) {
    if (!b[d]) { continue; }
    const fields = {};
    for (const k of cmpFields) {
      if (String(b[d][k] === undefined ? '' : b[d][k]) !== String(a[d][k] === undefined ? '' : a[d][k])) {
        fields[k] = { before: b[d][k], after: a[d][k] };
      }
    }
    // 引脚->网络 映射变化（同一位号也要比，防止替换后连线被挪位）
    const pm = {};
    const bp = (b[d].pins || []).map(p => p.number + ':' + p.name + ':' + (p.net || ''));
    const ap = (a[d].pins || []).map(p => p.number + ':' + p.name + ':' + (p.net || ''));
    const bSet = new Set(bp), aSet = new Set(ap);
    const pinDiff = [];
    for (const x of ap) { if (!bSet.has(x)) { pinDiff.push('+' + x); } }
    for (const x of bp) { if (!aSet.has(x)) { pinDiff.push('-' + x); } }
    if (pinDiff.length) { pm.pins = pinDiff; }
    if (Object.keys(fields).length || Object.keys(pm).length) {
      changed.push({ designator: d, fields: fields, pinChanges: pm.pins || [] });
    }
  }

  const bn = {}, an = {};
  for (const n of before.nets) { bn[n.name] = n.pins.slice().sort().join(','); }
  for (const n of after.nets) { an[n.name] = n.pins.slice().sort().join(','); }
  const netChanges = [];
  for (const n of Object.keys(an)) {
    if (bn[n] === undefined) { netChanges.push({ net: n, status: 'added', after: an[n] }); }
    else if (bn[n] !== an[n]) { netChanges.push({ net: n, status: 'pins-changed', before: bn[n], after: an[n] }); }
  }
  for (const n of Object.keys(bn)) {
    if (an[n] === undefined) { netChanges.push({ net: n, status: 'removed', before: bn[n] }); }
  }

  const bomKey = (line) => (line.lcsc || line.manufacturerPart) + '|' + line.supplierFootprint;
  const bb = {}, ab = {};
  for (const l of before.bom) { bb[bomKey(l)] = l; }
  for (const l of after.bom) { ab[bomKey(l)] = l; }
  const bomChanges = [];
  for (const k of Object.keys(ab)) {
    if (!bb[k]) { bomChanges.push({ status: 'added', lcsc: ab[k].lcsc, qty: ab[k].qty, designators: ab[k].designators }); }
    else if (bb[k].qty !== ab[k].qty) { bomChanges.push({ status: 'qty-changed', lcsc: ab[k].lcsc, before: bb[k].qty, after: ab[k].qty }); }
  }
  for (const k of Object.keys(bb)) {
    if (!ab[k]) { bomChanges.push({ status: 'removed', lcsc: bb[k].lcsc, qty: bb[k].qty, designators: bb[k].designators }); }
  }

  return {
    components: { countBefore: before.componentCount, countAfter: after.componentCount, added: added, removed: removed, changed: changed },
    nets: { countBefore: before.netCount, countAfter: after.netCount, changes: netChanges, unchangedCount: before.netCount - netChanges.filter(n => n.status !== 'added').length },
    bom: { countBefore: before.bom.length, countAfter: after.bom.length, changes: bomChanges }
  };
}

// verdict: compatible（脚数一致且每脚同名同号） / review（可替换但有需确认项） / incompatible（脚数或编号无法对应）
function comparePins(oldPins, newPins) {
  const oldMap = {};
  for (const p of oldPins) { oldMap[String(p.number)] = p; }
  const newMap = {};
  for (const p of newPins) { newMap[String(p.number)] = p; }

  const mapping = [];
  const issues = [];
  let sameName = 0;
  for (const num of Object.keys(oldMap).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
    const o = oldMap[num];
    const n = newMap[num];
    if (!n) {
      mapping.push({ pin: num, from: o.name, net: o.net, to: null, toName: null, status: 'missing-on-new' });
      issues.push({ severity: 'error', pin: num, code: 'PIN_MISSING', message: '新器件没有 ' + num + ' 脚（原功能：' + o.name + '，网络：' + (o.net || '未连接') + '）' });
      continue;
    }
    const same = normPin(o.name) === normPin(n.name) && normPin(o.name) !== '';
    if (same) { sameName += 1; }
    mapping.push({
      pin: num, from: o.name, net: o.net,
      to: num, toName: n.name,
      status: same ? (String(o.name) === String(n.name) ? 'same' : 'same-normalized') : 'name-differs'
    });
    if (same && String(o.name) !== String(n.name)) {
      issues.push({
        severity: 'info', pin: num, code: 'PIN_NAME_TEXT_DIFFERS',
        message: '同号脚名称写法不同：' + o.name + ' → ' + n.name + '（归一化后同义，按同功能处理）'
      });
    }
    if (!same) {
      issues.push({
        severity: 'review', pin: num, code: 'PIN_NAME_DIFFERS',
        message: '同号脚功能名不同：' + (o.name || '(空)') + ' → ' + (n.name || '(空)') + '，网络 ' + (o.net || '未连接') + ' 会被接到新的 ' + num + ' 脚，需人工确认定义是否一致'
      });
    }
  }
  for (const num of Object.keys(newMap)) {
    if (!oldMap[num]) {
      mapping.push({ pin: num, from: null, net: null, to: num, toName: newMap[num].name, status: 'extra-on-new' });
      issues.push({ severity: 'review', pin: num, code: 'PIN_EXTRA', message: '新器件多出 ' + num + ' 脚（' + (newMap[num].name || '无名') + '），原设计未使用' });
    }
  }

  let verdict = 'compatible';
  if (issues.some(i => i.severity === 'error')) { verdict = 'incompatible'; }
  else if (oldPins.length > 0 && sameName === 0) { verdict = 'incompatible'; }
  else if (issues.some(i => i.severity === 'review')) { verdict = 'review'; }

  return {
    verdict: verdict,
    pinCount: { old: oldPins.length, new: newPins.length },
    sameNameCount: sameName,
    mapping: mapping,
    issues: issues
  };
}
