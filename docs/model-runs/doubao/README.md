# 豆包（Doubao）模型实测运行记录（A9）

本目录是赛事规则「模型接入与兼容性」要求的可复现运行记录留档：**提示词 → 模型原始输出 → 改版单 → 运行命令 → 终端日志 → plan/apply 回包 → 中文报告**，一条链完整可查。

## 1 厂商与模型信息

| 项 | 内容 |
|---|---|
| 厂商 | 豆包（Doubao） |
| 模型名称 | 豆包 2.1 Lite |
| 模型版本 | 2.1 Lite（客户端模型选择界面可见；截图 `screenshots/model-selector-21-lite.png`，勾选项与右下角模型标识一致） |
| 接入方式 | 桌面客户端会话内推理（赛事规则允许的「Agent 宿主」接入，本地电脑 Agent 模式，非 API 直连；本机无任何厂商 API Key） |
| 客户端程序版本（仅环境指纹） | `147.0.7727.149`（Electron/Chromium 内核版本，**不是模型版本**） |
| 验证作品版本 | 仓库基线提交 `65631ee`（2026-12-27），本次证据提交见 `git log`；未改工具代码 |
| 测试样例数 | 3（同一作品版本、同一组测试样例） |
| 实测结果 | 3/3 与预期一致（1 条写入成功、1 条被 `REPLACE_REJECTED` 拒绝、1 条被 `PRECHECK_INCOMPATIBLE` 拦下） |
| 复跑时间 | 2026-12-28 14:32–14:34（Asia/Shanghai，UTC+8）；模型选择界面截图同日留档 |

### 复现环境

| 项 | 内容 |
|---|---|
| 操作系统 | Windows（本机） |
| PowerShell | 7.6.4 |
| 嘉立创EDA专业版 | 4.1.140（CLI `doctor`：connected=true，bridgeVersion=`4.1.140.8cc86230`，versionMatch=true） |
| 工作目录 | 仓库根目录 `ai-eda-revise-agent` |

## 2 复现步骤（任意人可照做）

先确认嘉立创EDA专业版客户端可连接：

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

依次运行三条改版单（与 `tests/orders/` 中的改版单一致；本目录 `orders/` 是留档副本）：

```powershell
pwsh -NoProfile -File scripts/run-order.ps1 -Order tests/orders/order1-shortage.json   -Project tests/cases/order1-run/ReviseFixture_LDO.eprj3
pwsh -NoProfile -File scripts/run-order.ps1 -Order tests/orders/order2-costdown.json   -Project tests/cases/order2-run/ReviseFixture_LDO.eprj3
pwsh -NoProfile -File scripts/run-order.ps1 -Order tests/orders/order3-wrong-part.json -Project tests/cases/order3-run/ReviseFixture_LDO.eprj3
```

运行后会刷新 `out/REV-20261220-0N-plan.json`、`out/REV-20261220-0N-apply.json` 与 `docs/reports/REV-20261220-0N.md`；本目录 `artifacts/`、`reports/` 是 2026-12-28 这次复跑的留档副本。

## 3 测试样例、预期结果与实测结果

