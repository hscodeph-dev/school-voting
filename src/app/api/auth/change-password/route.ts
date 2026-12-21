import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { adminDb, sessionDb } from '@/lib/auth-server';
import { checkOrigin, errorJson } from '@/lib/auth-security';
import { changePassword, type ChangeDeps } from '@/lib/password-change';

export const runtime = 'nodejs';

/**
 * Lets a signed-in organizer (or Super Admin) replace their password. This is the route behind the
 * "set your new password" window an organizer sees after signing in with the temporary password.
 * The rules live in src/lib/password-change.ts so they are unit tested; this file only connects real services.
 */
export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return errorJson('Request rejected', 403);
  let body: { password?: unknown; confirm?: unknown };
  try {
    body = await req.json();
  } catch {
    return errorJson('Invalid request', 400);
  }

  try {
    const session = await sessionDb();
    const admin = adminDb();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const deps: ChangeDeps = {
      async getUser() {
        const { data: { user } } = await session.auth.getUser();
        return user?.email ? { id: user.id, email: user.email } : null;
      },
      async getProfile(userId) {
        const org = await admin.from('organizer_users').select('username,school_id,active').eq('id', userId).maybeSingle();
        if (org.data?.active) return { username: org.data.username, schoolId: org.data.school_id };
        const adm = await admin.from('admin_users').select('username,school_id,active').eq('id', userId).maybeSingle();
        if (adm.data?.active) return { username: adm.data.username, schoolId: adm.data.school_id };
        return null;
      },
      async allowAttempt(userId) {
        const { data, error } = await admin.rpc('hit_rate_limit', {
          p_key: `pwchange:${userId}`, p_max: 8, p_window_seconds: 3600, p_cooldown_seconds: 0,
        });
        return !error && data === true;
      },
      async isSameAsCurrent(email, password) {
        // A throwaway client that stores nothing: if this sign-in succeeds, the "new" password is the current one.
        const probe = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
        const { data, error } = await probe.auth.signInWithPassword({ email, password });
        if (!error && data.session) { await probe.auth.signOut({ scope: 'local' }).catch(() => undefined); return true; }
        return false;
      },
      async updatePassword(password) {
        const { error } = await session.auth.updateUser({ password });
        return !error;
      },
      async clearMustChange(userId) {
        const { error } = await admin.from('organizer_users').update({ must_change_password: false }).eq('id', userId);
        // The column may not exist on a project that has not run migration 202612220001; nothing to clear then.
        return !error || error.code === '42703';
      },
      async audit(userId, schoolId) {
        await admin.from('audit_logs').insert({
          school_id: schoolId, actor_id: userId, action: 'password.changed', target_type: 'user', target_id: userId,
        });
      },
    };

    const result = await changePassword(deps, { password: body.password, confirm: body.confirm });
    if (!result.ok) return errorJson(result.error, result.status);
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return errorJson('Service unavailable', 503);
  }
}
