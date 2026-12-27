// 探针：导入变更后读取 PCB 器件初始位置、旋转、焊盘坐标与封装引用，摸清坐标系。
const proj = await waitProjectLoaded(30000);
const info = await getProjectInfo(proj.uuid);
const tree = (info && info.data) ? info.data : (proj && proj.data) || [];
const board = tree.find(b => b && b.itemType === 'Board' && b.schematic && b.pcb);
if (!board) { throw new Error('找不到关联 PCB 的板'); }

await activateDoc(board.pcb.uuid, 20000);
await sleep(300);

const importOk = await eda.pcb_Document.importChanges(undefined, true);
await sleep(500);

// 板框 / 所有折线图元摸底
const outlines = [];
try {
  const polys = await eda.pcb_PrimitivePolyline.getAll();
  for (const p of (polys || [])) {
    outlines.push({
      layer: safe(() => p.getState_Layer()),
      source: safe(() => p.getState_Source()) || safe(() => p.getState_Points())
    });
  }
} catch (e) { outlines.push({ error: String(e && e.message) }); }

// 飞线摸底（未连接网络）
let ratlines = { total: null, items: [] };
try {
  const r = await eda.pcb_Document.getRatlines({ limit: 200 });
  ratlines = { total: r.total, count: (r.items || []).length, items: (r.items || []).map(x => ({ net: x.net || x.name })) };
} catch (e) { ratlines = { error: String(e && e.message) }; }

const comps = await eda.pcb_PrimitiveComponent.getAll();
const out = { board: board.name, pcbUuid: board.pcb.uuid, outlines, ratlines, comps: [] };
for (const c of (comps || [])) {
  const des = safe(() => c.getState_Designator());
  if (!des) { continue; }
  const id = c.getState_PrimitiveId();
  const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(id);
  const fp = safe(() => c.getState_Footprint());
  const fpuuid = safe(() => fp && fp.uuid);
  let geo = null;
  if (fpuuid) {
    try {
      const g = await eda.lib_Footprint.getGeometry(fpuuid, 'project');
      if (g) { geo = { bodyBBox: g.bodyBBox, fullBBox: g.fullBBox, pads: (g.pads || []).map(p => ({ pad: p.padNumber, x: p.x, y: p.y, bbox: p.bbox })) }; }
    } catch (e) { geo = { error: String(e && e.message) }; }
  }
  const rec = {
    designator: des,
    id,
    x: safe(() => c.getState_X()),
    y: safe(() => c.getState_Y()),
    rotation: safe(() => c.getState_Rotation()),
    footprintUuid: fpuuid,
    footprintName: safe(() => fp && fp.name),
    geo,
    pins: (pins || []).map(p => ({
      padNumber: p.padNumber, net: p.net || null,
      x: safe(() => p.x), y: safe(() => p.y), rotation: safe(() => p.rotation),
      pad: safe(() => p.pad)
    }))
  };
  out.comps.push(rec);
}
return out;
