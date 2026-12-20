// 公共前置：所有在 EDA 内执行的脚本都会先拼上这一段。
// 约定：业务脚本只写自己的逻辑，激活文档、等待就绪、延时等统一走这里。

const CLI_ARGS = (typeof __CLI__ !== 'undefined' && __CLI__.args) ? __CLI__.args : {};

async function sleep(ms) {
  await new Promise(r => eda.sys_Timer.setTimeoutTimer('t' + Math.random(), ms, r));
}

// 打开并等待图页/PCB 就绪；失败直接抛错，不静默继续。
async function activateDoc(documentUuid, timeoutMs) {
  const tabId = await eda.dmt_EditorControl.openDocument(documentUuid);
  if (tabId === undefined || tabId === null) {
    throw new Error('openDocument 返回空，文档可能不存在：' + documentUuid);
  }
  const ready = await eda.dmt_EditorControl.waitForDocumentReady(tabId, timeoutMs || 20000);
  if (!ready) {
    throw new Error('文档未在超时内就绪：' + documentUuid);
  }
  await sleep(300);
  return tabId;
}

// 工程树就绪需要时间（尤其刚建工程/建板之后），轮询而不是一次性判断。
async function waitTreeReady(maxMs) {
  const deadline = Date.now() + (maxMs || 20000);
  let ok = false;
  while (Date.now() < deadline) {
    try { ok = await eda.dmt_Project.waitForReady(); } catch (e) { ok = false; }
    if (ok) { return true; }
    await sleep(400);
  }
  return false;
}

// 读取当前工程信息（projectId / 名称），Source 系列接口需要 projectId。
async function getProjectInfo() {
  const p = await eda.dmt_Project.getCurrentProjectInfo();
  if (!p) { throw new Error('当前没有打开的工程'); }
  return p;
}

// open --path 之后工程树需要几秒才装载完成；轮询到工程可读且工程树就绪为止。
async function waitProjectLoaded(maxMs) {
  const deadline = Date.now() + (maxMs || 30000);
  let lastErr = null;
  while (Date.now() < deadline) {
    try {
      const p = await eda.dmt_Project.getCurrentProjectInfo();
      if (p && p.uuid) {
        const ready = await eda.dmt_Project.waitForReady().catch(() => false);
        if (ready) { return p; }
        lastErr = '工程树未就绪';
      } else {
        lastErr = 'getCurrentProjectInfo 返回空';
      }
    } catch (e) { lastErr = String(e); }
    await sleep(500);
  }
  throw new Error('工程在超时内未装载完成：' + lastErr);
}

// 安全读取：属性不存在时返回 undefined 而不是抛错。
function safe(fn, fallback) {
  try { const v = fn(); return v === undefined ? fallback : v; } catch (e) { return fallback; }
}
