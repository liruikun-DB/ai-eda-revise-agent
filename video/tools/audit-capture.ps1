<#
.SYNOPSIS
  只读审计采集：对 B3、555 两块板跑拐角/过孔/DRC 探针，原始结果落盘 video/work/。
  纯只读，不改动工程；供影片上屏数字复核。
#>
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
. (Join-Path $repo 'scripts\eda.ps1')

$work = Join-Path $repo 'video\work'
New-Item -ItemType Directory -Force -Path $work | Out-Null

$boards = @(
  @{ Tag = 'board555'; Project = Join-Path $repo 'tests\practice\Board555\Board555.eprj3' },
  @{ Tag = 'b3'; Project = Join-Path $repo 'tests\b3-demo\B3Demo_LDO\ReviseFixture_LDO.eprj3' }
)

foreach ($b in $boards) {
  Write-Host "=== $($b.Tag) ==="
  $corners = Invoke-EdaProject -ProjectPath $b.Project -Script @{ Name = 'probe-corners.js'; Args = @{}; TimeoutMs = 120000 }
  $vias    = Invoke-EdaProject -ProjectPath $b.Project -Script @{ Name = 'probe-via-count.js'; Args = @{}; TimeoutMs = 120000 }
  $drc     = Invoke-EdaProject -ProjectPath $b.Project -Script @{ Name = 'step-drc.js'; Args = @{}; TimeoutMs = 120000 }
  $out = [pscustomobject]@{
    tag        = $b.Tag
    capturedAt = (Get-Date).ToString('o')
    project    = $b.Project
    corners    = $corners
    vias       = $vias
    drc        = $drc
  }
  $file = Join-Path $work ($b.Tag + '-audit.json')
  $out | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $file -Encoding utf8
  Write-Host ("  线段 {0} / 直角 {1} / 斜线 {2} / 过孔 {3} / DRC {4} 违规 {5}" -f `
    $corners.totalSegments, $corners.rightCount, $corners.slopeCount, $vias.total, $drc.state, $drc.violationCount)
}
