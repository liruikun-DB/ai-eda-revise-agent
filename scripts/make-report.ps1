<#
.SYNOPSIS
  A7：把「改版方案」与「执行结果」两份 JSON 合成一份可复核的中文改版报告（Markdown）。
.EXAMPLE
  pwsh -File scripts/make-report.ps1 -PlanJson out/plan-u1.json -ApplyJson out/case1-apply.json -Request "客户反馈 AMS1117-3.3 缺货，要求换同规格替代料" -Out docs/reports/case1.md
#>
param(
    [Parameter(Mandatory)][string]$PlanJson,
    [string]$ApplyJson,
    [Parameter(Mandatory)][string]$Out,
    [string]$Request = '客户要求换料并出一版改版',
    [string]$ProjectLabel = ''
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot

function Resolve-RepoPath([string]$p) {
    if ([System.IO.Path]::IsPathRooted($p)) { return $p }
    return (Join-Path $repo $p)
}
function Field($obj, [string]$name) {
    if ($null -eq $obj) { return $null }
    $pr = $obj.PSObject.Properties[$name]
    if ($pr) { return $pr.Value }
    return $null
}
function Txt($v) {
    if ($null -eq $v) { return '' }
    $s = [string]$v
    if ($s -eq '') { return '—' }
    return $s.Replace('|', '\|')
}

$planPath = Resolve-RepoPath $PlanJson
$outPath = Resolve-RepoPath $Out
$plan = Get-Content -LiteralPath $planPath -Raw -Encoding utf8 | ConvertFrom-Json

$apply = $null
if ($ApplyJson) { $apply = Get-Content -LiteralPath (Resolve-RepoPath $ApplyJson) -Raw -Encoding utf8 | ConvertFrom-Json }

if ($env:AEDA_DEBUG) {
    Write-Host ("DEBUG planPath={0} planType={1} applyType={2}" -f $planPath, $plan.GetType().Name, $(if ($apply) { $apply.GetType().Name } else { 'null' }))
}

$t = $plan.target
$projName = if ($ProjectLabel) { $ProjectLabel } else { (Field (Field $plan 'project') 'friendlyName') }
$verdictText = @{ 'compatible' = '可替换'; 'review' = '需人工确认'; 'incompatible' = '不可替换' }

$sb = New-Object System.Text.StringBuilder
$bt = [string][char]96
function Add([string]$s) { [void]$sb.AppendLine($s) }

Add "# 改版报告 · $projName · 位号 $($t.designator)"
Add ''
Add "> 生成时间：$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')　　工具：ai-eda-revise-agent（豆包 + 嘉立创EDA专业版 CLI）"
Add ''
Add '## 1 改版请求'
Add ''
Add $Request
Add ''
Add "原器件：**$($t.deviceName)**（$($t.lcsc)，$($t.manufacturer)，$($t.supplierFootprint)），位号 $($t.designator)，位于 $($t.schematicName)/$($t.pageName)，涉及网络：$(($t.affectedNets) -join ' / ')。"
Add ''

Add '## 2 结论摘要'
Add ''
Add '| 项 | 结果 |'
Add '| --- | --- |'
Add "| 候选数量 | $(Field (Field $plan 'summary') 'candidateCount') |"
$byv = Field (Field $plan 'summary') 'byVerdict'
Add "| 判定分布 | 可替换 $(Field $byv 'compatible') / 需确认 $(Field $byv 'review') / 不可替换 $(Field $byv 'incompatible') / 查无此料 $(Field $byv 'notFound') |"
$reco = Field $plan 'recommendation'
if ($reco) {
    Add "| 推荐替代料 | $($reco.lcsc) $($reco.deviceName)（$($verdictText[$reco.verdict])） |"
    Add "| 推荐依据 | $(Txt $reco.reason) |"
    Add "| 是否需人工确认 | $(if ($reco.requiresManualConfirm) { '是' } else { '否' }) |"
}
if ($apply) {
    $okText = if ($apply.ok) { '已写入工程并复核通过' } else { "未写入（$((Field $apply 'stage')) 阶段中止）" }
    Add "| 执行结果 | $okText |"
    $err = Field $apply 'error'
    if ($err) { Add "| 中止原因 | ``$($err.code)`` $(Txt $err.message) |" }
}
Add ''

Add '## 3 候选替代料评估'
Add ''
Add '| C 号 | 型号 | 品牌 | 封装 | 归档 | 脚数 | 同义脚 | 判定 | 关键问题 |'
Add '| --- | --- | --- | --- | --- | --- | --- | --- | --- |'
foreach ($c in $plan.candidates) {
    $v = Field $c 'verdict'
    $vTxt = if ($v) { $verdictText[$v] } else { '查无此料' }
    $pc = Field $c 'pinCount'
    $pinTxt = if ($pc) { "$($pc.old)→$($pc.new)" } else { '—' }
    $same = Field $c 'sameNameCount'
    $sameTxt = if ($null -ne $same) { "$same" } else { '—' }
    $iss = Field $c 'issues'
    $issTxt = if ($iss -and $iss.Count) {
        $codes = @($iss | Where-Object { $_.severity -ne 'info' } | ForEach-Object { $_.code } | Select-Object -Unique)
        if ($codes.Count) { $codes -join ', ' } else { '名称写法差异（同义）' }
    } else { '—' }
    $cls = Field $c 'partClass'
    Add "| $($c.lcsc) | $(Txt (Field $c 'deviceName')) | $(Txt (Field $c 'manufacturer')) | $(Txt (Field $c 'supplierFootprint')) | $(Txt $cls) | $pinTxt | $sameTxt | **$vTxt** | $issTxt |"
}
Add ''

$chosen = $null
if ($apply) { $chosen = (Field (Field $apply 'plan') 'to') }
elseif ($reco) { $chosen = $plan.candidates | Where-Object { $_.lcsc -eq $reco.lcsc } | Select-Object -First 1 }

if ($chosen) {
    $cand = $plan.candidates | Where-Object { $_.lcsc -eq $chosen.lcsc } | Select-Object -First 1
    Add "## 4 引脚映射（$($chosen.lcsc) $(Txt (Field $chosen 'deviceName'))）"
    Add ''
    Add '| 原脚 | 原功能 | 所在网络 | 新脚 | 新功能 | 判定 |'
    Add '| --- | --- | --- | --- | --- | --- |'
    $map = Field $cand 'mapping'
    if ($map) {
        foreach ($m in $map) {
            $st = switch ($m.status) {
                'same' { '同号同名' }
                'same-normalized' { '同号同义（写法不同）' }
                'name-differs' { '同名脚不同功能' }
                'missing-on-new' { '新器件缺此脚' }
                'extra-on-new' { '新器件多出此脚' }
                default { $m.status }
            }
            Add "| $(Txt $m.pin) | $(Txt $m.from) | $(Txt $m.net) | $(Txt $m.to) | $(Txt $m.toName) | $st |"
        }
    }
    Add ''

    # 参数对比：只列有差异的项，便于快速判断
    $oldParams = Field $t 'params'
    $newParams = Field $cand 'params'
    if ($oldParams -or $newParams) {
        Add '## 5 关键参数对比'
        Add ''
        Add '| 参数 | 原器件 | 替代料 | 差异 |'
        Add '| --- | --- | --- | --- |'
        $keys = @()
        foreach ($src in @($oldParams, $newParams)) {
            if ($src) { foreach ($p in $src.PSObject.Properties) { if ($keys -notcontains $p.Name) { $keys += $p.Name } } }
        }
        foreach ($k in $keys) {
            $a = if ($oldParams) { Field $oldParams $k } else { $null }
            $b = if ($newParams) { Field $newParams $k } else { $null }
            $d = if ($a -eq $b) { '一致' } elseif (($null -eq $b) -or ("$b" -eq '')) { '替代料未提供该参数' } elseif (($null -eq $a) -or ("$a" -eq '')) { '原器件未提供该参数' } else { '有差异' }
            Add "| $(Txt $k) | $(Txt $a) | $(Txt $b) | $d |"
        }
        Add ''
    }
}

if ($apply -and $apply.ok) {
    Add '## 6 执行与变更核对'
    Add ''
    $loc = Field (Field $apply 'plan') 'locate'
    $locText = '- 定位：projectId ' + $bt + (Field $loc 'projectId') + $bt + ' / schematic ' + $bt + (Field $loc 'schematicName') + $bt + ' / page ' + $bt + (Field $loc 'pageName') + $bt + ' / primitiveId ' + $bt + (Field $loc 'primitiveId') + $bt
    Add $locText
    Add "- 写入后保存草稿：$(if ((Field $apply 'saved')) { '已保存' } else { '未确认保存' })"
    Add ''
    $diff = Field $apply 'diff'
    $af = Field $apply 'after'
    Add '**器件变更**'
    Add ''
    Add '| 位号 | 字段 | 改前 | 改后 |'
    Add '| --- | --- | --- | --- |'
    $ch = Field (Field $diff 'components') 'changed'
    if ($ch) {
        foreach ($c in $ch) {
            foreach ($p in $c.fields.PSObject.Properties) {
                Add "| $($c.designator) | $($p.Name) | $(Txt $p.Value.before) | $(Txt $p.Value.after) |"
            }
        }
    }
    Add ''
    Add '**网络变化**'
    Add ''
    $nc = Field (Field $diff 'nets') 'changes'
    if ($nc -and $nc.Count) {
        Add '| 网络 | 变化 | 改前 | 改后 |'
        Add '| --- | --- | --- | --- |'
        foreach ($n in $nc) { Add "| $(Txt $n.net) | $($n.status) | $(Txt $n.before) | $(Txt $n.after) |" }
    }
    else {
        Add "无。改版前后 $(Field (Field $diff 'nets') 'countAfter') 条网络的连接关系逐脚一致（连接关系来自网表 ``pinInfoMap``，不是看图形）。"
    }
    Add ''
    Add '**BOM 变化**'
    Add ''
    $bc = Field (Field $diff 'bom') 'changes'
    if ($bc -and $bc.Count) {
        Add '| 变化 | C 号 | 数量 | 位号 |'
        Add '| --- | --- | --- | --- |'
        foreach ($b in $bc) {
            $qty = Field $b 'qty'
            $q = if ($null -ne $qty) { "$qty" } else { "$((Field $b 'before'))→$((Field $b 'after'))" }
            $des = Field $b 'designators'
            Add "| $($b.status) | $(Txt $b.lcsc) | $q | $(if ($des) { ($des -join ', ') } else { '—' }) |"
        }
    }
    Add ''
    Add '**PCB DRC 复核**'
    Add ''
    $drc = Field $apply 'pcbDrc'
    if ($drc) {
        $drcStateText = switch (Field $drc 'state') {
            'passed' { '通过' }
            'failed' { '存在违规' }
            'incomplete' { '结果不完整（规则未跑完，不能视为通过）' }
            'notChecked' { '未检查' }
            'checking' { '检查中' }
            default { "$(Field $drc 'state')" }
        }
        Add '| 项 | 结果 |'
        Add '| --- | --- |'
        Add "| DRC 状态 | $drcStateText |"
        Add "| 违规条数 | $(if ($null -ne (Field $drc 'violationCount')) { (Field $drc 'violationCount') } else { '—' }) |"
        Add "| 未跑完规则数 | $(if ($null -ne (Field $drc 'failedItems')) { (Field $drc 'failedItems') } else { '—' }) |"
        Add ''
        $dv = Field $drc 'violations'
        if ($dv -and $dv.Count) {
            Add '| 规则 | 类型 | 说明 |'
            Add '| --- | --- | --- |'
            foreach ($v in $dv) {
                Add "| $(Txt (Field $v 'ruleName')) | $(Txt (Field $v 'errorType')) | $(Txt (Field $v 'explanation')) |"
            }
            Add ''
        }
        if (-not (Field $drc 'available')) {
            $derr = Field $drc 'error'
            Add "- DRC 未采集：$(if ($derr) { "$(Field $derr 'code') $(Txt (Field $derr 'message'))" } else { '接口未返回' })"
            Add ''
        }
    } else {
        Add '- 本次未返回 PCB DRC 结果。'
        Add ''
    }
    Add '## 7 未受影响部分确认'
    Add ''
    $checks = Field $apply 'checks'
    Add "- 器件总数：$(Field (Field $diff 'components') 'countBefore') → $(Field (Field $diff 'components') 'countAfter')；新增 $(if ((Field (Field $diff 'components') 'added').Count) { (Field (Field $diff 'components') 'added').Count } else { 0 }) 个、删除 $(if ((Field (Field $diff 'components') 'removed').Count) { (Field (Field $diff 'components') 'removed').Count } else { 0 }) 个"
    Add "- 只有目标位号被改动：$(if ((Field $checks 'onlyTargetComponentChanged')) { '是' } else { '否' })"
    Add "- 网络连接保持不变：$(if ((Field $checks 'netsIntact')) { '是' } else { '否' })"
    Add "- 目标位号新材料已落地：$(if ((Field $checks 'partLanded')) { '是' } else { '否' })"
    Add ''
}

if ($apply -and -not $apply.ok) {
    Add '## 6 中止记录'
    Add ''
    $err = Field $apply 'error'
    Add "- 中止阶段：$((Field $apply 'stage'))"
    if ($err) { Add ('- 错误码：' + $bt + $err.code + $bt); Add "- 说明：$(Txt $err.message)" }
    Add '- 工程是否被改动：否（接口拒绝时不产生任何改动；本次执行前已备份 .eprj3，若检测到写入异常会自动用备份还原）'
    Add ''
    Add '## 7 未受影响部分确认'
    Add ''
    Add '- 本次未写入工程，改版前后工程内容完全一致（可用 `git diff` 或文件哈希复核）。'
    Add ''
}

Add '## 8 待人工确认与风险'
Add ''
$any = $false
$focus = $null
if ($chosen) { $focus = $plan.candidates | Where-Object { $_.lcsc -eq $chosen.lcsc } | Select-Object -First 1 }
if (-not $focus) { $focus = $reco }
if ($focus) {
    $iss = Field $focus 'issues'
    if ($iss) {
        foreach ($i in $iss) {
            if ($i.severity -eq 'info') { continue }
            $any = $true
            $pinTxt = if ($i.pin) { " 第 $($i.pin) 脚" } else { '' }
            Add ("- [" + $i.severity + "] " + $focus.lcsc + $pinTxt + " " + $bt + $i.code + $bt + "：" + (Txt $i.message))
        }
    }
}
foreach ($w in (Field $plan 'warnings')) { Add "- [warn] $(Txt $w)"; $any = $true }
$rejected = @($plan.candidates | Where-Object { (Field $_ 'verdict') -and (Field $_ 'verdict') -ne 'compatible' })
if ($rejected.Count) {
    Add ("- 已排除的候选：" + (($rejected | ForEach-Object { "$($_.lcsc)（" + $verdictText[(Field $_ 'verdict')] + "）" }) -join '、') + "；如需换用，请先按其问题项人工确认。")
}
if (-not $any) { Add '- 无（候选在脚位与参数上均可直接替换）' }
Add ''
Add '> 说明：本工具只能核对「库内数据 + 工程内连接关系」，价格与实时库存未接入立创商城接口，报价与备货需人工在商城页面确认；封装变化必须回到 PCB 检查焊盘。'
Add ''

Add '## 9 复现命令'
Add ''
Add '```powershell'
Add "# 1) 出改版方案（只读，不改工程）"
Add "pwsh -File scripts/plan-revision.ps1 -Project <工程.eprj3> -Target $($t.designator) -Candidates $((($plan.candidates | ForEach-Object { $_.lcsc }) -join ';')) -Out out/plan.json"
Add '# 2) 执行替换并与改前快照比对（自动备份、失败自动还原）'
if ($chosen) { Add "pwsh -File scripts/apply-revision.ps1 -Project <工程.eprj3> -Target $($t.designator) -Lcsc $($chosen.lcsc) -Out out/apply.json" }
Add '# 3) 生成改版报告'
Add 'pwsh -File scripts/make-report.ps1 -PlanJson out/plan.json -ApplyJson out/apply.json -Out docs/reports/xxx.md'
Add '```'
Add ''

New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outPath) | Out-Null
$sb.ToString() | Set-Content -LiteralPath $outPath -Encoding utf8
"报告已生成：$outPath（$((Get-Item -LiteralPath $outPath).Length) 字节）"



