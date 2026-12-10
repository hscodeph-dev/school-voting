# Phase 6 ONLY patch: add to existing Phases 1-5

## Contents
New Super Admin Student Management page, protected student CRUD APIs, CSV/XLSX import, election-specific eligibility API, verification request listing API, school-scoped validation, and one SQL migration.

## Safe installation
1. Commit or back up your current project.
2. Extract ZIP into a **separate** directory. Open PowerShell in that extracted directory.
3. Run `./INSTALL_PHASE6_SAFE.ps1 -ProjectPath "C:\path\to\school-voting"` (PowerShell syntax: `.\INSTALL_PHASE6_SAFE.ps1`). The installer stops before copying if any destination file already exists. It does **not** modify Phase 1-5 files.
4. Open your existing project root and run `npm install csv-parse xlsx` (Zod and Supabase clients should already be installed from Phase 3).
5. In Supabase SQL Editor, apply `supabase/migrations/202612090005_phase6_student_integrity.sql` **once** after previous migrations. Check existing duplicates before applying.
6. Sign in at `/admin/login`, visit `/admin/students`. Add a link to `/admin/students` in your existing Phase 4 sidebar manually if desired; this patch deliberately does not overwrite your dashboard component.
7. Run `npm run typecheck`, `npm run lint`, `npm run build`, `npm run dev`.
8. Test add/edit, CSV/XLSX import, duplicate IDs, search/pagination, unauthorized access, and cross-school isolation with fictional data only.
9. Review changes and push to existing GitHub repo; Vercel can redeploy. No new project required.

## Security and limitations
- Admin-only APIs; organizer-scoped student editing is scheduled for Phase 11.
- The service-role key must remain server-only; the APIs use an active Super Admin session before accessing it.
- The import parser requires a security review before accepting untrusted files; pin and audit dependencies.
- Audit writes and student updates are not in one atomic transaction. Eligibility changes also need transactional protection against election-state races before production.
- No actual student verification, OTP, or voting is enabled.
- No build, browser or Supabase integration tests have been performed against your actual project. Do not upload production student records.
