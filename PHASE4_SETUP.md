# Phase 4 only patch for existing School Voting Phases 1-3

This is **not** a cumulative project. It contains the complete Super Admin dashboard UI and a replacement for the Phase 3 placeholder route. It intentionally does not include Phase 1 homepage, Phase 2 SQL migrations, Phase 3 login, `.env.local`, `package.json`, or `.git`.

## Safe installation
1. Back up your current project or commit it to Git first.
2. Extract this ZIP into a separate folder, **not** over your project.
3. From the extracted folder run PowerShell:
```powershell
.\INSTALL_PHASE4_SAFE.ps1 -ProjectPath "C:\path\to\your\school-voting"
```
4. The script refuses to overwrite existing dashboard component files and backs up the Phase 3 dashboard route before replacing it.
5. In your original project folder, run:
```powershell
npm install lucide-react recharts
npm run typecheck
npm run lint
npm run build
npm run dev
```
6. Sign in at `/admin/login`, open `/admin/dashboard`. The route continues to use the existing Phase 3 `activeRole('admin')` server authorization check from `src/lib/auth-server.ts`.
7. Check mobile navigation, sample charts, action notices and logout. Test at 320, 390, 768, 1024 and 1440px widths. Compare screenshots to `10-super-admin-dashboard.png`.
8. Commit reviewed changes: `git add .`, `git commit -m "School Voting Phase 4 dashboard UI"`, `git push origin main`. Vercel can redeploy the existing project. No new Supabase SQL migration is needed.

## What changes
- Adds `src/components/dashboard/admin-dashboard.tsx`.
- Adds `src/components/dashboard/admin-dashboard.css`.
- **Replaces** `src/app/admin/dashboard/page.tsx`, the basic Phase 3 dashboard placeholder. The installer saves a backup first.
- Does not modify your login pages, organizer dashboard, public homepage, SQL migrations, environment files or existing Git configuration.

## Limits
All figures, results and activities are explicitly sample data. Search, hero editor, tasks and quick actions show preview notices and do not write to the database. No footer or Need Help section. The implementation follows the approved navy sidebar and blue/white dashboard structure, but has not been screenshot-matched or integration-tested against your actual project. Phase 4 is not production-ready.
