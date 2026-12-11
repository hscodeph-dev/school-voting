# Phase 7 — Security implementation

## Threats and what stops them

| Threat | Mitigation | Where |
|---|---|---|
| **Student ID enumeration** | One DB query (`otp_candidate`) applies every rule; the API returns the **same neutral 200 message and same-shaped cookie** for real, unknown, inactive, ineligible, already-voted, unprovisioned and wrong-election cases. Throttling is keyed on the *submitted* ID, so it behaves identically for IDs that don't exist. Responses are padded to ≥ ~0.9 s. | `verify-id`, `resend-otp`, SQL `otp_candidate` |
| **Student name / email leakage** | Names and details appear only on `/student/identity` after OTP, behind the session cookie. No public API returns a name or email. Challenge cookie contains only hashes, a nonce, the election id and an expiry. | `identity/page.tsx`, `packChallenge` |
| **OTP brute force** | Server counts every attempt in an atomic, row-locked function; max **5 per code**; 5-minute expiry; one-time use. Plus a per-identifier volume cap (20/h), a per-IP cap, and Supabase's own limits. | SQL `register_otp_attempt`, `verify-otp` |
| **OTP replay / concurrent requests** | `consume_otp_challenge` flips `consumed_at` exactly once; a new code closes all earlier challenges; Supabase codes are single-use and replaced by newer ones. Tested with 25 parallel requests → exactly 1 winner. | SQL, `verify-otp` |
| **Resend abuse / email bombing** | Server-side 60 s cooldown and **3 emails/hour/student**, enforced twice (generic limiter + `reserve_student_otp`). Same behaviour for unknown IDs. | `verify-id`, `resend-otp` |
| **Unauthorized account creation** | Email OTP is requested with `shouldCreateUser:false`; "Allow new users to sign up" is turned **off** in Supabase; identities are created only by an authenticated admin via `/api/admin/students/provision` (admin check + origin check). Students never get a password. | `student-verification.ts`, `provision/route.ts` |
| **Privilege escalation (student → staff)** | Triggers forbid one Auth user from being both a student identity and an admin/organizer (both directions); provisioning refuses staff emails; the student flow uses a **stateless** Supabase client and **never sets a Supabase session cookie**, so a student can never hold an `authenticated` session. | migration §1, `checkOtp` |
| **Session hijack / replay** | Random 256-bit token in an `HttpOnly`, `SameSite=Strict`, `Secure` (production) `__Host-` cookie; only an HMAC of it is stored; 15-minute expiry; election-bound; **rotated on confirmation**; revoked on "not me" and when a new session is issued. | `student-verification.ts`, SQL |
| **CSRF** | Origin must equal the site origin (403 otherwise) on every state-changing endpoint, plus `SameSite=Strict` cookies and JSON-only bodies. | all routes |
| **XSS** | React escaping everywhere; no `dangerouslySetInnerHTML`; no tokens in URLs or localStorage (only a harmless "code sent at" timestamp in sessionStorage for the countdown). Site-wide security headers from `next.config.ts`. | pages |
| **SQL injection** | Parameterised RPC/PostgREST calls only; zod validation (`^\d{6}$` for codes, uuid election ids, bounded strings). | routes |
| **Bots** | Per-IP + per-identifier limits, generic errors. (CAPTCHA via Supabase *Attack Protection* is a recommended extra.) | |
| **Secrets** | Service-role key only on the server; SMTP key only inside Supabase; OTP codes and emails are never logged, stored or returned (verified by scanning the server log). Audit rows contain ids only. | |
| **Delivery failure bypass** | A send failure never grants access; it is logged to `security_events` and the student sees the neutral message. | `verify-id` |

## Data model additions (RLS enabled, **no client policies**, anon/authenticated revoked)

* `student_identities(student_id → auth_user_id)` — unique per student and per Auth user.
* `student_verification_sessions` — token **hash**, student, election, expiry, confirmed/revoked timestamps.
* `student_rate_limits` — generic counters keyed by HMACs (no raw IPs or IDs).
* Existing `verification_challenges` reused: `challenge_digest` = HMAC of a random nonce (no code is ever stored).

All new functions are `SECURITY DEFINER` with `search_path = ''` and are executable by `service_role` only.

## Residual risks (be aware)

1. Supabase's verify endpoint is publicly reachable; the 5-attempt cap cannot bind direct calls (see README → Known limitations).
2. Supabase Auth rate limits are per IP and all server traffic shares one IP unless you adopt secret API keys with IP forwarding.
3. Timing padding is best-effort, not a guarantee.
4. Admin MFA is still scheduled for Phase 13; the admin login is the key to provisioning.
5. Shared school NAT addresses can trip per-IP caps (tunable constants).
6. Password-recovery and `update-password` (Phase 3) still lack a rate limit — unchanged here.
