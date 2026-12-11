<#
.SYNOPSIS
  Safely installs the School Voting Phase 7 completion files into an EXISTING project.

.DESCRIPTION
  - Inspects the project first (Phases 1-6 + the Phase 7 placeholders must be present).
  - Adds NEW files.
  - Replaces ONLY the six known Phase 7 placeholder files, and only if they still contain the
    original placeholder text. Every replaced file is backed up first.
  - Never touches .env.local, .git, package.json, node_modules or any existing migration.
  - Never runs database migrations. You run the SQL yourself in Supabase.

.EXAMPLE
  .\INSTALL_PHASE7_COMPLETION.ps1 -ProjectPath "C:\Users\you\Desktop\school-voting" -DryRun
  .\INSTALL_PHASE7_COMPLETION.ps1 -ProjectPath "C:\Users\you\Desktop\school-voting"
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$ProjectPath,
  [switch]$DryRun,   # show what would happen, change nothing
  [switch]$Force     # also replace files that were edited after Phase 7 was copied (they are still backed up)
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

function Say($m, $c = 'Gray') { Write-Host $m -ForegroundColor $c }
function Norm([string]$s) { return ($s -replace "`r`n", "`n").TrimEnd() }
function ReadText($p) { return [System.IO.File]::ReadAllText($p) }

# ---------------------------------------------------------------- 1. inspect the project
if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) { throw "Project folder not found: $ProjectPath" }
$root = (Resolve-Path -LiteralPath $ProjectPath).Path
Say "Project: $root" 'Cyan'
if ($DryRun) { Say 'DRY RUN: nothing will be changed.' 'Yellow' }

$pkgPath = Join-Path $root 'package.json'
if (-not (Test-Path -LiteralPath $pkgPath)) { throw 'package.json not found. Point -ProjectPath at the folder that contains package.json.' }
$pkg = (ReadText $pkgPath) | ConvertFrom-Json
if ($pkg.name -ne 'school-voting' -and -not $Force) { throw "package.json name is '$($pkg.name)', expected 'school-voting'. Use -Force only if this is really your project." }

$mustExist = @(
  'src/app/layout.tsx', 'src/proxy.ts', 'src/lib/auth-server.ts', 'src/lib/auth-security.ts', 'src/lib/student-admin.ts',
  'src/app/api/admin/students/route.ts', 'supabase/migrations/202612090005_phase6_student_integrity.sql',
  'supabase/migrations/202612100006_phase7_otp_rate_limits.sql'
)
$missing = @($mustExist | Where-Object { -not (Test-Path -LiteralPath (Join-Path $root $_)) })
if ($missing.Count -gt 0) {
  Say 'These files from earlier phases are missing, so this does not look like Phases 1-6 + Phase 7 placeholders:' 'Red'
  $missing | ForEach-Object { Say "  - $_" 'Red' }
  throw 'Stopping: nothing was changed.'
}
if (-not (Test-Path -LiteralPath (Join-Path $root '.git'))) { Say 'WARNING: no .git folder. Commit or back up your project before continuing.' 'Yellow' }

