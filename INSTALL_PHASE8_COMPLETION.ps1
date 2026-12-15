<#
.SYNOPSIS
  Installs School Voting Phase 8 (completion) into an EXISTING project, safely.
.DESCRIPTION
  - Checks the project really is Phase 1-8 (refuses otherwise).
  - For each payload file: ADD (new), SAME (already identical), REPLACE (still identical to your
    original Phase 8 file, so it is backed up first), or CONFLICT (you edited it: left alone).
  - Never touches .env.local, .git, package.json, node_modules, Phase 1-7 files or existing migrations.
  - Never runs SQL. You run supabase\migrations\202612110008_phase8_completion.sql yourself.
.EXAMPLE
  .\INSTALL_PHASE8_COMPLETION.ps1 -ProjectPath "C:\Users\you\Desktop\school-voting-restored" -DryRun
  .\INSTALL_PHASE8_COMPLETION.ps1 -ProjectPath "C:\Users\you\Desktop\school-voting-restored"
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$ProjectPath,
  [switch]$DryRun,
  [switch]$Force
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
function Say($m, $c = 'Gray') { Write-Host $m -ForegroundColor $c }
function Sha($p) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant() }

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) { throw "Project folder not found: $ProjectPath" }
$root = (Resolve-Path -LiteralPath $ProjectPath).Path
Say "Project: $root" 'Cyan'
if ($DryRun) { Say 'DRY RUN: nothing will be changed.' 'Yellow' }

$pkgPath = Join-Path $root 'package.json'
if (-not (Test-Path -LiteralPath $pkgPath)) { throw 'package.json not found. Point -ProjectPath at the folder that contains package.json.' }
$pkg = Get-Content -LiteralPath $pkgPath -Raw | ConvertFrom-Json
if ($pkg.name -ne 'school-voting') { throw "package.json name is '$($pkg.name)', expected 'school-voting'. Nothing was changed." }

$required = @(
  'src/app/layout.tsx', 'src/proxy.ts', 'src/lib/auth-server.ts', 'src/lib/student-verification.ts',
  'src/lib/election-admin.ts', 'src/app/admin/elections/page.tsx',
  'supabase/migrations/202612090005_phase6_student_integrity.sql',
  'supabase/migrations/202612100007_phase7_student_verification.sql',
  'supabase/migrations/202612110007_phase8_election_integrity.sql'
)
$missing = @($required | Where-Object { -not (Test-Path -LiteralPath (Join-Path $root ($_ -replace '/', [IO.Path]::DirectorySeparatorChar))) })
if ($missing.Count -gt 0) {
  Say 'These earlier-phase files are missing, so this is not Phases 1-8:' 'Red'
  $missing | ForEach-Object { Say "  - $_" 'Red' }
  throw 'Stopping: nothing was changed. Run the Phase 7 installer first, then the Phase 8 SQL migration 0007.'
}
if (-not (Test-Path -LiteralPath (Join-Path $root '.git'))) { Say 'WARNING: no .git folder. Back up your project before continuing.' 'Yellow' }

