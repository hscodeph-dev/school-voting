# Phase 8: security implementation

| Risk | Control |
|---|---|
| Unauthorised election change | Every write goes through a database function that checks the caller's permission first (`_require`, `can_manage_election`). The web layer cannot bypass it. |
| Direct status edits | A database trigger blocks any status change that does not come through `change_election_status`. Transitions are checked against an allow-list. |
| Organizer privilege escalation | Organizers can never run lifecycle or eligibility functions. `elections.edit` is off unless a school enables it, and only for assigned elections. Organizers cannot grant themselves anything. |
| Cross-school / cross-election access | Each function checks the school and election. Tested with admins of another school and organizers of unrelated elections. |
| Partial candidate registration | `register_candidate` runs in one transaction. A duplicate number or a bad position rolls back everything. Tested with 20 parallel duplicate attempts. |
| Race conditions | Election rows are locked (`for update`) during registration, status change and eligibility changes. Tested in parallel. |
| Malicious uploads | Real type detected from file bytes (JPEG, PNG and WebP signatures only). Filenames and browser types are ignored. Size capped server-side. Storage paths are server-generated and checked against the election and candidate. Rejected files never reach storage. Seven malicious file types tested. |
| Private storage | Buckets are private. Browsers get short-lived signed links from the server. No storage keys reach the browser. |
| Public data leakage | Public reads go through published-only, approved-only column grants. Eligibility rules, voting rules, rejection reasons and candidate section are not granted to the browser. Tested. |
| Eligibility abuse | Rules are validated, consumed eligibility is never removed, duplicate rows are prevented by a unique key, and cross-school students are excluded in SQL. |
| CSRF | State-changing routes require an Origin that matches the site. |
| Rate limiting | Per-user write limit (120 per minute) and upload limit (20 per minute), enforced in the database. |
| Injection / XSS | Parameterised calls only. Zod validation on every input. Search text reduced to safe characters. React escapes output. |
| Error leakage | Database errors are mapped to fixed messages. Unknown errors return a generic message, never SQL text. |
| Audit | Create, edit, status, position, candidate, photo and eligibility changes are logged with actor, target and from/to values. |
| Ballot integrity (for Phase 9) | Positions and candidate assignments are locked once an election is running. `election_voting_window_open()` is provided for Phase 9 to check before accepting any ballot. |

**Residual risks:** Supabase Auth limits are per IP (shared by a school). The mock Storage did not test
real Storage policies. Admin MFA is still scheduled for Phase 13.

**Added in v2:** organizer assignment and the edit switch are written only by `set_organizer_assignment` and
`set_organizer_edit_permission`, which check the caller is a Super Admin of the same school. Both are audited.
Public candidate photos use short-lived signed links only.
