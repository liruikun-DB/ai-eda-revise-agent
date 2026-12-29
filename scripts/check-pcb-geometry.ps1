<#
.SYNOPSIS
  PCB 复用几何审计：器件占位、拐角、过孔净空、丝印朝向、铺铜与层向统计。
.DESCRIPTION
  调用 `skills/lceda-polish/scripts/pcb-geometry-audit.js`；脚本只输出 CLI 可稳定回读的几何结论，
  封装 bodyBBox/fullBBox、文字字形压盖、孤岛连通性等不可稳定推断项进入 manualReview。
.EXAMPLE
  pwsh -File scripts/check-pcb-geometry.ps1 -Project tests/practice/Board555/Board555.eprj3 -Out out/board555-pcb-geometry.json
#>
param(
    [Parameter(Mandatory)][string]$Project,
    [Parameter(Mandatory)][string]$Out,
    [double]$CenterDistanceMil = 20,
    [double]$ViaPadMil = 15,
    [double]$ViaViaMil = 15,
    [switch]$AllowWarnings
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$projPath = if ([System.IO.Path]::IsPathRooted($Project)) { $Project } else { Join-Path $repo $Project }
$outPath = if ([System.IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $repo $Out }
$auditScript = Join-Path $repo 'skills/lceda-polish/scripts/pcb-geometry-audit.js'
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outPath) | Out-Null

Close-AllEdaSessions
$sid = Open-EdaSession -Path $projPath
try {
    $result = Invoke-EdaCodeFile -SessionId $sid -File $auditScript -Arguments @{
        centerDistanceMil = $CenterDistanceMil
        viaPadMil          = $ViaPadMil
        viaViaMil          = $ViaViaMil
    } -TimeoutMs 300000
} finally {
    Close-EdaSession -SessionId $sid
}

$result | ConvertTo-Json -Depth 14 | Set-Content -LiteralPath $outPath -Encoding utf8
$issues = @($result.issues)
$errors = @($issues | Where-Object { $_.severity -eq 'error' })
$summary = [pscustomobject]@{
    Project       = $result.project.friendlyName
    Available     = [bool]$result.available
    Pass          = [bool]$result.pass
    Components    = $result.counts.components
    Pads          = $result.counts.pads
    Lines         = $result.counts.lines
    Vias          = $result.counts.vias
    Pours         = $result.counts.pours
    RightAngles   = $result.counts.rightAngles
    Slopes        = $result.counts.slopes
    IssueCount    = $issues.Count
    ErrorCount    = $errors.Count
    ManualReview  = @($result.manualReview).Count
    Out           = $outPath
}
$summary | Format-List

if (-not $result.available) {
    throw "PCB 几何审计未完成：$($result.error.message)"
}
if (-not $result.pass -and -not $AllowWarnings) {
    exit 1
}