$manifest = @'
[{"p":"src/components/admin/api.ts","a":"ADD","o":null,"v":"915ea18525a03c7a86fd090b7ad545e5f174b8e0a47115550a0c2e35d9d7e58a","n":"915ea18525a03c7a86fd090b7ad545e5f174b8e0a47115550a0c2e35d9d7e58a"},{"p":"src/components/admin/staff-shell.tsx","a":"ADD","o":null,"v":"951f79ccaba905d1f5249009acc899770e76c5f70a342e6bd01ea10d8287ed39","n":"951f79ccaba905d1f5249009acc899770e76c5f70a342e6bd01ea10d8287ed39"},{"p":"src/components/admin/admin-shell.tsx","a":"ADD","o":null,"v":"8d273da13187c46825960eaed2571f27249365794e3e1de133f955e7bcc3d687","n":"8d273da13187c46825960eaed2571f27249365794e3e1de133f955e7bcc3d687"},{"p":"src/components/public/public-site.tsx","a":"REPLACE","o":"b122017f5021f7710ecd335c0857e4a3be6cae410c06e796c7a5dccb88b117f0","v":"5c04b7fe3365e8f32861d849e80768c6624d481f2af8b5846f0099dfdc524518","n":"c00952a4ba415040d43a545c4bbf20a3d0c9f75510a81160d932f7333d8bda71"},{"p":"src/components/dashboard/admin-dashboard.tsx","a":"REPLACE","o":"9a8e3da84a8862078cbdd05701295dce6096d37a6e97df452d1d69a7a7f0d6e5","v":"93e2c05278d275986529e14abacac2c02b4418c2d0881819a5bd7136de7e7016","n":"5c3348c88079c8920358a675bad68a026a34d79cd64888fc9585467e7b697cd5"},{"p":"src/app/admin/elections/page.tsx","a":"REPLACE","o":"b31b04485bac1cc7fba54d48e5754024c40eaebfb6fbb944ee5538a1438d698b","v":"a34c97efb7ebe74e7bb9dc9b42f0294c5ce6f00846d8803bbf2b2a3937dd9bfa","n":"a34c97efb7ebe74e7bb9dc9b42f0294c5ce6f00846d8803bbf2b2a3937dd9bfa"},{"p":"src/app/admin/elections/election-list.tsx","a":"ADD","o":null,"v":"7d995bb87e27e8aa0230a8e827c362e381af76c0ce5332e9f6be7404742c30e4","n":"7d995bb87e27e8aa0230a8e827c362e381af76c0ce5332e9f6be7404742c30e4"},{"p":"src/app/admin/elections/[id]/election-detail.tsx","a":"ADD","o":null,"v":"bb52cc59ce203d1fed98b8b707886a2c910747b5a07b83f02f661bac655eae4d","n":"a0d2277debd4155d194cd41e7c4b28267686d356352d08019c317f166debfb48"},{"p":"src/app/admin/elections/[id]/page.tsx","a":"ADD","o":null,"v":"79b2a75961e52937e301fa2c7fd8c43d3f4f2fdb14ab54ebfc6e77ef39caf0c5","n":"79b2a75961e52937e301fa2c7fd8c43d3f4f2fdb14ab54ebfc6e77ef39caf0c5"},{"p":"src/app/admin/candidates/page.tsx","a":"ADD","o":null,"v":"6641cd95998758b668cf534490dccbbfda6bdbdc986e3dd826a8a7c3cb9872c5","n":"6641cd95998758b668cf534490dccbbfda6bdbdc986e3dd826a8a7c3cb9872c5"},{"p":"src/app/admin/candidates/candidate-list.tsx","a":"ADD","o":null,"v":"e35d3056d641044191fe6b65c580d90f96836500742899fcb573a45262d39cb4","n":"e35d3056d641044191fe6b65c580d90f96836500742899fcb573a45262d39cb4"},{"p":"src/app/admin/dashboard/page.tsx","a":"REPLACE","o":"f2fbbefec7e13c2b49558145f7206021f6a474b2476f56ae5464ea0e45008512","v":null,"n":"f2fb597893a56b34ca594a69d7c2de71957d0cebc114c19a731aa967e4100651"},{"p":"src/app/elections/page.tsx","a":"REPLACE","o":"803d735e36c5fd7743ee661a3a369e913ddbffb99d390fc2cb68f56b3c77643b","v":"497096a39595b2c1e116503ad4cf810005c6232782cde8e04555db1656a66bff","n":"497096a39595b2c1e116503ad4cf810005c6232782cde8e04555db1656a66bff"},{"p":"src/app/api/admin/organizer-permissions/route.ts","a":"ADD","o":null,"v":null,"n":"b2f6b20ef8bd914e024a056dfc11782e64aaef794bec34ced7226af1b54a133f"},{"p":"src/app/api/admin/elections/route.ts","a":"REPLACE","o":"6fe14db75128d1c9e5bbb00686f1db8fe6e3b8c980ab42fd27ba6e3b84a79907","v":"b91c7ec6d60c80a645123099604dd344233c5518357cd4ec8249ed7b6c072cc8","n":"b91c7ec6d60c80a645123099604dd344233c5518357cd4ec8249ed7b6c072cc8"},{"p":"src/app/api/admin/elections/[id]/route.ts","a":"REPLACE","o":"c07ce3a9f28d26b7861234d5464d6631f95fc27e1ac1c4f1bcce105977a71ccf","v":"91bf439a23eee0b3041044c973c340646fa21ce8211a7bf3bfcd4f8bf6c67832","n":"91bf439a23eee0b3041044c973c340646fa21ce8211a7bf3bfcd4f8bf6c67832"},{"p":"src/app/api/admin/elections/[id]/eligibility/route.ts","a":"ADD","o":null,"v":"7889db17a59d9ce0e4a8b081d185075227bd6eb09b1b95111d6e88a6c54b65ba","n":"7889db17a59d9ce0e4a8b081d185075227bd6eb09b1b95111d6e88a6c54b65ba"},{"p":"src/app/api/admin/elections/[id]/organizers/route.ts","a":"ADD","o":null,"v":null,"n":"4e89b862d20137d64371cfd7a07cd6ad96fafaa0e60e1c8ef85dca7c6b8281ae"},{"p":"src/app/api/admin/elections/[id]/status/route.ts","a":"ADD","o":null,"v":"7cf4f24ab6e2f54f6473564ae424a2504c54c68337ca91c7cd734e4593536848","n":"7cf4f24ab6e2f54f6473564ae424a2504c54c68337ca91c7cd734e4593536848"},{"p":"src/app/api/admin/candidates/route.ts","a":"REPLACE","o":"957d6120c27f6b36946061fccb0087e3f76ed6a2a539a62050e135d1072d9985","v":"6d0d082d9c23064801f74c0b92a8c5ec4da264d28b21be0365886f2badb66f56","n":"6d0d082d9c23064801f74c0b92a8c5ec4da264d28b21be0365886f2badb66f56"},{"p":"src/app/api/admin/candidates/[id]/route.ts","a":"ADD","o":null,"v":"7474cf22636b8e74fa859cdd22ae13b4fe4f7e8a395db3928c5b742f26cb064d","n":"7474cf22636b8e74fa859cdd22ae13b4fe4f7e8a395db3928c5b742f26cb064d"},{"p":"src/app/api/admin/candidates/[id]/status/route.ts","a":"ADD","o":null,"v":"e1aba0fad5f80c9a579c9f0db7b109928b7935071cb5f476fb6112fed86d9e70","n":"e1aba0fad5f80c9a579c9f0db7b109928b7935071cb5f476fb6112fed86d9e70"},{"p":"src/app/api/admin/uploads/route.ts","a":"ADD","o":null,"v":"056df1cd153ed1c1133ceceb2f6711b851e003e912eed932ddc5675da85be27f","n":"056df1cd153ed1c1133ceceb2f6711b851e003e912eed932ddc5675da85be27f"},{"p":"src/app/api/admin/positions/route.ts","a":"REPLACE","o":"1d5426374b44047e398e81d464c37893513d2f1cd0ba910eb10f6ec7c9519bc6","v":"f32bb03fc0ae66f8574dda3b7455b8132ca36402bdfb34f5ffbac273e160277c","n":"f32bb03fc0ae66f8574dda3b7455b8132ca36402bdfb34f5ffbac273e160277c"},{"p":"src/app/api/admin/positions/reorder/route.ts","a":"ADD","o":null,"v":"d24b8568d6fcaa23fdd2d7188a738e93631b50de77f022c7c89e869bd94fccc9","n":"d24b8568d6fcaa23fdd2d7188a738e93631b50de77f022c7c89e869bd94fccc9"},{"p":"src/app/api/admin/positions/[id]/route.ts","a":"ADD","o":null,"v":"3237512436f09e2406f40b0172861eb8133017f9f1570885558a85d05f782f7b","n":"3237512436f09e2406f40b0172861eb8133017f9f1570885558a85d05f782f7b"},{"p":"src/app/candidates/page.tsx","a":"REPLACE","o":"dc2c3db63bb8adc9ba96a38694c38782078d447c1de1a4ed7d83b9f12f6497eb","v":"8e7ec69e05783c6eeb0c7af77ffbf76cdc41793b512d0ebf0cbb51d6a46b29e5","n":"8e7ec69e05783c6eeb0c7af77ffbf76cdc41793b512d0ebf0cbb51d6a46b29e5"},{"p":"src/app/organizer/elections/page.tsx","a":"ADD","o":null,"v":"f057f69035ee433aebc70ce59f77a20b53718f3ff2882a7ab6d28a5027d47898","n":"f057f69035ee433aebc70ce59f77a20b53718f3ff2882a7ab6d28a5027d47898"},{"p":"src/app/organizer/elections/[id]/page.tsx","a":"ADD","o":null,"v":"c722fd24e198d2d1ff55c5038fe1953e0af072899a48b180a85e36fee656dc69","n":"c722fd24e198d2d1ff55c5038fe1953e0af072899a48b180a85e36fee656dc69"},{"p":"src/lib/election-validation.ts","a":"REPLACE","o":"74eb1df444fc545f3689f6a997f670b6ab14c8cb6c95b195af28fd03e53d6408","v":"75bbc98d811017a919a11650528347abcb15543bbc062067dc110df54e005443","n":"75bbc98d811017a919a11650528347abcb15543bbc062067dc110df54e005443"},{"p":"src/lib/image-upload.ts","a":"ADD","o":null,"v":"67dc8fb5bd4f33e794309470315a8023e18c975a01f48c947d96bbbe404bce92","n":"67dc8fb5bd4f33e794309470315a8023e18c975a01f48c947d96bbbe404bce92"},{"p":"src/lib/public-election-data.ts","a":"ADD","o":null,"v":"abbc8ff2e79d5a15838509bd9da5d360803c132d672726be23ab248a20cbd105","n":"ae5843d48c0c24e77a00614cfeeeeb5afc63d25995e05a64b98f0457979aafa3"},{"p":"src/lib/election-admin.ts","a":"REPLACE","o":"baada90aa15ca7b86fdb8829553f2f4dc255f23047124bdc974b6cd511c72428","v":"85bf3e41eab3b78280eb286c3ec22e631f1723fc61fc6b49730735bb60a4e037","n":"471c2e1ab47821d12bfd8f52a8a3df547e710dfc8bf975098fafeded7b6b2367"},{"p":"supabase/migrations/202612110008_phase8_completion.sql","a":"ADD","o":null,"v":"936f8b2a6be10e66c9ad2aac0a66e4f218017597292a09bc0a5fa96c6290b00e","n":"936f8b2a6be10e66c9ad2aac0a66e4f218017597292a09bc0a5fa96c6290b00e"},{"p":"supabase/migrations/202612110009_phase8_admin_completion.sql","a":"ADD","o":null,"v":null,"n":"c4cf327a5068f07798c666cdb2c3abbb5232fbe53217c3d29af50d71f704df2e"},{"p":"supabase/tests/phase8_local_sql_tests.sql","a":"ADD","o":null,"v":"231c2b4793d61ff790c94ad5a0c24e261efb1f96e8d04c8c7e1886960d965f75","n":"231c2b4793d61ff790c94ad5a0c24e261efb1f96e8d04c8c7e1886960d965f75"},{"p":"supabase/tests/phase8_concurrency_test.sh","a":"ADD","o":null,"v":"90ff2ee1070804047b59e3729729c8eecd4705fd64bf53d2b1979aaa86b2ee9b","n":"90ff2ee1070804047b59e3729729c8eecd4705fd64bf53d2b1979aaa86b2ee9b"}]
'@ | ConvertFrom-Json

