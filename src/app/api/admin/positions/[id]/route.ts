import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, guard, ok, rpcError } from '@/lib/election-admin';
import { positionPatch } from '@/lib/election-validation';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  let body: unknown;
  try { body = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = positionPatch.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data).length === 0) return fail('Please check the position details.');
  const { data: pos } = await a.db.from('election_positions').select('election_id').eq('id', id).maybeSingle();
  if (!pos) return fail('Not found.', 404);
  const r = await a.db.rpc('save_position', { p_actor: a.userId, p_election: pos.election_id, p_position: id, p_data: parsed.data });
  return r.error ? rpcError(r.error) : ok();
}

export async function DELETE(req: Request, { params }: Ctx) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail('Not found.', 404);
  const r = await a.db.rpc('delete_position', { p_actor: a.userId, p_position: id });
  return r.error ? rpcError(r.error) : ok();
}
