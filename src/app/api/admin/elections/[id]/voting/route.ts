import { NextResponse } from 'next/server';
import { z } from 'zod';
import { can, fail, guard, ok } from '@/lib/election-admin';

type Ctx = { params: Promise<{ id: string }> };
const MAX_ROWS = 5000;

export type VoteStatus = 'not_voted' | 'in_progress' | 'failed' | 'complete';
type Row = {
  student_uuid: string; student_code: string; full_name: string; grade: string | null; section: string | null;
  status: VoteStatus; issued_bucket: string | null; clear_count: number;
};

/**
 * Who has voted, who is still in progress, and who failed. Progress only: this never says which ballot
 * belongs to whom or what anyone chose. Super Admins and organizers assigned to this election with the
 * "students" permission can read it (enforced by the database, not just here).
 */
export async function GET(req: Request, { params }: Ctx) {
  const a = await guard(req);
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  if (!(await can(a, id, 'students'))) return fail('You do not have permission to view this.', 403);

  const { data: election } = await a.db.from('elections').select('id,status').eq('id', id).eq('school_id', a.schoolId).maybeSingle();
  if (!election) return fail('Not found.', 404);

  const [summary, list] = await Promise.all([
    a.db.rpc('phase9_vote_summary', { p_election: id }),
    a.db.rpc('phase9_vote_status', { p_election: id }),
  ]);
  if (summary.error || list.error) return fail('Unable to load voting status.', 503);

  const rows = ((list.data ?? []) as Row[]).slice(0, MAX_ROWS);
  const s = summary.data as { clear_is_safe: boolean };
  return ok({
    electionStatus: election.status,
    viewer: a.kind,
    summary: summary.data,
    // Organizers may clear only when it is provably safe; Super Admins may always clear (with a warning).
    canClear: a.kind === 'admin' || s.clear_is_safe === true,
    truncated: (list.data?.length ?? 0) > MAX_ROWS,
    students: rows.map((r) => ({
      id: r.student_uuid, studentCode: r.student_code, fullName: r.full_name,
      grade: r.grade ?? '', section: r.section ?? '',
      status: r.status, issuedAround: r.issued_bucket, timesCleared: r.clear_count,
    })),
  });
}
