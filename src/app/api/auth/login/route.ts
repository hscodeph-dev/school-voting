import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { adminDb, sessionDb } from '@/lib/auth-server';
import { checkOrigin, fingerprint, errorJson } from '@/lib/auth-security';

const input = z.object({
  portal: z.enum(['admin', 'organizer']),
  username: z.string().min(3).max(40).regex(/^[A-Za-z0-9_.-]+$/),
  password: z.string().min(1).max(1024),
});

export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return errorJson('Request rejected', 403);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorJson('Invalid request', 400);
  }
  const parsed = input.safeParse(body);
  if (!parsed.success) {
    console.error('[login] input validation failed');
    return errorJson('Invalid username or password', 401);
  }
  const { portal, username, password } = parsed.data;
  try {
    const admin = adminDb();
    const fp = fingerprint(req, portal, username);
    const { data: allowed, error: rateError } = await admin.rpc(
      'check_admin_login_limit',
      { p_fingerprint: fp, p_success: false }
    );
    if (rateError) {
      console.error('[login] rate limit error:', rateError.message);
      return errorJson('Login unavailable', 503);
    }
    if (!allowed) return errorJson('Too many attempts. Try again later.', 429);

    const table = portal === 'admin' ? 'admin_users' : 'organizer_users';
    const { data: matches, error: lookupError } = await admin
      .from(table)
      .select('id,active')
      .eq('username', username)
      .limit(2);
    if (lookupError) console.error('[login] lookup error:', lookupError.message);
    if (matches?.length !== 1 || !matches[0].active) {
      console.error('[login] username not found or inactive:', matches?.length);
      return errorJson('Invalid username or password', 401);
    }

    const { data: authUser, error: userError } =
      await admin.auth.admin.getUserById(matches[0].id);
    if (userError) console.error('[login] getUserById error:', userError.message);
    if (!authUser.user?.email) {
      console.error('[login] auth user has no email');
      return errorJson('Invalid username or password', 401);
    }

    const db = await sessionDb();
    const { data: login, error: loginError } = await db.auth.signInWithPassword({
      email: authUser.user.email,
      password,
    });
    if (loginError || !login.user) {
      console.error('[login] sign-in failed:', loginError?.message);
      return errorJson('Invalid username or password', 401);
    }

    const { data: role, error: roleError } = await db
      .from(table)
      .select('id')
      .eq('id', login.user.id)
      .eq('active', true)
      .maybeSingle();
    if (roleError) console.error('[login] role check error:', roleError.message);
    if (!role) {
      await db.auth.signOut();
      return errorJson('Invalid username or password', 401);
    }

    await admin.rpc('check_admin_login_limit', { p_fingerprint: fp, p_success: true });
    await admin
      .from('admin_auth_events')
      .insert({ user_id: login.user.id, event_type: 'login_success', portal });
    return NextResponse.json(
      {
        ok: true,
        redirect: portal === 'admin' ? '/admin/dashboard' : '/organizer/dashboard',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (e) {
    console.error('[login] unexpected error:', e);
    return errorJson('Login unavailable', 503);
  }
}