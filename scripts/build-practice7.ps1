<#
.SYNOPSIS
  练习板7 · 去耦电容手动摆位基线：C1 贴电源端子就近摆位（跳过自动布局）→ 布线 → 拐角审计 → DRC → 纯顶层截图 → 制造资料。
  与板4 自动布局结果对照。说明：自动布线为 beta；如实采集，不判“可投产”。
.EXAMPLE
  pwsh -File scripts/build-practice7.ps1
#>
param(
    [string]$ProjectDir = 'tests/practice/Board7_Manual',
    [string]$Prefix = 'practice7',
    [string]$Out = 'out/practice7-build.json',
    [int]$RouteTimeoutMs = 180000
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

# 手动就近摆位（mil，rotation=0 丝印正向）：J1 左 → C1 去耦贴入口 → R1 → D1
$positions = @{
    'J1' = @{ x = 240; y = -420; rotation = 0 }
    'C1' = @{ x = 470; y = -420; rotation = 0 }
    'R1' = @{ x = 660; y = -420; rotation = 0 }
    'D1' = @{ x = 850; y = -420; rotation = 0 }
}

Close-AllEdaSessions
$build = Invoke-EdaProject -ProjectPath $eprj.FullName -Script @{
    Name = 'manual-pcb.js'
    Args = @{
        outDir           = ($mfgDir -replace '\\', '/')
        screenshotPrefix = 'practice7'
        routeTimeoutMs   = $RouteTimeoutMs
        outline          = @{ x = 20; y = -160; w = 930; h = 500 }
        positions        = $positions
    }
    TimeoutMs = 300000
}
$build | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $outPath -Encoding utf8

$manual = $build.manual
$routing = $build.routing
$audit = $build.audit
$drc = $build.drc
$drcState = if ($drc) { $drc.state } else { '' }
$drcViol = if ($drc) { $drc.violationCount } else { '' }
Write-Host ("[1/2] 摆位={0} 布线={1} 走线={2} 过孔={3} 同层直角={4} 非45°斜线={5}；DRC={6} 违规={7}" -f `
    $(if ($manual.error) { 'error:' + $manual.error } else { 'moved:' + $manual.moved.Count }), `
    $routing.state, $routing.lineCount, $routing.viaCount, `
    $audit.sameLayerRightCount, $audit.slopes.Count, $drcState, $drcViol)

$mfgOut = Join-Path $repo 'out/practice7-manufacturing.json'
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
    Moved         = $manual.moved.Count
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
    RoutedShot    = Join-Path $mfgDir 'practice7-routed-top.png'
}
