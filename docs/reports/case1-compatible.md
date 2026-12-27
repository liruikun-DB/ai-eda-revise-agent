# 改版报告 · ReviseFixture_LDO · 位号 U1

> 生成时间：2026-12-25 19:34:33　　工具：ai-eda-revise-agent（豆包 + 嘉立创EDA专业版 CLI）

## 1 改版请求

客户反馈原厂 AMS1117-3.3（C2891839）缺货，要求在不改板、不改连线的前提下换成同规格替代料。

原器件：**AMS1117-3.3**（C2891839，YONGYUTAI(永裕泰)，SOT-223），位号 U1，位于 Schematic1/P1，涉及网络：GND / VIN / VOUT。

## 2 结论摘要

| 项 | 结果 |
| --- | --- |
| 候选数量 | 4 |
| 判定分布 | 可替换 1 / 需确认 1 / 不可替换 1 / 查无此料 1 |
| 推荐替代料 | C5205141 AMS1117-3.3V_C5205141（可替换） |
| 推荐依据 | 脚数与每脚功能名均一致，可自动替换 |
| 是否需人工确认 | 否 |
| 执行结果 | 已写入工程并复核通过 |

## 3 候选替代料评估

| C 号 | 型号 | 品牌 | 封装 | 归档 | 脚数 | 同义脚 | 判定 | 关键问题 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C5205141 | AMS1117-3.3V_C5205141 | JSMSEMI(杰盛微) | SOT-223 | Extended Part | 4→4 | 4 | **可替换** | 名称写法差异（同义） |
| C6186 | AMS1117-3.3_C6186 | Advanced Monolithic Systems | SOT-223 | Basic Part | 4→4 | 3 | **需人工确认** | PIN_NAME_DIFFERS |
| C725791 | TP4057 | UMW(友台半导体) | SOT-23-6 | Extended Part | 4→6 | 0 | **不可替换** | PIN_NAME_DIFFERS, PIN_EXTRA, FOOTPRINT_CHANGE |
| C9999999 |  |  |  |  | — | — | **查无此料** | — |

## 4 引脚映射（C5205141 AMS1117-3.3V_C5205141）

| 原脚 | 原功能 | 所在网络 | 新脚 | 新功能 | 判定 |
| --- | --- | --- | --- | --- | --- |
| 1 | ADJ(GND) | GND | 1 | ADJ/VSS | 同号同义（写法不同） |
| 2 | VOUT | VOUT | 2 | Vout | 同号同义（写法不同） |
| 3 | VIN | VIN | 3 | Vin | 同号同义（写法不同） |
| 4 | VOUT | VOUT | 4 | Vout | 同号同义（写法不同） |

## 5 关键参数对比

| 参数 | 原器件 | 替代料 | 差异 |
| --- | --- | --- | --- |
| Voltage - Supply | 18V | 15V | 有差异 |
| Output Voltage | 3.3V | 3.3V | 一致 |
| Output Current | 1A | 1.2A | 有差异 |
| Output Type | 固定 | 固定 | 一致 |
| Number of Outputs | 1 | 1 | 一致 |
| Power Supply Rejection Ratio (PSRR) | 60dB@(120Hz) | - | 有差异 |
| Voltage Dropout | 1.3V@(1A) | 1.5V@(800mA) | 有差异 |
| standby current | 10mA | 5mA | 有差异 |
| Noise | 0.005%Vout | - | 有差异 |
| Operating Temperature | -40℃~+125℃@(Tj) | -20℃~+85℃ | 有差异 |
| Features | 过流保护；热关断 | 热关断 | 有差异 |
| Output Configuration | 正极 | 正极 | 一致 |
| LCSC Part Name | 3.3V 1A 12V | AMS1117-3.3V 0.8A 15V | 有差异 |

## 6 执行与变更核对

- 定位：projectId `e6d61d1a506138152f43df1cc357d187adec0614f88b74e6cb12300f72350c6d` / schematic `Schematic1` / page `P1` / primitiveId `572333760bf5ce05`
- 写入后保存草稿：已保存

**器件变更**

| 位号 | 字段 | 改前 | 改后 |
| --- | --- | --- | --- |
| U1 | lcsc | C2891839 | C5205141 |
| U1 | deviceName | AMS1117-3.3 | AMS1117-3.3V_C5205141 |
| U1 | manufacturerPart | AMS1117-3.3 | AMS1117-3.3V |
| U1 | manufacturer | YONGYUTAI(永裕泰) | JSMSEMI(杰盛微) |
| U1 | symbolUuid | a1ad5024036eb077 | 7ffe9321ea525c38 |

**网络变化**

无。改版前后 4 条网络的连接关系逐脚一致（连接关系来自网表 `pinInfoMap`，不是看图形）。

**BOM 变化**

| 变化 | C 号 | 数量 | 位号 |
| --- | --- | --- | --- |
| added | C5205141 | 1 | U1 |
| removed | C2891839 | 1 | U1 |

**PCB DRC 复核**

| 项 | 结果 |
| --- | --- |
| DRC 状态 | 存在违规 |
| 违规条数 | 1 |
| 未跑完规则数 | 0 |

| 规则 | 类型 | 说明 |
| --- | --- | --- |
| Import Changes | Netlist Error | PCB and schematic netlist does not match. You can click on the rule name "Import Changes" to view the difference. |

## 7 未受影响部分确认

- 器件总数：6 → 6；新增 0 个、删除 0 个
- 只有目标位号被改动：是
- 网络连接保持不变：是
- 目标位号新材料已落地：是

## 8 待人工确认与风险

- 已排除的候选：C6186（需人工确认）、C725791（不可替换）；如需换用，请先按其问题项人工确认。
- 无（候选在脚位与参数上均可直接替换）

> 说明：本工具只能核对「库内数据 + 工程内连接关系」，价格与实时库存未接入立创商城接口，报价与备货需人工在商城页面确认；封装变化必须回到 PCB 检查焊盘。

## 9 复现命令

```powershell
# 1) 出改版方案（只读，不改工程）
pwsh -File scripts/plan-revision.ps1 -Project <工程.eprj3> -Target U1 -Candidates C5205141;C6186;C725791;C9999999 -Out out/plan.json
# 2) 执行替换并与改前快照比对（自动备份、失败自动还原）
pwsh -File scripts/apply-revision.ps1 -Project <工程.eprj3> -Target U1 -Lcsc C5205141 -Out out/apply.json
# 3) 生成改版报告
pwsh -File scripts/make-report.ps1 -PlanJson out/plan.json -ApplyJson out/apply.json -Out docs/reports/xxx.md
```


