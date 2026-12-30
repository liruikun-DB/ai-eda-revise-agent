# 许愿式硬件开发助手（wishlist-hardware-agent）

> 参赛话题：#嘉立创EDA AI生态热身赛
> 赛道：AI Agent 赛道
> 状态：**增量改版闭环已跑通，3 个测试案例全部与预期一致**；PCB 端到端最小闭环（导入变更 → 补板框 → 自动布线 → DRC → 制造资料）已跑通，并有一块 19 器件的 555 呼吸灯板复刻闭环（双层铺铜、丝印回正、电源分档、DRC 0 违规、制造资料 5/5）；中文宣发视频 v4 与封面（含首帧封面版）已交付，参赛 Skill `lceda-polish` 已沉淀返工与出片流程（2026-12-27）；自然语言选型/画图、自动布局仍为下一阶段目标，仓库内如实标注未完成项。

## 一句话

工程师甩一句产品构想或改版要求，Agent 在**原有**嘉立创EDA专业版工程上拆解需求与约束、检索可采购器件、更新原理图/PCB/BOM、逐脚复核，并出一份能复核的改版报告。

## 要解决的问题

硬件外包里最耗时的往往不是从零画板，而是**改板和把想法落成板**：

- 客户指定料停产或缺货，要换一颗「引脚兼容但不完全一样」的料；
- 换料后引脚顺序、引脚命名、封装焊盘都可能变，人工逐脚核对容易漏；
- 从一句产品构想拆功能指标、选器件、出原理图/PCB/BOM，过程缺少可复核记录；
- 改完还要同步 BOM、确认其它器件和连线没被牵连，最后写一份改版说明。

人工对着两份规格书和两个工程逐脚比对，一次改版半天起步，且没有留下可追溯的证据。

## 能力路线（已实现 / 下一阶段）

| 阶段 | 目标 | 现状 |
|---|---|---|
| 需求拆解 | 从自然语言抽出目标位号、候选料、约束条件 | ✅ 模型产出结构化「改版单」JSON |
| 工程读取 | 读出器件、每脚所在网络、BOM、画布位置 | ✅ `read-design.js`（网表 `pinInfoMap` 为准，不看图形） |
| 引脚映射判定 | 旧脚位 → 新脚位 → 依据，疑点显式标注 | ✅ `plan-revision.js` → `compatible / review / incompatible` 三态 |
| 替代料检索 | 带商城编号、封装、归档（Basic/Extended）、电气参数 | ✅ 同一步产出候选对比表（**无实时价格与库存**） |
| 增量改版 | 在原工程只替换目标图元，其余不动 | ✅ `apply-revision.js`（`SCH_SourcePrimitiveComponent.replace`） |
| 复核与报告 | 改前/改后快照比对 + 重开工程复核 + SCH↔PCB 逐脚网表比对 + PCB 几何审计 + PCB DRC 结构化采集 + 中文报告 | ✅ `diffDesign` + `check-netlist.ps1` + `check-pcb-geometry.ps1` + `runPcbDrc` + `make-report.ps1` |
| 制造资料导出 | 既有工程导出 Gerber/BOM/坐标/IPC-D-356A/PDF，DFM 可用性探测 | ✅ `export-manufacturing.ps1`（DFM 与一键打包仅私有化部署版本有效，本机如实标注不可用） |
| PCB 最小闭环 | 原理图变更导入 PCB → 补板框 → 自动布线 → DRC → 导出 | ✅ `build-b3-demo.ps1` / `build-pcb.js`：极速引擎布线 completed（40 线 / 1 过孔）、DRC passed 0 违规、制造资料 5/5；自动布局未启用，元件为导入默认位置。**第二块 555 呼吸灯板**（`tests/practice/Board555/`，19 器件/15 网）：双层 GND 铺铜连片、丝印回正、电源分档加宽，DRC passed 0 违规、制造资料 5/5；分步脚本复刻，未沉淀一键 ps1，VIN/BAT 拓扑与主干宽度仍逊于样板 |
| 端到端画板 | 构想 → 新建工程 → 原理图 → PCB 布局布线 | ⏳ 上游自动生成（选型/画图/自动布局）未做；PCB 侧导入/布线/复核/导出已打通 |
| 宣发视频 | 每块板子定稿后自动出中文宣发片与封面 | ✅ v4：140 s / 1080p / 30 fps / 中文无旁白；原理图按 143 条真实放置日志逐件逐线生长，布局按真实 importChanges→modify 坐标落位，布线按真实 137 段逐段生长并滚动真实作业日志；封面两尺寸 + 首帧封面版；流程已写入 `lceda-polish` 的 `references/video-pipeline.md` |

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

