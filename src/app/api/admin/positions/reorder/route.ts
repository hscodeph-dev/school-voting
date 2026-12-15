import { NextResponse } from 'next/server';
import { fail, guard, ok, rpcError } from '@/lib/election-admin';
import { reorderInput } from '@/lib/election-validation';

export async function POST(req: Request) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  let body: unknown;
  try { body = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = reorderInput.safeParse(body);
  if (!parsed.success) return fail('Invalid position order.');
  const r = await a.db.rpc('reorder_positions', { p_actor: a.userId, p_election: parsed.data.election_id, p_ids: parsed.data.ids });
  return r.error ? rpcError(r.error) : ok();
}
