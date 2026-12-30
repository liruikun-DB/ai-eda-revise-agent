<#
.SYNOPSIS
  嘉立创EDA专业版 CLI 封装：统一调用、JSON 解析、文档查询缓存。
.DESCRIPTION
  所有对 EDA 的操作都经由本脚本，保证：
    1. 调用方式一致（隐藏窗口会话、绝对路径、不依赖 PATH）；
    2. 返回值一律解析为对象，失败即抛错，不吞错误；
    3. doc 查询结果落盘缓存，避免重复消耗上下文。
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# ---- 客户端路径（可用环境变量覆盖，不硬编码到脚本逻辑里） ----
$script:EdaExe = if ($env:LCEDA_EXE) { $env:LCEDA_EXE } else { 'D:\Program Files\lceda-pro\lceda-pro.exe' }
$script:CacheDir = Join-Path $PSScriptRoot '..\.doc-cache'

function Assert-Eda {
    if (-not (Test-Path -LiteralPath $script:EdaExe)) {
        throw "找不到嘉立创EDA客户端：$script:EdaExe（可用环境变量 LCEDA_EXE 指定）"
    }
}

function Invoke-EdaRaw {
    <# 调用 CLI 并返回原始 stdout 文本（过滤 crashpad 噪声行）。 #>
    param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Args)
    Assert-Eda
    $out = & $script:EdaExe @Args 2>&1 | Out-String
    $lines = $out -split "`r?`n" | Where-Object { $_ -match '^\s*\{' }
    if (-not $lines) { return $out.Trim() }
    return ($lines -join "`n")
}

function Invoke-Eda {
    <# 调用 CLI 并返回解析后的对象；ok:false 时抛错。 #>
    param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Args)
    $raw = Invoke-EdaRaw @Args
    try { $obj = $raw | ConvertFrom-Json } catch { throw "CLI 返回非 JSON：$raw" }
    if (-not $obj.ok) {
        $code = $obj.error.code; $msg = $obj.error.message
        throw "EDA CLI 失败 [$code] $msg"
    }
    return $obj.value
}

# ---- 会话管理 ----

function Open-EdaSession {
    param([string]$Path, [switch]$Visible)
    $headless = if ($Visible) { 'false' } else { 'true' }
    $a = @('open', '--headless', $headless)
    if ($Path) { $a += @('--path', $Path) }
    $v = Invoke-Eda @a
    return $v.sessionId
}

function Close-EdaSession {
    param([string]$SessionId)
    if (-not $SessionId) { return }
    try { Invoke-EdaRaw @('session', 'close', '--session', $SessionId, '--destroy') | Out-Null } catch { }
}

function Close-AllEdaSessions {
    <# 只清理本工具链案例沙盒（tests/cases/）里的残留会话。用户自己在编辑器打开的工程（如 tests/practice/…）绝不能误关：
       误关可见会话会把客户端连带退出，正在跑的 CLI 会话也被一起打断（SESSION_CLOSED / SERVER_SHUTTING_DOWN）。 #>
    try {
        $list = Invoke-Eda @('session', 'list')
        foreach ($s in $list) {
            if ($s.status -eq 'alive' -and $s.path -and (($s.path -replace '\\', '/') -match '/tests/cases/')) {
                try { Invoke-EdaRaw @('session', 'close', '--session', $s.sessionId, '--destroy') | Out-Null } catch { }
            }
        }
    }
    catch { }
}

function Invoke-EdaProject {
    <#
      打开工程 → 执行一个或多个 js 脚本 → 无论成败都关闭会话。
      用法：
        Invoke-EdaProject -ProjectPath $p -Script @{ Name='read-design.js'; Args=@{...} }
    #>
    param(
        [string]$ProjectPath,
        [hashtable]$Script,          # @{ Name='xxx.js'; Args=@{...}; TimeoutMs=180000 }
        [switch]$KeepSession
    )
    $tmo = 180000
    if ($Script.ContainsKey('TimeoutMs') -and $Script.TimeoutMs) { $tmo = $Script.TimeoutMs }
    # 无头会话偶发瞬断（客户端后台服务正在重启时会话被关闭），清理残留后重试，避免整条改版链被一次抖动打断
    $transient = 'SESSION_CLOSED|closed-externally|SERVER_SHUTTING_DOWN|未装载完成|返回非 JSON'
    $maxAttempts = 3
    for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
        $sid = $null
        try {
            $sid = Open-EdaSession -Path $ProjectPath
            $r = Invoke-EdaScript -SessionId $sid -Name $Script.Name -Arguments $Script.Args -TimeoutMs $tmo
            if ($KeepSession) { return [pscustomobject]@{ SessionId = $sid; Result = $r } }
            Close-EdaSession -SessionId $sid
            return $r
        }
        catch {
            if ($sid) { Close-EdaSession -SessionId $sid }
            $msg = $_.Exception.Message
            if ($msg -match $transient -and $attempt -lt $maxAttempts) {
                Write-Warning "EDA 会话瞬断（第 $attempt 次）：$msg；清理案例沙盒残留会话后重试"
                Close-AllEdaSessions
                Start-Sleep -Seconds 3
                continue
            }
            throw
        }
    }
}

