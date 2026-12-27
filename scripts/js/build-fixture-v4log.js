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
const log = manifest.log; let seq = 0; const t0 = Date.now();
const mark = (op, data) => { log.push(Object.assign({ seq: seq++, ms: Date.now() - t0, op: op }, data || {})); };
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

async function buildNet(n, manifestList) {
  const rec = { net: n.net, pins: [] };
  for (const entry of n.pins) {
    // 引脚项支持 "U1.3" 或 { "ref": "U1.3", "stub": 220 }（错开标签位置，避免文字重叠）
    const ref = typeof entry === 'string' ? entry : entry.ref;
    const stub = (typeof entry === 'string' ? null : entry.stub) || n.stubLength || STUB;
    const pin = pinIndex[ref];
    if (!pin) { throw new Error('规格引用了不存在的引脚：' + ref + '（网络 ' + n.net + '）'); }
    const [dx, dy] = dirOf(pin.rotation);
    const ex = pin.x + dx * stub;
    const ey = pin.y + dy * stub;
    // 导线不再带 net（避免与 NetLabel 各挂一份组级网络名，导致短桩上重复出现两个网名）；
    // 网络名由末端唯一的 NetLabel 赋予该 WIRE 组。
    await eda.sch_PrimitiveWire.create([pin.x, pin.y, ex, ey]);
    mark('wire', { net: n.net, ref: ref, line: [pin.x, pin.y, ex, ey] });
    await eda.sch_PrimitiveAttribute.createNetLabel(ex, ey, n.net);
    mark('netlabel', { net: n.net, x: ex, y: ey });
    rec.pins.push({ ref: ref, pinX: pin.x, pinY: pin.y, stubEndX: ex, stubEndY: ey, stub: stub });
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

mark('save', { before: true });
await eda.sch_Document.save();
mark('save', { saved: true });

manifest.saved = true;
return manifest;

