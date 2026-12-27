// PCB 步骤5b：DRC + 用器件自带焊盘数组按网络归组（无最近中心猜测）。
function g(o, m) { try { return o[m](); } catch (e) { return null; } }

let drc = null, drcErr = null;
try { drc = await eda.pcb_Drc.check(true, false, true); } catch (e) { drcErr = String(e && e.message || e); }

const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const parts = [];
const pcbByNet = {};
let padCount = 0;
for (const c of comps) {
  const des = g(c, 'getState_Designator');
  if (!des) continue;
  parts.push({ des, x: g(c, 'getState_X'), y: g(c, 'getState_Y') });
  const pads = g(c, 'getState_Pads') || [];
  for (const pad of pads) {
    padCount++;
    const net = pad.net || '';
    (pcbByNet[net] = pcbByNet[net] || []).push(`${des}.${pad.padNumber}`);
  }
}
for (const k of Object.keys(pcbByNet)) pcbByNet[k].sort();

return { drc, drcErr, componentCount: parts.length, padCount, pcbByNet };
