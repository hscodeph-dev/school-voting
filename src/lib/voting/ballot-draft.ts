'use client';
// The in-progress ballot (candidate choices only) kept in this browser tab between the
// Select, Review and Submit pages. It never holds a token, signature, student ID or name.

export type BallotDraft = { electionId: string; selections: Record<string, string[]> };

const DRAFT_KEY = 'sv_ballot_draft_v1';
const DONE_KEY = 'sv_vote_submitted_v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function saveDraft(draft: BallotDraft): void {
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage unavailable: keep in memory only */ }
}

export function loadDraft(): BallotDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== 'object') return null;
    const { electionId, selections } = v as { electionId?: unknown; selections?: unknown };
    if (typeof electionId !== 'string' || !UUID.test(electionId)) return null;
    if (!selections || typeof selections !== 'object') return null;
    const clean: Record<string, string[]> = {};
    for (const [pos, ids] of Object.entries(selections as Record<string, unknown>)) {
      if (!UUID.test(pos) || !Array.isArray(ids) || !ids.every(i => typeof i === 'string' && UUID.test(i))) return null;
      clean[pos] = ids as string[];
    }
    return { electionId, selections: clean };
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* nothing to clear */ }
}

/** Set only after the server confirmed a successful submission. The confirmation page checks it. */
export function markSubmitted(): void {
  try { sessionStorage.setItem(DONE_KEY, '1'); } catch { /* confirmation falls back to home */ }
}
export function wasSubmitted(): boolean {
  try { return sessionStorage.getItem(DONE_KEY) === '1'; } catch { return false; }
}
export function clearSubmitted(): void {
  try { sessionStorage.removeItem(DONE_KEY); } catch { /* nothing to clear */ }
}
