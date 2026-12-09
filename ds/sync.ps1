# Copies the canonical design system (this folder) into other project repos.
# Targets are read from sync-targets.txt next to this script (one path per line,
# relative to the folder that holds all the repos). That file is gitignored, so
# the list of local repos never reaches the public repository.
# Usage: powershell -ExecutionPolicy Bypass -File sync.ps1
$src = $PSScriptRoot
$root = Split-Path (Split-Path $src -Parent) -Parent
$list = Join-Path $src 'sync-targets.txt'
if (-not (Test-Path $list)) { Write-Warning "no sync-targets.txt next to this script: nothing to sync"; exit 0 }
$targets = Get-Content $list | ForEach-Object { $_.Trim() } | Where-Object { $_ -and -not $_.StartsWith('#') }
foreach ($t in $targets) {
  $dest = Join-Path $root $t
  if (-not (Test-Path (Split-Path $dest -Parent))) { Write-Warning "skip $t (repo not found)"; continue }
  New-Item -ItemType Directory -Force -Path (Join-Path $dest 'fonts') | Out-Null
  Copy-Item (Join-Path $src 'rihito.css') $dest -Force
  Copy-Item (Join-Path $src 'fonts\*') (Join-Path $dest 'fonts') -Force
  Write-Output "synced $t"
}
