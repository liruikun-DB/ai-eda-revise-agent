// 按规格搭建测试电路：放置器件、设位号、拉短线桩并打网络标签。
// 规格由 args.spec 传入（见 tests/fixtures/*.json），产出 manifest 供复核。
const spec = CLI_ARGS.spec;
if (!spec) { throw new Error('缺少 spec'); }

const proj = await waitProjectLoaded(30000);
const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo();
if (!pages || !pages.length) { throw new Error('工程内没有原理图图页'); }
const page = pages.find(p => p.name === spec.pageName) || pages[0];
await activateDoc(page.uuid);

// 幂等保护：页上已有器件就拒绝，避免重复搭建污染工程
const existing = await eda.sch_PrimitiveComponent.getAll();
const existingParts = (existing || []).filter(c => safe(() => c.getState_ComponentType()) === 'part');
if (existingParts.length && !CLI_ARGS.allowAppend) {
  throw new Error('图页已有 ' + existingParts.length + ' 个器件，拒绝重复搭建（allowAppend=true 可追加）');
}

const STUB = spec.stubLength || 100;
const manifest = { projectUuid: proj.uuid, pageUuid: page.uuid, pageName: page.name, pagesInfo: pages, parts: [], nets: [], log: [] };
const groundNets = new Set(spec.groundNets || []);
const powerNets = new Set(spec.powerNets || []);
const blockByRef = new Map();
for (const b of (spec.blocks || [])) {
  for (const ref of (b.refs || [])) blockByRef.set(ref, b.title);
}
const log = manifest.log; let seq = 0; const t0 = Date.now();
const mark = (op, data) => { log.push(Object.assign({ seq: seq++, ms: Date.now() - t0, op: op }, data || {})); };
manifest.sheet = await ensureSchematicSheet(spec.sheet || { size: 'A4', company: '嘉立创EDA', version: 'V1.0' });
mark('sheet', { patched: manifest.sheet.patched, ok: manifest.sheet.ok });
const pinIndex = {};   // "REF.PIN" -> {x, y, rotation}

for (const p of spec.parts) {
  const dev = await eda.lib_Device.getByLcscIds(p.lcsc);
  if (!dev) { throw new Error('库中找不到 C 号：' + p.lcsc + '（位号 ' + p.ref + '）'); }

  const comp = await eda.sch_PrimitiveComponent.create(dev, p.x, p.y, undefined, p.rotation || 0, false, true, true);
  if (!comp) { throw new Error('放置失败：' + p.ref); }
  const compId = comp.getState_PrimitiveId();
mark('component', { ref: p.ref, x: p.x, y: p.y, rotation: p.rotation || 0, device: dev.name });

  await eda.sch_PrimitiveComponent.modify(compId, { designator: p.ref });
mark('designator', { ref: p.ref });

  const pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(compId);
  if (!pins || !pins.length) { throw new Error('读不到引脚：' + p.ref); }
  for (const pin of pins) {
    pinIndex[p.ref + '.' + pin.pinNumber] = { x: pin.x, y: pin.y, rotation: pin.rotation, name: pin.pinName };
  }

  const full = await eda.lib_Device.get(dev.uuid, dev.libraryUuid);
  manifest.parts.push({
    ref: p.ref,
    lcsc: p.lcsc,
    deviceName: dev.name,
    deviceUuid: dev.uuid,
    libraryUuid: dev.libraryUuid,
    footprintUuid: full && full.association && full.association.footprint ? full.association.footprint.uuid : null,
    symbolUuid: full && full.association && full.association.symbol ? full.association.symbol.uuid : null,
    primitiveId: compId,
    x: p.x, y: p.y, rotation: p.rotation || 0,
    pins: pins.map(pin => ({ number: pin.pinNumber, name: pin.pinName, x: pin.x, y: pin.y, rotation: pin.rotation }))
  });
}

// 方向：rotation 0=+x，180=-x，90=+y，270=-y
function dirOf(rot) {
  const r = ((rot % 360) + 360) % 360;
  if (r === 0) { return [1, 0]; }
  if (r === 180) { return [-1, 0]; }
  if (r === 90) { return [0, 1]; }
  if (r === 270) { return [0, -1]; }
  return [1, 0];
}

function flagRotation(kind, pinRot) {
  const r = ((pinRot % 360) + 360) % 360;
  if (kind === 'Ground') return r === 0 ? 0 : r === 90 ? 90 : r === 180 ? 180 : 270;
  return r === 0 ? 0 : r === 90 ? 90 : r === 180 ? 180 : 270;
}

function netRefs(n) {
  return (n.pins || []).map(e => typeof e === 'string' ? e : e.ref);
}

