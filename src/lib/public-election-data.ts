import 'server-only';
import { createClient } from '@supabase/supabase-js';

/**
 * Read-only data for the PUBLIC pages. Returns only:
 *  - elections in a published status (scheduled, ongoing, paused, completed)
 *  - candidates that are APPROVED, under positions they are officially assigned to
 * Drafts, cancelled/archived elections, pending/disqualified candidates, eligibility rules,
 * rejection reasons and student data are never selected.
 */
const PUBLISHED = ['scheduled', 'ongoing', 'paused', 'completed'];
const LABEL: Record<string, string> = { scheduled: 'Upcoming', ongoing: 'Ongoing', paused: 'Paused', completed: 'Completed' };

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
const fmt = (a: string, b: string) => {
  const o: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  return `${new Date(a).toLocaleDateString('en-US', o)} – ${new Date(b).toLocaleDateString('en-US', o)}`;
};

export async function publicElections() {
  const c = db(); if (!c) return null;
  const { data, error } = await c.from('elections').select('id,title,status,starts_at,ends_at,category')
    .in('status', PUBLISHED).order('starts_at', { ascending: true }).limit(100);
  if (error) return null;
  return (data ?? []).map((e) => ({ title: e.title as string, status: LABEL[e.status] ?? e.status, dates: fmt(e.starts_at, e.ends_at) }));
}

export async function publicCandidates() {
  const c = db(); if (!c) return null;
  const { data: pubs } = await c.from('elections').select('id').in('status', PUBLISHED).limit(100);
  const ids = (pubs ?? []).map((x) => x.id as string);
  if (!ids.length) return [];
  const { data: rows, error } = await c.from('candidates')
    .select('id,election_id,full_name,party,slogan,photo_path,approval_status,candidate_positions(position_id)')
    .in('election_id', ids).eq('approval_status', 'approved').limit(500);
  if (error) return null;
  const { data: positions } = await c.from('election_positions').select('id,title,sort_order').in('election_id', ids);
  const title = new Map((positions ?? []).map((p) => [p.id as string, p.title as string]));
  const paths = (rows ?? []).map((r) => r.photo_path as string | null).filter((x): x is string => !!x);
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await c.storage.from('candidate-photos').createSignedUrls(paths, 3600);
    for (const row of signed ?? []) if (row.path && row.signedUrl) urls.set(row.path, row.signedUrl);
  }
  const out: { name: string; position: string; party: string; slogan: string; photo: string | null }[] = [];
  for (const r of rows ?? []) {
    const links = (r.candidate_positions as { position_id: string }[]) ?? [];
    for (const l of links) {
      const t = title.get(l.position_id); if (!t) continue;
      out.push({ name: r.full_name as string, position: t, party: (r.party as string) || '—', slogan: (r.slogan as string) || '', photo: r.photo_path ? urls.get(r.photo_path as string) ?? null : null });
    }
  }
  return out;
}
