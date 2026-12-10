param([Parameter(Mandatory=$true)][string]$ProjectPath)
$ErrorActionPreference='Stop'
$target=(Resolve-Path $ProjectPath).Path
if(-not(Test-Path (Join-Path $target 'package.json'))){throw 'Select the existing School Voting project root containing package.json.'}
$paths=Get-ChildItem (Join-Path $PSScriptRoot 'src') -File -Recurse
$conflicts=@($paths | Where-Object { Test-Path (Join-Path $target ($_.FullName.Substring($PSScriptRoot.Length+1))) })
$allowed=@('src/app/page.tsx')
$unexpected=@($conflicts | Where-Object { ($_.FullName.Substring($PSScriptRoot.Length+1).Replace('\','/')) -notin $allowed })
if($unexpected.Count -gt 0){Write-Host 'Existing files detected. No files copied:' -ForegroundColor Red;$unexpected | ForEach-Object {Write-Host $_.FullName};throw 'Review conflicts manually.'}
$home=Join-Path $target 'src/app/page.tsx'
if(-not(Test-Path $home)){throw 'Existing homepage missing. No files copied.'}
$backup=Join-Path $target ('phase5-backup-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Force -Path $backup | Out-Null
Copy-Item $home (Join-Path $backup 'previous-homepage.tsx')
foreach($f in $paths){$rel=$f.FullName.Substring($PSScriptRoot.Length+1);$dest=Join-Path $target $rel;New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null;Copy-Item $f.FullName $dest}
Write-Host "Phase 5 UI copied. Previous homepage backed up in $backup" -ForegroundColor Green
Write-Host 'Test npm run typecheck, npm run lint, npm run build before committing.'
