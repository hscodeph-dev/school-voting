import 'server-only';
import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';

const PAGE_SIZE = 25;
const APPROVAL_STATUSES = ['pending', 'approved', 'disqualified', 'archived'];

type RawCandidate = {
  id: string;
  election_id: string;
  candidate_number: number;
  full_name: string;
  party: string | null;
  approval_status: string;
  elections: { title: string; status: string } | null;
  candidate_positions: { election_positions: { title: string } | null }[];
};

/** School-wide candidate list for the Candidates page: search, status filter and pagination. */
export async function listSchoolCandidates(ctx: { schoolId: string; db: SupabaseClient }, params: URLSearchParams) {
  const q = (params.get('q') || '').replace(/[^a-zA-Z0-9 -]/g, '').slice(0, 60);
  const status = params.get('status') || '';
  const page = Math.max(1, Math.min(100, Number(params.get('page')) || 1));

  let query = ctx.db
    .from('candidates')
    .select(
      'id,election_id,candidate_number,full_name,party,approval_status,elections!inner(title,status,school_id),candidate_positions(election_positions(title))',
      { count: 'exact' },
    )
    .eq('elections.school_id', ctx.schoolId)
    .order('candidate_number')
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (APPROVAL_STATUSES.includes(status)) query = query.eq('approval_status', status);
  if (q) query = query.or(`full_name.ilike.%${q}%,party.ilike.%${q}%`);

  const { data, count, error } = await query;
  if (error) return NextResponse.json({ error: 'Unable to load candidates' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });

  const candidates = ((data ?? []) as unknown as RawCandidate[]).map((c) => ({
    id: c.id,
    election_id: c.election_id,
    candidate_number: c.candidate_number,
    full_name: c.full_name,
    party: c.party ?? '',
    approval_status: c.approval_status,
    positions: c.candidate_positions.map((p) => p.election_positions?.title).filter((t): t is string => !!t),
    election_title: c.elections?.title ?? '',
    election_status: c.elections?.status ?? '',
    photo_url: null,
  }));

  return NextResponse.json({ candidates, count: count ?? 0, page }, { headers: { 'Cache-Control': 'no-store' } });
}
