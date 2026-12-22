import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { rateLimited } from '@/lib/results/rate-limit';
import { turnout, type Publication } from '@/lib/results/results-math';

export const dynamic = 'force-dynamic';

// A short shared cache limits how often anonymous traffic reaches the database.
const json = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { 'Cache-Control': status === 200 ? 'public, s-maxage=10' : 'no-store' },
});
const none = () => json({ status: 'unavailable', results: null }, 200);

/** Published aggregates only. Off unless PHASE10_RESULTS_ENABLED is exactly "true". */
export async function GET(req: Request) {
  if (process.env.PHASE10_RESULTS_ENABLED !== 'true') return none();
  const wait = rateLimited(req, 'results');
  if (wait) return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: { 'Retry-After': String(wait), 'Cache-Control': 'no-store' } });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return json({ error: 'Results could not be loaded.' }, 503);
  const id = z.string().uuid().safeParse(new URL(req.url).searchParams.get('election'));
  if (!id.success) return json({ error: 'Invalid election.' }, 400);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // Publishes only if the database rules allow it; otherwise it changes nothing.
  const published = await db.rpc('phase10_publish', { p_election: id.data });
  const read = await db.rpc('phase10_read', { p_election: id.data });
  if (published.error || read.error) return json({ error: 'Results could not be loaded.' }, 503);
  const results = read.data as Publication | null;
  if (!results) return none();
  return json({ status: 'published', results, turnout: turnout(results.eligible, results.ballots) });
}
