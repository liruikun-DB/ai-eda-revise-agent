# 改版报告 ·  · 位号 

> 生成时间：2026-12-20 11:09:42　　工具：ai-eda-revise-agent（豆包 + 嘉立创EDA专业版 CLI）

## 1 改版请求

test

原器件：****（，，），位号 ，位于 /，涉及网络：。

## 2 结论摘要

| 项 | 结果 |
| --- | --- |
| 候选数量 |  |
| 判定分布 | 可替换  / 需确认  / 不可替换  / 查无此料  |

## 3 候选替代料评估

| C 号 | 型号 | 品牌 | 封装 | 归档 | 脚数 | 同义脚 | 判定 | 关键问题 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

## 8 待人工确认与风险

- 无（候选在脚位与参数上均可直接替换）

> 说明：本工具只能核对「库内数据 + 工程内连接关系」，价格与实时库存未接入立创商城接口，报价与备货需人工在商城页面确认；封装变化必须回到 PCB 检查焊盘。

## 9 复现命令

```powershell
# 1) 出改版方案（只读，不改工程）
pwsh -File scripts/plan-revision.ps1 -Project <工程.eprj3> -Target  -Candidates  -Out out/plan.json
# 2) 执行替换并与改前快照比对（自动备份、失败自动还原）
# 3) 生成改版报告
pwsh -File scripts/make-report.ps1 -Plan out/plan.json -Apply out/apply.json -Out docs/reports/xxx.md
```


