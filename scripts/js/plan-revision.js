// A2/A3：给定目标位号与候选 C 号，生成引脚映射表与可替换性结论。
// 只做判断与记录，不修改工程；无法确定的项一律标为 review，不默认通过。
const target = CLI_ARGS.target;          // 位号，如 U1
const candidates = CLI_ARGS.candidates || [];
if (!target) { throw new Error('缺少 target（位号）'); }
if (!candidates.length) { throw new Error('缺少 candidates（候选 C 号列表）'); }

const design = await readDesign();
const comp = design.components.find(c => c.designator === target);
if (!comp) { throw new Error('工程内找不到位号：' + target); }

const out = {
  plannedAt: new Date().toISOString(),
  project: design.project,
  target: {
    designator: comp.designator,
    deviceName: comp.deviceName,
    lcsc: comp.lcsc,
    manufacturerPart: comp.manufacturerPart,
    manufacturer: comp.manufacturer,
    supplierFootprint: comp.supplierFootprint,
    footprintName: comp.footprintName,
    pinCount: comp.pins.length,
    pins: comp.pins,
    pageName: comp.pageName,
    schematicName: comp.schematicName,
    primitiveId: comp.primitiveId,
    affectedNets: [...new Set(comp.pins.filter(p => p.net).map(p => p.net))].sort()
  },
  candidates: [],
  recommendation: null,
  warnings: []
};

if (!comp.primitiveId) {
  out.warnings.push('目标器件没有 primitiveId（可能不在当前打开的图页上），自动替换会失败，需人工确认。');
}

// 原器件自身参数：换料前后要做电气对比
try {
  const cur = comp.lcsc ? await loadLibraryPart(comp.lcsc) : null;
  if (cur) { out.target.params = cur.params; out.target.datasheet = cur.datasheet; }
} catch (e) { out.warnings.push('读取原器件参数失败：' + e); }

for (const c of candidates) {
  const rec = { lcsc: c, found: false };
  try {
    const lib = await loadLibraryPart(c);
    if (!lib) { rec.error = '库中查不到该 C 号'; out.candidates.push(rec); continue; }
    rec.found = true;
    rec.deviceName = lib.name;
    rec.manufacturer = lib.manufacturer;
    rec.manufacturerPart = lib.manufacturerPart;
    rec.supplierFootprint = lib.supplierFootprint;
    rec.footprintName = lib.footprintName;
    rec.partClass = lib.partClass;
    rec.description = lib.description;
    rec.params = lib.params;
    rec.datasheet = lib.datasheet;
    rec.deviceUuid = lib.deviceUuid;
    rec.libraryUuid = lib.libraryUuid;

    if (!lib.pins.length) {
      rec.verdict = 'review';
      rec.issues = [{ severity: 'review', code: 'NO_SYMBOL_PINS', message: '取不到候选器件的符号引脚几何，无法自动比对' }];
      rec.mapping = [];
      out.candidates.push(rec);
      continue;
    }

    const cmp = comparePins(comp.pins, lib.pins);
    rec.verdict = cmp.verdict;
    rec.pinCount = cmp.pinCount;
    rec.sameNameCount = cmp.sameNameCount;
    rec.mapping = cmp.mapping;
    rec.issues = cmp.issues;

    // 封装变化单独提示：脚位对得上也可能装不上
    if (lib.supplierFootprint && comp.supplierFootprint && lib.supplierFootprint !== comp.supplierFootprint) {
      rec.issues.push({
        severity: 'review', code: 'FOOTPRINT_CHANGE',
        message: '封装变化：' + comp.supplierFootprint + ' → ' + lib.supplierFootprint + (lib.footprintName ? '（' + lib.footprintName + '）' : '') + '，需确认 PCB 焊盘与装配空间'
      });
      if (rec.verdict === 'compatible') { rec.verdict = 'review'; }
    }
    if (comp.partClass && lib.partClass && comp.partClass !== lib.partClass) {
      rec.classChange = comp.partClass + ' → ' + lib.partClass;
    }
  } catch (e) {
    rec.error = 'ERR ' + e;
  }
  out.candidates.push(rec);
}

// 推荐规则：先看能否自动替换（compatible 优先），再看 review 项数量与封装是否不变
const ranked = out.candidates.filter(c => c.found && c.verdict).sort((a, b) => {
  const w = { compatible: 0, review: 1, incompatible: 2 };
  if (w[a.verdict] !== w[b.verdict]) { return w[a.verdict] - w[b.verdict]; }
  const ai = (a.issues || []).length, bi = (b.issues || []).length;
  if (ai !== bi) { return ai - bi; }
  const af = (a.issues || []).some(i => i.code === 'FOOTPRINT_CHANGE') ? 1 : 0;
  const bf = (b.issues || []).some(i => i.code === 'FOOTPRINT_CHANGE') ? 1 : 0;
  return af - bf;
});
if (ranked.length) {
  const best = ranked[0];
  out.recommendation = {
    lcsc: best.lcsc,
    deviceName: best.deviceName,
    verdict: best.verdict,
    reason: best.verdict === 'compatible'
      ? '脚数与每脚功能名均一致，可自动替换'
      : (best.verdict === 'review' ? '可替换，但有 ' + (best.issues || []).length + ' 项需人工确认' : '不满足脚位一致，不建议自动替换'),
    requiresManualConfirm: best.verdict !== 'compatible' || (best.issues || []).some(i => i.severity !== 'info')
  };
}

out.summary = {
  candidateCount: out.candidates.length,
  byVerdict: {
    compatible: out.candidates.filter(c => c.verdict === 'compatible').length,
    review: out.candidates.filter(c => c.verdict === 'review').length,
    incompatible: out.candidates.filter(c => c.verdict === 'incompatible').length,
    notFound: out.candidates.filter(c => !c.found).length
  }
};

return out;
