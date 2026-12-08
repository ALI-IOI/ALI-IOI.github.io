# Copies the canonical design system (this folder) into each project repo's ds/ folder.
# Usage: powershell -ExecutionPolicy Bypass -File sync.ps1
$src = $PSScriptRoot
$root = Split-Path (Split-Path $src -Parent) -Parent
$targets = @(
  'CAFETERIA-PRE-ORDER-SYSTEM\web\ds',
  'INFINITE-APPROXIMATION\web\ds',
  'RIHITOS-JOURNAL\ds',
  'RIHITOS-JOURNAL-IOI\ds'
)
foreach ($t in $targets) {
  $dest = Join-Path $root $t
  if (-not (Test-Path (Split-Path $dest -Parent))) { Write-Warning "skip $t (repo not found)"; continue }
  New-Item -ItemType Directory -Force -Path (Join-Path $dest 'fonts') | Out-Null
  Copy-Item (Join-Path $src 'rihito.css') $dest -Force
  Copy-Item (Join-Path $src 'fonts\*') (Join-Path $dest 'fonts') -Force
  Write-Output "synced $t"
}
