param([Parameter(Mandatory=$true)][string]$ProjectPath)
$ErrorActionPreference='Stop'
$root=(Resolve-Path $ProjectPath).Path
if(-not(Test-Path (Join-Path $root 'package.json'))){throw 'Choose existing School Voting project root.'}
$paths=Get-ChildItem (Join-Path $PSScriptRoot 'src') -Recurse -File
$paths+=Get-ChildItem (Join-Path $PSScriptRoot 'supabase') -Recurse -File
$conflicts=@($paths | Where-Object {Test-Path (Join-Path $root ($_.FullName.Substring($PSScriptRoot.Length+1)))})
if($conflicts.Count){Write-Host 'Existing paths detected. No files copied:' -ForegroundColor Red;$conflicts | ForEach-Object {Write-Host $_.FullName};throw 'Review conflicts manually.'}
foreach($file in $paths){$rel=$file.FullName.Substring($PSScriptRoot.Length+1);$dest=Join-Path $root $rel;New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null;Copy-Item $file.FullName $dest}
Write-Host 'Phase 6 files added without overwriting previous files.' -ForegroundColor Green
Write-Host 'Manually install dependencies, add a dashboard link, and apply migration 005 once.'
