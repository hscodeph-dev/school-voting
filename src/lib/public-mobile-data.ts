import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { publicCandidates, publicElections } from './public-election-data';

/** Read-only public data for the mobile pages. Each field is null when it could not be loaded. */
export type MobileData = {
  elections?: { title: string; status: string; dates: string }[] | null;
  candidates?: { name: string; position: string; party: string; slogan: string; photo: string | null }[] | null;
  announcements?: { title: string; body: string; category: string; date: string }[] | null;
  turnout?: { voted: number; eligible: number } | null;
};
type Key = 'elections' | 'candidates' | 'announcements' | 'turnout';

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function announcements() {
  const c = db(); if (!c) return null;
  const { data, error } = await c.from('announcements').select('title,body,category,pinned,published_at')
    .not('published_at', 'is', null).lte('published_at', new Date().toISOString())
    .order('pinned', { ascending: false }).order('published_at', { ascending: false }).limit(30);
  if (error) return null;
  return (data ?? []).map((a) => ({
    title: a.title as string, body: a.body as string, category: (a.category as string) || 'General',
    date: new Date(a.published_at as string).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
  }));
}

/**
 * Public turnout is NOT read from raw statistics. It is published only through /api/results, which applies the
 * publication settings and privacy thresholds. This stays null so no page can bypass those rules.
 */
async function turnout() {
  return null;
}

export async function getMobileData(keys: Key[]): Promise<MobileData> {
  const run = { elections: publicElections, candidates: publicCandidates, announcements, turnout } as const;
  const out: MobileData = {};
  await Promise.all(keys.map(async (k) => {
    try { (out as Record<string, unknown>)[k] = await run[k](); } catch { (out as Record<string, unknown>)[k] = null; }
  }));
  return out;
}
