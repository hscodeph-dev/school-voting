#!/usr/bin/env bash
# School Voting Phase 9 safe installer.
#
#   bash install-phase9.sh <project-folder>            preview only (default). Changes nothing.
#   bash install-phase9.sh <project-folder> --apply    apply after reviewing the preview.
#
# What it does:
#   1. Inspects the project and refuses to run on a folder that is not School Voting.
#   2. Identifies file conflicts (a file that already exists and differs from this package).
#   3. Backs up every file it will replace into <project>/.phase9-backup-<timestamp>/.
#   4. Adds new Phase 9 files. Replaces only the approved Phase 9 files listed below.
#   5. Appends missing environment-variable names to .env.example (never touches .env.local).
#   6. Does NOT run SQL migrations, npm install, or any network command.
#   7. Does NOT overwrite package.json or package-lock.json. It prints the commands instead.
#   8. Reports exactly what was added, replaced, skipped and backed up.
set -euo pipefail

PKG_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET="${1:-}"
MODE="preview"
[[ "${2:-}" == "--apply" ]] && MODE="apply"

if [[ -z "$TARGET" ]]; then
  echo "Usage: bash install-phase9.sh <project-folder> [--apply]"
  exit 1
fi
TARGET="$(cd "$TARGET" && pwd)"

# ---- 1. inspect the target project ----
fail() { echo "STOP: $1"; exit 1; }
[[ -f "$TARGET/package.json" ]] || fail "no package.json in $TARGET"
[[ -d "$TARGET/src/app" ]] || fail "no src/app folder in $TARGET (is this the Next.js App Router project?)"
[[ -d "$TARGET/supabase/migrations" ]] || fail "no supabase/migrations folder in $TARGET"
grep -q '"name": "school-voting"' "$TARGET/package.json" || echo "WARNING: package.json name is not school-voting. Continue only if you are sure."
for m in 202612090001 202612100006 202612110007 202612160008; do
  ls "$TARGET"/supabase/migrations/${m}_*.sql >/dev/null 2>&1 || fail "earlier migration ${m}_* is missing. Phase 9 needs Phases 2-8 in place."
done

# ---- approved file lists (relative paths) ----
NEW_FILES=(
  supabase/migrations/202612170010_phase9_anonymous_ballots.sql
  supabase/tests/phase9_local_sql_tests.sql
  supabase/tests/phase9_concurrency_test.sh
  src/lib/voting/blind-ballot-token.ts
  src/lib/voting/ballot-keys.ts
  src/lib/voting/ballot-client.ts
  src/lib/voting/ballot-rules.ts
  src/lib/voting/ballot-draft.ts
  src/lib/voting/ballot-options.ts
  src/lib/voting/request-origin.ts
  src/app/api/vote/token/route.ts
  src/app/api/vote/ballot/route.ts
  src/app/vote/confirmation/page.tsx
  src/components/voting/ballot-review.tsx
  src/components/voting/vote-confirmation.tsx
  src/components/voting/voting-flow.css
  scripts/generate-election-ballot-key.ts
  tests/voting/blind-ballot-token.test.ts
  tests/voting/ballot-client.test.ts
  tests/voting/ballot-rules.test.ts
  tests/voting/ballot-draft.test.ts
  tests/voting/request-origin.test.ts
  tests/e2e/voting-live.test.ts
  tests/e2e/voting-browser.test.ts
  tests/local-stack/stub-auth.sql
  tests/local-stack/proxy.mjs
  tests/local-stack/pgrst.conf.example
  docs/PHASE9_PRIVACY_DESIGN.md
  docs/PHASE9_TEST_RESULTS.md
  docs/PHASE9_INSTALL.md
)
# Existing files that Phase 9 replaces. Only these may be overwritten.
APPROVED_REPLACE=(
  src/app/api/vote/submit/route.ts
  src/app/vote/review/page.tsx
  src/components/public/vote-now-page.tsx
  src/components/public/vote-now-page.css
)
# Never copied by this installer.
MANUAL=(package.json package-lock.json)

STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$TARGET/.phase9-backup-$STAMP"
ADDED=(); REPLACED=(); SKIPPED=(); BACKED_UP=(); CONFLICTS=()

same_file() { cmp -s "$1" "$2"; }

backup() {
  local rel="$1"
  mkdir -p "$BACKUP_DIR/$(dirname "$rel")"
  cp -p "$TARGET/$rel" "$BACKUP_DIR/$rel"
  BACKED_UP+=("$rel")
}

