import { NextResponse } from 'next/server';
import { z } from 'zod';
import { can, fail, guard, ok, type Actor } from '@/lib/election-admin';
import { turnout } from '@/lib/results/results-math';

type Ctx = { params: Promise<{ id: string }> };

const settings = z.object({
  publishCandidateTotals: z.boolean(),
  minimumCohortSize: z.number().int().min(20).max(100000),
  publishAfter: z.string().datetime({ offset: true }).nullable(),
  /** Super Admin override for a final count that differs from the last batch by only a few ballots. */
  forceFinal: z.boolean().optional(),
}).strict();

async function inSchool(a: Actor, id: string) {
  if (!z.string().uuid().safeParse(id).success) return false;
  const { data } = await a.db.from('elections').select('id').eq('id', id).eq('school_id', a.schoolId).maybeSingle();
  return !!data;
}

/** Turnout and published aggregates for Super Admins and assigned organizers. Never raw ballots. */
export async function GET(req: Request, { params }: Ctx) {
  const a = await guard(req);
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!(await inSchool(a, id))) return fail('Not found.', 404);
  if (!(await can(a, id, 'stats'))) return fail('You do not have permission to view this.', 403);
  const reason = process.env.PHASE10_RESULTS_ENABLED === 'true'
    ? await a.db.rpc('phase10_publish', { p_election: id }) : null;
  const cfg = a.kind === 'admin'
    ? await a.db.from('result_publication_settings').select('publish_candidate_totals,minimum_cohort_size,publish_after').eq('election_id', id).maybeSingle()
    : null;
  const [t, r] = await Promise.all([
    a.db.rpc('phase10_turnout', { p_election: id }),
    a.db.rpc('phase10_read', { p_election: id }),
  ]);
  if (t.error || r.error) return fail('Unable to load results.', 503);
  const n = t.data as { eligible: number; voted: number };
  return ok({
    turnout: turnout(n.eligible, n.voted), results: r.data, updatedAt: new Date().toISOString(),
    enabled: process.env.PHASE10_RESULTS_ENABLED === 'true',
    reason: reason && !reason.error ? reason.data : null,
    settings: cfg?.data
      ? { publishCandidateTotals: cfg.data.publish_candidate_totals, minimumCohortSize: cfg.data.minimum_cohort_size, publishAfter: cfg.data.publish_after }
      : null,
    viewer: a.kind,
  });
}

export async function PUT(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!(await inSchool(a, id))) return fail('Not found.', 404);
  const parsed = settings.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail('Invalid settings.');
  const s = parsed.data;
  const saved = await a.db.from('result_publication_settings').upsert({
    election_id: id, publish_candidate_totals: s.publishCandidateTotals,
    minimum_cohort_size: s.minimumCohortSize, publish_after: s.publishAfter, updated_at: new Date().toISOString(),
  });
  if (saved.error) return fail('Unable to save settings.', 503);
  await a.db.from('audit_logs').insert({
    school_id: a.schoolId, actor_id: a.userId, action: 'results.settings_updated', target_type: 'election',
    target_id: id, metadata: s,
  });
  if (process.env.PHASE10_RESULTS_ENABLED !== 'true') return ok({ saved: true, publication: 'off' });
  const p = await a.db.rpc('phase10_publish', { p_election: id, p_force: s.forceFinal === true });
  return ok({ saved: true, publication: p.error ? 'error' : p.data });
}
