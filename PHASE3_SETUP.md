# Phase 3 ONLY patch for an existing combined Phase 1-2 project

## What to copy
Copy the `src/` and `supabase/` folders from this ZIP into the **root** of your existing School Voting project, choosing **merge** folders. This package does not include the Phase 1-2 homepage, package.json, tsconfig, or previous SQL migrations. Keep your existing `.git`, `.env.local`, and previous code. The new dashboard placeholders may overwrite any files with the same paths, so back up first.

## Required manual edits
1. In your existing `src/app/layout.tsx`, add `import "./auth-styles.css";` next to the existing globals.css import. Do not replace the layout file.
2. In your existing `package.json`, ensure dependencies include `@supabase/ssr`, `@supabase/supabase-js`, `zod`, and `server-only` (install with `npm install @supabase/ssr @supabase/supabase-js zod server-only`). Do not replace package.json.
3. Add to `.env.local` (server-only, do not commit): `SUPABASE_SERVICE_ROLE_KEY=` and `LOGIN_RATE_LIMIT_SECRET=` (32+ random characters). Keep Phase 1-2 `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. In Supabase SQL Editor, run `supabase/migrations/202612090004_phase3_auth.sql` **once**, only after Phase 2 migrations. If this migration already ran, do not rerun.
5. In Supabase Authentication > Users, create a **fictional test admin** through authorized provisioning. Copy its auth UUID and the test school UUID. Run:
```sql
insert into public.admin_users(id,school_id,username,full_name,active)
values ('AUTH_USER_UUID','SCHOOL_UUID','testadmin','Test Administrator',true);
```
For organizer use a different Supabase Auth user and `public.organizer_users` with username `testorganizer`. Never create public signup.
6. In Supabase Authentication URL configuration, allow `http://localhost:3000/auth/callback` for development and configure authorized SMTP for password reset testing.
7. Run `npm run typecheck`, `npm run lint`, `npm run build`, `npm run dev`.
8. Test `/admin/login`, `/organizer/login`, role-denied access, logout, wrong password, 5-attempt lockout, and password recovery.
9. Commit only reviewed files: `git add .`, `git commit -m "School Voting Phase 3 authentication"`, `git push origin main`. Add server-only secrets in Vercel environment settings and deploy as **development preview only**.

## Known limitations
Not tested against a live Supabase project. Password reset, login controls, cookies, and RLS need integration testing. Rate limiting uses the Vercel forwarded IP header and requires trusted-proxy configuration plus edge protection. Failed-login audit coverage is incomplete. MFA is intentionally deferred until Phase 13. No real voting, student OTP or anonymous ballot functionality is provided.

## Safe installation instead of manual drag-and-drop
Run from PowerShell in the **extracted patch folder**:
```powershell
.\INSTALL_SAFE_PHASE3.ps1 -ProjectPath "C:\path\to\your\school-voting"
```
The script checks for existing file paths **before** copying. If any would be overwritten, it stops without copying. It does not modify `package.json`, `.env.local`, `layout.tsx`, `.git`, or any existing source files. It backs up selected configuration files before adding the new files. If PowerShell execution policy blocks scripts, review the script and use a PowerShell session with an appropriate policy, or copy only the listed new files manually.

## Review findings
- The patch does not contain the Phase 1/2 homepage, existing globals.css, or existing database migrations.
- `src/app/admin/dashboard/page.tsx` and `src/app/organizer/dashboard/page.tsx` are **new placeholders** for Phase 1/2; if you have already added dashboards, do not overwrite them.
- `src/proxy.ts` may conflict with a custom `src/proxy.ts` or `src/middleware.ts`; merge session handling deliberately rather than keeping two competing auth layers.
- Password reset and login security have not been integration-tested. Never deploy this as a real election system.
