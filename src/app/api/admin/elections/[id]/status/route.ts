import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, guard, ok, rpcError } from '@/lib/election-admin';
import { statusInput } from '@/lib/election-validation';

/** Lifecycle changes: the ONLY way an election's status can change (also enforced by a database trigger). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  let body: unknown;
  try { body = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = statusInput.safeParse(body);
  if (!parsed.success) return fail('Invalid status change.');
  const { data, error } = await a.db.rpc('change_election_status', {
    p_actor: a.userId, p_election: id, p_to: parsed.data.to, p_reason: parsed.data.reason ?? null,
  });
  return error ? rpcError(error) : ok({ ok: true, ...(data as object) });
}
