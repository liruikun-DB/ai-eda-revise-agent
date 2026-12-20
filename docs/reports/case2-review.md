# 改版报告 · ReviseFixture_LDO · 位号 U1

> 生成时间：2026-12-20 11:19:33　　工具：ai-eda-revise-agent（豆包 + 嘉立创EDA专业版 CLI）

## 1 改版请求

客户要降本，希望把 U1 换成嘉立创基础库（Basic Part）料号 C6186，同样 SOT-223 封装。

原器件：**AMS1117-3.3**（C2891839，YONGYUTAI(永裕泰)，SOT-223），位号 U1，位于 Schematic1/P1，涉及网络：GND / VIN / VOUT。

## 2 结论摘要

| 项 | 结果 |
| --- | --- |
| 候选数量 | 4 |
| 判定分布 | 可替换 1 / 需确认 1 / 不可替换 1 / 查无此料 1 |
| 推荐替代料 | C5205141 AMS1117-3.3V_C5205141（可替换） |
| 推荐依据 | 脚数与每脚功能名均一致，可自动替换 |
| 是否需人工确认 | 否 |
| 执行结果 | 未写入（replace 阶段中止） |
| 中止原因 | `REPLACE_REJECTED` 符号外框宽度偏差超过 5%（当前 90，目标 70）（目标器件 libraryUuid=0819f05c4eef4c71ace90d822a990e87 name=AMS1117-3.3_C6186，当前器件 primitiveId=572333760bf5ce05） |

## 3 候选替代料评估

| C 号 | 型号 | 品牌 | 封装 | 归档 | 脚数 | 同义脚 | 判定 | 关键问题 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C5205141 | AMS1117-3.3V_C5205141 | JSMSEMI(杰盛微) | SOT-223 | Extended Part | 4→4 | 4 | **可替换** | 名称写法差异（同义） |
| C6186 | AMS1117-3.3_C6186 | Advanced Monolithic Systems | SOT-223 | Basic Part | 4→4 | 3 | **需人工确认** | PIN_NAME_DIFFERS |
| C725791 | TP4057 | UMW(友台半导体) | SOT-23-6 | Extended Part | 4→6 | 0 | **不可替换** | PIN_NAME_DIFFERS, PIN_EXTRA, FOOTPRINT_CHANGE |
| C9999999 |  |  |  |  | — | — | **查无此料** | — |

## 4 引脚映射（C6186 AMS1117-3.3_C6186）

| 原脚 | 原功能 | 所在网络 | 新脚 | 新功能 | 判定 |
| --- | --- | --- | --- | --- | --- |
| 1 | ADJ(GND) | GND | 1 | GND | 同名脚不同功能 |
| 2 | VOUT | VOUT | 2 | VOUT | 同号同名 |
| 3 | VIN | VIN | 3 | VIN | 同号同名 |
| 4 | VOUT | VOUT | 4 | VOUT | 同号同名 |

## 5 关键参数对比

| 参数 | 原器件 | 替代料 | 差异 |
| --- | --- | --- | --- |
| Voltage - Supply | 18V | 15V | 有差异 |
| Output Voltage | 3.3V | 3.3V | 一致 |
| Output Current | 1A | 1A | 一致 |
| Output Type | 固定 | 固定 | 一致 |
| Number of Outputs | 1 | 1 | 一致 |
| Power Supply Rejection Ratio (PSRR) | 60dB@(120Hz) | 72dB@(120Hz) | 有差异 |
| Voltage Dropout | 1.3V@(1A) | 1.1V@(800mA) | 有差异 |
| standby current | 10mA | 5mA | 有差异 |
| Noise | 0.005%Vout | 0.003%Vout | 有差异 |
| Operating Temperature | -40℃~+125℃@(Tj) | -40℃~+125℃ | 有差异 |
| Features | 过流保护；热关断 | 短路保护；热关断；过流保护 | 有差异 |
| Output Configuration | 正极 | 正极 | 一致 |
| LCSC Part Name | 3.3V 1A 12V | 3.3V 1A 15V | 有差异 |

## 6 中止记录

- 中止阶段：replace
- 错误码：`REPLACE_REJECTED`
- 说明：符号外框宽度偏差超过 5%（当前 90，目标 70）（目标器件 libraryUuid=0819f05c4eef4c71ace90d822a990e87 name=AMS1117-3.3_C6186，当前器件 primitiveId=572333760bf5ce05）
- 工程是否被改动：否（接口拒绝时不产生任何改动；本次执行前已备份 .eprj3，若检测到写入异常会自动用备份还原）

## 7 未受影响部分确认

- 本次未写入工程，改版前后工程内容完全一致（可用 `git diff` 或文件哈希复核）。

## 8 待人工确认与风险

- [review] C6186 第 1 脚 `PIN_NAME_DIFFERS`：同号脚功能名不同：ADJ(GND) → GND，网络 GND 会被接到新的 1 脚，需人工确认定义是否一致
- 已排除的候选：C6186（需人工确认）、C725791（不可替换）；如需换用，请先按其问题项人工确认。

> 说明：本工具只能核对「库内数据 + 工程内连接关系」，价格与实时库存未接入立创商城接口，报价与备货需人工在商城页面确认；封装变化必须回到 PCB 检查焊盘。

## 9 复现命令

```powershell
# 1) 出改版方案（只读，不改工程）
pwsh -File scripts/plan-revision.ps1 -Project <工程.eprj3> -Target U1 -Candidates C5205141;C6186;C725791;C9999999 -Out out/plan.json
# 2) 执行替换并与改前快照比对（自动备份、失败自动还原）
pwsh -File scripts/apply-revision.ps1 -Project <工程.eprj3> -Target U1 -Lcsc C6186 -Out out/apply.json
# 3) 生成改版报告
pwsh -File scripts/make-report.ps1 -PlanJson out/plan.json -ApplyJson out/apply.json -Out docs/reports/xxx.md
```


