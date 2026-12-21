'use client';
// A signed ballot that has been issued but not yet confirmed. Kept ONLY in this browser tab's session storage
// (never localStorage, never sent anywhere except the two voting API calls) so a dropped connection, a refresh
// or a closed-then-restored tab does not cost the student their vote. Removed as soon as completion is confirmed.
//
// Holds a single-use credential for one ballot, so treat it like the draft: it is cleared on success and the
// tab's storage disappears when the tab is closed. Shared computers: close the tab after voting.

export type PendingSelection = { positionId: string; candidateIds: string[] };
export type PendingSubmission = {
  electionId: string;
  token: string;      // base64, 32 bytes
  signature: string;  // base64, RSA-2048 signature
  selections: PendingSelection[];
};

const KEY = 'sv_pending_submit_v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;

export function savePending(p: PendingSubmission): void {
  try { sessionStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable: memory-only retry still works */ }
}

export function loadPending(): PendingSubmission | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<PendingSubmission> | null;
    if (!v || typeof v !== 'object') return null;
    if (typeof v.electionId !== 'string' || !UUID.test(v.electionId)) return null;
    if (typeof v.token !== 'string' || v.token.length > 100 || !B64.test(v.token)) return null;
    if (typeof v.signature !== 'string' || v.signature.length > 600 || !B64.test(v.signature)) return null;
    if (!Array.isArray(v.selections) || v.selections.length > 200) return null;
    for (const s of v.selections) {
      if (!s || typeof s.positionId !== 'string' || !UUID.test(s.positionId)) return null;
      if (!Array.isArray(s.candidateIds) || s.candidateIds.length > 50) return null;
      if (!s.candidateIds.every(c => typeof c === 'string' && UUID.test(c))) return null;
    }
    return { electionId: v.electionId, token: v.token, signature: v.signature, selections: v.selections };
  } catch {
    return null;
  }
}

export function hasPending(): boolean {
  return loadPending() !== null;
}

export function clearPending(): void {
  try { sessionStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}
