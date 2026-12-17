# School Voting: Phase 10 Only - Installation and Completion Guide

**Status: PARTIAL / NOT APPROVED.** This ZIP is a safe additive Phase 10 foundation, not complete live vote counting. Phase 9 ballot submission was previously disabled. Do not publish results until verified anonymous ballots exist.

## 1. Installation into existing Phases 1-9
1. Back up your existing project: `git status`, commit reviewed changes, `git branch backup-before-phase10`.
2. Extract ZIP into a **separate** folder, not over the project.
3. Open PowerShell in the extracted folder and run `.\INSTALL_SAFE.ps1 -ProjectPath "C:\path\to\school-voting"`.
4. The installer refuses to overwrite existing files. It does not modify `.env.local`, `.git`, `package.json`, the public `/live-results` page, or previous SQL migrations.
5. In a disposable Supabase development project, run `202612160009_phase10_aggregate_foundation.sql` **once**, after previous migrations, only if not already applied.
6. In your existing project run `npm install`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run dev`.
7. Check `/results-preview` and `/api/results`; the API must return HTTP 503 until counting is securely implemented.
8. Test all earlier public/admin pages, then commit reviewed changes and push to your existing GitHub repository. Check the Vercel development preview.

## 2. Features that must be completed
- [ ] Phase 7: Student verification, OTP and identity confirmation tested.
- [ ] Phase 8: Election state, candidate approval, positions and eligibility tested.
- [ ] Phase 9: Independently reviewed anonymous ballot submission and single-use authorization tested.
- [ ] Server-side counting transaction tied only to successfully accepted ballots.
- [ ] Per-election turnout: eligible, voted, remaining, turnout percentage.
- [ ] Per-position candidate totals, percentages and rankings, with multi-choice/abstention handling.
- [ ] Counts reconcile with accepted ballots and election rules, including rollback and concurrent submissions.
- [ ] Publication settings: disabled by default, delayed/batch updates and cohort-size suppression.
- [ ] Supabase Realtime emits approved aggregate notifications only, never individual ballot records.
- [ ] Public Live Results page uses approved `05-live-results.png` UI; position filters, progress bars, charts, countdown, last-updated time.
- [ ] Super Admin and authorized organizer dashboards show only permitted aggregates.
- [ ] Public, admin and organizer APIs enforce role and school/election scope.
- [ ] Raw ballots, identity-to-ballot correlation, OTPs and private student records never exposed in API responses, logs, Realtime or reports.
- [ ] Backup/restore, concurrency, privacy, responsive and regression tests pass.

## 3. Acceptance tests and expected outcomes
| Test | Expected result |
|---|---|
| One accepted ballot | Exactly one ballot counted |
| Duplicate or replayed submission | No additional count |
| 50 simultaneous attempts for one authorization | At most one accepted ballot |
| Election closes during submission | No unauthorized accepted ballot |
| Multi-choice position | Candidate totals reconcile with selections, not necessarily ballots |
| Abstention | Turnout increases without a candidate vote for that position |
| Failed transaction | No partial ballot or count |
| Small cohort | Candidate totals withheld according to approved privacy policy |
| Public query | No raw ballots or private student data |
| Realtime subscription | Aggregate publication notifications only |
| Unauthorized organizer | Cannot access unrelated elections |
| Desktop/mobile screenshots | Match approved UI closely; no overflow |
| Previous phases | No regression |

Record test commands, date, environment, expected/actual results and screenshots. Do not mark unexecuted tests passed.

## 4. Supabase, GitHub and Vercel
- Supabase: use SQL Editor in a disposable project; verify RLS for new tables; do not add public read/write policies for raw ballots.
- GitHub: `git status`, `git diff --check`, `git add .`, `git commit -m "School Voting Phase 10 aggregate foundation"`, `git push origin main`. Never commit `.env.local` or student exports.
- Vercel: reuse existing project, restrict preview access, set server-only secrets in environment settings, verify HTTPS and check deployment logs without exposing credentials.
- No new dependencies are needed for this scaffold. Full Realtime/chart integration may require dependencies already in your project; inspect package.json before installing.

## 5. Known limitations
No live counts, counting RPC, Realtime, real candidate ranking or public results publishing is implemented. The aggregate schema and disabled API are only a foundation. The project source was not provided for a file-by-file integration review, and build, Supabase and browser tests have not been executed. Do not use this package to conduct real elections.
