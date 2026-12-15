# School Voting: Phase 8 completion (step by step)

Phase 8 adds: election lifecycle (draft, scheduled, ongoing, paused, completed, cancelled, archived),
a publish checklist, positions, candidates with approval, photo uploads, eligibility rules, organizer
permissions, and public pages that show only published, approved data.

**Phase 9 (voting and ballots) is NOT included.** No vote can be cast after this phase.

> Read `docs/PHASE8_TEST_RESULTS.md` first. Database, API and UI behaviour was tested here against a real
> PostgreSQL and a real build, with a **simulated** Supabase Auth and Storage. Real Storage and the visual
> match to your design still need your own check (Part D).

## What's in this ZIP
- `INSTALL_PHASE8_COMPLETION.ps1`: safe installer (asks before changing anything it doesn't recognise).
- `payload\`: the 33 files (22 new, 11 replaced). Only Phase 8 files; no secrets, no `node_modules`.
- `docs\`: this guide, security notes, test results.
- `PHASE8_FILE_MANIFEST.txt`: every file with its SHA-256 checksum.

---

## PART A: Install the files

1. **Back up first.** In your project folder:
   ```powershell
   cd C:\Users\rootp\OneDrive\Desktop\school-voting-restored
   git status
   git add .
   git commit -m "Before Phase 8 completion"
   ```
   `.env.local` must not appear in `git status`.
2. **Extract the ZIP** to a folder outside your project (e.g. your Desktop).
3. **Open PowerShell in the extracted folder** (File Explorer → address bar → type `powershell` → Enter).
4. **Preview** (changes nothing):
   ```powershell
   .\INSTALL_PHASE8_COMPLETION.ps1 -ProjectPath "C:\Users\rootp\OneDrive\Desktop\school-voting-restored" -DryRun
   ```
   If Windows blocks scripts, use:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\INSTALL_PHASE8_COMPLETION.ps1 -ProjectPath "C:\Users\rootp\OneDrive\Desktop\school-voting-restored" -DryRun
   ```
5. **Install** (same command without `-DryRun`). It prints ADD / REPLACE / SAME / CONFLICT per file.
   - **ADD**: new file.
   - **REPLACE**: an original Phase 8 file, backed up to `.phase8-backup\<date-time>\` first.
   - **CONFLICT**: you edited that file. It is left alone (exit code 2). Compare by hand, or use `-Force`
     (it is backed up first).
6. **Confirm** `.env.local` still has its four lines (values unchanged).

**Never changed by the installer:** `.env.local`, `.git`, `package.json`, `node_modules`, Phases 1–7,
existing migrations.

**Optional cleanup:** `src\app\admin\elections\election-manager.tsx` is no longer used by any page. You can delete it.

---

## PART B: Supabase

### B1. Run the SQL (once)
Check it isn't already there:
```sql
select to_regprocedure('public.change_election_status(uuid,uuid,text,text)') is not null as already_run;
```
If `false`: open **SQL Editor → New query** and run these two files **in this order, once each**. Each should say
`Success. No rows returned`.
1. `supabase\migrations\202612110008_phase8_completion.sql`
2. `supabase\migrations\202612110009_phase8_admin_completion.sql` (organizer assignment and the organizer edit switch)

Both need `202612110007_phase8_election_integrity.sql` to have run first.

Do **not** run `supabase\tests\*` on your real project (they insert fake rows and end with ROLLBACK,
but are for a disposable database only).

### B2. Check Storage buckets
**Storage** in the left menu. Two private buckets should exist: **candidate-photos** and **election-banners**.
If they're missing (for example your plan has no Storage), create them manually with **New bucket**,
set them to **private** (not public), and set the file size limits to 2 MB (photos) and 3 MB (banners).
Allowed types: `image/jpeg`, `image/png`, `image/webp`.

Files are served only through short-lived signed links created by the server. No storage policies need
to be added for this, because the server uses the service-role key. Do not make the buckets public.

### B3. Check the security settings
Run these in the SQL Editor (all read-only):
```sql
-- Staff-only and private tables must NOT be readable by browsers:
select table_name, privilege_type from information_schema.role_table_grants
 where table_schema='public' and grantee='anon' and table_name in ('ballots','audit_logs','students','election_eligibility');
-- expected: no rows

-- Public election columns: private settings must be absent
select column_name from information_schema.column_privileges
 where table_schema='public' and table_name='elections' and grantee='anon';
-- expected: includes title, status, starts_at, ends_at, and NOT eligibility_rule or voting_rules
```

### B4. Organizers (now on screen)
Open an election as Super Admin. The **Organizers** section lets you assign each organizer, choose whether they
can manage candidates or view eligible students, and remove them. Changes take effect immediately and are audited.

The **Assigned organizers may edit this school's election details** switch is off by default. Organizers can
never change election status or eligibility rules, whatever the switch says.

### B5. Test the database rules
The automated tests run on a **disposable local database** (see `docs\PHASE8_TEST_RESULTS.md`). On your
real project, the checks in B3 are the safe read-only ones.

---

## PART C: Local testing

```powershell
cd C:\Users\rootp\OneDrive\Desktop\school-voting-restored
npm install
npm run typecheck
npm run lint
npm run build
npm run dev
```
Expected: typecheck clean, lint **0 errors** (a few warnings are normal), build succeeds.

Then, signed in as **admin** at `http://localhost:3000/admin/login`:
1. **Elections** (sidebar): create a draft with a start and end date in the future.
2. Open it. Under **Election details**, set the description (at least 10 characters) and **Voting rules**
   (they must be set before publishing), then click **Save election**. Add a position (e.g. President).
   (tick the rules you want; they must be set before publishing). Then click **Save election**. Add a position (e.g. President).
3. Add a candidate, approve it, and apply an eligibility rule (**All active students** is fine for testing).
4. Click **Publish (schedule)**. It should succeed once the checklist is empty. If not, the reasons are listed.
5. Open `http://localhost:3000/elections` and `/candidates` in a private window. Only the published election and
   **approved** candidates should appear.
6. Upload a photo to a candidate (JPG, PNG or WebP under 2 MB). Try a `.txt` file renamed to `.jpg`; it should be rejected.
   Edit a candidate, view its details, archive one and remove a photo. The approved photo should show on `/candidates`.
   Edit a candidate, view details, archive one, and remove a photo. Check the approved photo shows on `/candidates`.

**Organizer test:** assign an organizer (B4), sign in at `/organizer/login`, then open `/organizer/elections`.
They see only their assigned elections, with no status or eligibility buttons.

---

## PART D: Check on your own (cannot be tested here)
- **Storage:** upload a real photo, then check it appears on the admin screen and on `/candidates` (the public
  page still shows the Phase 5 placeholder image; live photos are not wired into the public cards yet).
- **Visual match:** compare the new admin screens with your approved designs. They are functional but
  not pixel-matched.
- **Phones:** open the admin and public pages on a phone.

---

## PART E: GitHub

```powershell
git status          # .env.local and .phase8-backup must NOT be listed
git add .
git commit -m "School Voting Phase 8 Completion"
git push origin main
```
Keep the repository private.

## PART F: Vercel
1. **Settings → Environment Variables**: the four variables must exist for **Production**
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LOGIN_RATE_LIMIT_SECRET`).
2. **Redeploy** (Deployments → ⋯ → Redeploy). Variables only apply to new deployments.
3. Check the **public** pages (`/elections`, `/candidates`) and the admin login on the live address.
4. Supabase → Authentication → URL Configuration: keep the Vercel URL in Site URL and Redirect URLs.

---

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| "permission denied" on an election or candidate page | Migration 0008 not run, or the grants part failed. Re-run it (it is safe to run again). |
| Publish says "cannot be published yet" | Read the list. Common: no approved candidate for a position, pending candidates, no eligible students, no description. |
| Photo upload says "could not be stored" | The `candidate-photos` bucket is missing or misnamed. See B2. |
| Organizer sees an empty list | No row in `organizer_assignments` with `active = true`. See B4. |
| Organizer sees "forbidden" on an action | Expected for lifecycle and eligibility. For candidates, check `can_manage_candidates`. |
| Publish says "Voting rules have not been configured" | Open Election details, set the voting rules and click Save election. |
| Publish says "Voting rules have not been configured" | Open Election details, set the voting rules, click Save election. |
| Public `/elections` shows nothing | No election is in scheduled, ongoing, paused or completed status. Drafts are hidden by design. |
| Installer reports CONFLICT | You edited that file. Compare with the backup or use `-Force`. |
| `npm run build` fails | Copy the first error and send it. |

## Dashboard counters
Total Elections, Ongoing, Upcoming, Completed, Total Candidates, Total Registered Students and Election Organizers
now come from the database. **Students Voted, Voter Turnout, Students Remaining and Eligible Students stay
sample figures until Phase 9** (they need real ballots).

## Dashboard counters
Total Elections, Ongoing, Upcoming, Completed, Total Candidates, Total Registered Students and Election Organizers
now come from the database. **Students Voted, Voter Turnout, Students Remaining and Eligible Students stay
sample figures until Phase 9** (they need real ballots).

## Known limitations
- The Vote Now page is still the static preview (Phase 9).
- Sidebar items other than Elections, Candidates and Student Management still show the "preview" notice.
- Admin and organizer screens load their data in the browser, so each page briefly shows "Loading…".
- Photo and banner uploads were tested against a mock Storage, not real Supabase Storage.
- The candidate detail is a "View details" panel on the election page, not a separate page.
- Visual comparison with the approved designs and mobile layout have **not** been checked.
- Phase 3 to 6 were only smoke-tested (pages load, login and logout work), not fully regression-tested.
- `xlsx` and `zod` audit items from the earlier review are unchanged.
