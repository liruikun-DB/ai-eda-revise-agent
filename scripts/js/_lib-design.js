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

// 原理图图框：回读当前图页标题栏，补齐 A4 尺寸/公司/版本等缺失明细项。
// Size 为写入专用 key；每项必须带 showTitle/showValue 布尔值。
async function ensureSchematicSheet(sheet = {}) {
  const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo();
  if (!pages || !pages.length) { throw new Error('工程内没有原理图图页'); }
  const page = pages.find(p => p.name === CLI_ARGS.pageName) || pages[0];
  await activateDoc(page.uuid);
  let info = await eda.dmt_Schematic.getSchematicPageInfo(page.uuid);
  const fields = (info && info.titleBlockData) || {};
  const item = (value, showTitle = true, showValue = true) => ({ showTitle, showValue, value });
  const patch = {};
  const want = { Size: sheet.size || 'A4', Company: sheet.company, Version: sheet.version };
  for (const [key, value] of Object.entries(want)) {
    if (!value) { continue; }
    const current = fields[key] && fields[key].value;
    if (current === undefined || current === null || current === '' || String(current) !== String(value)) {
      patch[key] = item(value);
    }
  }
  let ok = true;
  if (Object.keys(patch).length) {
    ok = await eda.dmt_Schematic.modifySchematicPageTitleBlock(true, patch);
    await sleep(500);
    info = await eda.dmt_Schematic.getSchematicPageInfo(page.uuid);
  }
  return {
    pageUuid: page.uuid,
    pageName: page.name,
    showTitleBlock: info && info.showTitleBlock,
    titleBlockData: (info && info.titleBlockData) || {},
    patched: patch,
    ok: !!ok
  };
}

// 原理图功能模块框：按 spec.blocks 幂等创建灰色无填充矩形与框外上方粗体标题。
// 坐标口径：y 向上为正；box.y 是框的下沿，box.h 向上增长，矩形 API 的 TopLeftY = box.y + box.h。
// 矩形/标题重复创建前先按坐标尺寸或标题文字查重，避免复跑时叠第二份。
async function ensureSchematicGroups(blocks = []) {
  if (!blocks.length) { return { createdRects: [], createdTitles: [], skipped: [] }; }
  const rects = await eda.sch_PrimitiveRectangle.getAll();
  const texts = await eda.sch_PrimitiveText.getAll();
  const titleTexts = new Map();
  for (const t of (texts || [])) {
    const v = safe(() => t.getState_Content());
    if (v) { titleTexts.set(v, t); }
  }

  const createdRects = [], createdTitles = [], skipped = [];
  for (const b of blocks) {
    const box = b.box;
    if (!box) { throw new Error('模块块缺少 box：' + b.title); }
    const topY = box.y + box.h;
    let rect = (rects || []).find(r => {
      const dx = Math.abs(r.getState_TopLeftX() - box.x);
      const dy = Math.abs(r.getState_TopLeftY() - topY);
      const dw = Math.abs(r.getState_Width() - box.w);
      const dh = Math.abs(r.getState_Height() - box.h);
      return dx <= 1 && dy <= 1 && dw <= 1 && dh <= 1;
    });
    if (!rect) {
      rect = await eda.sch_PrimitiveRectangle.create(
        box.x, topY, box.w, box.h, 0, 0, '#9AA0A6', null, 1, 0, 'None'
      );
      createdRects.push({ title: b.title, x: box.x, y: box.y, topY, w: box.w, h: box.h });
    } else {
      skipped.push({ title: b.title, reason: 'rect-exists' });
    }

    if (!titleTexts.has(b.title)) {
      await eda.sch_PrimitiveText.create(
        b.titleX, b.titleY, b.title, 0, '#333333', 'Arial', 20, true, false, false, 1
      );
      createdTitles.push({ title: b.title, x: b.titleX, y: b.titleY });
    } else {
      skipped.push({ title: b.title, reason: 'title-exists' });
    }
  }
  return { createdRects, createdTitles, skipped };
}

// DFM 可制造性检查：先探测当前构建是否支持，不可用则如实落原因，不编造结果。
// 仅私有化构建可执行 checkDfm；其它构建 getDfmAvailability 返回 available=false 且不抛错。
// 结果不完整（failedItems>0 或抛 INCOMPLETE_RESULT）同样不视为检查通过。
async function runDfm() {
  const out = { available: false, buildType: null, reason: null, issues: [], failedItems: null, warnings: [], error: null };
  try {
    const avail = await eda.pcb_Dfm.getDfmAvailability();
    out.available = !!(avail && avail.available);
    out.buildType = (avail && avail.buildType) || null;
    out.reason = (avail && avail.reason) || null;
    if (!out.available) { return out; }
    const res = await eda.pcb_Dfm.checkDfm();
    out.failedItems = (res && res.failedItems === undefined) ? null : res.failedItems;
    out.warnings = (res && res.warnings) || [];
    out.issues = ((res && res.issues) || []).map(v => ({
      ruleName: v.ruleName || '', errorType: v.errorType || '', subtype: v.subtype || '',
      obj1: v.obj1 || '', obj1Type: v.obj1Type || '', obj2: v.obj2 || '', obj2Type: v.obj2Type || '',
      position: v.position || null
    }));
  } catch (e) {
    out.error = String((e && e.message) || e);
  }
  return out;
}

