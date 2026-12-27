<#
.SYNOPSIS
  A8：一键跑完三个测试案例（从干净夹具重建 → 出方案 → 执行/中止 → 重开工程复核 → 出报告）。
  所有产物落在 out/ 与 docs/reports/，工程副本在 tests/cases/<id>/。
.EXAMPLE
  pwsh -File scripts/run-cases.ps1
#>
param(
    [string]$CasesFile = 'tests/cases.json',
    [switch]$SkipReset
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$casesPath = if ([System.IO.Path]::IsPathRooted($CasesFile)) { $CasesFile } else { Join-Path $repo $CasesFile }
$spec = Get-Content -LiteralPath $casesPath -Raw -Encoding utf8 | ConvertFrom-Json

$fixtureDir = Join-Path $repo (Split-Path -Parent $spec.fixture)
$fixtureFile = Join-Path $repo $spec.fixture
$casesRoot = Join-Path $repo 'tests\cases'
$outDir = Join-Path $repo 'out'
$reportDir = Join-Path $repo 'docs\reports'
foreach ($d in @($outDir, $reportDir)) { New-Item -ItemType Directory -Force -Path $d | Out-Null }

function Field($obj, [string]$name) {
    if ($null -eq $obj) { return $null }
    $pr = $obj.PSObject.Properties[$name]
    if ($pr) { return $pr.Value }
    return $null
}

$results = @()

# 0) 从干净夹具重建每个案例工程，保证每次跑都从同一初始状态出发
if (-not $SkipReset) {
    foreach ($c in $spec.cases) {
        $dst = Join-Path $casesRoot $c.id
        if (Test-Path -LiteralPath $dst) { Remove-Item -LiteralPath $dst -Recurse -Force }
        Copy-Item -LiteralPath $fixtureDir -Destination $dst -Recurse -Force
    }
    Write-Host "[reset] 已从夹具重建 $($spec.cases.Count) 个案例工程"
}

# 1) 只读方案：一次评估全部候选
$planOut = Join-Path $outDir 'plan-u1.json'
$candStr = ($spec.candidates -join ';')
pwsh -NoProfile -File (Join-Path $PSScriptRoot 'plan-revision.ps1') -Project $spec.fixture -Target $spec.target -Candidates $candStr -Out 'out/plan-u1.json' | Out-Null
$plan = Get-Content -LiteralPath $planOut -Raw -Encoding utf8 | ConvertFrom-Json
Write-Host "[plan] 候选 $($plan.candidates.Count) 个，推荐 $(Field $plan.recommendation 'lcsc')"

# 2) 逐个案例执行 + 复核 + 出报告
foreach ($c in $spec.cases) {
    $projFile = Join-Path (Join-Path $casesRoot $c.id) (Split-Path -Leaf $spec.fixture)
    $applyOut = Join-Path $outDir ($c.id + '-apply.json')
    Write-Host "=== $($c.id)：$($c.title)"

    pwsh -NoProfile -File (Join-Path $PSScriptRoot 'apply-revision.ps1') -Project $projFile -Target $spec.target -Lcsc $c.lcsc -Out ('out/' + $c.id + '-apply.json') | Out-Null
    $apply = Get-Content -LiteralPath $applyOut -Raw -Encoding utf8 | ConvertFrom-Json

    # 写入成功的案例，重开工程再读一次，确认改动真的落盘
    $reopenOk = $null
    if ($apply.ok) {
        Close-AllEdaSessions
        $rd = Invoke-EdaProject -ProjectPath $projFile -Script @{ Name = 'read-design.js'; Args = @{}; TimeoutMs = 300000 }
        $rd | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath (Join-Path $outDir ($c.id + '-reopen.json')) -Encoding utf8
        $u = $rd.components | Where-Object { $_.designator -eq $spec.target } | Select-Object -First 1
        $reopenOk = ($u -and $u.lcsc -eq $c.lcsc)
    }

    $reportFile = Join-Path $reportDir ($c.id + '.md')
    pwsh -NoProfile -File (Join-Path $PSScriptRoot 'make-report.ps1') -PlanJson 'out/plan-u1.json' -ApplyJson ('out/' + $c.id + '-apply.json') -Request $c.request -Out ('docs/reports/' + $c.id + '.md') | Out-Null

    # 导出制造资料（只读工程；DFM 不可用如实记录，不阻断案例判定）
    $mfgOut = Join-Path $outDir ($c.id + '-manufacturing.json')
    $mfgDir = Join-Path $casesRoot ($c.id + '\manufacturing')
    $mfg = $null
    pwsh -NoProfile -File (Join-Path $PSScriptRoot 'export-manufacturing.ps1') -Project $projFile -OutDir $mfgDir -Prefix $c.id -Out $mfgOut | Out-Null
    if (Test-Path -LiteralPath $mfgOut) { $mfg = Get-Content -LiteralPath $mfgOut -Raw -Encoding utf8 | ConvertFrom-Json }

    $checks = Field $apply 'checks'
    $err = Field $apply 'error'
    $drc = Field $apply 'pcbDrc'
    $mfgFiles = if ($mfg) { @($mfg.manufacturing.files | Where-Object { $_.saved }).Count } else { '' }
    $row = [pscustomobject]@{
        Case        = $c.id
        Target      = "$($spec.target) → $($c.lcsc)"
        Precheck    = $apply.plan.precheck.verdict
        Written     = [bool]$apply.ok
        Landed      = if ($checks) { $checks.partLanded } elseif ($reopenOk) { $reopenOk } else { $false }
        NetsIntact  = if ($checks) { $checks.netsIntact } else { '工程未改动' }
        ReopenOk    = if ($null -eq $reopenOk) { '—' } else { $reopenOk }
        DrcState    = if ($drc) { $drc.state } else { '' }
        DrcViolations = if ($drc) { $drc.violationCount } else { '' }
        MfgSaved    = $mfgFiles
        DfmAvail    = if ($mfg) { $mfg.dfm.available } else { '' }
        Code        = if ($err) { $err.code } else { '' }
        Report      = Split-Path -Leaf $reportFile
    }
    # 期望值核对
    $expOk = ($row.Precheck -eq $c.expect.precheck) -and (($row.Written -eq $c.expect.writeAccepted) -or ($row.Written -eq [bool]$c.expect.writeAccepted))
    $expCode = Field $c.expect 'rejectCode'
    if ($expCode) { $expOk = $expOk -and ($row.Code -eq $expCode) }
    if ($apply.ok -and $c.expect.netsIntact) { $expOk = $expOk -and [bool]$checks.netsIntact -and [bool]$reopenOk }
    $row | Add-Member -NotePropertyName 'ExpectMatched' -NotePropertyValue $expOk
    $results += $row
    Write-Host ("    → 预检 {0} / 写入 {1} / 落盘 {2} / 码 {3} / 与预期一致 {4}" -f $row.Precheck, $row.Written, $row.Landed, $row.Code, $expOk)
}

# 3) 汇总
$summary = $results | ConvertTo-Json -Depth 6
$summary | Set-Content -LiteralPath (Join-Path $outDir 'cases-summary.json') -Encoding utf8
$results | Format-Table -AutoSize | Out-String -Width 200
"通过 $((@($results | Where-Object { $_.ExpectMatched })).Count)/$($results.Count) 个案例与预期一致"