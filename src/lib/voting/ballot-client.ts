'use client';
// Browser-side submission protocol. The unblinded token and signature live only in this function's
// memory. Nothing is written to storage, logged or sent anywhere except the two API calls below.
import {
  blindToken, importPublicKey, newBallotToken, unblindToken,
} from './blind-ballot-token';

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

  // 4. Submit. Retried on network errors and 503 with the SAME token: the database accepts a token once.
  //    If an earlier attempt already succeeded, a retry returns token_spent (409), which means success.
  const body = JSON.stringify({
    electionId: input.electionId,
    token: b64(token),
    signature: b64(sig),
    selections: input.selections,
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
      // The token was already spent. On a retry that means our earlier attempt succeeded.
      if (data.error === MESSAGE_ALREADY && attempt > 1) return;
      throw new BallotError(data.error ?? MESSAGE_ALREADY, false);
    }
    const retryable = res === null || res.status === 503;
    if (!retryable || attempt >= MAX_SUBMIT_ATTEMPTS) {
      throw new BallotError(MESSAGE_RETRY, retryable);
    }
    await new Promise(r => setTimeout(r, 400 * attempt));
  }
}