// 制造资料导出：单文件接口（Gerber/BOM/坐标/IPC-D-356A/PDF）经 saveFileToFileSystem 落盘。
// 一键打包 getManufactureData 仅私有化部署有效，本机普通构建会 throw，不在此调用。
// 返回每个文件的落盘状态与元信息；写盘失败逐条记录，不中断其余文件。
async function exportManufactureFiles(outDir, prefix) {
  const out = { outDir: outDir, files: [], bundled: { available: false, reason: 'getManufactureData 一键打包仅私有化部署版本有效，本机普通构建不支持' } };
  const safePrefix = (prefix || 'board').replace(/[^\w\-]+/g, '_');
  try { await eda.sys_FileSystem.createDirectoryInFileSystem(outDir); }
  catch (e) { out.dirError = String((e && e.message) || e); }

  const tasks = [
    { kind: 'gerber', ext: '.zip', make: () => eda.pcb_ManufactureData.getGerberFile(safePrefix + '_gerber') },
    { kind: 'bom', ext: '.xlsx', make: () => eda.pcb_ManufactureData.getBomFile(safePrefix + '_bom', 'xlsx') },
    { kind: 'pnp', ext: '.xlsx', make: () => eda.pcb_ManufactureData.getPickAndPlaceFile(safePrefix + '_pnp', 'xlsx') },
    { kind: 'd356a', ext: '.356a', make: () => eda.pcb_ManufactureData.getIpcD356AFile(safePrefix + '_d356a') },
    { kind: 'pdf', ext: '.pdf', make: () => eda.pcb_ManufactureData.getPdfFile(safePrefix + '_pdf') }
  ];
  for (const t of tasks) {
    const rec = { kind: t.kind, saved: false, fileName: null, size: null, type: null, error: null };
    try {
      const f = await t.make();
      if (!f) { rec.error = 'no-file-returned'; out.files.push(rec); continue; }
      let name = f.name || (t.kind + t.ext);
      if (!/\.[A-Za-z0-9]+$/.test(name)) { name = name + t.ext; }
      rec.fileName = name;
      rec.size = f.size || null;
      rec.type = f.type || null;
      const ok = await eda.sys_FileSystem.saveFileToFileSystem(outDir + '/', f, name);
      rec.saved = !!ok;
      if (!ok) { rec.error = 'saveFileToFileSystem returned false'; }
    } catch (e) { rec.error = String((e && e.message) || e); }
    out.files.push(rec);
  }
  return out;
}

// PCB DRC：在当前工程 PCB 上跑结构化 DRC 复核，如实采集结果。
// 只采集、不自动判“通过”：state=failed 表示存在违规；state=incomplete 或 failedItems>0
// 表示规则未跑完、结果不完整，同样不能视为 DRC 通过。
async function runPcbDrc() {
  const out = {
    available: false, state: null, totalCount: null, failedItems: null,
    violationCount: 0, groups: [], violations: [], checkedAt: null, error: null
  };
  try {
    const proj = await getProjectInfo();
    const info = await getProjectInfo(proj.uuid);
    const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
    const board = tree.find(b => b && b.itemType === 'Board');
    if (!board || !board.pcb || !board.pcb.uuid) {
      out.error = { code: 'NO_PCB', message: '工程树里找不到 PCB 文档' };
      return out;
    }
    await activateDoc(board.pcb.uuid, 20000);
    await sleep(300);
    const res = await eda.pcb_Drc.checkDetailed({ includeGroups: true });
    const violations = (res && res.violations) || [];
    out.available = true;
    out.state = res.state || null;
    out.totalCount = (res.totalCount === undefined) ? null : res.totalCount;
    out.failedItems = (res.failedItems === undefined) ? null : res.failedItems;
    out.violationCount = violations.length;
    out.groups = (res.groups || []).map(g => ({ name: g.name, count: g.count }));
    out.violations = violations.slice(0, 50).map(v => ({
      ruleName: v.ruleName || '', errorType: v.errorType || '', explanation: v.explanation || '',
      obj1: v.obj1 || '', obj1Type: v.obj1Type || '', obj2: v.obj2 || '', obj2Type: v.obj2Type || '',
      position: v.position || null
    }));
    out.checkedAt = res.checkedAt || new Date().toISOString();
    return out;
  } catch (e) {
    out.error = { code: 'DRC_COLLECT_FAILED', message: String((e && e.message) || e) };
    return out;
  }
}

