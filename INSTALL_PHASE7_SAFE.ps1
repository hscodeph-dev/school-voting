param([Parameter(Mandatory=$true)][string]$ProjectPath)
$ErrorActionPreference='Stop'
$root=(Resolve-Path $ProjectPath).Path
if(-not(Test-Path (Join-Path $root 'package.json'))){throw 'Choose the existing School Voting project root containing package.json.'}
$paths=@(Get-ChildItem (Join-Path $PSScriptRoot 'src') -Recurse -File)+@(Get-ChildItem (Join-Path $PSScriptRoot 'supabase') -Recurse -File)
$conflicts=@($paths | Where-Object {Test-Path (Join-Path $root ($_.FullName.Substring($PSScriptRoot.Length+1)))})
if($conflicts.Count -gt 0){Write-Host 'Existing files detected. Nothing copied:' -ForegroundColor Red;$conflicts | ForEach-Object {Write-Host $_.FullName};throw 'Review conflicts before installing.'}
foreach($f in $paths){$rel=$f.FullName.Substring($PSScriptRoot.Length+1);$dest=Join-Path $root $rel;New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null;Copy-Item $f.FullName $dest}
Write-Host 'Phase 7 preview files added without overwriting previous files.' -ForegroundColor Green
Write-Host 'Read PHASE7_SETUP.md before running the SQL migration. Verification remains disabled.'
