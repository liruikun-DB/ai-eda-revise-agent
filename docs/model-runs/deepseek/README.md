# DeepSeek 模型实测运行记录（A9 · 第二家厂商）

本目录是赛事规则「模型接入与兼容性」要求的可复现运行记录留档（第二家厂商）：**提示词 → 模型原始输出 → 改版单 → 运行命令 → 终端日志 → plan/apply 回包 → 中文报告**，一条链完整可查。测试样例、提示词正文与作品版本均与豆包那份（`docs/model-runs/doubao/`）保持同源，只有模型不同。

## 1 厂商与模型信息

| 项 | 内容 |
|---|---|
| 厂商 | DeepSeek（深度求索） |
| 模型名称 | DeepSeek V4.1 Flash |
| 模型版本 | V4.1 Flash（客户端输入框右下角模型选择器显示「DeepSeek V4.1 Flash 高」：「V4.1 Flash」是模型型号，「高」是推理强度档位、不是版本号；截图 `screenshots/model-selector-deepseek-v41-flash.png`） |
| 接入方式 | 桌面客户端（豆包客户端）切换模型为 DeepSeek V4.1 Flash 后的会话内推理（本地电脑 Agent 模式，非 API 直连；本机无任何厂商 API Key） |
| 客户端程序版本（仅环境指纹） | `147.0.7727.149`（Electron/Chromium 内核版本，**不是模型版本**，与豆包留档同一客户端环境） |
| 验证作品版本 | 仓库基线提交 `d934ffd`（2026-12-28）+ 本次验证期间的两处工具链加固（`scripts/run-order.ps1` 退出码校验与陈旧回包清理、`scripts/eda.ps1` 会话瞬断重试与只清沙盒会话，见 `docs/技术笔记-CLI踩坑.md` 第 36 条）；加固后从干净夹具重跑三条，本目录记录的就是加固后最终一轮的回包 |
| 测试样例数 | 3（同一组客户请求、同一组提示词；仅提示词里的 `model` 字段按要求改为 DeepSeek，其余逐字同豆包版） |
| 实测结果 | 3/3 与预期一致（1 条写入成功且仅 U1/BOM 变化、1 条被 `REPLACE_REJECTED` 拒绝、1 条被 `PRECHECK_INCOMPATIBLE` 拦下） |
| 复跑时间 | 2026-12-29 20:55–21:03（Asia/Shanghai，UTC+8）；模型选择界面截图同日由用户截取留档 |

### 复现环境

| 项 | 内容 |
|---|---|
| 操作系统 | Windows（本机） |
| PowerShell | 7.6.4 |
| 嘉立创EDA专业版 | 4.1.140（CLI `doctor`：connected=true，bridgeVersion=`4.1.140.8cc86230`，versionMatch=true） |
| 工作目录 | 仓库根目录 `ai-eda-revise-agent`（本次为干净基线 worktree，行尾 LF，夹具哈希与豆包留档一致） |

## 2 复现步骤（任意人可照做）

先确认嘉立创EDA专业版客户端可连接，且**没有别的任务在同时操作同一个 EDA 客户端**（否则会话会被互相打断）：

```powershell
& 'D:\Program Files\lceda-pro\lceda-pro.exe' doctor
```

从干净夹具重建三个案例工程（每次复跑前必须做，保证从同一初始状态出发）：

```powershell
pwsh -NoProfile -Command @'
foreach ($c in 'order1-run','order2-run','order3-run') {
  $dst = "tests\cases\$c"
  if (Test-Path -LiteralPath $dst) { Remove-Item -LiteralPath $dst -Recurse -Force }
  Copy-Item -LiteralPath 'tests\fixtures\ReviseFixture_LDO' -Destination $dst -Recurse -Force
}
'@
```

依次运行三条改版单（本目录 `orders/` 是 DeepSeek 会话输出改版单的留档副本；`tests/orders/` 仍是豆包版原单，未改动）：

