<#
.SYNOPSIS
  练习板4 PCB 闭环：导入变更 → 自动布局 → 自动布线 → 拐角量化审计 → 丝印核查 → DRC → 纯顶层截图 → 导出制造资料。
  复用 practice2-pcb.js（通用闭环）。去耦电容 + 电源指示，4 器件 3 网络。
  说明：自动布局/布线为 beta；如实采集状态与几何计数，不判“可投产”。
.EXAMPLE
  pwsh -File scripts/build-practice4.ps1
#>
param(
    [string]$ProjectDir = 'tests/practice/Board4_Decouple',
    [string]$Prefix = 'practice4',
    [string]$Out = 'out/practice4-build.json',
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

Close-AllEdaSessions
$build = Invoke-EdaProject -ProjectPath $eprj.FullName -Script @{
    Name = 'practice2-pcb.js'
    Args = @{
        outDir           = ($mfgDir -replace '\\', '/')
        screenshotPrefix = 'practice4'
        routeTimeoutMs   = $RouteTimeoutMs
        layoutTimeoutMs  = $LayoutTimeoutMs
        outline          = @{ x = 0; y = 0; w = 1500; h = 700 }
    }
    TimeoutMs = 300000
}
$build | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $outPath -Encoding utf8

$layout = $build.layout
$routing = $build.routing
$audit = $build.audit
$drc = $build.drc
$drcState = if ($drc) { $drc.state } else { '' }
$drcViol = if ($drc) { $drc.violationCount } else { '' }
Write-Host ("[1/2] 布局={0} 布线={1} 走线={2} 过孔={3} 同层直角={4} 非45°斜线={5}；DRC={6} 违规={7}" -f `
    $layout.state, $routing.state, $routing.lineCount, $routing.viaCount, `
    $audit.sameLayerRightCount, $audit.slopes.Count, $drcState, $drcViol)

$mfgOut = Join-Path $repo 'out/practice4-manufacturing.json'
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
    RightAngles   = $audit.sameLayerRightCount
    Slopes        = $audit.slopes.Count
    DrcState      = $drcState
    DrcViolations = $drcViol
    MfgSaved      = "$mfgSaved/$mfgTotal"
    DfmAvailable  = $mfgDfm
    BuildJson     = $outPath
    MfgJson       = $mfgOut
    RoutedShot    = Join-Path $mfgDir 'practice4-routed-top.png'
}