## 演示视频（v4）

- 成片：`video/out/wishlist-video-v4.mp4`（140.011 s / 1920×1080 / 30 fps / H.264 + AAC），无旁白，字幕 + 全程序合成配乐；
- 上传版：`video/out/wishlist-video-v4-coverhead.mp4`（封面在第 1 帧停 1 s，总 141.01 s）；
- 封面：`video/out/cover-v4.png`（1920×1080）与 `video/out/cover-v4-1280.png`（1280×720）；
- 交付说明：`docs/视频交付说明-v4.md`；旧版 v3/v2 原样保留，不覆盖；
- 口径：自动布线为 beta，v4 重跑真实回包为 137 段 / 3 孔 / 飞线 44→0（与 v3 的 143 段 / 8 孔不同，片内与说明均如实标注）；终态板为人工整改后的 555 成品板。

## 参赛 Skill

`skills/lceda-polish/` 是可迁移的参赛 Skill：包含工程返工优化标准流程（备份、读基线、原理图重排、紧凑布局、自动布线、双层铺铜、DRC/ERC 复核、交付）、每块板子出宣发视频的标准流程（`references/video-pipeline.md`），以及吸收自开源项目 EasyEDA Magpie（MIT）的正向设计指南（`references/design-guides.md`，10 篇：layout / decoupling / switching-regulator / motor / crystal / usb / antenna / power / interfaces / routing）与 AI 协作工程方法论（`references/agent-playbook.md`）。

## 模型怎么接（Agent 赛道要求）

模型只做一件事：把自然语言请求翻成一张**改版单**（JSON：目标位号 + 候选 C 号 + 要应用的料号）。改版单是模型与工具之间唯一的接口，工具链完全不依赖具体厂商。

```powershell
pwsh -File scripts/run-order.ps1 -Order tests/orders/order1-shortage.json -Project <工程.eprj3>
```

- 已实测两家：
  - 豆包桌面客户端会话内推理（本地电脑 Agent 模式，模型「豆包 2.1 Lite / 2.1 Lite」）产出 3 张改版单，链路 3/3 符合预期，见 `tests/orders/`、`docs/模型接入记录.md` 与可复现运行记录 `docs/model-runs/doubao/`（提示词 → 模型原始输出 → 改版单 → 终端日志 → plan/apply 回包 → 报告 + 模型选择界面截图 + SHA256 清单）；
  - DeepSeek V4.1 Flash（同一桌面客户端把模型切换为 DeepSeek V4.1 Flash；模型选择器显示「DeepSeek V4.1 Flash 高」，「高」是推理强度档位不是版本号）使用同一组 3 条提示词与客户请求，3/3 符合预期，改版单副本与全套证据在 `docs/model-runs/deepseek/`；
- 模型版本边界：两家均以客户端选择界面可见项为准，截图留档在各自证据目录；客户端程序内核版本（Electron/Chromium）不是模型版本，未混用；
- 换厂商：只要能输出符合 `tests/orders/*.json` 结构的 JSON，任何模型都能接，无需改工具代码；新增厂商须使用同一作品版本与同一组 3 个案例实测，同一家只计一次；
- 端到端生成阶段会把「改版单」扩展为「设计单」（功能指标 → 器件清单 → 连接关系），确定性校验仍由代码完成。

## 目录结构

