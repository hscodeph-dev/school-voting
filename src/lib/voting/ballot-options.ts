import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { signedUrls } from '@/lib/election-admin';

// Ballot data for ONE election, read with the service client after the student's session is checked.
// Only approved candidates, only this election's positions, and only what the ballot needs.

export type BallotPosition = {
  id: string; title: string; sortOrder: number;
  minSelections: number; maxSelections: number; allowAbstain: boolean;
};
export type BallotCandidate = {
  id: string; candidateNumber: number; name: string; party: string; slogan: string;
  photoUrl: string | null; positionIds: string[];
};
export type BallotOptions = {
  open: boolean;
  election: { id: string; title: string; status: string; startsAt: string | null; endsAt: string | null };
  positions: BallotPosition[];
  candidates: BallotCandidate[];
};

export async function loadBallotOptions(db: SupabaseClient, electionId: string): Promise<BallotOptions | null> {
  const { data: e } = await db.from('elections')
    .select('id,title,status,starts_at,ends_at').eq('id', electionId).maybeSingle();
  if (!e) return null;

  const now = Date.now();
  const open = e.status === 'ongoing'
    && (!e.starts_at || new Date(e.starts_at).getTime() <= now)
    && (!e.ends_at || new Date(e.ends_at).getTime() > now);

  const { data: pos } = await db.from('election_positions')
    .select('id,title,sort_order,min_selections,max_selections,allow_abstain')
    .eq('election_id', electionId).order('sort_order');
  const positions: BallotPosition[] = (pos ?? []).map(p => ({
    id: p.id as string,
    title: p.title as string,
    sortOrder: p.sort_order as number,
    minSelections: p.min_selections as number,
    maxSelections: p.max_selections as number,
    allowAbstain: !!p.allow_abstain,
  }));
  const positionIds = new Set(positions.map(p => p.id));

  const { data: cands } = await db.from('candidates')
    .select('id,candidate_number,full_name,party,slogan,photo_path,candidate_positions(position_id)')
    .eq('election_id', electionId).eq('approval_status', 'approved')
    .order('candidate_number');
  const rows = cands ?? [];
  const urls = await signedUrls(db, 'candidate-photos', rows.map(c => c.photo_path as string | null));

  const candidates: BallotCandidate[] = rows.map(c => {
    const path = c.photo_path as string | null;
    const links = (c.candidate_positions as { position_id: string }[] | null) ?? [];
    return {
      id: c.id as string,
      candidateNumber: c.candidate_number as number,
      name: c.full_name as string,
      party: (c.party as string) ?? '',
      slogan: (c.slogan as string) ?? '',
      photoUrl: path ? urls[path] ?? null : null,
      positionIds: links.map(l => l.position_id).filter(id => positionIds.has(id)),
    };
  }).filter(c => c.positionIds.length > 0);

  return {
    open,
    election: {
      id: e.id as string,
      title: e.title as string,
      status: e.status as string,
      startsAt: (e.starts_at as string | null) ?? null,
      endsAt: (e.ends_at as string | null) ?? null,
    },
    positions,
    candidates,
  };
}
