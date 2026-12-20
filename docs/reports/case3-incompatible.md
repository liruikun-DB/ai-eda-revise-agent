# 改版报告 · ReviseFixture_LDO · 位号 U1

> 生成时间：2026-12-20 11:19:45　　工具：ai-eda-revise-agent（豆包 + 嘉立创EDA专业版 CLI）

## 1 改版请求

客户在 BOM 里指定 U1 用 TP4057（C725791），要求直接照单改。

原器件：**AMS1117-3.3**（C2891839，YONGYUTAI(永裕泰)，SOT-223），位号 U1，位于 Schematic1/P1，涉及网络：GND / VIN / VOUT。

## 2 结论摘要

| 项 | 结果 |
| --- | --- |
| 候选数量 | 4 |
| 判定分布 | 可替换 1 / 需确认 1 / 不可替换 1 / 查无此料 1 |
| 推荐替代料 | C5205141 AMS1117-3.3V_C5205141（可替换） |
| 推荐依据 | 脚数与每脚功能名均一致，可自动替换 |
| 是否需人工确认 | 否 |
| 执行结果 | 未写入（precheck 阶段中止） |
| 中止原因 | `PRECHECK_INCOMPATIBLE` 引脚映射判定为不兼容，已中止写入（如确需强制写入请加 force） |

## 3 候选替代料评估

| C 号 | 型号 | 品牌 | 封装 | 归档 | 脚数 | 同义脚 | 判定 | 关键问题 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C5205141 | AMS1117-3.3V_C5205141 | JSMSEMI(杰盛微) | SOT-223 | Extended Part | 4→4 | 4 | **可替换** | 名称写法差异（同义） |
| C6186 | AMS1117-3.3_C6186 | Advanced Monolithic Systems | SOT-223 | Basic Part | 4→4 | 3 | **需人工确认** | PIN_NAME_DIFFERS |
| C725791 | TP4057 | UMW(友台半导体) | SOT-23-6 | Extended Part | 4→6 | 0 | **不可替换** | PIN_NAME_DIFFERS, PIN_EXTRA, FOOTPRINT_CHANGE |
| C9999999 |  |  |  |  | — | — | **查无此料** | — |

## 4 引脚映射（C725791 TP4057）

| 原脚 | 原功能 | 所在网络 | 新脚 | 新功能 | 判定 |
| --- | --- | --- | --- | --- | --- |
| 1 | ADJ(GND) | GND | 1 | CHRG# | 同名脚不同功能 |
| 2 | VOUT | VOUT | 2 | GND | 同名脚不同功能 |
| 3 | VIN | VIN | 3 | BAT | 同名脚不同功能 |
| 4 | VOUT | VOUT | 4 | VCC | 同名脚不同功能 |
| 5 |  |  | 5 | STDBY# | 新器件多出此脚 |
| 6 |  |  | 6 | PROG | 新器件多出此脚 |

## 5 关键参数对比

| 参数 | 原器件 | 替代料 | 差异 |
| --- | --- | --- | --- |
| Voltage - Supply | 18V | 4V~6.5V | 有差异 |
| Output Voltage | 3.3V |  | 替代料未提供该参数 |
| Output Current | 1A |  | 替代料未提供该参数 |
| Output Type | 固定 |  | 替代料未提供该参数 |
| Number of Outputs | 1 |  | 替代料未提供该参数 |
| Power Supply Rejection Ratio (PSRR) | 60dB@(120Hz) |  | 替代料未提供该参数 |
| Voltage Dropout | 1.3V@(1A) |  | 替代料未提供该参数 |
| standby current | 10mA |  | 替代料未提供该参数 |
| Noise | 0.005%Vout |  | 替代料未提供该参数 |
| Operating Temperature | -40℃~+125℃@(Tj) | -40℃~+85℃ | 有差异 |
| Features | 过流保护；热关断 | 恒压充电；恒流充电；自动再充电；充电终止；软启动；可编程充电电流；欠压锁定；涓流充电 | 有差异 |
| Output Configuration | 正极 |  | 替代料未提供该参数 |
| LCSC Part Name | 3.3V 1A 12V | 500mA线性锂离子电池充电器 | 有差异 |

## 6 中止记录

- 中止阶段：precheck
- 错误码：`PRECHECK_INCOMPATIBLE`
- 说明：引脚映射判定为不兼容，已中止写入（如确需强制写入请加 force）
- 工程是否被改动：否（接口拒绝时不产生任何改动；本次执行前已备份 .eprj3，若检测到写入异常会自动用备份还原）

## 7 未受影响部分确认

- 本次未写入工程，改版前后工程内容完全一致（可用 `git diff` 或文件哈希复核）。

## 8 待人工确认与风险

- [review] C725791 第 1 脚 `PIN_NAME_DIFFERS`：同号脚功能名不同：ADJ(GND) → CHRG#，网络 GND 会被接到新的 1 脚，需人工确认定义是否一致
- [review] C725791 第 2 脚 `PIN_NAME_DIFFERS`：同号脚功能名不同：VOUT → GND，网络 VOUT 会被接到新的 2 脚，需人工确认定义是否一致
- [review] C725791 第 3 脚 `PIN_NAME_DIFFERS`：同号脚功能名不同：VIN → BAT，网络 VIN 会被接到新的 3 脚，需人工确认定义是否一致
- [review] C725791 第 4 脚 `PIN_NAME_DIFFERS`：同号脚功能名不同：VOUT → VCC，网络 VOUT 会被接到新的 4 脚，需人工确认定义是否一致
- [review] C725791 第 5 脚 `PIN_EXTRA`：新器件多出 5 脚（STDBY#），原设计未使用
- [review] C725791 第 6 脚 `PIN_EXTRA`：新器件多出 6 脚（PROG），原设计未使用
- [review] C725791 `FOOTPRINT_CHANGE`：封装变化：SOT-223 → SOT-23-6，需确认 PCB 焊盘与装配空间
- 已排除的候选：C6186（需人工确认）、C725791（不可替换）；如需换用，请先按其问题项人工确认。

> 说明：本工具只能核对「库内数据 + 工程内连接关系」，价格与实时库存未接入立创商城接口，报价与备货需人工在商城页面确认；封装变化必须回到 PCB 检查焊盘。

## 9 复现命令

```powershell
# 1) 出改版方案（只读，不改工程）
pwsh -File scripts/plan-revision.ps1 -Project <工程.eprj3> -Target U1 -Candidates C5205141;C6186;C725791;C9999999 -Out out/plan.json
# 2) 执行替换并与改前快照比对（自动备份、失败自动还原）
pwsh -File scripts/apply-revision.ps1 -Project <工程.eprj3> -Target U1 -Lcsc C725791 -Out out/apply.json
# 3) 生成改版报告
pwsh -File scripts/make-report.ps1 -PlanJson out/plan.json -ApplyJson out/apply.json -Out docs/reports/xxx.md
```


