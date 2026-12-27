// 只读：跑 PCB DRC 并输出违规分组与明细。
const drc = await runPcbDrc();
return drc;
