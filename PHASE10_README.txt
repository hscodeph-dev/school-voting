School Voting: complete project with Phases 1-10 (Phase 10 publication OFF by default).
1. Copy your own .env.local into this folder (not included). Add PHASE10_RESULTS_ENABLED=false.
2. npm install, then npm run typecheck, npm run lint, npm run test:voting, npm run build, npm run dev
3. In Supabase (disposable project first) apply supabase/migrations in filename order. Phase 10 files: 202612160009_phase10_aggregate_foundation.sql
   (take it from your Phase 10 foundation ZIP if it is missing here) and 202612230001_phase10_publication.sql.
4. Read docs/PHASE10_*.md. Do NOT enable PHASE10_RESULTS_ENABLED on a real election before the independent privacy review.
If you already have a project, prefer the Completion-Only ZIP and its safe installer instead of overwriting folders.
