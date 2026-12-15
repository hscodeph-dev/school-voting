import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, guard, ok, rpcError } from '@/lib/election-admin';
import { serviceDb } from '@/lib/student-verification';

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  organizer_id: z.string().uuid(),
  active: z.boolean(),
  can_manage_candidates: z.boolean(),
  can_manage_students: z.boolean(),
}).strict();

/** Super Admin only: list school organizers with their assignment to this election. */
export async function GET(req: Request, { params }: Ctx) {
  const a = await guard(req, { adminOnly: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  const db = serviceDb();
  const [{ data: election }, { data: orgs }, { data: asg }, { data: perm }] = await Promise.all([
    db.from('elections').select('id,school_id').eq('id', id).maybeSingle(),
    db.from('organizer_users').select('id,full_name,username,active').eq('school_id', a.schoolId).order('full_name'),
    db.from('organizer_assignments').select('organizer_id,active,can_manage_candidates,can_manage_students').eq('election_id', id),
    db.from('role_permissions').select('enabled').eq('school_id', a.schoolId).eq('role_name', 'organizer').eq('permission_key', 'elections.edit').maybeSingle(),
  ]);
  if (!election || election.school_id !== a.schoolId) return fail('Not found.', 404);
  const byOrg = new Map((asg ?? []).map((x) => [x.organizer_id, x]));
  return ok({
    editPermission: perm?.enabled === true,
    organizers: (orgs ?? []).map((o) => {
      const x = byOrg.get(o.id);
      return { id: o.id, full_name: o.full_name, username: o.username, account_active: o.active,
        assigned: !!x?.active, can_manage_candidates: !!x?.can_manage_candidates, can_manage_students: !!x?.can_manage_students };
    }),
  });
}

/** Super Admin only: assign / change / remove an organizer for this election. */
export async function POST(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  let raw: unknown;
  try { raw = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = body.safeParse(raw);
  if (!parsed.success) return fail('Please check the organizer settings.');
  const v = parsed.data;
  const r = await a.db.rpc('set_organizer_assignment', {
    p_actor: a.userId, p_election: id, p_organizer: v.organizer_id,
    p_candidates: v.can_manage_candidates, p_students: v.can_manage_students, p_active: v.active,
  });
  return r.error ? rpcError(r.error) : ok();
}
