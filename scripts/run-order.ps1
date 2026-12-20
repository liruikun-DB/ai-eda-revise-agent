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

$planRel = "$OutDir/$tag-plan.json".Replace('\', '/')
pwsh -NoProfile -File (Join-Path $PSScriptRoot 'plan-revision.ps1') -Project $projPath -Target $o.target -Candidates (($o.candidates) -join ';') -Out $planRel | Out-Null

$result = [pscustomobject]@{ Order = $tag; Plan = $planRel; Apply = $null; Report = $null }

$applyLcsc = Field $o 'apply'
if ($applyLcsc) {
    $applyRel = "$OutDir/$tag-apply.json".Replace('\', '/')
    pwsh -NoProfile -File (Join-Path $PSScriptRoot 'apply-revision.ps1') -Project $projPath -Target $o.target -Lcsc $applyLcsc -Out $applyRel | Out-Null
    $result.Apply = $applyRel

    $reportRel = "docs/reports/$tag.md"
    pwsh -NoProfile -File (Join-Path $PSScriptRoot 'make-report.ps1') -PlanJson $planRel -ApplyJson $applyRel -Request $o.request -Out $reportRel | Out-Null
    $result.Report = $reportRel
    $aFile = if ([System.IO.Path]::IsPathRooted($applyRel)) { $applyRel } else { Join-Path $repo $applyRel }
    $a = Get-Content -LiteralPath $aFile -Raw -Encoding utf8 | ConvertFrom-Json
    $result | Add-Member -NotePropertyName 'Written' -NotePropertyValue ([bool]$a.ok)
    $result | Add-Member -NotePropertyName 'Code' -NotePropertyValue $(if (Field $a 'error') { $a.error.code } else { '' })
}
$result | Format-List | Out-String -Width 160