// 原理图 ↔ PCB 逐脚网表比对：位号/焊盘/网络不一致与临时网络连通性全部结构化落盘。
// 临时网络 $1Nxxx 两侧编号可能不同，不按字面编号比对，只按“位号.引脚”集合是否一致判断。
async function compareSchematicPcbNetlist(board) {
  const out = {
    available: false, pass: false,
    schCompCount: 0, pcbCompCount: 0, schPadCount: 0, pcbPadCount: 0,
    missingInPcb: [], extraInPcb: [], diffs: [], tmpNetCount: 0, tmpMismatch: [], error: null
  };
  try {
    if (!board || !board.pcb || !board.pcb.uuid) {
      throw new Error('工程树里找不到关联 PCB 文档');
    }
    const schPage = board.schematic && (board.schematic.page || [])[0];
    if (!schPage || !schPage.uuid) {
      throw new Error('工程树里找不到关联原理图图页');
    }

    await activateDoc(schPage.uuid, 20000);
    await sleep(300);
    const schRaw = await eda.sch_Netlist.getNetlist('JLCEDA');
    if (!schRaw) { throw new Error('原理图网表返回空字符串'); }
    const sch = JSON.parse(schRaw);

    const schMap = {};
    for (const uid of Object.keys(sch.components || {})) {
      const c = sch.components[uid];
      const des = c.props && c.props.Designator;
      if (!des) { continue; }
      schMap[des] = {};
      const pm = c.pinInfoMap || {};
      for (const pad of Object.keys(pm)) {
        schMap[des][String(pm[pad].number || pad)] = pm[pad].net || null;
      }
    }

    await activateDoc(board.pcb.uuid, 20000);
    await sleep(300);
    const comps = await eda.pcb_PrimitiveComponent.getAll();
    const pcb = {};
    for (const c of (comps || [])) {
      const des = safe(() => c.getState_Designator());
      if (!des) { continue; }
      const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
      pcb[des] = {};
      for (const p of (pins || [])) {
        pcb[des][String(p.padNumber)] = p.net || null;
      }
    }

    const schDes = Object.keys(schMap).sort();
    const pcbDes = Object.keys(pcb).sort();
    out.missingInPcb = schDes.filter(d => !pcb[d]);
    out.extraInPcb = pcbDes.filter(d => !schMap[d]);

    for (const des of schDes) {
      if (!pcb[des]) { continue; }
      for (const pad of Object.keys(schMap[des])) {
        const sNet = schMap[des][pad];
        const pNet = pcb[des][pad];
        if (pNet === undefined) {
          out.diffs.push({ des, pad, issue: 'PCB 缺焊盘', schNet: sNet });
          continue;
        }
        if (/^\$1N/.test(String(sNet || '')) && /^\$1N/.test(String(pNet || ''))) { continue; }
        if (sNet !== pNet) {
          out.diffs.push({ des, pad, issue: '网络不一致', schNet: sNet, pcbNet: pNet });
        }
      }
      for (const pad of Object.keys(pcb[des])) {
        if (schMap[des][pad] === undefined) {
          out.diffs.push({ des, pad, issue: 'PCB 多余焊盘', pcbNet: pcb[des][pad] });
        }
      }
    }

    const groupByNet = (map) => {
      const g = {};
      for (const des of Object.keys(map)) {
        for (const pad of Object.keys(map[des])) {
          const n = map[des][pad];
          (g[n] = g[n] || []).push(des + '.' + pad);
        }
      }
      return g;
    };
    const schGrp = groupByNet(schMap);
    const pcbGrp = groupByNet(pcb);
    const schTempSets = Object.keys(schGrp).filter(n => /^\$1N/.test(String(n)))
      .map(n => ({ net: n, pins: [...schGrp[n]].sort() }));
    const pcbTempSets = Object.keys(pcbGrp).filter(n => /^\$1N/.test(String(n)))
      .map(n => ({ net: n, pins: [...pcbGrp[n]].sort() }));
    const sameTempSet = (a, b) => a.pins.join('|') === b.pins.join('|');
    out.tmpNetCount = schTempSets.length;
    for (const s of schTempSets) {
      const hit = pcbTempSets.find(p => sameTempSet(s, p));
      if (!hit) { out.tmpMismatch.push({ schNet: s.net, pins: s.pins }); }
    }
    for (const p of pcbTempSets) {
      const hit = schTempSets.find(s => sameTempSet(s, p));
      if (!hit) { out.tmpMismatch.push({ pcbNet: p.net, pins: p.pins }); }
    }

    out.schCompCount = schDes.length;
    out.pcbCompCount = pcbDes.length;
    out.schPadCount = Object.values(schMap).reduce((a, m) => a + Object.keys(m).length, 0);
    out.pcbPadCount = Object.values(pcb).reduce((a, m) => a + Object.keys(m).length, 0);
    out.available = true;
    out.pass = out.missingInPcb.length === 0 && out.extraInPcb.length === 0 &&
      out.diffs.length === 0 && out.tmpMismatch.length === 0;
    return out;
  } catch (e) {
    out.error = { code: 'NETLIST_COMPARE_FAILED', message: String((e && e.message) || e) };
    return out;
  }
}
