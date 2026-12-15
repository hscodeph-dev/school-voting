import { NextResponse } from 'next/server';
import { z } from 'zod';
import { can, fail, guard, ok, rpcError, signedUrls } from '@/lib/election-admin';
import { candidatePatch } from '@/lib/election-validation';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const a = await guard(req);
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  const { data: c } = await a.db.from('candidates')
    .select('id,election_id,candidate_number,full_name,grade,section,party,slogan,biography,platform,achievements,photo_path,approval_status,status_reason').eq('id', id).maybeSingle();
  if (!c || !(await can(a, c.election_id, 'view'))) return fail('Not found.', 404);
  const { data: links } = await a.db.from('candidate_positions').select('position_id').eq('candidate_id', id);
  const urls = await signedUrls(a.db, 'candidate-photos', [c.photo_path]);
  return ok({ candidate: { ...c, photo_url: c.photo_path ? urls[c.photo_path] ?? null : null, position_ids: (links ?? []).map((l) => l.position_id) } });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  let body: unknown;
  try { body = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = candidatePatch.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data).length === 0) return fail('Please check the candidate details.');
  const { position_ids, ...data } = parsed.data;
  const r = await a.db.rpc('update_candidate', { p_actor: a.userId, p_candidate: id, p_data: data, p_position_ids: position_ids ?? null });
  return r.error ? rpcError(r.error) : ok();
}
