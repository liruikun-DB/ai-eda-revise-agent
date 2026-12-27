// PCB 步骤3：自动布线（全部未布网络），返回布通统计与未布通网络。
const route = await eda.pcb_Document.autoRouting({});
await eda.pcb_Document.save();
return {
  success: route.success,
  successNetsCount: route.successNetsCount,
  totalNetsCount: route.totalNetsCount,
  failedNets: route.failedNets || [],
  duration: route.duration
};
