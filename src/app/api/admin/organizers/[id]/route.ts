import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, guard, ok } from '@/lib/election-admin';

// Removes the organizer, their assignments and their sign-in account.
type Ctx = { params: Promise<{ id: string }> };
const patch = z.object({
  active: z.boolean().optional(),
  full_name: z.string().trim().min(2).max(120).optional(),
  position: z.string().trim().max(80).optional(),
}).strict();

/** Super Admin only: activate / deactivate an organizer, or edit their name and position. */
export async function PATCH(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  let raw: unknown;
  try { raw = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = patch.safeParse(raw);
  if (!parsed.success || Object.keys(parsed.data).length === 0) return fail('Please check the organizer details.');
  const v = parsed.data;

  const { data: org } = await a.db.from('organizer_users').select('id,school_id').eq('id', id).maybeSingle();
  if (!org || org.school_id !== a.schoolId) return fail('Not found.', 404);

  const update: Record<string, unknown> = {};
  if (v.active !== undefined) update.active = v.active;
  if (v.full_name !== undefined) update.full_name = v.full_name;
  if (v.position !== undefined) update.position = v.position || null;
  const r = await a.db.from('organizer_users').update(update).eq('id', id).eq('school_id', a.schoolId);
  if (r.error) return fail('Unable to update the organizer.', 409);

  await a.db.from('audit_logs').insert({
    school_id: a.schoolId, actor_id: a.userId,
    action: v.active === undefined ? 'organizer.updated' : (v.active ? 'organizer.activated' : 'organizer.deactivated'),
    target_type: 'organizer', target_id: id,
  });
  return ok();
}

/** Super Admin only: permanently delete an organizer account. */
export async function DELETE(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  const { data: org } = await a.db.from('organizer_users').select('id,username').eq('id', id).eq('school_id', a.schoolId).maybeSingle();
  if (!org) return fail('Not found.', 404);

  const running = await a.db.from('organizer_assignments').select('id,elections!inner(status)')
    .eq('organizer_id', id).eq('active', true).in('elections.status', ['ongoing', 'paused']);
  if (running.error) return fail('Unable to check this organizer right now.', 503);
  if (running.data.length) return fail('This organizer is assigned to a running election. Close it first, or deactivate the account.', 409);

  for (const table of ['organizer_assignments', 'organizer_availability']) {
    const r = await a.db.from(table).delete().eq('organizer_id', id);
    // A database without the availability table is fine.
    if (r.error && !['42P01', 'PGRST205'].includes(r.error.code)) return fail('Unable to delete the organizer.', 409);
  }
  const gone = await a.db.from('organizer_users').delete().eq('id', id).eq('school_id', a.schoolId);
  if (gone.error) return fail('Unable to delete the organizer. Deactivate the account instead.', 409);
  const auth = await a.db.auth.admin.deleteUser(id);
  await a.db.from('audit_logs').insert({ school_id: a.schoolId, actor_id: a.userId, action: 'organizer.deleted', target_type: 'organizer', target_id: id, metadata: { username: org.username, sign_in_removed: !auth.error } });
  return ok();
}