```
README.md                    本文件
目标验收表.md                  A1–A9 逐条验收项 + 立项目标对照
docs/复现说明.md              环境准备、命令、预期输出、常见坑
docs/模型接入记录.md           模型侧实测记录与接入方式
docs/model-runs/doubao/       豆包可复现运行记录（提示词/原始输出/日志/回包/报告/截图/SHA256）
docs/model-runs/deepseek/     DeepSeek V4.1 Flash 可复现运行记录（同上结构）
docs/DeepSeek555-画板实录.md   DeepSeek V4.1 Flash 会话从 spec 复刻 555 板的实录、截图与缺口
docs/DeepSeek555-重新验证记录-2026-12-30.md  DeepSeek555 独立复检 + 干净工程 DeepSeek555R2 重跑对照
docs/技术笔记-CLI踩坑.md       CLI 行为边界的实测结论（37 条）
docs/视频交付说明-v4.md        v4 宣发片改了什么、真实数据证据、口径、复现命令
docs/reports/                3 个案例 + 3 张改版单的改版报告
skills/lceda-polish/         可迁移参赛 Skill（工程返工优化 + 每块板出宣发视频流程 + 正向设计指南与 AI 协作方法论）
video/                       Remotion 视频工程（v4 源码、配乐脚本、成片与封面）
scripts/
  eda.ps1                    CLI 封装（会话管理、脚本拼接、doc 缓存）
  read-design.ps1            读取工程 → 设计模型 JSON
  plan-revision.ps1          候选评估与引脚映射（只读）
  apply-revision.ps1         增量替换 + 改前改后比对（自动备份/还原）
  make-report.ps1            生成中文改版报告
  run-order.ps1              改版单 → 方案 → 执行 → 报告（一条命令）
  run-cases.ps1              一键复跑 3 个案例并核对预期（含 DRC/DFM 探测/制造资料导出）
  export-manufacturing.ps1   导出 Gerber/BOM/坐标/356A/PDF + DFM 可用性探测
  check-netlist.ps1          SCH↔PCB 逐脚网表比对：器件/焊盘/网络/临时网络连通性
  check-pcb-geometry.ps1     PCB 几何审计：拐角/层向/线宽/过孔净空/丝印朝向/铺铜汇总
  new-fixture.ps1            从 spec 生成测试工程（夹具）
  build-b3-demo.ps1          PCB 最小闭环：导入变更 → 补板框 → 自动布线 → DRC → 导出
  js/                        实际注入编辑器的脚本（_prelude / _lib-design / 业务）
    build-pcb.js             PCB 侧链路：importChanges / 板框确保 / startAutoRouting 轮询 / DRC / 截图
tests/
  deepseek/DeepSeek555/         DeepSeek 会话从 spec 复刻的 555 呼吸灯板（工程 + 制造资料 + 截图，实录见 docs/DeepSeek555-画板实录.md）
  deepseek/DeepSeek555R2/       2026-12-30 干净工程重跑（重验证记录见 docs/DeepSeek555-重新验证记录-2026-12-30.md）
  fixtures/ldo-board.spec.json   夹具规格（5V→3.3V LDO，6 器件 4 网络）
  fixtures/ReviseFixture_LDO/    干净的测试工程
  b3-demo/                       PCB 最小闭环演示工程副本（布线 + 制造资料 + 截图）
  cases/                         3 个案例的工程副本（每次运行从夹具重建）
  orders/                        模型产出的改版单
  cases.json                     案例定义与预期结果
  00-cli-baseline/               CLI 基线自证工程
```

## 环境与技术栈

- 嘉立创EDA专业版 4.1.140（`D:\Program Files\lceda-pro`），半离线模式
- 通过 `lceda-pro` 自带 CLI 以隐藏窗口会话驱动，不占用桌面、不需要点鼠标
- 工程格式 `.eprj3`（文件夹工程：`.eprj3` + `sch/` + `pcb/`），改动由编辑器写盘
- PowerShell 7 + Node（编辑器内 JS 运行时）

## 复现

见 `docs/复现说明.md`。最短路径：

```powershell
pwsh -File scripts/run-cases.ps1      # 3 个案例全跑，末尾打印与预期是否一致
```

## 已知限制（诚实边界）

- **端到端生成：PCB 侧已打通，上游自动生成未做**：当前可在既有/夹具工程上完成原理图变更导入 PCB、补板框、自动布线、DRC 复核与制造资料导出；从一句话构想自动选型、画原理图、自动布局仍是下一阶段目标，未写入任何已通过结论。自动布线为 beta 作业模型，结果未人工审布局/线宽/载流，不背书可投产。
- **价格与实时库存没有接**：库里能拿到型号、封装、归档（Basic/Extended）、电气参数，拿不到实时价格和库存，所以报告只写「同规格可比参数」，报价必须人工在商城页面确认。
- **EDA 自己的容差门禁比「脚位一致」更严**：接口会额外比较符号外框尺寸（本次实测宽度偏差 >5% 即 `REPLACE_REJECTED`），脚位全对也可能被拒 —— 本工具如实报告拒绝原因，不绕过去硬改。
- **封装变化只提示不处理**：换封装意味着 PCB 焊盘要重画，工具只标红，不自作主张改 PCB。
- **不做电气正确性背书**：耐压、电流余量、时序这类判断超出「脚位 + 参数」的范围，报告里列为人工确认项。
- 目前只在嘉立创EDA专业版 4.1.128 上验证；CLI 版本低于 4.1.70 不支持本方案所需的半离线接口。