$plan = @()
foreach ($m in $manifest) {
  $src = Join-Path $here ('payload\' + ($m.p -replace '/', '\'))
  $dst = Join-Path $root ($m.p -replace '/', [IO.Path]::DirectorySeparatorChar)
  if (-not (Test-Path -LiteralPath $src)) { throw "Payload file missing from the ZIP: $($m.p). Re-download the ZIP." }
  $newHash = Sha $src
  if (-not (Test-Path -LiteralPath $dst)) { $act = 'ADD' }
  elseif ((Sha $dst) -eq $newHash) { $act = 'SAME' }
  elseif (($m.o -and (Sha $dst) -eq $m.o) -or ($m.v -and (Sha $dst) -eq $m.v)) { $act = 'REPLACE' }   # original Phase 8, or the first Phase 8 package
  else { $act = 'CONFLICT' }
  $plan += [pscustomobject]@{ Rel = $m.p; Src = $src; Dst = $dst; Action = $act }
}

Say "`nPlan:" 'Cyan'
foreach ($p in $plan) {
  $color = switch ($p.Action) { 'ADD' { 'Green' } 'REPLACE' { 'Yellow' } 'SAME' { 'DarkGray' } default { 'Red' } }
  Say ("  {0,-9} {1}" -f $p.Action, $p.Rel) $color
}
$conflicts = @($plan | Where-Object { $_.Action -eq 'CONFLICT' })
if ($conflicts.Count -gt 0) {
  Say "`n$($conflicts.Count) file(s) were edited after you copied Phase 8. They will NOT be touched." 'Red'
  Say 'Compare them by hand, or run again with -Force (each one is backed up first).' 'Red'
}
if ($DryRun) { Say "`nDry run finished. No files were changed." 'Yellow'; return }

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $root (Join-Path '.phase8-backup' $stamp)
$added = 0; $replaced = 0; $same = 0; $skipped = 0
foreach ($p in $plan) {
  $act = $p.Action
  if ($act -eq 'CONFLICT' -and $Force) { $act = 'REPLACE' }
  switch ($act) {
    'SAME'     { $same++ }
    'CONFLICT' { $skipped++ }
    default {
      if ($act -eq 'REPLACE') {
        $bk = Join-Path $backupRoot ($p.Rel -replace '/', [IO.Path]::DirectorySeparatorChar)
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $bk) | Out-Null
        Copy-Item -LiteralPath $p.Dst -Destination $bk -Force
      }
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $p.Dst) | Out-Null
      Copy-Item -LiteralPath $p.Src -Destination $p.Dst -Force
      if ($act -eq 'ADD') { $added++ } else { $replaced++ }
    }
  }
}
Say "`nInstallation result" 'Cyan'
Say "  Added:    $added" 'Green'
Say "  Replaced: $replaced" 'Yellow'
if ($replaced -gt 0) { Say "  Backups:  $backupRoot" 'Yellow' }
Say "  Already identical: $same" 'DarkGray'
Say "  Skipped (conflicts): $skipped" $(if ($skipped -gt 0) { 'Red' } else { 'Gray' })
Say "`nUntouched by design: .env.local, .git, package.json, node_modules, Phases 1-7, existing migrations." 'Gray'
Say "`nNEXT STEPS (the installer never runs SQL):" 'Cyan'
Say '  1. Supabase SQL Editor: run supabase\migrations\202612110008_phase8_completion.sql ONCE, then 202612110009_phase8_admin_completion.sql ONCE.' 'White'
Say '  2. npm run typecheck ; npm run lint ; npm run build ; npm run dev' 'White'
Say '  3. Read PHASE8_COMPLETION_README.md for Parts B and E (storage, organizers, deployment).' 'White'
if ($skipped -gt 0) { exit 2 }