function Invoke-EdaCode {
    <# 在会话内执行 JS，返回 value。 #>
    param([string]$SessionId, [string]$Code)
    return Invoke-Eda @('invoke', '--session', $SessionId, '--code', $Code)
}

function Invoke-EdaCodeFile {
    <# 从文件读取 JS 执行（--code-file），可带 args；长脚本必须走这里，命令行有 32KB 上限。 #>
    param([string]$SessionId, [string]$File, [hashtable]$Arguments, [int]$TimeoutMs = 120000)
    $a = @('invoke', '--session', $SessionId, '--code-file', $File, '--timeout', "$TimeoutMs")
    if ($Arguments) { $a += @('--args', ($Arguments | ConvertTo-Json -Depth 6 -Compress)) }
    return Invoke-Eda @a
}

function Invoke-EdaScript {
    <#
      执行 scripts/js 下的业务脚本：自动拼接 _prelude.js 后用 --code-file 发送。
      这样业务脚本只写自己的逻辑，激活文档/等待就绪等公共行为统一维护。
    #>
    param(
        [string]$SessionId,
        [string]$Name,          # scripts/js 下的文件名，如 read-design.js
        [hashtable]$Arguments,
        [int]$TimeoutMs = 180000
    )
    $jsDir = Join-Path $PSScriptRoot 'js'
    $body = Join-Path $jsDir $Name
    if (-not (Test-Path -LiteralPath $body)) { throw "找不到脚本：$body" }
    # 公共前置 + 业务库 + 业务脚本，按顺序拼接
    $parts = @('_prelude.js', '_lib-design.js') | ForEach-Object { Join-Path $jsDir $_ }
    $content = ''
    foreach ($p in $parts) {
        if (Test-Path -LiteralPath $p) { $content += (Get-Content -LiteralPath $p -Raw -Encoding utf8) + "`n`n" }
    }
    $content += (Get-Content -LiteralPath $body -Raw -Encoding utf8)
    $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("eda-" + [System.IO.Path]::GetFileNameWithoutExtension($Name) + "-" + [guid]::NewGuid().ToString('N').Substring(0, 8) + ".js")
    Set-Content -LiteralPath $tmp -Value $content -Encoding utf8
    try {
        return Invoke-EdaCodeFile -SessionId $SessionId -File $tmp -Arguments $Arguments -TimeoutMs $TimeoutMs
    }
    finally {
        Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
    }
}

# ---- 文档查询（渐进式 + 缓存） ----

function Get-EdaDocSearch {
    param([string]$Query)
    $f = Join-Path $script:CacheDir ("search_{0}.json" -f ($Query -replace '[^\w]', '_'))
    if (Test-Path -LiteralPath $f) { return (Get-Content -LiteralPath $f -Raw | ConvertFrom-Json) }
    New-Item -ItemType Directory -Force -Path $script:CacheDir | Out-Null
    $v = Invoke-Eda @('doc', 'api', '--search', $Query)
    $v | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $f -Encoding utf8
    return $v
}

function Get-EdaDocMethod {
    param([string]$ClassName, [string]$MethodName)
    $f = Join-Path $script:CacheDir ("m_{0}_{1}.json" -f $ClassName, $MethodName)
    if (Test-Path -LiteralPath $f) { return (Get-Content -LiteralPath $f -Raw | ConvertFrom-Json) }
    New-Item -ItemType Directory -Force -Path $script:CacheDir | Out-Null
    $v = Invoke-Eda @('doc', 'api', '--class-name', $ClassName, '--method-name', $MethodName)
    $v | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $f -Encoding utf8
    return $v
}

function Show-EdaMethods {
    <# 列出某关键词命中的类与方法，用于挑选 API。 #>
    param([string]$Query)
    $v = Get-EdaDocSearch -Query $Query
    $v.matches | Where-Object { $_.PSObject.Properties.Name -contains 'matchedMethods' } | ForEach-Object {
        "{0}: {1}" -f $_.name, ($_.matchedMethods -join ', ')
    }
}

function Show-EdaSignature {
    param([string]$ClassName, [string]$MethodName)
    $v = Get-EdaDocMethod -ClassName $ClassName -MethodName $MethodName
    $ps = ($v.params | ForEach-Object { "{0}:{1}{2}" -f $_.name, $_.type, $(if ($_.required) { '*' } else { '' }) }) -join ', '
    $ex = $null; $rm = $null
    try { $ex = $v.example } catch { }
    try { $rm = $v.remarks } catch { }
    [pscustomobject]@{
        Title   = $v.title
        Params  = $ps
        Returns = $v.returns.type
        Remarks = $rm
        Example = $ex
    }
}
