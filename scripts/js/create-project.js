// 新建工程（不建板）。
// 注意：createProject 之后会话里没有「当前工程」（getCurrentProjectInfo 返回空），
// 所以本脚本只用 getProjectInfo(uuid) 确认落地，建板要等按路径重开工程后再做。
const friendlyName = CLI_ARGS.friendlyName;
const projectName = CLI_ARGS.projectName;
const description = CLI_ARGS.description || '';

if (!friendlyName) { throw new Error('缺少 friendlyName'); }

const projectUuid = await eda.dmt_Project.createProject(friendlyName, projectName, undefined, undefined, description);
if (!projectUuid) { throw new Error('createProject 返回 undefined，创建失败（工程名可能重复）'); }

let info = null;
const deadline = Date.now() + 20000;
while (Date.now() < deadline && !info) {
  try { info = await eda.dmt_Project.getProjectInfo(projectUuid); } catch (e) { info = null; }
  if (!info) { await sleep(500); }
}
if (!info) { throw new Error('超时：getProjectInfo 读不到新建工程 ' + projectUuid); }

return {
  projectUuid: projectUuid,
  friendlyName: info.friendlyName,
  teamUuid: info.teamUuid
};
