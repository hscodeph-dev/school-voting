import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, guard, ok, rpcError } from '@/lib/election-admin';

/** Super Admin only: whether assigned organizers may edit election details (default: off). */
export async function POST(req: Request) {
  const a = await guard(req, { write: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  let raw: unknown;
  try { raw = await req.json(); } catch { return fail('Invalid request'); }
  const parsed = z.object({ enabled: z.boolean() }).strict().safeParse(raw);
  if (!parsed.success) return fail('Invalid request');
  const r = await a.db.rpc('set_organizer_edit_permission', { p_actor: a.userId, p_school: a.schoolId, p_enabled: parsed.data.enabled });
  return r.error ? rpcError(r.error) : ok();
}
