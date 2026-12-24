import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

/** Turnout totals for the election shown on the home page. Counts only, never names or choices. */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const failed = () => NextResponse.json({ error: 'Unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  if (!url || !key) return failed();
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.from('elections').select('id,status,starts_at,ends_at,school_year')
    .in('status', ['scheduled', 'ongoing', 'paused', 'completed']).order('starts_at', { ascending: false }).limit(20);
  if (error) return failed();
  const el = data.find((e) => e.status === 'ongoing') ?? data[0];
  if (!el) return NextResponse.json({ election: null, totalElections: 0 }, { headers: { 'Cache-Control': 'public, s-maxage=10' } });
  const count = () => db.from('election_eligibility').select('id', { count: 'exact', head: true }).eq('election_id', el.id).eq('eligible', true);
  let listed = db.from('elections').select('id', { count: 'exact', head: true })
    .in('status', ['scheduled', 'ongoing', 'paused', 'completed']);
  if (el.school_year) listed = listed.eq('school_year', el.school_year);
  const [eligible, voted, total] = await Promise.all([count(), count().eq('ballot_completed', true), listed]);
  if (eligible.error || voted.error || total.error) return failed();
  return NextResponse.json({
    election: { id: el.id, status: el.status, startsAt: el.starts_at, endsAt: el.ends_at, schoolYear: el.school_year },
    eligible: eligible.count ?? 0,
    voted: voted.count ?? 0,
    totalElections: total.count ?? 0,
  }, { headers: { 'Cache-Control': 'public, s-maxage=10' } });
}
