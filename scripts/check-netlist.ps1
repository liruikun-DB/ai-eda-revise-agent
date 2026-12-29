<#
.SYNOPSIS
  定稿复核：原理图 ↔ PCB 逐脚网表比对，输出结构化 JSON。
.DESCRIPTION
  核对位号、焊盘、网络名与临时网络连通性；临时网络 $1Nxxx 只按“位号.引脚”集合比对。
  默认比对不一致时退出码为 1；-AllowMismatch 仅落盘结果，不把不一致判为脚本失败。
.EXAMPLE
  pwsh -File scripts/check-netlist.ps1 -Project tests/practice/Board555/Board555.eprj3 -Out out/board555-netlist-check.json
#>
param(
    [Parameter(Mandatory)][string]$Project,
    [Parameter(Mandatory)][string]$Out,
    [switch]$AllowMismatch
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$projPath = if ([System.IO.Path]::IsPathRooted($Project)) { $Project } else { Join-Path $repo $Project }
$outPath = if ([System.IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $repo $Out }
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outPath) | Out-Null

Close-AllEdaSessions
$result = Invoke-EdaProject -ProjectPath $projPath -Script @{
    Name = 'compare-netlist.js'
    Args = @{}
    TimeoutMs = 300000
}
$result | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $outPath -Encoding utf8

$check = $result.netlistCheck
$summary = [pscustomobject]@{
    Project       = $result.project.friendlyName
    Available     = [bool]$check.available
    Pass          = [bool]$check.pass
    SchComponents = $check.schCompCount
    PcbComponents = $check.pcbCompCount
    SchPads       = $check.schPadCount
    PcbPads       = $check.pcbPadCount
    MissingInPcb  = @($check.missingInPcb)
    ExtraInPcb    = @($check.extraInPcb)
    DiffCount     = @($check.diffs).Count
    TempNetCount  = $check.tmpNetCount
    TempMismatch  = @($check.tmpMismatch)
    Out           = $outPath
}
$summary | Format-List

if (-not $check.available) {
    throw "网表比对未完成：$($check.error.message)"
}
if (-not $check.pass -and -not $AllowMismatch) {
    exit 1
}
