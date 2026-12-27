<#
.SYNOPSIS
  练习板1 PCB 闭环：导入变更 → 自动布局 → 自动布线 → DRC → 保存截图 → 导出制造资料。
  复用已验证 LDO 规格（6 器件 4 网络）；本轮新增自动布局实测。
  说明：自动布局/布线为 beta 作业模型；脚本如实采集状态与几何计数，不判“可投产”。
.EXAMPLE
  pwsh -File scripts/build-practice1.ps1
#>
param(
    [string]$ProjectDir = 'tests/practice/Board1_LDO',
    [string]$Prefix = 'practice1',
    [string]$Out = 'out/practice1-build.json',
    [switch]$Keep,
    [int]$RouteTimeoutMs = 180000,
    [int]$LayoutTimeoutMs = 120000
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$projDir = if ([System.IO.Path]::IsPathRooted($ProjectDir)) { $ProjectDir } else { Join-Path $repo $ProjectDir }
$eprj = Get-ChildItem -LiteralPath $projDir -Filter '*.eprj3' | Select-Object -First 1
if (-not $eprj) { throw "工程目录里没有 .eprj3：$projDir" }
$mfgDir = Join-Path $projDir 'manufacturing'
$outPath = if ([System.IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $repo $Out }
New-Item -ItemType Directory -Force -Path (Split-Path $outPath) | Out-Null

# 1. PCB 闭环
Close-AllEdaSessions
$build = Invoke-EdaProject -ProjectPath $eprj.FullName -Script @{
    Name = 'practice-pcb.js'
    Args = @{
        outDir          = ($mfgDir -replace '\\', '/')
        screenshotPrefix = 'practice1'
        routeTimeoutMs  = $RouteTimeoutMs
        layoutTimeoutMs = $LayoutTimeoutMs
    }
    TimeoutMs = 300000
}
$build | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $outPath -Encoding utf8

$layout = $build.layout
$routing = $build.routing
$drc = $build.drc
$drcState = if ($drc) { $drc.state } else { '' }
$drcViol = if ($drc) { $drc.violationCount } else { '' }
Write-Host ("[1/2] 布局 state={0} 进度={1}；布线 state={2} 进度={3} 走线={4} 过孔={5}；DRC state={6} 违规={7}" -f `
    $layout.state, $layout.progress, $routing.state, $routing.progress, $routing.lineCount, $routing.viaCount, $drcState, $drcViol)

# 2. 导出制造资料（DFM 不可用如实记录）
$mfgOut = Join-Path $repo 'out/practice1-manufacturing.json'
& pwsh -NoProfile -File (Join-Path $PSScriptRoot 'export-manufacturing.ps1') `
    -Project $eprj.FullName -OutDir $mfgDir -Prefix $Prefix -Out $mfgOut | Out-Null

$mfg = Get-Content -LiteralPath $mfgOut -Raw -Encoding utf8 | ConvertFrom-Json
$mfgFiles = @($mfg.manufacturing.files)
$mfgSaved = @($mfgFiles | Where-Object { $_.saved }).Count
$mfgTotal = $mfgFiles.Count
$mfgDfm = if ($mfg.dfm) { $mfg.dfm.available } else { '' }

[pscustomobject]@{
    Project       = $build.project.friendlyName
    Imported      = $build.importChanges.ok
    LayoutState   = $layout.state
    RouteState    = $routing.state
    Lines         = $routing.lineCount
    Vias          = $routing.viaCount
    LinesByLayer  = $routing.linesByLayer
    DrcState      = $drcState
    DrcViolations = $drcViol
    MfgSaved      = "$mfgSaved/$mfgTotal"
    DfmAvailable  = $mfgDfm
    BuildJson     = $outPath
    MfgJson       = $mfgOut
    AfterLayoutShot = Join-Path $mfgDir 'practice1-after-layout.png'
    RoutedShot      = Join-Path $mfgDir 'practice1-routed-top.png'
}
