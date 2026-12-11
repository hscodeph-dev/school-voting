# School Voting — Phase 7 Completion

**Your School. Your Voice. Our Future.**

This package completes the Phase 7 placeholders you already copied into your project:
Student ID verification, Supabase Email OTP (sent through Brevo SMTP), resend limits,
a secure verified session, and Identity Confirmation. It does **not** include Phase 8 or 9
(no ballot can be cast).

> Read **"What I could and could not test"** in `docs/PHASE7_TEST_RESULTS.md` before relying on this.
> The database logic and the API routes were tested here against a real Postgres and a real
> PostgREST, but with a **simulated** Supabase Auth server. Real Supabase Auth and real Brevo email
> delivery can only be tested by you — the checklist in **Part D** is how.

---

## What is in this ZIP

| Kind | Files |
|---|---|
| **Replaced** (your 6 Phase 7 placeholders) | `src/app/api/student/verify-id/route.ts`, `verify-otp/route.ts`, `confirm-identity/route.ts`, `src/app/student/verify/page.tsx`, `otp/page.tsx`, `identity/page.tsx` |
| **New** | `src/app/api/student/resend-otp/route.ts`, `src/lib/student-verification.ts`, `src/app/student/_components/*` (4 components, stepper, CSS), `src/app/api/admin/students/provision/route.ts`, `src/app/admin/students/provision/*` |
| **SQL** | `supabase/migrations/202612100007_phase7_student_verification.sql` (incremental), `supabase/tests/phase7_local_sql_tests.sql`, `phase7_concurrency_test.sh` |
| **Docs** | this file, `docs/PHASE7_SECURITY.md`, `docs/PHASE7_TEST_RESULTS.md`, `PHASE7_FILE_MANIFEST.txt` |
| **Installer** | `INSTALL_PHASE7_COMPLETION.ps1` |

**No new npm packages.** `package.json`, `.env.local`, `.git`, all earlier migrations and Phases 1–6 are never touched.

---

## Environment variables (template)

Your `.env.local` must contain these four (names only — never put real values in GitHub or in chat):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
LOGIN_RATE_LIMIT_SECRET=          # random, 32+ characters
```

SMTP credentials (Brevo) are **not** environment variables. They are entered once inside the
Supabase dashboard (Part C), so they never appear in your code or on Vercel.

---

# PART A — Local installation

1. **Extract** this ZIP to a folder **outside** your project, for example
   `C:\Users\you\Desktop\School_Voting_Phase_7_Completion_Only`.
2. **Back up / commit** your project first: in your project folder run `git status`, then
   `git add .` and `git commit -m "Before Phase 7 completion"`.
3. Open **PowerShell in the extracted folder** (File Explorer → click the address bar → type `powershell` → Enter).
4. **Preview** what will happen (changes nothing):
   ```powershell
   .\INSTALL_PHASE7_COMPLETION.ps1 -ProjectPath "C:\Users\you\Desktop\school-voting" -DryRun
   ```
   If Windows says scripts are disabled, use:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\INSTALL_PHASE7_COMPLETION.ps1 -ProjectPath "C:\Users\you\Desktop\school-voting" -DryRun
   ```