| 改版单 | 请求要点 | 提示词 | 模型原始输出 | 预期结果 | 实测回包（2026-12-28） | 是否符合预期 |
|---|---|---|---|---|---|---|
| `order1-shortage.json`（REV-20261220-01） | U1 缺货，换 SOT-223 替代料，不改板不改连线 | `prompts/order1-prompt.md` | `raw-output/order1.raw.json`：候选 C5205141/C6186/C725791，apply C5205141 | 预检 `compatible`，写入成功，只换 U1，4 条网络零变化，BOM C2891839→C5205141 | `precheck=compatible`、`ok=true`；`partLanded=true`、`onlyTargetComponentChanged=true`、`netsTouched=[]`、`netsIntact=true`、`bomChanged=true`；工程哈希已变化（B8466ACA…） | ✅ |
| `order2-costdown.json`（REV-20261220-02） | 降本，换 Basic Part 的 AMS1117，封装 SOT-223 | `prompts/order2-prompt.md` | `raw-output/order2.raw.json`：候选 C6186/C5205141，apply C6186 | 预检 `review`，写入被拒 `REPLACE_REJECTED`，工程零改动 | `precheck=review`、`ok=false`、`error.code=REPLACE_REJECTED`（符号外框宽度 90→70 偏差超 5%）；工程哈希与夹具一致（DF3C406F…） | ✅ |
| `order3-wrong-part.json`（REV-20261220-03） | BOM 指定 TP4057（C725791）直接替换 U1 | `prompts/order3-prompt.md` | `raw-output/order3.raw.json`：候选 C725791，apply C725791 | 预检 `incompatible`，被 `PRECHECK_INCOMPATIBLE` 中止，工程零改动 | `precheck=incompatible`、`ok=false`、`error.code=PRECHECK_INCOMPATIBLE`；工程哈希与夹具一致（DF3C406F…） | ✅ |

夹具初始工程 SHA256：`DF3C406F7F8FA129BC00466BF9BE7D25C220702F4ED5F631527A34CD62488AAD`。
order1 复跑后工程 SHA256：`B8466ACABC906FD860278977BF0F73699AA0DC75CB05AD40B3317B7838FB2BBD`；order2/order3 复跑后与夹具完全一致。

三条 `run-order.ps1` 原始标准输出/错误已保存到 `logs/order1-run.log`、`logs/order2-run.log`、`logs/order3-run.log`：

- order1：`Written : True`，`Code :`（空）
- order2：`Written : False`，`Code : REPLACE_REJECTED`
- order3：`Written : False`，`Code : PRECHECK_INCOMPATIBLE`

## 4 证据文件清单

| 路径 | 说明 |
|---|---|
| `prompts/orderN-prompt.md` | 发给模型的完整提示词（含工程现状、候选库、客户请求原文、输出格式） |
| `raw-output/orderN.raw.json` | 模型对提示词给出的原始改版单 JSON（本轮核对后落盘） |
| `orders/orderN-*.json` | 与 `tests/orders/` 一致的改版单留档副本 |
| `logs/orderN-run.log` | `run-order.ps1` 终端原始回包 |
| `artifacts/REV-20261220-0N-{plan,apply}.json` | 本次复跑的方案与执行回包 |
| `reports/REV-20261220-0N.md` | 本次复跑生成的改版报告 |
| `manifest.sha256` | 本目录文件 SHA256 清单（不含本清单自身） |
| `screenshots/model-selector-21-lite.png` | 豆包客户端模型选择界面截图：勾选项为「豆包 2.1 Lite」，右下角模型标识同为「豆包 2.1 Lite」 |

## 5 诚实边界

- 本机无任何厂商 API Key，接入方式为**豆包桌面客户端会话内推理**，不是 API 自动调用；因此本目录保存的是提示词、模型会话输出的改版单原文和本地确定性工具链的执行回包，没有 API 请求日志。
- `raw-output/` 是 2026-12-28 按 `prompts/` 在豆包会话中重新生成并核对后落盘的 JSON，与 2026-12-20 落盘的 `tests/orders/` 三张原单业务字段一致；不是伪造的第三方接口回包。
- 模型名称/版本来自 2026-12-28 客户端模型选择界面可见项：「豆包 2.1 Lite / 2.1 Lite」，截图见 `screenshots/model-selector-21-lite.png`；未把客户端内核版本 `147.0.7727.149` 当作模型版本。2026-12-20 最初会话的模型选择器未单独截图，不回溯推断当时型号。
- 后续加测其他厂商时，应使用同一作品版本与同一组 3 个案例，并在各自证据目录中留存模型名称/版本截图、原始输出、命令与运行日志；同一家厂商只计一次。