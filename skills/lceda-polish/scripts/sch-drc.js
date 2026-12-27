// 原理图 DRC：按规则汇总警告/错误，落盘供交付说明引用。
let drc = null, err = null;
try { drc = await eda.sch_Drc.check(true, false, true); } catch (e) { err = String(e && e.message || e); }
const byRule = {};
const types = {};
for (const d of (drc || [])) {
  byRule[d.rule] = (byRule[d.rule] || 0) + 1;
  types[d.type] = (types[d.type] || 0) + 1;
}
return { err, total: (drc || []).length, types, byRule, details: drc };
