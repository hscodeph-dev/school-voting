# Phase 9: Anonymous Ballot Design (Option B)

Status: **implemented and partly tested, NOT approved for real elections.**
Independent security and privacy review is required before any real election. This document
does not claim complete anonymity.

## 1. Protocol

Primitive: RSA blind signatures, RFC 9474 `RSABSSA-SHA384-PSS-Randomized`, via
`@cloudflare/blindrsa-ts` 0.4.6 (exact-pinned). One 2048-bit key pair per election.

| Step | Who | What happens | What the server learns |
|---|---|---|---|
| 0 | Admin | `npm run ballot:key -- <election> <file>` creates the election key pair. Private key goes into the server secret `BALLOT_SIGNING_KEYS`. | none |
| 1 | Student | Verifies with Phase 7 (student ID, email OTP, identity confirmed). | session only |
| 2 | Browser | Makes a random 32-byte token `t`, blinds it with the election public key. | blinded value `b`, not `t` |
| 3 | Server | Checks session, identity confirmed, eligibility. Signs `b` with the private key. | `b` and the student (session) |
| 4 | Server | Atomic claim: `phase9_claim_ballot_token` sets `ballot_token_issued` for this student and election (only if eligible, not yet issued, election open). Returns the signature only if the claim succeeds. | student issued a token (no token value) |
| 5 | Browser | Unblinds the signature into `s` on `t`. Keeps `(t, s)`. | none |
| 6 | Browser | Submits `(t, s, selections)` without any student credential. | `t`, `s`, selections, IP, time |
| 7 | Server | Verifies `s` on `t` with the election public key. Computes `SHA-256(t)`. | the spend key |
| 8 | Database | One transaction: lock election, validate the whole ballot, insert `SHA-256(t)` into `spent_ballot_tokens` (globally unique), insert anonymous `ballots` and `ballot_selections`. Any failure rolls back everything. | the spend key and the ballot |

The database never receives `t`, `s`, a student ID, an auth user ID, a session, or an IP.
Step 3 produces a signature over a blinded value, which the server cannot relate to `t`.
Step 8 stores a hash of `t`, not `t`.

## 2. Guarantees this design is meant to give

- **One eligible student, one ballot per election.** Enforced by the unique claim (student and
  election) at step 4 and by the uniqueness of `spent_ballot_tokens` at step 8. Tested: 50
  parallel claims for one student granted exactly 1.
- **No replay, no cross-election use.** Each token spends once (unique key, tested: 50 parallel
  submissions with one token accepted exactly 1). Signatures are per election key, so a token
  signed for another election fails verification.
- **Atomicity.** A refused ballot spends nothing and stores no ballot rows (tested, including 20
  parallel invalid ballots).
- **Server-side validation of every rule.** Candidate belongs to this election and this position,
  candidate approved (disqualified refused), no duplicates, min and max counts, required
  positions, abstention rules, election open (paused, scheduled, completed refused).
- **Privilege isolation.** The two functions are executable only by `service_role`. `anon`,
  `authenticated` and `PUBLIC` have no execute right. The spent-token table and the ballot
  tables have no client grants and no client read path.
- **No identity columns.** Tested: no student, user, auth, session, IP, request, timestamp or
  eligibility column exists in `ballots`, `ballot_selections` or `spent_ballot_tokens`.

## 3. Choices made where the specification left room (please review)

1. **Blank positions.** A position with `min_selections = 0` (optional) may be left blank. A
   position with `min_selections >= 1` may be left blank only if `allow_abstain = true`.
   Otherwise blank is refused.
2. **Abstention is not stored.** Blank and abstention look identical in the ballot tables, which
   avoids an extra "abstained" field that would leak extra information. Tally logic in Phase 10
   must treat "no row for a position" as abstention.
3. **Consumption happens at issuance, not at submission.** The eligibility flag is set when the
   token is issued. Consuming at submission would require linking the student to the ballot,
   which this design forbids. Consequence: a student who receives a token but never submits
   loses the vote. The student keeps the token (it stays spendable) until they submit. Losing
   the token in the browser (e.g. clearing storage) forfeits the vote.
4. **Signing before claiming.** If the server crashes after claiming but before responding, the
   student loses the vote. The window is small but real.
5. **The Phase 7 `consumed` flag is untouched.** It keeps its Phase 7 meaning.

## 4. Residual privacy risks (NOT eliminated)

These are the reasons the design must not be called anonymous without independent review.

1. **Timing correlation.** Issuance writes a row linked to the student with a timestamp. Spent
   tokens and ballots are written later. An administrator with database access who sees the
   order of `spent_ballot_tokens` rows (for example through the system column `xmin`) and the
   issuance times may narrow down which student produced which ballot, especially when few
   students vote in a short window. Mitigation options (not yet implemented): batch issuance,
   randomized delays, publishing the spend set only in periodic batches, and removing system
   ordering information from any admin path.
2. **Small groups.** If an election has very few eligible voters or only one candidate per
   position, the result itself can reveal votes. Phase 10 aggregate publication must suppress
   small cells.
3. **Platform logs.** Vercel and Supabase record request paths, times and IP addresses for
   every request. A log reader with access to both the issuance and submission requests can
   correlate timing. Vercel log retention must be set and reviewed. The routes deliberately do
   not write request bodies, tokens, signatures or selections to application logs.
4. **Audit logs.** Issuance records the existing identity-confirmed event with the student ID.
   This reveals who received a token (participation), not what they chose. No audit row is
   written at submission, because a timestamped submission event would add a correlation point.
5. **Trust in the server operator.** The operator holds the signing key and could sign tokens
   that were never claimed by an eligible student (ballot stuffing). The database cannot detect
   this, because such signatures never appear in the claim table. Mitigations: restrict who can
   read `BALLOT_SIGNING_KEYS`, rotate keys between elections, and publish reconciliation counts
   (accepted ballots must not exceed claimed tokens, which the database can verify). Independent
   review must address this.
6. **Browser storage.** The token and signature must be kept in the browser until submission. If
   stored in `sessionStorage`, any script injected into the page could read them. Keep the token
   in memory where possible and never log it.
7. **Voter coercion and receipts.** The design gives no receipt that proves how someone voted. A
   student could still show their own token and signature to someone else, which would let that
   person check that the token was spent. Coercion resistance is not claimed.
8. **Metadata of the submit request.** Selections travel in the request body. Any proxy, WAF or
   APM that records bodies would expose them. Confirm that none is enabled for `/api/vote/*`.

## 5. Operational controls required before any real election

- Keep `PHASE9_VOTING_ENABLED` off until the integration tests in section 6 pass against the real
  Supabase project and real Supabase Auth.
- Store `BALLOT_SIGNING_KEYS` only as a server secret. Never prefix it with `NEXT_PUBLIC_`. Never
  commit it. Delete the key file written by `npm run ballot:key` after copying it.
- Confirm the deployment runtime is Node 24 or later. The blind-signature library declares that
  requirement.
- Run the whole schema against a disposable project first. Never run the test SQL files on a
  production database.
- Independent security and privacy review, covering sections 3 and 4, with written sign-off.

## 6. Tests run so far (see docs/PHASE9_TEST_RESULTS.md)

Results are recorded there, with what was and was not executed.
