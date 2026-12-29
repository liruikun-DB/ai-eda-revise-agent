<#
.SYNOPSIS
  555 呼吸灯板复刻：照搬历史成品器件坐标摆位 →（可选）自动布线 → 拐角审计 → DRC → 纯顶层截图。
  -SkipRouting 先只摆位出图核对；确认布局后再去掉开关跑布线。
.EXAMPLE
  pwsh -File scripts/build-board555.ps1 -SkipRouting
  pwsh -File scripts/build-board555.ps1
#>
param(
    [string]$ProjectDir = 'tests/practice/Board555',
    [string]$Prefix = '555',
    [string]$Out = 'out/practice555-build.json',
    [switch]$SkipRouting,
    [switch]$SkipDrc,
    [int]$RouteTimeoutMs = 300000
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

# 历史成品器件坐标（mil，rotation 与历史成品 PCB 探针一致；-90 按 270 处理）
$positions = @{
    'C1'  = @{ x = 190;  y = 147; rotation = 90 }
    'C2'  = @{ x = 635;  y = 120; rotation = 270 }
    'C3'  = @{ x = 930;  y = 700; rotation = 0 }
    'C4'  = @{ x = 930;  y = 589; rotation = 0 }
    'J1'  = @{ x = -246; y = 360; rotation = 270 }
    'J2'  = @{ x = 1060; y = 200; rotation = 90 }
    'LED1'= @{ x = -177; y = 700; rotation = 180 }
    'LED2'= @{ x = 94;   y = 700; rotation = 180 }
    'LED3'= @{ x = 365;  y = 700; rotation = 180 }
    'R1'  = @{ x = 200;  y = 315; rotation = 90 }
    'R2'  = @{ x = -310; y = 700; rotation = 0 }
    'R3'  = @{ x = -39;  y = 700; rotation = 0 }
    'R4'  = @{ x = 232;  y = 700; rotation = 0 }
    'R5'  = @{ x = 655;  y = 666; rotation = 0 }
    'R6'  = @{ x = 775;  y = 665; rotation = 0 }
    'R7'  = @{ x = 0;    y = 398; rotation = 180 }
    'R8'  = @{ x = 0;    y = 322; rotation = 180 }
    'U1'  = @{ x = 380;  y = 230; rotation = 270 }
    'U2'  = @{ x = 760;  y = 480; rotation = 0 }
}

Close-AllEdaSessions
$build = Invoke-EdaProject -ProjectPath $eprj.FullName -Script @{
    Name = 'manual-pcb.js'
    Args = @{
        outDir           = ($mfgDir -replace '\\', '/')
        screenshotPrefix = $Prefix
        routeTimeoutMs   = $RouteTimeoutMs
        skipRouting      = [bool]$SkipRouting
        skipDrc          = [bool]$SkipDrc
        outline          = @{ x = -410; y = 770; w = 1682; h = 784 }
        positions        = $positions
    }
    TimeoutMs = 360000
}
$build | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $outPath -Encoding utf8

$manual = $build.manual
$routing = $build.routing
$audit = $build.audit
$drc = $build.drc
$netlistCheck = $build.schematic.netlistCheck
$drcState = if ($drc -and ($drc.PSObject.Properties.Name -contains 'state')) { $drc.state } else { '' }
$drcViol = if ($drc -and ($drc.PSObject.Properties.Name -contains 'violationCount')) { $drc.violationCount } else { '' }
Write-Host ("摆位={0} 布线={1} 走线={2} 过孔={3} 同层直角={4} 非45°斜线={5}；网表={6} 不一致={7}；DRC={8} 违规={9}" -f `
    $(if ($manual.error) { 'error:' + $manual.error } else { 'moved:' + $manual.moved.Count }), `
    $routing.state, $routing.lineCount, $routing.viaCount, `
    $audit.sameLayerRightCount, $audit.slopes.Count, `
    $(if ($netlistCheck) { $netlistCheck.pass } else { '未采集' }), `
    $(if ($netlistCheck) { @($netlistCheck.diffs).Count + @($netlistCheck.missingInPcb).Count + @($netlistCheck.extraInPcb).Count + @($netlistCheck.tmpMismatch).Count } else { '' }), `
    $drcState, $drcViol)

$netlistOut = Join-Path $repo 'out/board555-netlist-check.json'
[pscustomobject]@{
    checkedAt = (Get-Date).ToString('o')
    project   = $build.project
    netlistCheck = $netlistCheck
} | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $netlistOut -Encoding utf8

[pscustomobject]@{
    Project       = $build.project.friendlyName
    Imported      = $build.importChanges.ok
    Moved         = $manual.moved.Count
    Skipped       = ($manual.skipped | ForEach-Object { $_.des }) -join ','
    RouteState    = $routing.state
    Lines         = $routing.lineCount
    Vias          = $routing.viaCount
    LinesByLayer  = $routing.linesByLayer
    RightAngles   = $audit.sameLayerRightCount
    Slopes        = $audit.slopes.Count
    DrcState      = $drcState
    DrcViolations = $drcViol
    NetlistPass   = if ($netlistCheck) { $netlistCheck.pass } else { '' }
    NetlistDiffs  = if ($netlistCheck) { @($netlistCheck.diffs).Count } else { '' }
    BuildJson     = $outPath
    NetlistJson   = $netlistOut
    RoutedShot    = Join-Path $mfgDir "$Prefix-routed-top.png"
}