function isInternalBlockNet(n) {
  const refs = netRefs(n);
  if (!refs.length) return false;
  const titles = refs.map(r => blockByRef.get(r)).filter(Boolean);
  return titles.length === refs.length && titles.every(t => t === titles[0]);
}

async function buildNet(n, manifestList) {
  const refs = netRefs(n);
  const pinEntries = refs.map(ref => {
    const pin = pinIndex[ref];
    if (!pin) throw new Error('规格引用了不存在的引脚：' + ref + '（网络 ' + n.net + '）');
    return { ref, pin };
  });
  const internal = isInternalBlockNet(n);
  const kind = groundNets.has(n.net) ? 'Ground' : powerNets.has(n.net) ? 'Power' : null;
  const rec = { net: n.net, internal: internal, kind: kind || 'NetLabel', pins: [] };

  if (internal) {
    for (let i = 0; i < pinEntries.length - 1; i++) {
      const a = pinEntries[i].pin;
      const b = pinEntries[i + 1].pin;
      const nearY = Math.abs(a.y - b.y) < 1;
      const line = nearY
        ? [a.x, a.y, b.x, b.y]
        : [[a.x, a.y, b.x, a.y], [b.x, a.y, b.x, b.y]];
      await eda.sch_PrimitiveWire.create(line);
      mark('wire', { net: n.net, ref: pinEntries.slice(i, i + 2).map(e => e.ref).join('+'), line: line });
    }
    for (const e of pinEntries) rec.pins.push({ ref: e.ref, pinX: e.pin.x, pinY: e.pin.y });
    manifestList.push(rec);
    return;
  }

  for (const e of pinEntries) {
    const { pin } = e;
    const idx = refs.indexOf(e.ref);
    const stub = (typeof n.pins[idx] === 'object' ? n.pins[idx].stub : null) || n.stubLength || STUB;
    const [dx, dy] = dirOf(pin.rotation);
    const ex = pin.x + dx * stub;
    const ey = pin.y + dy * stub;
    await eda.sch_PrimitiveWire.create([pin.x, pin.y, ex, ey]);
    mark('wire', { net: n.net, ref: e.ref, line: [pin.x, pin.y, ex, ey] });
    if (kind) {
      await eda.sch_PrimitiveComponent.createNetFlag(kind, n.net, ex, ey, flagRotation(kind, pin.rotation), false);
      mark('netflag', { net: n.net, kind: kind, x: ex, y: ey });
    } else {
      await eda.sch_PrimitiveAttribute.createNetLabel(ex, ey, n.net);
      mark('netlabel', { net: n.net, x: ex, y: ey });
    }
    rec.pins.push({ ref: e.ref, pinX: pin.x, pinY: pin.y, stubEndX: ex, stubEndY: ey, stub: stub });
  }
  manifestList.push(rec);
}

for (const n of spec.nets) {
  await buildNet(n, manifest.nets);
}

// 临时网（LED–限流电阻支路、CC1/CC2 支路等内部节点）：历史成品口径为两点直连导线、不打 NetLabel。
// 原因：EDA 不接受 `$` 前缀作为网络标签名，会自动改名，两点标签名不一致而孤立；直连同一条 WIRE 组后，
// 编辑器自行分配内部网络名，两点天然连通。
async function buildTempNet(n, manifestList) {
  const rec = { net: n.net, pins: [] };
  const refs = n.pins.map(e => typeof e === 'string' ? e : e.ref);
  const pins = refs.map(ref => {
    const pin = pinIndex[ref];
    if (!pin) { throw new Error('规格引用了不存在的引脚：' + ref + '（临时网 ' + n.net + '）'); }
    return pin;
  });
  if (pins.length === 2) {
    const [a, b] = pins;
    const nearY = Math.abs(a.y - b.y) < 1;
    const line = nearY
      ? [a.x, a.y, b.x, b.y]
      : [[a.x, a.y, b.x, a.y], [b.x, a.y, b.x, b.y]];
    await eda.sch_PrimitiveWire.create(line);
    mark('wire', { net: n.net, ref: refs.join('+'), line: line });
  }
  for (const ref of refs) {
    rec.pins.push({ ref: ref });
  }
  manifestList.push(rec);
}

if (spec.temporaryNets) {
  manifest.temporaryNets = [];
  for (const n of spec.temporaryNets) {
    await buildTempNet(n, manifest.temporaryNets);
  }
}

manifest.groups = await ensureSchematicGroups(spec.blocks || []);
mark('groups', { createdRects: manifest.groups.createdRects.length, createdTitles: manifest.groups.createdTitles.length });

mark('save', { before: true });
await eda.sch_Document.save();
mark('save', { saved: true });

manifest.saved = true;
return manifest;

