# Local stack for the live and browser tests (sandbox-style, not production)

The live (`tests/e2e/voting-live.test.ts`) and browser (`tests/e2e/voting-browser.test.ts`) tests need:
1. A disposable PostgreSQL 16 database with all migrations applied in order, plus `stub-auth.sql`
   (a minimal `auth` schema whose `auth.uid()` reads JWT claims).
2. PostgREST 12.2.3 using `pgrst.conf.example` (fill in your values). Its REST root is served through
   `proxy.mjs` at `/rest/v1`, as Supabase does. Run the proxy with `node proxy.mjs`.
3. The `service_role` database role with `BYPASSRLS`, matching Supabase's service role.
4. The Next.js production build running with a local environment file (never committed).

These tests create and remove fictional students only. Never point them at a production database.
They read local secret files (JWT, HMAC) from paths the test files name. Create those files yourself;
none are included in this package.
