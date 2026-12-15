import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, guard, ok, rpcError } from '@/lib/election-admin';
import { candidateStatusInput } from '@/lib/election-validation';

/** Approve / disqualify / archive / return to pending. Rules and permissions are enforced in the database. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  let body: unknown;
  try { body = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = candidateStatusInput.safeParse(body);
  if (!parsed.success) return fail('Invalid candidate status.');
  const r = await a.db.rpc('set_candidate_status', { p_actor: a.userId, p_candidate: id, p_status: parsed.data.status, p_reason: parsed.data.reason ?? null });
  return r.error ? rpcError(r.error) : ok();
}