```powershell
pwsh -NoProfile -File scripts/run-order.ps1 -Order docs/model-runs/deepseek/orders/order1-shortage.json   -Project tests/cases/order1-run/ReviseFixture_LDO.eprj3
pwsh -NoProfile -File scripts/run-order.ps1 -Order docs/model-runs/deepseek/orders/order2-costdown.json   -Project tests/cases/order2-run/ReviseFixture_LDO.eprj3
pwsh -NoProfile -File scripts/run-order.ps1 -Order docs/model-runs/deepseek/orders/order3-wrong-part.json -Project tests/cases/order3-run/ReviseFixture_LDO.eprj3
```

运行后会刷新 `out/REV-20261220-0N-plan.json`、`out/REV-20261220-0N-apply.json` 与 `docs/reports/REV-20261220-0N.md`；本目录 `artifacts/`、`reports/` 是 2026-12-29 这次复跑的留档副本。`run-order.ps1` 运行前会先删本单旧回包，子脚本失败会直接抛错（不会拿上一次的旧结果冒充本轮）。

## 3 测试样例、预期结果与实测结果

| 改版单 | 请求要点 | 提示词 | 模型原始输出 | 预期结果 | 实测回包（2026-12-29） | 是否符合预期 |
|---|---|---|---|---|---|---|
| `order1-shortage.json`（REV-20261220-01） | U1 缺货，换 SOT-223 替代料，不改板不改连线 | `prompts/order1-prompt.md` | `raw-output/order1.raw.json`：评估候选 C5205141（compatible）/C6186（review），apply C5205141 | 预检 `compatible`，写入成功，只换 U1，4 条网络零变化，BOM C2891839→C5205141 | `precheck=compatible`、`ok=true`；`partLanded=true`、`onlyTargetComponentChanged=true`、`netsTouched=[]`、`netsIntact=true`、`bomChanged=true`（`added:C5205141, removed:C2891839`）；工程哈希由夹具 `DF3C406F…` 变为 `6CC257FF…` | ✅ |
| `order2-costdown.json`（REV-20261220-02） | 降本，换 Basic Part 的 AMS1117，封装 SOT-223 | `prompts/order2-prompt.md` | `raw-output/order2.raw.json`：候选 C6186，apply C6186 | 预检 `review`，写入被拒 `REPLACE_REJECTED`，工程零改动 | `precheck=review`、`ok=false`、`error.code=REPLACE_REJECTED`（符号外框宽度 90→70 偏差超 5%，需人工确认）；工程哈希与夹具一致（`DF3C406F…`） | ✅ 被拒绝也在预期内 |
| `order3-wrong-part.json`（REV-20261220-03） | BOM 指定 TP4057（C725791）直接替换 U1 | `prompts/order3-prompt.md` | `raw-output/order3.raw.json`：候选 C725791，apply C725791 | 预检 `incompatible`，被 `PRECHECK_INCOMPATIBLE` 中止，工程零改动 | `precheck=incompatible`、`ok=false`、`error.code=PRECHECK_INCOMPATIBLE`；工程哈希与夹具一致（`DF3C406F…`） | ✅ |

夹具初始工程 SHA256：`DF3C406F7F8FA129BC00466BF9BE7D25C220702F4ED5F631527A34CD62488AAD`。
order1 复跑后工程 SHA256：`6CC257FF751D2EA564268DF50FB641843A917B09C24F54B4F920B03024A7F787`；order2/order3 复跑后与夹具完全一致。

三条 `run-order.ps1` 原始标准输出/错误已保存到 `logs/order1-run.log`、`logs/order2-run.log`、`logs/order3-run.log`：

- order1：`Written : True`，`Code :`（空）
- order2：`Written : False`，`Code : REPLACE_REJECTED`
- order3：`Written : False`，`Code : PRECHECK_INCOMPATIBLE`

