# School Voting Phase 7 ONLY safe patch

## Status: PARTIAL / FAIL-CLOSED
This package contains **only new Phase 7 files**. It is not a cumulative project. It does **not** yet implement live Supabase Auth OTP delivery, Brevo integration, six-digit code validation, expiration, resend, identity display or voting authorization. All student verification APIs return an unavailable response. No student data is exposed. Do not use this for real elections.

## Safe installation into existing Phases 1-6
1. Back up or commit your existing project before merging.
2. Extract this ZIP into a **separate** folder.
3. From PowerShell in the extracted folder run:
```powershell
.\INSTALL_PHASE7_SAFE.ps1 -ProjectPath "C:\path\to\your\school-voting"
```
4. The installer refuses to overwrite **any** existing file. It does not modify `package.json`, `.env.local`, `.git`, Phase 1-6 pages, admin dashboard, or earlier migrations.
5. If earlier migrations succeeded, apply **only** `supabase/migrations/202612100006_phase7_otp_rate_limits.sql` in a disposable Supabase development project, once. This defines an OTP request limiter but does not activate OTP.
6. Run `npm run typecheck`, `npm run lint`, `npm run build`, `npm run dev` from your existing project.
7. Check `/student/verify`, `/student/otp`, `/student/identity`. Confirm all API verification requests fail closed. Check the homepage, admin login/dashboard and student management still work.
8. Commit reviewed changes and push to your existing private GitHub repository; Vercel redeploys the same project. Keep preview access restricted.

## Required before Phase 7 can be approved
- Securely provision Supabase Auth identities for registered students, without public self-signup.
- Configure verified Brevo SMTP in Supabase Auth and test delivery/quotas.
- Implement and test six-digit one-time OTP, 5-minute expiry, 60-second resend cooldown, max 5 verification attempts and 3 requests/student/hour.
- Add IP/device abuse controls, generic errors, one-time challenge consumption and replay protection.
- Bind verified identity to the selected election, confirm the student record only after OTP, terminate authorization on rejection.
- Independently review privacy/anonymity and perform concurrency/security testing.

## Important
The previous Phase 7 integration package also had disabled verification endpoints. This safe patch deliberately avoids pretending the OTP workflow is functional. No real student data should be used.
