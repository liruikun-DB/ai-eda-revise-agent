// A5/A6：在工程源数据上把目标位号替换为指定 C 号，随后重读工程做网表/BOM 差异核对。
// 只改目标器件那一个图元，其余器件与连线不动；替换被接口拒绝时不产生任何改动。
const target = CLI_ARGS.target;
const lcsc = CLI_ARGS.lcsc;
const dryRun = String(CLI_ARGS.dryRun) === 'true';
const force = String(CLI_ARGS.force) === 'true';
if (!target || !lcsc) { throw new Error('缺少 target / lcsc'); }

const before = await readDesign();
const comp = before.components.find(c => c.designator === target);
if (!comp) { throw new Error('工程内找不到位号：' + target); }
if (!comp.primitiveId) { throw new Error('位号 ' + target + ' 没有 primitiveId，无法定位图元'); }
if (!comp.schematicName || !comp.pageName) { throw new Error('缺少 schematicName/pageName，无法定位目标'); }

const lib = await loadLibraryPart(lcsc);
if (!lib) { const pcbDrc = await runPcbDrc(); return { ok: false, stage: 'library', pcbDrc, error: { code: 'PART_NOT_FOUND', message: '库中查不到 ' + lcsc } }; }

const precheck = comparePins(comp.pins, lib.pins);
const plan = {
  target: target,
  from: { lcsc: comp.lcsc, deviceName: comp.deviceName, manufacturerPart: comp.manufacturerPart, footprint: comp.supplierFootprint },
  to: { lcsc: lib.lcsc, deviceName: lib.name, manufacturerPart: lib.manufacturerPart, libraryUuid: lib.libraryUuid, footprint: lib.supplierFootprint },
  locate: { projectId: before.project.uuid, schematicName: comp.schematicName, pageName: comp.pageName, primitiveId: comp.primitiveId },
  precheck: precheck
};

if (precheck.verdict === 'incompatible' && !force) {
  const pcbDrc = await runPcbDrc();
  return { ok: false, stage: 'precheck', plan: plan, pcbDrc, error: { code: 'PRECHECK_INCOMPATIBLE', message: '引脚映射判定为不兼容，已中止写入（如确需强制写入请加 force）' } };
}
if (dryRun) { const pcbDrc = await runPcbDrc(); return { ok: true, dryRun: true, plan: plan, pcbDrc }; }

// 写入：异步生效，先等 1.5s 再读网表；写后以 Source 重读为准
const res = await eda.sch_SourcePrimitiveComponent.replace({
  projectId: plan.locate.projectId,
  schematicName: plan.locate.schematicName,
  pageName: plan.locate.pageName,
  primitiveId: plan.locate.primitiveId,
  libraryUuid: lib.libraryUuid,
  name: lib.name
});
if (!res || res.ok !== true) {
  const pcbDrc = await runPcbDrc();
  return { ok: false, stage: 'replace', plan: plan, pcbDrc, error: res ? res.error : { code: 'NO_RESULT', message: 'replace 无返回' } };
}

await sleep(1500);
await activateDoc(comp.pageUuid);
const saved = await safe(async () => { await eda.sch_Document.save(); return true; });
await sleep(800);

const after = await readDesign();
const afterComp = after.components.find(c => c.designator === target) || null;
const diff = diffDesign(before, after);

// 判定：替换是否真的落地 + 是否只动了这一个器件
const landed = !!(afterComp && String(afterComp.lcsc).toUpperCase() === String(lcsc).toUpperCase());
const untouchedComponents = diff.components.added.length === 0 && diff.components.removed.length === 0
  && diff.components.changed.every(c => c.designator === target);
const netTouched = diff.nets.changes.map(n => n.net);
const pcbDrc = await runPcbDrc();

return {
  ok: landed,
  stage: landed ? 'done' : 'verify',
  dryRun: false,
  saved: !!saved,
  pcbDrc: pcbDrc,
  plan: plan,
  replaceValue: res.value === undefined ? null : res.value,
  after: afterComp ? {
    designator: afterComp.designator, lcsc: afterComp.lcsc, deviceName: afterComp.deviceName,
    manufacturerPart: afterComp.manufacturerPart, manufacturer: afterComp.manufacturer,
    footprintName: afterComp.footprintName, supplierFootprint: afterComp.supplierFootprint, partClass: afterComp.partClass,
    pins: afterComp.pins
  } : null,
  diff: diff,
  checks: {
    partLanded: landed,
    onlyTargetComponentChanged: untouchedComponents,
    netsTouched: netTouched,
    netsIntact: diff.nets.changes.length === 0,
    bomChanged: diff.bom.changes.length > 0
  }
};
