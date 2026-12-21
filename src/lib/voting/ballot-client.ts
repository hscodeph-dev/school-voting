'use client';
// Browser-side submission protocol. The unblinded token and signature are held in memory and, from the moment
// the server issues the signature until completion is confirmed, in this tab's session storage (see
// pending-submission.ts) so a failed submission can be finished without a second ballot. Never localStorage,
// never logged, never sent anywhere except the voting API calls below.
import {
  blindToken, importPublicKey, newBallotToken, unblindToken,
} from './blind-ballot-token';
import { clearPending, loadPending, savePending, type PendingSubmission } from './pending-submission';

export type BallotSelections = { electionId: string; selections: { positionId: string; candidateIds: string[] }[] };

export class BallotError extends Error {
  constructor(message: string, readonly retryable: boolean) { super(message); }
}

const b64 = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const MAX_SUBMIT_ATTEMPTS = 3;
const MESSAGE_RETRY = 'Your ballot was not received. Please check your connection and try again.';
const MESSAGE_ALREADY = 'This ballot has already been submitted.';

export async function submitBallot(input: BallotSelections, fetchFn: typeof fetch = fetch): Promise<void> {
  // 1. Election public key for this student's session.
  const keyRes = await fetchFn('/api/vote/token', { method: 'GET', credentials: 'same-origin', cache: 'no-store' });
  if (!keyRes.ok) throw new BallotError('Your ballot could not be prepared. Please verify again.', false);
  const { publicKey, electionId } = (await keyRes.json()) as { publicKey: string; electionId: string };
  if (electionId !== input.electionId) throw new BallotError('The election changed. Please review your ballot again.', false);

  // 2. Blind a fresh random token. The server only ever sees the blinded value.
  const pub = await importPublicKey(publicKey);
  const token = newBallotToken();
  const { blindedMsg, inv } = await blindToken(pub, token);

  // 3. One issuance per student. Never retried: a retry would be refused, and a retry after a lost
  //    response must not be assumed safe.
  const issueRes = await fetchFn('/api/vote/token', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ blinded: b64(blindedMsg) }),
    cache: 'no-store',
  });
  if (!issueRes.ok) throw new BallotError('Your ballot cannot be issued. Please contact the election organizer.', false);
  const { signature } = (await issueRes.json()) as { signature: string };
  const sig = await unblindToken(pub, token, fromB64(signature), inv);

  // 4. Keep the signed ballot in this tab until completion is confirmed, then submit.
  const pending: PendingSubmission = {
    electionId: input.electionId, token: b64(token), signature: b64(sig), selections: input.selections,
  };
  savePending(pending);
  await sendSigned(pending, fetchFn, false);
}

/**
 * Sends one signed ballot. Retried on network errors and 503 with the SAME token: the database accepts a token once.
 * If an earlier attempt already succeeded, a retry returns token_spent (409), which means success.
 * `resuming` means an earlier attempt may have happened in a previous page load, so a first-try 409 is also success.
 */
async function sendSigned(p: PendingSubmission, fetchFn: typeof fetch, resuming: boolean): Promise<void> {
  const body = JSON.stringify({
    electionId: p.electionId, token: p.token, signature: p.signature, selections: p.selections,
  });
  let attempt = 0;
  for (;;) {
    attempt += 1;
    let res: Response | null = null;
    try {
      res = await fetchFn('/api/vote/submit', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body,
        cache: 'no-store',
      });
    } catch {
      res = null; // network failure: outcome unknown, so retry with the same token
    }
    if (res?.ok) return;
    if (res?.status === 409) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (data.error === MESSAGE_ALREADY && (attempt > 1 || resuming)) return;
      throw new BallotError(data.error ?? MESSAGE_ALREADY, false);
    }
    const retryable = res === null || res.status === 503;
    if (!retryable || attempt >= MAX_SUBMIT_ATTEMPTS) {
      throw new BallotError(MESSAGE_RETRY, retryable);
    }
    await new Promise(r => setTimeout(r, 400 * attempt));
  }
}

/**
 * Finishes a submission that was issued but never confirmed (dropped connection, refresh, restored tab).
 * Reuses the SAME token, so it can never produce a second ballot. Returns 'none' when nothing is pending.
 * A refusal that can never succeed (for example the election closed) discards the pending ballot.
 */
export async function resumePendingSubmission(fetchFn: typeof fetch = fetch): Promise<'none' | 'done'> {
  const pending = loadPending();
  if (!pending) return 'none';
  try {
    await sendSigned(pending, fetchFn, true);
  } catch (e) {
    if (e instanceof BallotError && !e.retryable) clearPending();
    throw e;
  }
  return 'done';
}

/**
 * Tells the server this student's ballot was accepted, so staff see "complete" instead of "failed".
 * Best effort and idempotent. Clears the pending ballot once the server acknowledged (or can no longer accept) it.
 * Returns true when the server confirmed.
 */
export async function confirmCompletion(fetchFn: typeof fetch = fetch): Promise<boolean> {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetchFn('/api/vote/complete', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
        cache: 'no-store',
      });
      if (res.ok) { clearPending(); return true; }
      if (res.status === 401 || res.status === 403) { clearPending(); return false; } // nothing more can be confirmed
    } catch {
      /* network failure: try again */
    }
    if (attempt < 3) await new Promise(r => setTimeout(r, 400 * attempt));
  }
  return false; // the pending ballot stays so the next page load can finish confirming
}
