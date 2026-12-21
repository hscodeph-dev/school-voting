import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, guard, ok } from '@/lib/election-admin';
import { passwordProblems } from '@/lib/password-policy';

const create = z.object({
  full_name: z.string().trim().min(2).max(120),
  username: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_.-]+$/),
  email: z.string().trim().toLowerCase().email().max(254),
  position: z.string().trim().max(80).optional().default(''),
  password: z.string().min(12).max(128),
}).strict();

/** Super Admin only: list this school's organizer accounts with their active assignment count. */
export async function GET(req: Request) {
  const a = await guard(req, { adminOnly: true });
  if (a instanceof NextResponse) return a;
  type OrgRow = { id: string; full_name: string; username: string; position: string | null; active: boolean; created_at: string; must_change_password?: boolean };
  const base = 'id,full_name,username,position,active,created_at';
  let orgs: OrgRow[] | null = null;
  const first = await a.db.from('organizer_users').select(`${base},must_change_password`)
    .eq('school_id', a.schoolId).order('full_name').limit(500);
  if (!first.error) orgs = first.data as OrgRow[];
  else if (first.error.code === '42703') {
    // Migration 202612220001 not applied yet: show the list without the flag instead of failing.
    const legacy = await a.db.from('organizer_users').select(base).eq('school_id', a.schoolId).order('full_name').limit(500);
    if (!legacy.error) orgs = legacy.data as OrgRow[];
  }
  if (!orgs) return fail('Unable to load organizers.', 503);
  const ids = (orgs ?? []).map((o) => o.id);
  const { data: asg } = ids.length
    ? await a.db.from('organizer_assignments').select('organizer_id').in('organizer_id', ids).eq('active', true)
    : { data: [] as { organizer_id: string }[] };
  const counts = new Map<string, number>();
  (asg ?? []).forEach((x) => counts.set(x.organizer_id, (counts.get(x.organizer_id) ?? 0) + 1));
  const withEmail = await Promise.all((orgs ?? []).map(async (o) => {
    const u = await a.db.auth.admin.getUserById(o.id).catch(() => null);
    return { ...o, must_change_password: o.must_change_password === true, email: u?.data?.user?.email ?? '', assignments: counts.get(o.id) ?? 0 };
  }));
  return ok({ organizers: withEmail });
}

/** Super Admin only: create an organizer sign-in (Auth user + organizer profile). Never links an existing account. */
export async function POST(req: Request) {
  const a = await guard(req, { write: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  let raw: unknown;
  try { raw = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = create.safeParse(raw);
  if (!parsed.success) return fail('Please check the name, username (letters, numbers, . _ -), email and a password of at least 12 characters.');
  const v = parsed.data;
  const weak = passwordProblems({ password: v.password, username: v.username, email: v.email });
  if (weak.length > 0) return fail(weak[0]);

  // Usernames are unique across the system (database index); check first for a friendly message.
  const [{ data: nameTaken }, { data: adminTaken }] = await Promise.all([
    a.db.from('organizer_users').select('id').eq('username', v.username).maybeSingle(),
    a.db.from('admin_users').select('id').eq('username', v.username).maybeSingle(),
  ]);
  if (nameTaken || adminTaken) return fail('That username is already taken.', 409);

  // An email that already has any Auth account (staff or student) is refused, never linked.
  const found = await a.db.rpc('auth_user_id_by_email', { p_email: v.email });
  if (found.error) return fail('Unable to create the organizer right now.', 503);
  if (typeof found.data === 'string') return fail('That email address is already in use by another account.', 409);

  const created = await a.db.auth.admin.createUser({
    email: v.email, password: v.password, email_confirm: true,
    app_metadata: { school_voting_role: 'organizer' },
  });
  if (created.error || !created.data.user) return fail('Unable to create the organizer account.', 409);
  const uid = created.data.user.id;

  const ins = await a.db.from('organizer_users').insert({
    id: uid, school_id: a.schoolId, username: v.username, full_name: v.full_name,
    position: v.position || null, active: true,
    must_change_password: true, // the organizer must replace this temporary password on first sign-in
  });
  if (ins.error) {
    // Roll back the Auth user so no orphan sign-in is left behind.
    await a.db.auth.admin.deleteUser(uid).catch(() => undefined);
    if (ins.error.code === '42703') {
      return fail('The database needs one more update before organizers can be created. Run migration 202612220001, then try again.', 503);
    }
    return fail('Unable to create the organizer. The username may already be taken.', 409);
  }
  await a.db.from('audit_logs').insert({
    school_id: a.schoolId, actor_id: a.userId, action: 'organizer.created', target_type: 'organizer', target_id: uid,
    metadata: { username: v.username },
  });
  return ok({ id: uid }, 201);
}
