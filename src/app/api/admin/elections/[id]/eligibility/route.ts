import { NextResponse } from 'next/server';
import { z } from 'zod';
import { can, fail, guard, ok, rpcError } from '@/lib/election-admin';
import { eligibilityAction } from '@/lib/election-validation';

type Ctx = { params: Promise<{ id: string }> };

/** GET: rule + aggregate counts for any assigned staff; ?list=1 returns students only to staff allowed to view them. */
export async function GET(req: Request, { params }: Ctx) {
  const a = await guard(req);
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success || !(await can(a, id, 'view'))) return fail('Not found.', 404);
  const sp = new URL(req.url).searchParams;
  if (sp.get('list') === '1') {
    const limit = Math.min(Math.max(Number(sp.get('limit')) || 50, 1), 200);
    const offset = Math.max(Number(sp.get('offset')) || 0, 0);
    const { data, error } = await a.db.rpc('eligible_student_list', { p_actor: a.userId, p_election: id, p_limit: limit, p_offset: offset });
    return error ? rpcError(error) : ok({ students: data ?? [] });
  }
  const [{ data: e }, stats] = await Promise.all([
    a.db.from('elections').select('eligibility_rule,status').eq('id', id).maybeSingle(),
    a.db.rpc('election_stats', { p_actor: a.userId, p_election: id }),
  ]);
  return ok({ rule: e?.eligibility_rule ?? null, status: e?.status, stats: stats.data ?? null, canEdit: await can(a, id, 'eligibility'), canList: await can(a, id, 'students') });
}

export async function POST(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  let body: unknown;
  try { body = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = eligibilityAction.safeParse(body);
  if (!parsed.success) return fail('The eligibility rule is not valid.');
  const fn = parsed.data.action === 'preview' ? 'preview_eligibility' : 'apply_eligibility_rule';
  const { data, error } = await a.db.rpc(fn, { p_actor: a.userId, p_election: id, p_rule: parsed.data.rule });
  return error ? rpcError(error) : ok({ ok: true, result: data });
}
