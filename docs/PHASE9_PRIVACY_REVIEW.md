# Phase 9 (Option B) Privacy and Security Review Pack

Status: **PENDING INDEPENDENT REVIEW. Voting must stay disabled (VOTING_ENABLED unset or false) until sign-off.**

## Design
1. After identity confirmation, the server calls `POST /api/vote/token`. It generates a random 256-bit token (32 bytes), stores only its SHA-256 hash via `issue_voting_token`, and returns the plaintext only in an HTTP-only, SameSite=Strict cookie (15 minutes).
2. `issue_voting_token` requires: voting window open, eligibility eligible and not consumed. It sets `election_eligibility.consumed = true` (one token per student).
3. `POST /api/vote/submit` reads the cookie, hashes it, and calls `submit_ballot`. In one transaction the function locks the token row, validates the ballot, inserts `ballots` and `ballot_selections`, and deletes the token row. A replay finds no row.
4. `ballots`, `ballot_selections` and `voting_tokens` contain no student, eligibility, or auth reference, and no timestamps on ballots.

## What the database can and cannot link
| Data | Visible to a database administrator? | Link to student? |
|---|---|---|
| Ballot rows and selections | Yes | No (no key to any student or token) |
| Token hash | Only while unused | No student column; deleted on use |
| `election_eligibility.consumed` | Yes (shows WHO voted, not how) | Yes, this is the "voted" record |
| Audit rows (`student.otp_verified`) | Yes | Yes, identity and time of verification |
| Timestamps of token issuance vs ballot submission | Only from server logs and audit rows | Possible by timing correlation |

## Known residual risks (reviewer must accept, mitigate, or reject)
- **Timing correlation.** An administrator with log or database access can compare when a student's eligibility was consumed with when ballots arrived. Mitigations to evaluate: batched or delayed ballot commits, restricting admin read access to audit rows, and removing request timestamps from logs.
- **Token loss.** A token exists only in the voter's browser cookie. If the cookie is lost before submission, the voter cannot be re-issued a token (eligibility is already consumed). Organizer recovery procedure must be defined.
- **Abandoned ballots count as voted.** Because consumption happens at issuance, a student who verifies but never submits is counted as having voted.
- **Coercion receipts.** The ballot id returned as the receipt is random and not stored with a student. A voter can still be pressured into showing their screen.
- **Server logs.** Hosting logs must be checked to confirm they do not record request bodies, cookies, or ballot ids.

## Questions for the reviewer
1. Is timing correlation acceptable for a school pilot, or is blind-signature issuance (Option A) required?
2. Is counting issued tokens as "voted" acceptable?
3. Is the token-loss recovery procedure acceptable?
4. Are hosting and database logs configured so none of the above data is recorded?

## Not covered by this pack
Live Supabase RLS on the hosted project, Brevo delivery, Vercel log retention, the UI, and a penetration test. These must be verified on the deployed environment.
