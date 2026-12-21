import { NextResponse } from 'next/server';
import { z } from 'zod';
import { can, fail, guard, ok } from '@/lib/election-admin';

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  student_id: z.string().uuid(),
  reason: z.string().trim().min(3).max(200),
}).strict();

/**
 * Clears ONE failed student so they can verify and vote again.
 * - Organizers (assigned, with the "students" permission): allowed only when accepted ballots equal confirmed
 *   completions, which proves no failed student has a recorded ballot.
 * - Super Admins: may always clear, because they can judge the risk. The audit log records when a clear was
 *   made while some ballots were still unconfirmed.
 * The database decides; this route only passes the caller's role and writes the audit entry.
 */
export async function POST(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);

  let raw: unknown;
  try { raw = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = body.safeParse(raw);
  if (!parsed.success) return fail('Choose a student and give a reason of at least 3 characters.');
  const { student_id, reason } = parsed.data;

  if (!(await can(a, id, 'students'))) return fail('You do not have permission to do this.', 403);
  const { data: election } = await a.db.from('elections').select('id').eq('id', id).eq('school_id', a.schoolId).maybeSingle();
  if (!election) return fail('Not found.', 404);

  const before = await a.db.rpc('phase9_vote_summary', { p_election: id });
  const safe = (before.data as { clear_is_safe?: boolean } | null)?.clear_is_safe === true;

  const force = a.kind === 'admin';
  const { data: result, error } = await a.db.rpc('phase9_clear_failed_ballot', {
    p_election: id, p_student: student_id, p_force: force,
  });
  if (error) return fail('Unable to clear this student right now.', 503);

  switch (result) {
    case 'cleared':
      await a.db.from('audit_logs').insert({
        school_id: a.schoolId, actor_id: a.userId, action: 'ballot.cleared',
        target_type: 'student', target_id: student_id,
        metadata: { election_id: id, reason, actor_role: a.kind, forced_over_unconfirmed: force && !safe },
      });
      return ok({ cleared: true });
    case 'needs_admin_review':
      return fail('Some ballots in this election have no confirmation, so this student may already have voted. A Super Admin must review and clear this.', 403);
    case 'not_failed':
      return fail('This student is not in a failed state. Only students who got a ballot but never finished can be cleared.', 409);
    case 'already_complete':
      return fail('This student already completed voting.', 409);
    case 'election_closed':
      return fail('Voting is no longer open for this election.', 409);
    default:
      return fail('Not found.', 404);
  }
}
