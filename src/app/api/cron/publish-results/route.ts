import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'node:crypto';

export const dynamic = 'force-dynamic';

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(req.headers.get('authorization') ?? '');
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

/**
 * Scheduled publication: asks the database to publish every election that has publication switched on.
 * The database still decides (settings, visibility, thresholds); this only makes sure it is asked on time.
 * Returns counts per outcome, never election data.
 */
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (process.env.PHASE10_RESULTS_ENABLED !== 'true') return NextResponse.json({ skipped: 'disabled' });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.from('result_publication_settings').select('election_id').eq('publish_candidate_totals', true).limit(200);
  if (error) return NextResponse.json({ error: 'Unable to load.' }, { status: 503 });
  const outcomes: Record<string, number> = {};
  for (const row of data ?? []) {
    const r = await db.rpc('phase10_publish', { p_election: row.election_id });
    const k = r.error ? 'error' : String(r.data);
    outcomes[k] = (outcomes[k] ?? 0) + 1;
  }
  return NextResponse.json({ checked: data?.length ?? 0, outcomes });
}
