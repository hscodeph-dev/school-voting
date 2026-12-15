# Copy-ready prompt for Claude: School Voting Phase 9 Completion

Act as my senior Next.js/TypeScript developer, Supabase PostgreSQL architect, election-security engineer, privacy reviewer, QA engineer and DevOps engineer.

I have ONE existing School Voting project containing Phases 1-8. I am providing its sanitized ZIP. I need **Phase 9 only** completed. Do not rebuild or rename the project, replace my approved blue/white UI, alter unrelated functionality, or implement Phase 10. Preserve existing `src`, Supabase migrations, `.git`, `.env.local`, and previous phases. The project name is **School Voting**, tagline **Your School. Your Voice. Our Future.**

**First inspect actual code**: package.json, Next.js App Router, Supabase Auth, students, elections, election_eligibility, candidates, candidate_positions, voting_authorizations, ballots, ballot_selections, SQL migrations, RLS policies, and current Phase 7/8/9 routes. Identify existing files, missing features, conflicts, vulnerabilities, and prerequisite blockers. Present a file-by-file change plan and test plan before modifying code. Do not claim to have inspected missing files or passed unexecuted tests.

**Hard prerequisites**: Phase 7 must securely provision registered students, verify registered school email OTP, enforce 5-minute expiry, five attempts, 60-second resend and three requests/student/hour, and issue a verified election-specific session. Phase 8 must enforce election status/schedule, eligibility, approved candidates, correct position assignments, single/multiple selection limits, required/optional positions and abstention. If these are incomplete, keep ballot submission disabled, document blockers, and do not fabricate successful votes.

**Implement Phase 9**:
1. Candidate selection UI matching approved `09-vote-now.png`, with position filters, ballot sidebar and selections preserved while switching positions.
2. Ballot review matching `15-ballot-review.png`, edit actions, explicit confirmation, accessible mobile layouts.
3. Secure submission API with Zod validation and server-side authorization. No client-side vote counting.
4. A privacy-preserving, independently reviewed unlinkable one-time authorization design. Never store Student ID, Auth UID, authorization/session identifier, IP or linkable timestamps with ballot selections. Explain residual correlation risks from logs, database transactions, network traffic, and small cohorts. Database table separation alone is insufficient.
5. One atomic PostgreSQL transaction validating open election, single-use authorization, candidate-election-position assignment, required/optional/multiple-choice/abstention rules, then consuming eligibility and recording anonymous ballot exactly once. All failures roll back. Enforce unique constraints and concurrency safety.
6. Privacy-safe confirmation receipt with no ballot selections or identity-to-ballot link; show success only after commit.
7. Strict RLS and server-side authorization. Admins, organizers and public clients must not retrieve raw individual ballot selections. No raw-ballot Realtime streams.
8. Incremental SQL migrations only, no rewriting already-applied migrations. Keep service-role keys server-only.
9. No real voting enabled until independent security/privacy review passes.

**Testing**: valid/invalid/expired/replayed authorization; already-voted student; wrong election/position candidate; required/optional/abstention rules; duplicate selection; 50 concurrent submissions for one authorization (at most one success); mid-transaction rollback; election close race; role/RLS isolation; log and receipt privacy; vote reconciliation; 320/390/768/1024/1440px responsive and keyboard tests; Phases 1-8 regression; `npm run typecheck`, `npm run lint`, `npm run build`. Use fictional test students only. Report actual executed results and unresolved risks.

**Deliverables**: A **School_Voting_Phase_9_Completion_Only.zip** containing only new and modified Phase 9 files, incremental SQL migrations, manifest, security design, acceptance test evidence, troubleshooting, and step-by-step Supabase, local, GitHub and Vercel instructions. Include a conflict-aware installer that backs up modified files, refuses unapproved overwrites and never automatically runs production migrations. Do not include `.env.local`, `.git`, node_modules, production credentials or real student data.

**Development order**: inspect and report blockers; design authorization and privacy architecture; implement UI; implement atomic server-side submission; secure database and RLS; test concurrency/privacy and regressions; compare UI references; package only Phase 9 changes; provide beginner-friendly installation and deployment instructions. Stop after Phase 9 and wait for my approval before Phase 10.
