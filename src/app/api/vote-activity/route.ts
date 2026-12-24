import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

/** Anonymous activity for one public election: completed votes per 10-minute block. No names or choices. */
export async function GET(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const id = z.string().uuid().safeParse(new URL(req.url).searchParams.get('election'));
  const fail = (status: number) => NextResponse.json({ error: 'Unavailable' }, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!id.success) return fail(400);
  if (!url || !key) return fail(503);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const election = await db.from('elections').select('id').eq('id', id.data).in('status', ['ongoing', 'paused', 'completed']).maybeSingle();
  if (election.error) return fail(503);
  if (!election.data) return NextResponse.json({ eligible: 0, blocks: [] });

  const eligible = await db.from('election_eligibility').select('id', { count: 'exact', head: true }).eq('election_id', id.data).eq('eligible', true);
  const counts = new Map<string, number>();
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await db.from('election_eligibility').select('ballot_issued_bucket')
      .eq('election_id', id.data).eq('ballot_completed', true).order('ballot_issued_bucket').range(from, from + 999);
    if (error) return fail(503);
    for (const r of data) if (r.ballot_issued_bucket) counts.set(r.ballot_issued_bucket, (counts.get(r.ballot_issued_bucket) ?? 0) + 1);
    if (data.length < 1000) break;
  }
  return NextResponse.json(
    { eligible: eligible.count ?? 0, blocks: [...counts].map(([time, votes]) => ({ time, votes })) },
    { headers: { 'Cache-Control': 'public, s-maxage=10' } },
  );
}
