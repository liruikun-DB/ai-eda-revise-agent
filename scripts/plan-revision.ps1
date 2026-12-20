<#
.SYNOPSIS
  生成改版方案：目标器件 + 候选替代料 → 引脚映射表与可替换性结论（A2/A3），不修改工程。
.EXAMPLE
  pwsh -File scripts/plan-revision.ps1 -Project tests/fixtures/ReviseFixture_LDO/ReviseFixture_LDO.eprj3 -Target U1 -Candidates C2891839,C5205141,C5120765 -Out out/plan-u1.json
#>
param(
    [Parameter(Mandatory)][string]$Project,
    [Parameter(Mandatory)][string]$Target,
    [Parameter(Mandatory)][string]$Candidates,   # 逗号分隔的 C 号，如 C2891839,C5205141
    [Parameter(Mandatory)][string]$Out
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$candList = @($Candidates -split '[,;\s]+' | Where-Object { $_ } | ForEach-Object { $_.Trim("'", '"').Trim().ToUpper() } | Where-Object { $_ })
if (-not $candList.Count) { throw '候选 C 号为空' }

$repo = Split-Path -Parent $PSScriptRoot
$projPath = if ([System.IO.Path]::IsPathRooted($Project)) { $Project } else { Join-Path $repo $Project }
$outPath = if ([System.IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $repo $Out }
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outPath) | Out-Null

Close-AllEdaSessions
$plan = Invoke-EdaProject -ProjectPath $projPath -Script @{
    Name = 'plan-revision.js'
    Args = @{ target = $Target; candidates = @($candList) }
    TimeoutMs = 420000
}
$plan | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $outPath -Encoding utf8

function Get-Field($obj, $name) {
    if ($null -eq $obj) { return $null }
    $p = $obj.PSObject.Properties[$name]
    if ($p) { return $p.Value }
    return $null
}

[pscustomobject]@{
    Target         = $plan.target.designator
    CurrentPart    = "$($plan.target.deviceName) ($($plan.target.lcsc))"
    AffectedNets   = ($plan.target.affectedNets -join ', ')
    Candidates     = $plan.candidates.Count
    Verdicts       = ($plan.candidates | ForEach-Object { $v = Get-Field $_ 'verdict'; "$($_.lcsc)=" + $(if ($v) { $v } else { 'not-found' }) }) -join ', '
    Recommendation = if (Get-Field $plan 'recommendation') { "$($plan.recommendation.lcsc) ($($plan.recommendation.verdict))" } else { '无' }
    Out            = $outPath
}
