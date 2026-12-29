<#
.SYNOPSIS
  把「改版单」（模型输出的 JSON）跑成一次完整改版：出方案 → 执行/中止 → 重开复核 → 出报告。
  改版单就是模型与工具之间的唯一接口，人也能手写。
.EXAMPLE
  pwsh -File scripts/run-order.ps1 -Order tests/orders/order1-shortage.json -Project tests/fixtures/ReviseFixture_LDO/ReviseFixture_LDO.eprj3
#>
param(
    [Parameter(Mandatory)][string]$Order,
    [Parameter(Mandatory)][string]$Project,
    [string]$OutDir = 'out'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$orderPath = if ([System.IO.Path]::IsPathRooted($Order)) { $Order } else { Join-Path $repo $Order }
$projPath = if ([System.IO.Path]::IsPathRooted($Project)) { $Project } else { Join-Path $repo $Project }
$outDir = if ([System.IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $repo $OutDir }
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function Field($obj, [string]$name) {
    if ($null -eq $obj) { return $null }
    $pr = $obj.PSObject.Properties[$name]
    if ($pr) { return $pr.Value }
    return $null
}

$o = Get-Content -LiteralPath $orderPath -Raw -Encoding utf8 | ConvertFrom-Json
if (-not $o.target) { throw '改版单缺少 target（位号）' }
if (-not $o.candidates -or -not $o.candidates.Count) { throw '改版单缺少 candidates（候选 C 号）' }

$tag = $o.orderId
Write-Host "[order] $tag · 目标 $($o.target) · 候选 $(($o.candidates) -join '/')"
Write-Host "[order] 请求：$($o.request)"

function Resolve-RepoPath([string]$p) { if ([System.IO.Path]::IsPathRooted($p)) { $p } else { Join-Path $repo $p } }

$planRel = "$OutDir/$tag-plan.json".Replace('\', '/')
$applyRel = "$OutDir/$tag-apply.json".Replace('\', '/')
$reportRel = "docs/reports/$tag.md"
# 清掉上一次运行的旧回包/报告：子脚本失败时绝不能拿陈旧文件冒充本轮结果
foreach ($stale in @((Resolve-RepoPath $planRel), (Resolve-RepoPath $applyRel), (Resolve-RepoPath $reportRel))) {
    if (Test-Path -LiteralPath $stale) { Remove-Item -LiteralPath $stale -Force }
}

$planOut = & pwsh -NoProfile -File (Join-Path $PSScriptRoot 'plan-revision.ps1') -Project $projPath -Target $o.target -Candidates (($o.candidates) -join ';') -Out $planRel 2>&1 | Out-String
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath (Resolve-RepoPath $planRel))) {
    throw "生成改版方案失败（plan-revision.ps1 exit=$LASTEXITCODE）：`n$planOut"
}

$result = [pscustomobject]@{ Order = $tag; Plan = $planRel; Apply = $null; Report = $null }

$applyLcsc = Field $o 'apply'
if ($applyLcsc) {
    $applyOut = & pwsh -NoProfile -File (Join-Path $PSScriptRoot 'apply-revision.ps1') -Project $projPath -Target $o.target -Lcsc $applyLcsc -Out $applyRel 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath (Resolve-RepoPath $applyRel))) {
        throw "执行改版单失败（apply-revision.ps1 exit=$LASTEXITCODE）：`n$applyOut"
    }
    $result.Apply = $applyRel

    $reportOut = & pwsh -NoProfile -File (Join-Path $PSScriptRoot 'make-report.ps1') -PlanJson $planRel -ApplyJson $applyRel -Request $o.request -Out $reportRel 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath (Resolve-RepoPath $reportRel))) {
        throw "生成改版报告失败（make-report.ps1 exit=$LASTEXITCODE）：`n$reportOut"
    }
    $result.Report = $reportRel
    $aFile = Resolve-RepoPath $applyRel
    $a = Get-Content -LiteralPath $aFile -Raw -Encoding utf8 | ConvertFrom-Json
    $result | Add-Member -NotePropertyName 'Written' -NotePropertyValue ([bool]$a.ok)
    $result | Add-Member -NotePropertyName 'Code' -NotePropertyValue $(if (Field $a 'error') { $a.error.code } else { '' })
}
$result | Format-List | Out-String -Width 160