5. **Install** (remove `-DryRun`):
   ```powershell
   .\INSTALL_PHASE7_COMPLETION.ps1 -ProjectPath "C:\Users\you\Desktop\school-voting"
   ```
   What it does: checks that Phases 1–6 are present, **adds** new files, **replaces only the 6 placeholder files**
   (and only while they still contain the original placeholder text), saves a backup of every replaced file in
   `.phase7-backup\<date-time>\`, and prints a report. It never runs database changes.
6. If it reports **CONFLICT**, a file was edited after you copied Phase 7. It is left alone. Compare it by hand,
   or re-run with `-Force` (it will back the file up first).
7. Don't commit the `.phase7-backup` folder: add `.phase7-backup/` to `.gitignore` if you want.

**Files that must stay unchanged:** `.env.local`, `package.json`, `src/proxy.ts`, `src/lib/auth-*.ts`,
`src/lib/student-admin.ts`, everything under Phases 1–6, and every older migration.

---

# PART B — Supabase

### B1. Run the SQL (once, in order)

Open your project → **SQL Editor** → **New query**. Paste and run, **in this order**:

1. `supabase/migrations/202612100006_phase7_otp_rate_limits.sql` — *only if you have not run it yet*
   (check: `select to_regclass('public.student_otp_rate_limits');` returns a name, not null).
2. `supabase/migrations/202612100007_phase7_student_verification.sql` — **once**.

Each should say `Success. No rows returned`. Do not run `supabase/tests/*` on your real project:
those tests insert fake rows and are for a throwaway database only.

Quick read-only check that everything is locked down (all three should show `t`, and the policy query should return **no rows**):

```sql
select tablename, rowsecurity from pg_tables
 where schemaname='public' and tablename in ('student_identities','student_verification_sessions','student_rate_limits');
select policyname from pg_policies
 where schemaname='public' and tablename in ('student_identities','student_verification_sessions','student_rate_limits');
```

### B2. Configure Supabase Auth

In **Authentication**, open each area below. Dashboard labels change over time; if a name differs slightly, look for the nearest match.

| Where | Setting | Value |
|---|---|---|
| Sign In / Providers → **Email** | Enable Email provider | **On** |
| same | **Allow new users to sign up** | **Off** (admins still create students from the server; students can never self-register) |
| same | **Confirm email** | **On** |
| same | **Email OTP expiration** | **300** seconds (default is much longer — change it) |
| same | **Email OTP length** | **6** |
| Rate Limits | **Rate limit for sending emails** | The default for custom SMTP is low (about 30/hour). Raise it to cover your voting window (e.g. 300–1000/hour). |
| Rate Limits | **Rate limit for token verifications** / OTP requests | These are counted **per IP**, and every request comes from your server's IP, so all students share one bucket. Raise them (e.g. 500 per 5 minutes) before a real vote. |
| URL Configuration | **Site URL** | `http://localhost:3000` locally; your Vercel URL in production |
| URL Configuration | **Redirect URLs** | add `http://localhost:3000/**` and `https://YOUR-APP.vercel.app/**` |

### B3. Create test data (fictional only)

1. Sign in as admin → **Student Management** (`/admin/students`) and add 2–3 students such as
   `TEST-0001` / `Test Student One` / `a-real-mailbox-you-control@example.com`.
   **Use a mailbox you can read** — that is where the code will arrive.
2. Make an election **ongoing** and the students **eligible** (SQL Editor):
   ```sql
   select id, title, status from public.elections;   -- copy an election id
   update public.elections set status = 'ongoing' where id = 'PASTE_ELECTION_ID';

   insert into public.election_eligibility (election_id, school_id, student_id, eligible)
   select 'PASTE_ELECTION_ID', school_id, id, true
     from public.students where student_id like 'TEST-%'
   on conflict (election_id, student_id) do nothing;

   update public.election_eligibility set eligible = true
    where election_id = 'PASTE_ELECTION_ID'
      and student_id in (select id from public.students where student_id like 'TEST-%');
   ```

### B4. Provision student identities (admin only)

Sign in as admin and open **`/admin/students/provision`** (you can type the address). Click
**Provision next batch**. This creates a secure login identity (no password, email-only) for each active student
and links it to the student record. It sends **no email**. A student whose registered email belongs to an
admin/organizer account is **refused** (reported as a conflict). Click again until "Still waiting" is 0.

Newly added students must be provisioned before they can receive a code.

### B5. Test row-level security

* Locked-down check: the read-only SQL in B1.
* Full automated test (53 checks + 4 concurrency checks) is in `supabase/tests/` — run it against a
  **disposable local Postgres**, never your real project. See `docs/PHASE7_TEST_RESULTS.md`.

---

# PART C — Brevo SMTP (free plan)

Supabase's built-in mailer is for testing only (very low limits), so real OTP emails need your own SMTP.

1. **Create an account** at brevo.com and finish the account verification.
2. **Add and verify your sender.** *Senders, Domains & Dedicated IPs* → **Senders** → add the address you will send from
   (e.g. `no-reply@yourschool.edu`) and confirm the email Brevo sends.
3. **Verify your sending domain (strongly recommended).** Same page → **Domains** → add your domain and add the DNS
   records Brevo shows (SPF/DKIM, plus DMARC). Without this, Gmail/Outlook often put codes in spam. If you have no domain
   yet, a verified single sender works for testing.
4. **Generate SMTP credentials.** Top-right menu → **SMTP & API** → **SMTP** tab. Note the **Login**
   (looks like `abc123@smtp-brevo.com`) and click **Generate a new SMTP key**. Copy the key now — it is shown once.
   The SMTP key is **not** your Brevo account password.
5. **Open Supabase → Authentication → Emails → SMTP Settings** (labels may vary) and turn on **Enable custom SMTP**.
6. **Enter:**
   * Sender email: the verified sender from step 2
   * Sender name: `School Voting`
   * Host: `smtp-relay.brevo.com`
   * Port: `587`
   * Username: the SMTP **Login** from step 4
   * Password: the SMTP **key** from step 4
   Save. (Confirm host/port on Brevo's SMTP tab in case they changed.)
7. **OTP email template.** Authentication → Emails → **Templates** → **Magic Link**
   (this is the template Supabase uses for email OTP to existing users). The body **must** contain `{{ .Token }}`:
   * Subject: `Your School Voting verification code`
   * Body:
     ```html
     <h2>School Voting</h2>
     <p>Use this 6-digit code to verify your identity:</p>
     <p style="font-size:30px;letter-spacing:8px;font-weight:bold">{{ .Token }}</p>
     <p>It expires in 5 minutes. If you did not request it, ignore this email.<br>Never share this code with anyone.</p>
     ```
8. **Test delivery.** Run the checklist in Part D (steps 5–7). Also check Brevo → **Transactional → Logs** to see
   whether the message was sent, delivered or blocked.
9. **Monitor quotas.** The Brevo free plan has a **daily sending cap** (check your current limit in Brevo →
   your plan page). One student vote costs 1–3 emails. Estimate `students × 1.3` against the cap and Supabase's own
   hourly email limit (B2). If the cap is exceeded, emails stop and students see no code — upgrade the Brevo plan
   or split the vote over several days.
10. **Never** put the SMTP key in code, `.env.local`, GitHub or screenshots.

### Troubleshooting email

| Symptom | Likely cause / fix |
|---|---|
| No email arrives | Check spam; check Brevo → Logs; confirm sender verified; confirm student was **provisioned** and is **eligible**; check Supabase → Logs → Auth for `over_email_send_rate_limit`. |
| Email arrives but has a link/no code | Template doesn't contain `{{ .Token }}` (step 7), or you edited the wrong template. |
| Code length is not 6 | Set *Email OTP length* to 6 (B2). |
| Code works after more than 5 minutes | Set *Email OTP expiration* to 300 (B2). |
| `over_email_send_rate_limit` | Raise Supabase's email rate limit (B2) and/or wait. |
| Brevo says "sender not valid" | Sender/domain not verified (steps 2–3). |

The student page always shows the same neutral message, so a delivery problem is **not** visible to students.
Organizers can see failures in the `security_events` table (`event_type = 'student_otp_send_failed'`).

---

# PART D — Local testing

```powershell
npm install
npm run typecheck
npm run lint
npm run build
npm run dev
```

All of these passed in the tested copy (typecheck clean, lint 0 warnings, build OK).

### Live smoke test (this is the part only you can run — it uses real Supabase + Brevo)

1. Complete Parts A–C and B3–B4 with a real mailbox you control.
2. Open `http://localhost:3000/student/verify`. The ongoing election appears in the list.
3. Enter an **unknown** Student ID → you get the neutral "if your details match…" message and **no email**.
4. Enter `TEST-0001` → same neutral message, and **an email with a 6-digit code arrives**.
5. On the code page enter a **wrong** code → "invalid or has expired".
6. Enter the **correct** code → you land on **Identity Successfully Verified** showing the student's details.
7. Click **Yes, This Is Me** → "Identity Confirmed". (No ballot — that's Phase 9.)
8. Start again; click **No, This Is Not Me** → session ends and you return to Student ID Verification.
9. Request a code, immediately press **Resend** (disabled for 60 s). After 3 codes in an hour the 4th is refused.
10. Make a student **inactive** in Student Management, try again → no email arrives.
11. Look at `select action, created_at from public.audit_logs order by created_at desc limit 20;` — you should see
    `student.otp_requested`, `student.otp_verified`, `student.identity_confirmed`… and **no codes or emails**.

If step 4 shows a neutral message but no email, see "Troubleshooting email" and check Supabase → Logs → Auth.

---

# PART E — GitHub

```powershell
git status                      # .env.local and .phase7-backup must NOT be listed
git add .
git commit -m "School Voting Phase 7 Completion"
git push origin main
```

Keep the repository **private**.

---

# PART F — Vercel

1. Vercel → your project → **Settings → Environment Variables**: confirm all **four** variables from the template
   exist for **Production** (use a *new* random `LOGIN_RATE_LIMIT_SECRET` for production). Mark the service-role key and
   the secret as **Sensitive**.
2. **Redeploy** (Deployments → ⋯ → Redeploy). Variables only apply to new deployments.
3. **Supabase → Authentication → URL Configuration:** Site URL = your Vercel URL; Redirect URLs include
   `https://YOUR-APP.vercel.app/**`.
4. Confirm **HTTPS**: the address bar shows a padlock. The student cookies are named `__Host-sv_challenge` and
   `__Host-sv_session`; they are only issued with `Secure`, so they work on `https://` (and on `http://localhost` in dev).
5. Re-run the Part D smoke test on the deployed URL. Check **Vercel → Logs** that no OTP codes appear (they never should).
6. Vercel **Deployment Protection**: keep it on while this is a development preview.

---

## How it works (short)

1. Student picks an ongoing election and enters a Student ID. The server checks, in **one** database query:
   ongoing election, active enrollment, eligible, not already voted, identity provisioned.
   Whatever the result, the student sees the **same neutral message** and a same-shaped cookie (anti-enumeration).
2. If everything matches, Supabase Auth emails a 6-digit code (`shouldCreateUser: false` — it can never create an account).
3. The server counts every attempt atomically (max 5 per code), checks the 5-minute window, verifies the code with
   Supabase Auth, binds it to the right student + election, and marks the challenge one-time-use.
4. On success the server issues its own **HTTP-only, SameSite=Strict, Secure** cookie. Only a hash of it is stored.
   No Supabase session is ever given to a student.
5. The identity page shows the student's details only with that cookie, re-checks eligibility, and "Yes" rotates the
   cookie (old one dies); "No" revokes the session at once.

## Known limitations

* **Supabase's own verify endpoint** can be called directly with the public anon key. The 5-attempt cap applies to
  attempts made through this app; direct calls are limited only by Supabase's built-in per-IP limits. Keep OTP length 6,
  expiry 300 s, and do not loosen Supabase's verification rate limits more than you need.
* **Shared server IP:** Supabase counts Auth rate limits per IP, and all requests come from your server. Raise the
  limits (B2). For large elections, move to Supabase's new *secret API keys* with end-user IP forwarding
  (see Supabase "Auth rate limits" docs); that is a later hardening step.
* **Delivery failures are invisible to students** (by design, to avoid revealing which IDs exist). Watch
  `security_events`; students can use Resend or contact the organizer.
* **Timing:** every response is padded to at least ~0.9 s to blur real-vs-unknown differences. This is best-effort.
* **School networks share one public IP.** The per-IP safety cap is 600 requests/hour (verify-id) — raise the constants
  in the route files if a whole lab votes at once. Per-student limits are the real protection.
* After identity confirmation there is **no ballot** (Phase 9) and no `voting_authorizations` row is created.
* The design file `13-email-otp.png` was **not in your project** (`design-references/` has images 01–10 only), so the new
  pages reuse your site's colours/style rather than matching a mockup. Send images 11–14 for an exact match.
* Mobile layout was built responsively (fluid widths, 16 px inputs, stacked buttons) but **not tested on real phones**.
* Housekeeping: run `select public.purge_student_verification_data();` now and then (or schedule it) to clear old rows.
* Dependencies `xlsx` and `zod` still appear in `npm audit` (unchanged from earlier review); not touched here.

## Security reminder about the ZIP you uploaded

Your upload contained a real `.env.local`. It is not in Git (good), but its keys have now left your machine.
If you want to be safe, rotate the Supabase **service-role key** (Project Settings → API) and update `.env.local`
and Vercel. Exclude `.env.local` whenever you zip a project.
