# 测试案例工程副本

这个目录下的每个子目录都是一次运行时的工程副本，由 `scripts/run-cases.ps1` 从
`tests/fixtures/ReviseFixture_LDO` 自动重建，**不纳入版本库**（见 `.gitignore`）。

| 子目录 | 由谁生成 | 说明 |
|---|---|---|
| `case1-compatible/` | `run-cases.ps1` | 缺货换品牌，替换成功并落盘 |
| `case2-review/` | `run-cases.ps1` | 降本换料，被 `REPLACE_REJECTED` 拒绝，工程零改动 |
| `case3-incompatible/` | `run-cases.ps1` | 选型错误，被 `PRECHECK_INCOMPATIBLE` 拦下，工程零改动 |
| `order1-run/` `order2-run/` `order3-run/` | 手工建/可重建 | 改版单（A9）链路用的工程副本 |

想复现，从仓库根目录跑：

```powershell
pwsh -File scripts/run-cases.ps1
```

案例定义与预期结果见 `tests/cases.json`。
