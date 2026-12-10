# School Voting Phase 5 ONLY patch

This is **not** the cumulative project. It contains only Phase 5 public pages and reusable UI. It preserves Phase 2 SQL migrations, Phase 3 authentication and Phase 4 dashboard source. It replaces the existing Phase 1/2 homepage with a Phase 5 homepage. The installer backs up the old homepage and stops if any other file already exists at a destination path.

## Safe installation (Windows PowerShell)
1. Commit or back up your existing Phases 1-4 project.
2. Extract the patch into a separate folder.
3. Open PowerShell inside the extracted patch folder:
```powershell
.\INSTALL_PHASE5_SAFE.ps1 -ProjectPath "C:\path\to\your\school-voting"
```
4. If it reports conflicts, **stop** and review. Do not force overwrite. The only intentional replacement is `src/app/page.tsx`.
5. In your existing project folder, ensure Lucide is installed: `npm install lucide-react` (skip if already installed).
6. Run `npm run typecheck`, `npm run lint`, `npm run build`, `npm run dev`.
7. Check routes: `/`, `/elections`, `/candidates`, `/how-to-vote`, `/live-results`, `/announcements`, `/about`, `/contact-us`, `/vote-now`, `/privacy-policy`, `/terms`, `/faq`.
8. Test desktop, tablet, mobile, search/filter controls, navigation and contact form (preview only). Confirm `/admin/login` and `/admin/dashboard` still work.
9. Review `01-homepage.png` through `09-vote-now.png`. These pages use blue/white UI approximations; pixel-perfect screenshot matching and real photographs are not complete.
10. Commit changes: `git add .`, `git commit -m "School Voting Phase 5 public UI"`, `git push origin main`. Vercel redeploys the existing GitHub project. **No new Supabase SQL migration** for this UI-only phase.

## Limitations
All public data is fictional demonstration content. Voting, OTP, contact submission and live counting are disabled. No real student data should be entered. No runtime, build or screenshot verification has been performed in your project. Phase 5 UI should not be used for real elections.