### 与豆包版的差异（同一组提示词，模型判断不同）

| 改版单 | 豆包版输出 | DeepSeek 版输出 | 说明 |
|---|---|---|---|
| order1 | candidates 列全 3 家（含 TP4057），apply C5205141 | candidates 只列 C5205141、C6186（TP4057 是 SOT-23-6 锂电充电器，与 AMS1117 替代无关，未列入评估），apply 同为 C5205141 | 两者工具实测结果一致（compatible，写入成功） |
| order2 | candidates C6186/C5205141，apply C6186 | candidates 仅 C6186，apply C6186 | 请求明确要 Basic Part，仅 C6186 符合；结果一致（review→`REPLACE_REJECTED`） |
| order3 | candidates C725791，apply C725791 | 同豆包 | 结果一致（`PRECHECK_INCOMPATIBLE`） |

## 4 证据文件清单

| 路径 | 说明 |
|---|---|
| `prompts/orderN-prompt.md` | 发给模型的完整提示词（与豆包版逐字相同，仅 `model` 字段改为 DeepSeek，标题改为 DeepSeek 会话提示词） |
| `raw-output/orderN.raw.json` | 模型对提示词给出的原始改版单 JSON（2026-12-29 本会话按 `prompts/` 生成并核对后落盘） |
| `orders/orderN-*.json` | DeepSeek 输出的改版单留档副本（与 `raw-output/` 业务字段一致） |
| `logs/orderN-run.log` | `run-order.ps1` 终端原始回包 |
| `artifacts/REV-20261220-0N-{plan,apply}.json` | 本次复跑的方案与执行回包 |
| `reports/REV-20261220-0N.md` | 本次复跑生成的改版报告 |
| `screenshots/model-selector-deepseek-v41-flash.png` | 客户端模型选择器截图：底部模型标识为「DeepSeek V4.1 Flash 高」 |
| `screenshots/run-order1-terminal.png` / `run-order2-terminal.png` / `run-order3-terminal.png` | 三条 `run-order.ps1` 终端回包原文渲染图（内容与 `logs/orderN-run.log` 一致，仅作截图留证） |
| `manifest.sha256` | 本目录文件 SHA256 清单（不含本清单自身） |

## 5 诚实边界

- 本机无任何厂商 API Key，接入方式为**桌面客户端（豆包客户端）切换模型为 DeepSeek V4.1 Flash 后的会话内推理**，不是 API 自动调用；因此本目录保存的是提示词、模型会话输出的改版单原文和本地确定性工具链的执行回包，没有 API 请求日志。
- `raw-output/` 是 2026-12-29 在 DeepSeek V4.1 Flash 会话中按 `prompts/` 生成并核对后落盘的 JSON；模型信息以客户端模型选择器可见项为准（`screenshots/model-selector-deepseek-v41-flash.png`），未把客户端内核版本 `147.0.7727.149` 当作模型版本。
- 运行期间同一台机器上还有另一个任务在并发操作同一个嘉立创EDA客户端（反复启停客户端进程），导致 CLI 无头会话多次瞬断（`SESSION_CLOSED` / `SERVER_SHUTTING_DOWN` / 只剩 crashpad 噪声行）。为此加固了 `eda.ps1`（只在 `tests/cases/` 沙盒里清理残留会话 + 瞬断重试 3 次，避免误关编辑器里的会话）和 `run-order.ps1`（运行前清理陈旧回包 + 检查子脚本退出码）；本目录收录的是加固后在无并发占用、从干净夹具重建的最终一轮回包，三条 `logs/` 中均无重试告警，是一次通过的干净执行。加固过程与被丢弃的中间失败尝试不冒充结果，只在此如实说明。
- 同一家厂商只计一次；本目录与 `docs/model-runs/doubao/` 使用同一仓库基线（`d934ffd` + 上述工具链加固）、同一组 3 个客户请求与同一组 3 条复跑命令。
