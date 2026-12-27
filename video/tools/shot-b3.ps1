$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
. (Join-Path $repo 'scripts\eda.ps1')
$proj = Join-Path $repo 'tests\b3-demo\B3Demo_LDO\ReviseFixture_LDO.eprj3'
$outDir = 'D:/LCEDA/ai-eda-revise-agent/video/work/cap-b3'
$r = Invoke-EdaProject -ProjectPath $proj -Script @{ Name = 'shot-pcb.js'; Args = @{ outDir = $outDir; fileName = 'b3-shot.png'; left = -120; right = 1720; top = 820; bottom = -120 }; TimeoutMs = 180000 }
$r | ConvertTo-Json -Depth 6
