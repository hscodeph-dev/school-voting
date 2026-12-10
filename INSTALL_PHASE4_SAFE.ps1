param([Parameter(Mandatory=$true)][string]$ProjectPath)
$ErrorActionPreference='Stop'
$root=(Resolve-Path $ProjectPath).Path
if(-not(Test-Path (Join-Path $root 'package.json'))){throw 'Select your School Voting project root.'}
$paths=@('src/components/dashboard/admin-dashboard.tsx','src/components/dashboard/admin-dashboard.css')
foreach($p in $paths){if(Test-Path (Join-Path $root $p)){throw "Existing file detected: $p. No files copied. Review manually."}}
$dashboard=Join-Path $root 'src/app/admin/dashboard/page.tsx'
if(-not(Test-Path $dashboard)){throw 'Phase 3 admin dashboard placeholder not found. No files copied.'}
$backup=Join-Path $root ('phase4-backup-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Force -Path $backup | Out-Null
Copy-Item $dashboard (Join-Path $backup 'admin-dashboard-page.tsx')
foreach($p in $paths){$dest=Join-Path $root $p;New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null;Copy-Item (Join-Path $PSScriptRoot $p) $dest}
Copy-Item (Join-Path $PSScriptRoot 'src/app/admin/dashboard/page.tsx') $dashboard
Write-Host "Phase 4 installed. Original dashboard route backed up at $backup" -ForegroundColor Green
Write-Host 'Run npm install lucide-react recharts, then npm run typecheck and npm run build.'