# ---- 2. classify ----
for rel in "${NEW_FILES[@]}"; do
  src="$PKG_DIR/$rel"; dst="$TARGET/$rel"
  [[ -f "$src" ]] || fail "package is missing $rel"
  if [[ ! -e "$dst" ]]; then
    ADDED+=("$rel")
  elif same_file "$src" "$dst"; then
    SKIPPED+=("$rel (already identical)")
  else
    CONFLICTS+=("$rel (exists and differs: will be backed up and replaced)")
  fi
done
for rel in "${APPROVED_REPLACE[@]}"; do
  src="$PKG_DIR/$rel"; dst="$TARGET/$rel"
  [[ -f "$src" ]] || fail "package is missing $rel"
  if [[ ! -e "$dst" ]]; then
    ADDED+=("$rel (did not exist)")
  elif same_file "$src" "$dst"; then
    SKIPPED+=("$rel (already identical)")
  else
    CONFLICTS+=("$rel (approved Phase 9 replacement: will be backed up and replaced)")
  fi
done

# ---- report ----
echo "School Voting Phase 9 installer"
echo "Project: $TARGET"
echo "Mode:    $MODE"
echo
print_list() { local title="$1"; shift; local n=$#; echo "$title ($n):"; if [[ $n -eq 0 ]]; then echo "  (none)"; else for x in "$@"; do echo "  - $x"; done; fi; echo; }
print_list "WILL ADD" "${ADDED[@]:-}"
print_list "CONFLICTS (differing existing files)" "${CONFLICTS[@]:-}"
print_list "ALREADY IDENTICAL (skipped)" "${SKIPPED[@]:-}"
echo "MANUAL STEP (not applied by this installer):"
echo "  - package.json and package-lock.json. Run:"
echo "      npm install @cloudflare/blindrsa-ts@0.4.6 --save-exact"
echo "      npm install -D tsx@^4.23.16 puppeteer-core@26.2.0 @sparticuz/chromium@158.0.1 --save-exact"
echo "  - SQL migration 202612170010_phase9_anonymous_ballots.sql. Run it yourself in a DISPOSABLE"
echo "    Supabase project first. This installer never runs SQL."
echo "  - .env.example gets the Phase 9 variable names appended if missing. Your .env.local is untouched."
echo

if [[ "$MODE" == "preview" ]]; then
  echo "PREVIEW ONLY. Nothing was changed. Re-run with --apply to install."
  exit 0
fi

# ---- 3-5. apply ----
for rel in "${NEW_FILES[@]}"; do
  src="$PKG_DIR/$rel"; dst="$TARGET/$rel"
  if [[ ! -e "$dst" ]]; then
    mkdir -p "$(dirname "$dst")"; cp "$src" "$dst"; echo "added    $rel"
  elif ! same_file "$src" "$dst"; then
    backup "$rel"; cp "$src" "$dst"; echo "replaced $rel (backup kept)"
  fi
done
for rel in "${APPROVED_REPLACE[@]}"; do
  src="$PKG_DIR/$rel"; dst="$TARGET/$rel"
  if [[ ! -e "$dst" ]]; then
    mkdir -p "$(dirname "$dst")"; cp "$src" "$dst"; echo "added    $rel"
  elif ! same_file "$src" "$dst"; then
    backup "$rel"; cp "$src" "$dst"; echo "replaced $rel (backup kept)"
  fi
done

# .env.example: append missing variable names only (values left empty)
ENVEX="$TARGET/.env.example"
if [[ -f "$ENVEX" ]]; then
  for key in PHASE9_VOTING_ENABLED BALLOT_SIGNING_KEYS; do
    if ! grep -q "^$key=" "$ENVEX"; then
      backup ".env.example" 2>/dev/null || true
      printf '\n# Phase 9 (server-only; never prefix with NEXT_PUBLIC_)\n' >> "$ENVEX"
      [[ "$key" == "PHASE9_VOTING_ENABLED" ]] && echo "PHASE9_VOTING_ENABLED=false" >> "$ENVEX" || echo "BALLOT_SIGNING_KEYS=" >> "$ENVEX"
      echo "appended $key to .env.example"
    fi
  done
fi

echo
if [[ ${#BACKED_UP[@]} -gt 0 ]]; then echo "DONE. Backups are in: $BACKUP_DIR"; else echo "DONE. Nothing needed backing up."; fi
echo "Next: follow docs/PHASE9_INSTALL.md (manual steps, tests, GitHub, Vercel)."
echo "Replaced files: ${#CONFLICTS[@]}   Added: ${#ADDED[@]}   Skipped identical: ${#SKIPPED[@]}"
