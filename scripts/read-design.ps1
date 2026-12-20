<#
.SYNOPSIS
  读取工程，输出设计模型 JSON（器件 / 引脚 / 网络 / BOM），对应验收表 A1。
.EXAMPLE
  pwsh -File scripts/read-design.ps1 -Project tests/fixtures/ReviseFixture_LDO/ReviseFixture_LDO.eprj3 -Out out/design-before.json
#>
param(
    [Parameter(Mandatory)][string]$Project,
    [Parameter(Mandatory)][string]$Out
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$projPath = if ([System.IO.Path]::IsPathRooted($Project)) { $Project } else { Join-Path $repo $Project }
$outPath = if ([System.IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $repo $Out }
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outPath) | Out-Null

Close-AllEdaSessions
$model = Invoke-EdaProject -ProjectPath $projPath -Script @{ Name = 'read-design.js'; Args = @{}; TimeoutMs = 300000 }
$model | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $outPath -Encoding utf8

[pscustomobject]@{
    Project    = $model.project.friendlyName
    Pages      = $model.pages.Count
    Components = $model.componentCount
    Nets       = $model.netCount
    BomLines   = $model.bom.Count
    Out        = $outPath
}
