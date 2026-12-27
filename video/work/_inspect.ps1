$files = @(
  "D:\LCEDA\ai-eda-revise-agent\video\work\doctor.json",
  "D:\LCEDA\ai-eda-revise-agent\video\work\sessions.json",
  "D:\LCEDA\ai-eda-revise-agent\out\cases-summary.json",
  "D:\LCEDA\ai-eda-revise-agent\video\work\b3-audit.json",
  "D:\LCEDA\ai-eda-revise-agent\video\work\board555-audit.json"
)
foreach ($f in $files) {
  Write-Output "==== $f"
  if (Test-Path -LiteralPath $f) {
    $c = Get-Content -LiteralPath $f -Raw -Encoding UTF8
    if ($c.Length -gt 2600) { Write-Output ($c.Substring(0, 2600) + " ...[trunc]") } else { Write-Output $c }
  } else { Write-Output "MISSING" }
}