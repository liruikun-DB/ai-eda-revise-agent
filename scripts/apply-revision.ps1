<#
.SYNOPSIS
  A5/A6：把目标位号换成指定 C 号（原工程增量替换），并重读工程核对网表/BOM 差异。
  改动前自动备份 .eprj3，失败可原样还原。
.EXAMPLE
  pwsh -File scripts/apply-revision.ps1 -Project tests/fixtures/ReviseFixture_LDO/ReviseFixture_LDO.eprj3 -Target U1 -Lcsc C6186 -Out out/apply-u1-c6186.json
#>
param(
    [Parameter(Mandatory)][string]$Project,
    [Parameter(Mandatory)][string]$Target,
    [Parameter(Mandatory)][string]$Lcsc,
    [Parameter(Mandatory)][string]$Out,
    [switch]$DryRun,
    [switch]$Force,
    [switch]$NoBackup
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$projPath = if ([System.IO.Path]::IsPathRooted($Project)) { $Project } else { Join-Path $repo $Project }
$outPath = if ([System.IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $repo $Out }
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outPath) | Out-Null

# 备份：改工程前留原始 .eprj3，便于还原与复核
$backup = $null
if (-not $NoBackup -and -not $DryRun) {
    $backup = "$projPath.before-$Target-$(Get-Date -Format 'yyyyMMdd-HHmmss').bak"
    Copy-Item -LiteralPath $projPath -Destination $backup -Force
}

Close-AllEdaSessions
$r = Invoke-EdaProject -ProjectPath $projPath -Script @{
    Name = 'apply-revision.js'
    Args = @{ target = $Target; lcsc = $Lcsc; dryRun = $DryRun.IsPresent; force = $Force.IsPresent }
    TimeoutMs = 480000
}
$r | ConvertTo-Json -Depth 14 | Set-Content -LiteralPath $outPath -Encoding utf8

if ($r.ok -ne $true) {
    if ($backup -and (Test-Path -LiteralPath $backup) -and -not $DryRun) {
        Copy-Item -LiteralPath $backup -Destination $projPath -Force
        Write-Warning "写入未成功，已用备份还原工程：$backup"
    }
}

function Get-Field($obj, $name) {
    if ($null -eq $obj) { return $null }
    $p = $obj.PSObject.Properties[$name]
    if ($p) { return $p.Value }
    return $null
}
$checks = Get-Field $r 'checks'
$diff = Get-Field $r 'diff'
$err = Get-Field $r 'error'
$drc = Get-Field $r 'pcbDrc'

[pscustomobject]@{
    Result         = if ($r.ok) { 'OK' } else { "FAIL@$(Get-Field $r 'stage')" }
    Target         = $Target
    From           = "$($r.plan.from.deviceName) ($($r.plan.from.lcsc))"
    To             = "$($r.plan.to.deviceName) ($($r.plan.to.lcsc))"
    Precheck       = $r.plan.precheck.verdict
    PartLanded     = if ($checks) { $checks.partLanded } else { '' }
    OnlyTargetChg  = if ($checks) { $checks.onlyTargetComponentChanged } else { '' }
    NetsIntact     = if ($checks) { $checks.netsIntact } else { '' }
    BomChanges     = if ($diff) { ($diff.bom.changes | ForEach-Object { "$($_.status):$($_.lcsc)" }) -join ', ' } else { '' }
    PcbDrcState    = if ($drc) { $drc.state } else { '' }
    PcbDrcViolations = if ($drc) { $drc.violationCount } else { '' }
    BackedUpTo     = $backup
    Out            = $outPath
    Error          = if ($err) { "$($err.code): $($err.message)" } else { '' }
}
