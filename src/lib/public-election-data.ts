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
const fmt = (a: string | null, b: string | null) => {
  const o: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  const label = (v: string | null) => {
    if (!v) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', o);
  };
  const x = label(a), y = label(b);
  if (x && y) return `${x} – ${y}`;
  return x ?? y ?? 'Dates not set yet';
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

/**
 * Public snapshot for the Live Results page. It contains NO vote tallies, turnout figures, or voting
 * activity: those stay unpublished until the privacy safeguards are approved.
 */
export async function publicLiveSnapshot(requested?: string | null) {
  const c = db(); if (!c) return null;
  const { data: els, error } = await c.from('elections')
    .select('id,title,status,starts_at,ends_at')
    .in('status', PUBLISHED).order('starts_at', { ascending: false }).limit(20);
  if (error) return null;
  const list = els ?? [];
  // A requested election is honoured only if it is one of the publicly listed ones; anything else falls back to the default.
  const el = list.find((e) => e.id === requested) ?? list.find((e) => e.status === 'ongoing') ?? list[0] ?? null;
  const updatedAt = new Date().toISOString();
  const choices = list.map((e) => ({ id: e.id as string, title: e.title as string, status: e.status as string }));
  if (!el) return { updatedAt, elections: choices, electionId: null, election: null, eligibleCount: null, positions: [] as { id: string; title: string; candidates: { name: string; party: string; photo: string | null }[] }[] };

  // Counted from the eligibility list itself: election_statistics.eligible_count is not maintained by any earlier phase.
  const [stats, positions, rows] = await Promise.all([
    c.from('election_eligibility').select('id', { count: 'exact', head: true }).eq('election_id', el.id).eq('eligible', true),
    c.from('election_positions').select('id,title,sort_order').eq('election_id', el.id).order('sort_order'),
    c.from('candidates').select('id,full_name,party,photo_path,candidate_positions(position_id)')
      .eq('election_id', el.id).eq('approval_status', 'approved').limit(500),
  ]);
  const titleById = new Map((positions.data ?? []).map((p) => [p.id as string, p.title as string]));
  const photoPaths = (rows.data ?? []).map((r) => r.photo_path as string | null).filter((x): x is string => !!x);
  const urls = new Map<string, string>();
  if (photoPaths.length) {
    const { data: signed } = await c.storage.from('candidate-photos').createSignedUrls(photoPaths, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  const byTitle = new Map<string, { name: string; party: string; photo: string | null }[]>();
  for (const r of rows.data ?? []) {
    const links = (r.candidate_positions as { position_id: string }[]) ?? [];
    for (const l of links) {
      const t = titleById.get(l.position_id); if (!t) continue;
      const list2 = byTitle.get(t) ?? [];
      list2.push({ name: r.full_name as string, party: (r.party as string) || '', photo: r.photo_path ? urls.get(r.photo_path as string) ?? null : null });
      byTitle.set(t, list2);
    }
  }
  return {
    updatedAt,
    elections: choices,
    electionId: el.id as string,
    election: { title: el.title as string, status: el.status as string, startsAt: el.starts_at as string, endsAt: el.ends_at as string },
    eligibleCount: stats.error ? null : stats.count ?? 0,
    positions: (positions.data ?? []).map((p) => ({ id: p.id as string, title: p.title as string, candidates: byTitle.get(p.title as string) ?? [] })),
  };
}

/** Approved candidates for the current public election, grouped by position. Only approved rows are read. */
export async function publicCandidateDirectory(requested?: string | null) {
  const c = db(); if (!c) return null;
  const { data: els, error } = await c.from('elections')
    .select('id,title,status,starts_at,ends_at,school_id')
    .in('status', PUBLISHED).order('starts_at', { ascending: false }).limit(100);
  if (error) return null;
  const list = els ?? [];
  // Only publicly listed elections can be requested; anything else falls back to the default.
  const el = list.find((e) => e.id === requested) ?? list.find((e) => e.status === 'ongoing') ?? list[0] ?? null;
  if (!el) return { election: null, schoolName: null, positions: [] as { id: string; title: string; candidates: DirectoryCandidate[] }[] };

  const [school, positions, rows] = await Promise.all([
    c.from('schools').select('name').eq('id', el.school_id).maybeSingle(),
    c.from('election_positions').select('id,title,sort_order,min_selections,max_selections').eq('election_id', el.id).order('sort_order'),
    c.from('candidates')
      .select('id,candidate_number,full_name,grade,section,party,slogan,biography,platform,achievements,photo_path,candidate_positions(position_id)')
      .eq('election_id', el.id).eq('approval_status', 'approved').order('candidate_number').limit(500),
  ]);
  const paths = (rows.data ?? []).map((r) => r.photo_path as string | null).filter((x): x is string => !!x);
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await c.storage.from('candidate-photos').createSignedUrls(paths, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  const buckets = new Map<string, DirectoryCandidate[]>();
  for (const r of rows.data ?? []) {
    const cand: DirectoryCandidate = {
      id: r.id as string,
      number: r.candidate_number as number,
      name: r.full_name as string,
      grade: (r.grade as string) || '',
      section: (r.section as string) || '',
      party: (r.party as string) || '',
      slogan: (r.slogan as string) || '',
      biography: (r.biography as string) || '',
      platform: (r.platform as string) || '',
      achievements: (r.achievements as string[] | null) ?? [],
      photo: r.photo_path ? urls.get(r.photo_path as string) ?? null : null,
    };
    for (const l of (r.candidate_positions as { position_id: string }[]) ?? []) {
      const arr = buckets.get(l.position_id) ?? [];
      arr.push(cand);
      buckets.set(l.position_id, arr);
    }
  }
  return {
    election: { title: el.title as string, status: el.status as string, startsAt: el.starts_at as string, endsAt: el.ends_at as string },
    schoolName: (school.data?.name as string) ?? null,
    positions: (positions.data ?? []).map((p) => ({ id: p.id as string, title: p.title as string, minSelections: (p.min_selections as number) ?? 0, maxSelections: (p.max_selections as number) ?? 1, candidates: buckets.get(p.id as string) ?? [] })),
  };
}

export type DirectoryCandidate = {
  id: string; number: number; name: string; grade: string; section: string; party: string;
  slogan: string; biography: string; platform: string; achievements: string[]; photo: string | null;
};

/**
 * Public election list. Drafts, cancelled and archived elections are never selected.
 * Turnout and voted counts are NOT returned: they stay unpublished until approved.
 */
export async function publicElectionDirectory() {
  const c = db(); if (!c) return null;
  const { data: els, error } = await c.from('elections')
    .select('id,title,description,category,status,starts_at,ends_at,school_year,banner_path')
    .in('status', PUBLISHED).order('starts_at', { ascending: true }).limit(100);
  if (error) return null;
  const list = els ?? [];
  const ids = list.map((e) => e.id as string);

  const [positions, eligible, approved, school] = await Promise.all([
    ids.length ? c.from('election_positions').select('election_id,title,sort_order').in('election_id', ids).order('sort_order') : Promise.resolve({ data: [] as { election_id: string; title: string }[] }),
    // Counted from the eligibility list itself (election_statistics is not kept up to date). A failed count stays unknown.
    Promise.all(ids.map(async (id) => {
      const { count, error: failed } = await c.from('election_eligibility').select('id', { count: 'exact', head: true }).eq('election_id', id).eq('eligible', true);
      return [id, failed ? null : count ?? 0] as const;
    })),
    ids.length ? c.from('candidates').select('election_id').in('election_id', ids).eq('approval_status', 'approved') : Promise.resolve({ data: [] as { election_id: string }[] }),
    c.from('schools').select('name').limit(2),
  ]);

  const banners = list.map((e) => e.banner_path as string | null).filter((x): x is string => !!x);
  const urls = new Map<string, string>();
  if (banners.length) {
    const { data: signed } = await c.storage.from('election-banners').createSignedUrls(banners, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  const posBy = new Map<string, string[]>();
  for (const p of positions.data ?? []) posBy.set(p.election_id, [...(posBy.get(p.election_id) ?? []), p.title]);
  const eligibleBy = new Map<string, number | null>(eligible);
  const candCount = new Map<string, number>();
  for (const a of approved.data ?? []) candCount.set(a.election_id, (candCount.get(a.election_id) ?? 0) + 1);

  return {
    schoolName: school.data?.length === 1 ? (school.data[0].name as string) : null,
    elections: list.map((e) => ({
      id: e.id as string,
      title: e.title as string,
      description: (e.description as string) || '',
      category: (e.category as string) || '',
      status: e.status as string,
      startsAt: e.starts_at as string | null,
      endsAt: e.ends_at as string | null,
      schoolYear: (e.school_year as string) || '',
      banner: e.banner_path ? urls.get(e.banner_path as string) ?? null : null,
      positions: posBy.get(e.id as string) ?? [],
      eligibleCount: eligibleBy.get(e.id as string) ?? null,
      approvedCandidates: candCount.get(e.id as string) ?? 0,
    })),
  };
}
