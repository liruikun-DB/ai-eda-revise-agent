# DeepSeek V4.1 Flash 画板实录：从 spec 复刻 555 呼吸灯板

> 用途：A9 之外的一轮「真实画板」演示——把客户端模型切到 **DeepSeek V4.1 Flash**（模型选择器显示「DeepSeek V4.1 Flash 高」，「高」是推理强度档位），在独立 worktree 里从 `555-breath.spec.json` 出发，走完 新建工程 → 原理图搭建 → PCB 摆位/自动布线 → 双层 GND 铺铜 → 网表逐脚比对 → DRC → 顶层图/原理图截图 → 制造资料导出。A9 的三条改版单证据（`docs/model-runs/deepseek/`）未改动。

## 1 运行信息

| 项 | 内容 |
|---|---|
| 模型 | DeepSeek V4.1 Flash（客户端选择器截图 `docs/model-runs/deepseek/screenshots/model-selector-deepseek-v41-flash.png`） |
| 作品基线 | `1d02b8f`（含上一轮 A9 修复）+ 本轮工具链小修（见第 5 节） |
| 独立 worktree | `D:\LCEDA\deepseek-board555\ai-eda-revise-agent`（不动主仓库未提交改动） |
| 时间 | 2026-12-29 22:28–22:45（Asia/Shanghai） |
| 环境 | Windows + PowerShell 7.6.4 + 嘉立创EDA专业版 4.1.140（CLI bridge `4.1.140.8cc86230`） |
| 工程产物 | `tests/deepseek/DeepSeek555/DeepSeek555.eprj3`（原始记录 JSON 在 `out/ds555-*.json`） |

## 2 做了什么（按顺序）

1. **从 spec 新建工程**：`pwsh -File scripts/new-fixture.ps1 -Spec tests/fixtures/555-breath.spec.json -FriendlyName DeepSeek555 -Dest tests/deepseek`
   - 库取 19 颗料（TP4056 C382139、NE555 C504549、Type-C 6P C19274013、PH2.0-2P C18077753、3×LED C2286、10uF/100nF、1.2k/1k/220R/100k/5.1k 等），位号 C1–C4 / J1–J2 / LED1–LED3 / R1–R8 / U1–U2；
   - 按 spec 放器件、拉短线桩、打网络标签/电源地符号；同框内部与临时网 `$1N50~$1N54` 用导线直连；
   - 标题栏回读：图纸 A4、版本 V1.0、公司 嘉立创EDA（见 `ds555-schematic.png` 右下标题栏）。
2. **原理图复核**：`read-design.ps1` → 19 器件 / 15 网络（10 个具名网 + 5 个临时网），网络成员与 `555-breath.spec.json` 逐脚一致；原理图 DRC `out/ds555-sch-drc.json`：**0 error，10 条 warn（全部为 `NETOBJECTONGRID`）**；几何审计 `out/ds555-sch-audit.json` 见第 4 节缺口。
3. **PCB 摆位 + 自动布线**：`pwsh -File scripts/build-board555.ps1 -ProjectDir tests/deepseek/DeepSeek555 -Prefix ds555 -Out out/ds555-build.json -RouteTimeoutMs 180000`
   - `importChanges` 19/19 器件全部导入，原理图↔PCB 逐脚比对 `out/ds555-netlist-compare.json`：19 器件 / 59 焊盘 / **0 处差异** / 5 个临时网全部连通；
   - 板框：`(-410, 770, 1682×784 mil)` 即 **42.72 × 19.91 mm**（`PCB_PrimitivePolyline` 在 `BOARD_OUTLINE=11` 层新建）；
   - 自动布线 `optimization=1`：**completed**，133 段走线（顶层 125 / 底层 8）、**6 个过孔**（孔径 12 mil / 焊盘 24 mil）、0 条非 45° 斜线、8 处同层直角（自动布线产生：GND×6、BAT×1、VIN×1，坐标见 `out/ds555-build.json → audit.rightAngles`）；
   - 全部走线线宽 10 mil（未按电流加宽，见缺口）。
4. **双层 GND 铺铜**：`scripts/js/pour-gnd.js`（本轮新增，参数化板框内缩）→ 顶层/底层各 1 块 GND 实心铺铜，区域 `R -380 740 1622 724`（板框内缩 30 mil），`rebuildAllCopperRegions()` 返回 2 块、回读填充顶层 58 区（solid 4）/底层 4 区（solid 1），保存成功（`out/ds555-pour.json`）。
5. **铺铜后复核**：`scripts/js/ds555-finalize.js`（本轮新增）→ PCB DRC **passed：totalCount=0、failedItems=0、violationCount=0（8 类违规全 0）**；输出顶层实拍图 `ds555-poured-top.png` 与原理图预览图 `ds555-schematic.png`（`out/ds555-finalize.json`）。
6. **导出制造资料**：`pwsh -File scripts/export-manufacturing.ps1 -Project tests/deepseek/DeepSeek555/DeepSeek555.eprj3 -OutDir tests/deepseek/DeepSeek555/manufacturing -Prefix ds555 -Out out/ds555-manufacturing.json` → **5/5**：`ds555_gerber.zip`、`ds555_bom.xlsx`、`ds555_pnp.xlsx`、`ds555_d356a.356a`、`ds555_pdf.pdf`；DFM 探测本机普通构建 `available=false / NOT_PRIVATE`，如实记录。

