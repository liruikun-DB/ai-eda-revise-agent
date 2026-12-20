# AI 辅助工程改版助手（ai-eda-revise-agent）

> 参赛话题：#嘉立创EDA AI生态热身赛
> 赛道：AI Agent 赛道
> 状态：**已跑通端到端，3 个测试案例全部与预期一致**（2026-12-20）

## 一句话

工程师甩一句「客户要换料 / 改一版」，Agent 在**原有**嘉立创EDA专业版工程上直接做增量改版：定位目标器件 → 查库给出可采购的替代料 → 逐脚核对引脚映射 → 写入并复核网表/BOM → 出一份能复核的改版报告。

## 要解决的问题

硬件外包里最耗时的不是从零画板，而是**改板**：

- 客户指定料停产或缺货，要换一颗「引脚兼容但不完全一样」的料；
- 换料后引脚顺序、引脚命名、封装焊盘都可能变，人工逐脚核对容易漏；
- 改完原理图还要同步 BOM、确认其它器件和连线没被牵连，最后写一份改版说明给客户。

人工对着两份规格书和两个工程逐脚比对，一次改版半天起步，而且没有留下可复核的记录。

## 它到底怎么做（五步闭环）

| 步 | 做什么 | 落地实现 |
|---|---|---|
| 1 读 | 从工程读出器件、每脚所在的网络、BOM、画布位置 | `read-design.js`（网表 `pinInfoMap` 为准，不看图形） |
| 2 判 | 原器件每脚 vs 候选器件每脚，生成映射表与疑点 | `plan-revision.js` → `compatible / review / incompatible` 三态 |
| 3 选 | 按 C 号取库器件，比脚数、脚名、封装、归档（Basic/Extended）、电气参数 | 同一步产出候选对比表 |
| 4 改 | 在原工程上只替换目标图元，其余不动 | `apply-revision.js`（`SCH_SourcePrimitiveComponent.replace`） |
| 5 验 | 改前/改后快照比对 + 重开工程复核 + 出报告 | `diffDesign` + `make-report.ps1` |

**判定不猜**：脚位数不符、同号脚功能名对不上、封装变化，全部标成需确认项，不默认通过；`incompatible` 直接拒绝写入。

## 三个测试案例（可一键复跑）

```powershell
pwsh -File scripts/run-cases.ps1
```

| 案例 | 请求 | 候选 | 预检 | 写入 | 结果 |
|---|---|---|---|---|---|
| case1 | 原厂 AMS1117-3.3 缺货，换同规格、不改板不改线 | C5205141 | compatible | ✅ 成功 | 4 条网络逐脚一致，BOM 由 C2891839 换成 C5205141，重开工程仍是新料 |
| case2 | 要降本，换嘉立创基础库（Basic Part）的 AMS1117 | C6186 | review | ⛔ 被拒（`REPLACE_REJECTED`） | 脚位可换但符号外框宽度 90→70 超 5% 容差；工程零改动，报告给出拒绝原因 |
| case3 | BOM 指定 U1 用 TP4057 | C725791 | incompatible | ⛔ 预检拦下（`PRECHECK_INCOMPATIBLE`） | 4 脚→6 脚、每脚功能全不同、封装 SOT-223→SOT-23-6；工程零改动 |

报告原件在 `docs/reports/`，逐脚映射表、参数对比、变更清单、待确认项都在里面。

## 模型怎么接（Agent 赛道要求）

模型只做一件事：把自然语言请求翻成一张**改版单**（JSON：目标位号 + 候选 C 号 + 要应用的料号）。改版单是模型与工具之间唯一的接口，工具链完全不依赖具体厂商。

```powershell
pwsh -File scripts/run-order.ps1 -Order tests/orders/order1-shortage.json -Project <工程.eprj3>
```

- 已实测：豆包（Doubao）桌面客户端会话内推理产出 3 张改版单，链路全部跑通，见 `tests/orders/` 与 `docs/模型接入记录.md`；
- 换厂商：只要能输出符合 `tests/orders/*.json` 结构的 JSON，任何模型都能接，无需改工具代码。

## 目录结构

```
README.md                    本文件
目标验收表.md                  A1–A9 逐条验收项与证据
docs/复现说明.md              环境准备、命令、预期输出、常见坑
docs/模型接入记录.md           模型侧实测记录与接入方式
docs/技术笔记-CLI踩坑.md       CLI 行为边界的实测结论（10 条）
docs/reports/                3 个案例 + 3 张改版单的改版报告
scripts/
  eda.ps1                    CLI 封装（会话管理、脚本拼接、doc 缓存）
  read-design.ps1            读取工程 → 设计模型 JSON
  plan-revision.ps1          候选评估与引脚映射（只读）
  apply-revision.ps1         增量替换 + 改前改后比对（自动备份/还原）
  make-report.ps1            生成中文改版报告
  run-order.ps1              改版单 → 方案 → 执行 → 报告（一条命令）
  run-cases.ps1              一键复跑 3 个案例并核对预期
  new-fixture.ps1            从 spec 生成测试工程（夹具）
  js/                        实际注入编辑器的脚本（_prelude / _lib-design / 业务）
tests/
  fixtures/ldo-board.spec.json   夹具规格（5V→3.3V LDO，6 器件 4 网络）
  fixtures/ReviseFixture_LDO/    干净的测试工程
  cases/                         3 个案例的工程副本（每次运行从夹具重建）
  orders/                        模型产出的改版单
  cases.json                     案例定义与预期结果
  00-cli-baseline/               CLI 基线自证工程
```

## 环境与技术栈

- 嘉立创EDA专业版 4.1.128（`D:\Program Files\lceda-pro`），半离线模式
- 通过 `lceda-pro` 自带 CLI 以隐藏窗口会话驱动，不占用桌面、不需要点鼠标
- 工程格式 `.eprj3`（文件夹工程：`.eprj3` + `sch/` + `pcb/`），改动由编辑器写盘
- PowerShell 7 + Node（编辑器内 JS 运行时）

## 复现

见 `docs/复现说明.md`。最短路径：

```powershell
pwsh -File scripts/run-cases.ps1      # 3 个案例全跑，末尾打印与预期是否一致
```

## 已知限制（诚实边界）

- **价格与实时库存没有接**：库里能拿到型号、封装、归档（Basic/Extended）、电气参数，拿不到实时价格和库存，所以报告只写「同规格可比参数」，报价必须人工在商城页面确认；
- **EDA 自己的容差门禁比「脚位一致」更严**：接口会额外比较符号外框尺寸（本次实测宽度偏差 >5% 即 `REPLACE_REJECTED`），所以脚位全对也可能被拒 —— 本工具如实报告拒绝原因，不绕过去硬改；
- **封装变化只提示不处理**：换封装意味着 PCB 焊盘要重画，工具只标红，不自作主张改 PCB；
- **不做电气正确性背书**：耐压、电流余量、时序这类判断超出「脚位 + 参数」的范围，报告里列为人工确认项；
- 目前只在嘉立创EDA专业版 4.1.128 上验证；CLI 版本低于 4.1.70 不支持本方案所需的半离线接口。
