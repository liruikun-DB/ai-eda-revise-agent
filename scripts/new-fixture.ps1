<#
.SYNOPSIS
  新建一个测试电路工程：建工程 → 挪到 D 盘仓库内 → 建板 → 按规格放置器件与网络 → 落盘 manifest。
.EXAMPLE
  pwsh -File scripts/new-fixture.ps1 -Spec tests/fixtures/ldo-board.spec.json -FriendlyName ReviseFixture_LDO
#>
param(
    [Parameter(Mandatory)][string]$Spec,
    [Parameter(Mandatory)][string]$FriendlyName,
    [string]$ProjectName,
    [string]$Dest = 'tests/fixtures',
    [string]$Description = 'AI 辅助工程改版助手 · 测试电路'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'eda.ps1')

$repo = Split-Path -Parent $PSScriptRoot
$specPath = if ([System.IO.Path]::IsPathRooted($Spec)) { $Spec } else { Join-Path $repo $Spec }
$specObj = Get-Content -LiteralPath $specPath -Raw -Encoding utf8 | ConvertFrom-Json

$defaultRoot = 'C:\Users\20937\Documents\LCEDA-Pro\projects'
$destDir = Join-Path $repo $Dest
$targetDir = Join-Path $destDir $FriendlyName

if (Test-Path -LiteralPath $targetDir) { throw "目标已存在，先删除或换名字：$targetDir" }
New-Item -ItemType Directory -Force -Path $destDir | Out-Null

# ---- 1. 建工程（裸会话里建，建完不会自动成为当前工程，所以随后要按路径重开） ----
Write-Host "[1/5] 建工程 $FriendlyName"
Close-AllEdaSessions
$sid = Open-EdaSession
try {
    $created = Invoke-EdaScript -SessionId $sid -Name 'create-project.js' -Arguments @{
        friendlyName = $FriendlyName
        projectName  = $ProjectName
        description  = $Description
    }
}
finally { Close-EdaSession -SessionId $sid }
if (-not $created.projectUuid) { throw 'createProject 未返回工程 UUID' }

# ---- 2. 挪到仓库内（避免占用 C 盘） ----
Write-Host "[2/5] 挪到仓库内"
$srcDir = Join-Path $defaultRoot $FriendlyName
if (-not (Test-Path -LiteralPath $srcDir)) { throw "找不到新建的工程目录：$srcDir" }
Move-Item -LiteralPath $srcDir -Destination $targetDir
$eprj = Get-ChildItem -LiteralPath $targetDir -Filter '*.eprj3' | Select-Object -First 1
if (-not $eprj) { throw "目标目录里没有 .eprj3：$targetDir" }

# ---- 3. 建板 ----
Write-Host "[3/5] 建板（原理图 + PCB）"
Close-AllEdaSessions
$sid = Open-EdaSession -Path $eprj.FullName
try {
    $board = Invoke-EdaScript -SessionId $sid -Name 'create-board.js'

    # ---- 4. 按规格搭建电路 ----
    Write-Host "[4/5] 按规格放置器件与网络"
    $manifest = Invoke-EdaScript -SessionId $sid -Name 'build-fixture.js' -Arguments @{ spec = $specObj }
}
finally { Close-EdaSession -SessionId $sid }

$manifestPath = Join-Path $destDir ($FriendlyName + '.manifest.json')
$manifest | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $manifestPath -Encoding utf8

Write-Host "[5/5] 完成"
[pscustomobject]@{
    ProjectPath  = $eprj.FullName
    ManifestPath = $manifestPath
    Board        = $board.boardName
    PageUuid     = $manifest.pageUuid
    Parts        = ($manifest.parts | ForEach-Object { "$($_.ref)=$($_.deviceName)" }) -join ', '
    Nets         = ($manifest.nets | ForEach-Object { $_.net }) -join ', '
}