## 3 结果汇总

| 指标 | 实测 |
|---|---|
| 器件 / 网络 | 19 / 15（与 spec 完全一致） |
| 原理图↔PCB 网表 | 19 器件、59 焊盘、0 差异；5 临时网连通 |
| 板框 | 1682 × 784 mil（42.72 × 19.91 mm） |
| 走线 / 过孔 | 133 段（L1 125 / L2 8）/ 6 个（12/24 mil） |
| 同层直角 / 非 45° 斜线 | 8 / 0 |
| GND 铺铜 | 双层 solid，各 1 块，填充已重建 |
| PCB DRC（铺铜后） | passed，0 违规（8 类全 0） |
| 原理图 DRC | 0 error，10 warn（NETOBJECTONGRID） |
| 制造资料 | 5/5（Gerber/BOM/坐标/356A/PDF），DFM 本机不可用（NOT_PRIVATE） |
| 截图 | `ds555-routed-top.png`（布线后）、`ds555-poured-top.png`（铺铜后）、`ds555-schematic.png`（原理图预览） |

## 4 如实记录的缺口（未做人工整改）

- **布局不是模型自主布局**：PCB 摆位沿用 `scripts/build-board555.ps1` 里既有的参考成品坐标（照搬历史板位置），器件位置与布线路径每轮自动布线可能略有差异；这不是 AI 从头自主选位。
- **原理图模块框/标题缺失**：基线 `build-fixture.js` 只搭器件 + 导线 + 标签/符号，不画功能模块框和标题（审计 `boxes=0 / titles=0`）；相应位置标签有 5 处压器件框、1 处贴器件（CTRL 贴 C4）、2 处 J1 引脚标签压线；原理图 DRC 有 10 条 `NETOBJECTONGRID` 告警（器件/标签未对齐栅格，无错误级）。
- **PCB 走线未做人工整改**：8 处同层 90° 直角由自动布线产生；所有网络（含 VIN/BAT 1A 充电通路）仍是默认 10 mil，未按载流加宽；GND 自动布线的 54 段地线未删除（与铺铜并存，电气连通无冲突、DRC 0 违规）；丝印位号朝向未统一回正（LED1–3 等位号倒置、C3/C4/U2 附近丝印框/位号有重叠）。
- **DFM 与投产**：DFM 仅私有化版本可用，本机 `NOT_PRIVATE`；未做人工载流/工艺评审，不宣称可直接投产。
- 上述缺口与主仓库 2026-12-29 正在处理的「原理图框/模块框」工作同一来源，在基线提交里尚未合入，本轮未改动他人未提交内容。

## 5 本轮顺手修的工具问题

1. `scripts/js/create-board.js`：新建工程会同时出现「新建板 + 模板自带空板（如 Board1_1）」两块板，后续按首块板查找时可能落到空板上导致 `importChanges` 空跑。已补：除刚建的板外，删除原理图页 0 器件的模板空板后保存（本轮重建工程后仅剩 Board1 / Schematic1 / PCB1，`read-design.ps1` 页数 1）。
2. 新增 `scripts/js/pour-gnd.js`：参数化板框内缩双层 GND 实心铺铜 + 填充重建 + 回读 + 保存（原 Skill 内 `pour.js` 板框坐标写死，不通用）。
3. 新增 `scripts/js/ds555-finalize.js`：铺铜后 DRC + 计数统计 + 顶层/原理图截图。

## 6 复现命令

```powershell
# 在干净 worktree（基线 1d02b8f + 本轮小修）中
pwsh -NoProfile -File scripts/new-fixture.ps1 -Spec tests/fixtures/555-breath.spec.json -FriendlyName DeepSeek555 -Dest tests/deepseek -Description 'DeepSeek V4.1 Flash 会话从 spec 复刻 555 呼吸灯板'
pwsh -NoProfile -File scripts/build-board555.ps1 -ProjectDir tests/deepseek/DeepSeek555 -Prefix ds555 -Out out/ds555-build.json -RouteTimeoutMs 180000
# 铺铜与收尾（经 scripts/eda.ps1 的 Invoke-EdaProject 传参调用 pour-gnd.js / ds555-finalize.js / read-pour.js；参数见第 2 节）
pwsh -NoProfile -File scripts/export-manufacturing.ps1 -Project tests/deepseek/DeepSeek555/DeepSeek555.eprj3 -OutDir tests/deepseek/DeepSeek555/manufacturing -Prefix ds555 -Out out/ds555-manufacturing.json
```