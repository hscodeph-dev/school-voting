import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, guard, ok } from '@/lib/election-admin';
import { passwordProblems } from '@/lib/password-policy';

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ password: z.string().min(12).max(128) }).strict();

/**
 * Super Admin only: issue a new TEMPORARY password for an organizer (lost password, or an older account that
 * should be moved to the forced-change flow). The organizer must replace it on their next sign-in. Sessions that are
 * already open are blocked from the portal too, because the lock is checked on every request.
 */
export async function POST(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  let raw: unknown;
  try { raw = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = body.safeParse(raw);
  if (!parsed.success) return fail('Use a temporary password of at least 12 characters.');

  const { data: org } = await a.db.from('organizer_users').select('id,school_id,username').eq('id', id).maybeSingle();
  if (!org || org.school_id !== a.schoolId) return fail('Not found.', 404);

  const weak = passwordProblems({ password: parsed.data.password, username: org.username });
  if (weak.length > 0) return fail(weak[0]);

  // Lock FIRST. If the password update then fails, the organizer is merely asked to change their old password;
  // the other order could leave a fresh temporary password working with no forced change.
  const lock = await a.db.from('organizer_users').update({ must_change_password: true }).eq('id', id).eq('school_id', a.schoolId);
  if (lock.error) {
    if (lock.error.code === '42703') return fail('The database needs one more update first. Run migration 202612220001, then try again.', 503);
    return fail('Unable to reset the password right now.', 503);
  }
  const upd = await a.db.auth.admin.updateUserById(id, { password: parsed.data.password });
  if (upd.error) return fail('Unable to reset the password right now.', 503);

  await a.db.from('audit_logs').insert({
    school_id: a.schoolId, actor_id: a.userId, action: 'organizer.password_reset', target_type: 'organizer', target_id: id,
  });
  return ok();
}
