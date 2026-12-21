import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, guard, ok } from '@/lib/election-admin';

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
