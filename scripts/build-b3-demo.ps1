<#
.SYNOPSIS
  B3 端到端最小闭环：从夹具副本出发 → 原理图变更导入 PCB → 补板框 → 自动布线 → DRC 复核 → 保存截图 → 导出制造资料。
  复用已验证的夹具 LDO 规格（6 器件 4 网络）；建工程/放器件/组网链路由 new-fixture 流程保证。
  说明：自动布线为 beta 作业模型，本脚本如实采集作业状态与几何计数、DRC 违规数，不判“可投产”。
.EXAMPLE
  pwsh -File scripts/build-b3-demo.ps1
  pwsh -File scripts/build-b3-demo.ps1 -Keep
#>
param(
    [string]$Fixture = 'tests/fixtures/ReviseFixture_LDO/ReviseFixture_LDO.eprj3',
    [string]$DestName = 'B3Demo_LDO',
    [string]$Out = 'out/b3-demo-build.json',
    [switch]$Keep,
    [int]$RouteTimeoutMs = 180000
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$fixtureFile = if ([System.IO.Path]::IsPathRooted($Fixture)) { $Fixture } else { Join-Path $repo $Fixture }
$fixtureDir = Split-Path -Parent $fixtureFile
$destDir = Join-Path $repo (Join-Path 'tests\b3-demo' $DestName)
$eprj = Join-Path $destDir (Split-Path -Leaf $fixtureFile)
$mfgDir = Join-Path $destDir 'manufacturing'
$outPath = if ([System.IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $repo $Out }
New-Item -ItemType Directory -Force -Path (Split-Path $outPath) | Out-Null

# 1. 准备副本（默认每次从干净夹具重建；-Keep 保留现有副本）
if (-not $Keep) {
    if (Test-Path -LiteralPath $destDir) { Remove-Item -LiteralPath $destDir -Recurse -Force }
    Copy-Item -LiteralPath $fixtureDir -Destination $destDir -Recurse -Force
    Write-Host "[1/3] 已从夹具重建副本：$destDir"
} else {
    Write-Host "[1/3] 保留现有副本：$destDir"
}

# 2. PCB 侧闭环：导入变更 → 补板框 → 自动布线 → DRC → 保存 → 截图
Close-AllEdaSessions
$build = Invoke-EdaProject -ProjectPath $eprj -Script @{
    Name = 'build-pcb.js'
    Args = @{
        outDir          = ($mfgDir -replace '\\', '/')
        screenshotName  = 'b3-routed-top.png'
        routeTimeoutMs  = $RouteTimeoutMs
    }
    TimeoutMs = 300000
}
$build | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $outPath -Encoding utf8

$routing = $build.routing
$drc = $build.drc
$drcState = if ($drc) { $drc.state } else { '' }
$drcViol = if ($drc) { $drc.violationCount } else { '' }
Write-Host ("[2/3] 布线 state={0} 进度={1} 走线={2} 过孔={3}；DRC state={4} 违规={5}" -f `
    $routing.state, $routing.progress, $routing.lineCount, $routing.viaCount, $drcState, $drcViol)

# 3. 导出制造资料（只读工程；DFM 不可用如实记录，不阻断闭环）
$mfgOut = Join-Path $repo 'out/b3-demo-manufacturing.json'
& pwsh -NoProfile -File (Join-Path $PSScriptRoot 'export-manufacturing.ps1') `
    -Project $eprj -OutDir $mfgDir -Prefix 'b3' -Out $mfgOut | Out-Null

$mfg = Get-Content -LiteralPath $mfgOut -Raw -Encoding utf8 | ConvertFrom-Json
$mfgSaved = @($mfg.manufacturing.files | Where-Object { $_.saved }).Count

[pscustomobject]@{
    Project      = $build.project.friendlyName
    Imported     = $build.importChanges.ok
    Outline      = $build.outline.created -or $build.outline.existed
    RouteState   = $routing.state
    Lines        = $routing.lineCount
    Vias         = $routing.viaCount
    DrcState     = $drcState
    DrcViolations= $drcViol
    MfgSaved     = "$mfgSaved/$(@($mfg.manufacturing.files).Count)"
    DfmAvailable = $mfg.dfm.available
    BuildJson    = $outPath
    MfgJson      = $mfgOut
    Screenshot   = Join-Path $mfgDir 'b3-routed-top.png'
}
