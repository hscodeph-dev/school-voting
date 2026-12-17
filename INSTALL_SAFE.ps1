param([Parameter(Mandatory=$true)][string]$ProjectPath)
$ErrorActionPreference='Stop'
$root=(Resolve-Path $ProjectPath).Path
if(-not(Test-Path (Join-Path $root 'package.json'))){throw 'Choose your existing School Voting project root.'}
$files=@(Get-ChildItem (Join-Path $PSScriptRoot 'src') -File -Recurse)+@(Get-ChildItem (Join-Path $PSScriptRoot 'supabase') -File -Recurse)
$conflicts=@($files | Where-Object {Test-Path (Join-Path $root ($_.FullName.Substring($PSScriptRoot.Length+1)))})
if($conflicts.Count){$conflicts|ForEach-Object {Write-Host "Conflict: $($_.FullName)"};throw 'No files copied. Review conflicts first.'}
foreach($f in $files){$rel=$f.FullName.Substring($PSScriptRoot.Length+1);$dest=Join-Path $root $rel;New-Item -ItemType Directory -Force -Path (Split-Path $dest)|Out-Null;Copy-Item $f.FullName $dest}
Write-Host 'Phase 10 preparatory files added without overwriting earlier phases.'
