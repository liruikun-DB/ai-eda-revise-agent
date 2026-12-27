<#
.SYNOPSIS
  对指定工程导出制造资料（Gerber/BOM/坐标/IPC-D-356A/PDF）并探测 DFM 可用性，结果写 manifest JSON。
  只读工程；不改动设计。一键打包与 DFM 检查仅私有化部署版本有效，本机不可用时如实记录。
.EXAMPLE
  pwsh -File scripts/export-manufacturing.ps1 -Project tests/cases/case1-compatible/ReviseFixture_LDO.eprj3 -OutDir out/case1-compatible/manufacturing -Prefix case1 -Out out/case1-compatible-manufacturing.json
#>
param(
    [Parameter(Mandatory)][string]$Project,
    [Parameter(Mandatory)][string]$OutDir,
    [string]$Prefix = 'board',
    [Parameter(Mandatory)][string]$Out
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$projPath = if ([System.IO.Path]::IsPathRooted($Project)) { $Project } else { Join-Path $repo $Project }
$outPath = if ([System.IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $repo $Out }
$outDirAbs = if ([System.IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $repo $OutDir }
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outPath) | Out-Null

$manifest = Invoke-EdaProject -ProjectPath $projPath -Script @{
    Name = 'export-manufacturing.js'
    Args = @{ outDir = ($outDirAbs -replace '\\', '/'); prefix = $Prefix }
    TimeoutMs = 300000
}
$manifest | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $outPath -Encoding utf8

function Get-Field($obj, $name) {
    if ($null -eq $obj) { return $null }
    $p = $obj.PSObject.Properties[$name]
    if ($p) { return $p.Value }
    return $null
}
$files = Get-Field $manifest 'manufacturing'
$dfm = Get-Field $manifest 'dfm'
$saved = @($files.files | Where-Object { $_.saved })
[pscustomobject]@{
    Project      = $manifest.project.friendlyName
    DfmAvailable = if ($dfm) { $dfm.available } else { '' }
    DfmReason    = if ($dfm) { $dfm.reason } else { '' }
    FilesSaved  = $saved.Count
    FilesTotal  = @($files.files).Count
    Out          = $outPath
    OutDir       = $outDirAbs
}