# ---------------------------------------------------------------- 2. what we manage
# Placeholder files that may be REPLACED (only while they still contain the original marker text).
$placeholders = @{
  'src/app/api/student/verify-id/route.ts'         = 'Email verification is not available yet'
  'src/app/api/student/verify-otp/route.ts'        = 'Email OTP verification is not available yet'
  'src/app/api/student/confirm-identity/route.ts'  = 'Identity confirmation is not available yet'
  'src/app/student/verify/page.tsx'                = 'Step 1: Student ID Verification'
  'src/app/student/otp/page.tsx'                   = 'Six-digit OTP is not enabled yet'
  'src/app/student/identity/page.tsx'              = 'disabled pending integration'
}
$payloadDirs = @('src', 'supabase', 'docs')
$payload = @()
foreach ($d in $payloadDirs) {
  $dp = Join-Path $here $d
  if (Test-Path -LiteralPath $dp) {
    Get-ChildItem -LiteralPath $dp -Recurse -File | ForEach-Object {
      $rel = $_.FullName.Substring($here.Length).TrimStart('\', '/') -replace '\\', '/'
      $payload += $rel
    }
  }
}
if ($payload.Count -eq 0) { throw 'The installer could not find the Phase 7 files next to it. Run it from the extracted ZIP folder.' }

# ---------------------------------------------------------------- 3. plan
$plan = @()
foreach ($rel in ($payload | Sort-Object)) {
  $src = Join-Path $here $rel
  $dst = Join-Path $root ($rel -replace '/', [IO.Path]::DirectorySeparatorChar)
  if (-not (Test-Path -LiteralPath $dst)) { $plan += [pscustomobject]@{ Rel = $rel; Src = $src; Dst = $dst; Action = 'ADD' }; continue }
  if ((Norm (ReadText $src)) -eq (Norm (ReadText $dst))) { $plan += [pscustomobject]@{ Rel = $rel; Src = $src; Dst = $dst; Action = 'SAME' }; continue }
  if ($placeholders.ContainsKey($rel)) {
    if ((ReadText $dst).Contains($placeholders[$rel])) { $plan += [pscustomobject]@{ Rel = $rel; Src = $src; Dst = $dst; Action = 'REPLACE' }; continue }
  }
  $act = 'CONFLICT'; if ($Force) { $act = 'REPLACE' }
  $plan += [pscustomobject]@{ Rel = $rel; Src = $src; Dst = $dst; Action = $act }
}

Say "`nPlan:" 'Cyan'
foreach ($p in $plan) {
  $color = switch ($p.Action) { 'ADD' { 'Green' } 'REPLACE' { 'Yellow' } 'SAME' { 'DarkGray' } default { 'Red' } }
  Say ("  {0,-9} {1}" -f $p.Action, $p.Rel) $color
}
$conflicts = @($plan | Where-Object { $_.Action -eq 'CONFLICT' })
if ($conflicts.Count -gt 0) {
  Say "`n$($conflicts.Count) file(s) already exist with DIFFERENT content and are not the original placeholders." 'Red'
  Say 'They will NOT be touched. Compare them by hand, or re-run with -Force (they are backed up first).' 'Red'
}
if ($DryRun) { Say "`nDry run finished. No files were changed." 'Yellow'; return }

# ---------------------------------------------------------------- 4. apply (backup first)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $root (Join-Path '.phase7-backup' $stamp)
$added = 0; $replaced = 0; $skipped = 0
foreach ($p in $plan) {
  switch ($p.Action) {
    'SAME'     { $skipped++ }
    'CONFLICT' { $skipped++ }
    default {
      if ($p.Action -eq 'REPLACE') {
        $bk = Join-Path $backupRoot ($p.Rel -replace '/', [IO.Path]::DirectorySeparatorChar)
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $bk) | Out-Null
        Copy-Item -LiteralPath $p.Dst -Destination $bk -Force
      }
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $p.Dst) | Out-Null
      Copy-Item -LiteralPath $p.Src -Destination $p.Dst -Force
      if ($p.Action -eq 'ADD') { $added++ } else { $replaced++ }
    }
  }
}

# ---------------------------------------------------------------- 5. report
Say "`nInstallation result" 'Cyan'
Say "  Added:    $added" 'Green'
if ($replaced -gt 0) { Say "  Replaced: $replaced (originals saved in $backupRoot)" 'Yellow' } else { Say '  Replaced: 0' 'Yellow' }
Say "  Skipped:  $skipped (identical or conflicting)" 'Gray'
Say "`nUntouched by design: .env.local, .git, package.json, node_modules, all earlier migrations, Phases 1-6." 'Gray'
Say "`nNEXT STEPS (the installer never runs database migrations):" 'Cyan'
Say '  1. In the Supabase SQL Editor run supabase/migrations/202612100007_phase7_student_verification.sql ONCE' 'White'
Say '     (after 202612100006_phase7_otp_rate_limits.sql). See PHASE7_COMPLETION_README.md, Part B.' 'White'
Say '  2. Configure Supabase Auth + Brevo SMTP (README Parts B and C).' 'White'
Say '  3. npm run typecheck ; npm run lint ; npm run build ; npm run dev' 'White'
if ($conflicts.Count -gt 0) { exit 2 }
