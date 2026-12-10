param([Parameter(Mandatory=$true)][string]$ProjectPath)
$ErrorActionPreference = 'Stop'
$source = $PSScriptRoot
$target = (Resolve-Path $ProjectPath).Path
if (-not (Test-Path (Join-Path $target 'package.json'))) { throw 'Target must be your existing School Voting project root (package.json missing).' }
$files = Get-Content (Join-Path $source 'PATCH_MANIFEST.txt') | Where-Object { $_ -match '^(src/|supabase/)' }
$conflicts = @()
foreach ($file in $files) {
    $relative = $file.Replace('/', [IO.Path]::DirectorySeparatorChar)
    if (Test-Path (Join-Path $target $relative)) { $conflicts += $file }
}
if ($conflicts.Count -gt 0) {
    Write-Host 'STOP: Existing files would be overwritten. No files were copied:' -ForegroundColor Red
    $conflicts | ForEach-Object { Write-Host " - $_" }
    throw 'Resolve conflicts manually before installing Phase 3.'
}
$backup = Join-Path $target ('phase3-preinstall-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
foreach ($name in @('package.json','src/app/layout.tsx','.env.example')) {
    $old = Join-Path $target $name
    if (Test-Path $old) {
        $dest = Join-Path $backup $name
        New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
        Copy-Item $old $dest
    }
}
foreach ($file in $files) {
    $relative = $file.Replace('/', [IO.Path]::DirectorySeparatorChar)
    $dest = Join-Path $target $relative
    New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
    Copy-Item (Join-Path $source $relative) $dest
}
Write-Host "Phase 3 new files copied without overwriting existing files. Configuration backup: $backup" -ForegroundColor Green
Write-Host 'NEXT: Follow PHASE3_SETUP.md. Manually update layout import, dependencies, environment, then apply SQL migration once.'
