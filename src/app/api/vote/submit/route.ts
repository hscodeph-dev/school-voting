import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isSameOriginRequest } from '@/lib/voting/request-origin';
import { allow, clientIp, hmac, serviceDb } from '@/lib/student-verification';
import { loadElectionKeys } from '@/lib/voting/ballot-keys';
import { tokenSpendKey, verifyBallotToken, TOKEN_BYTES } from '@/lib/voting/blind-ballot-token';

export const runtime = 'nodejs';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const RSA_2048_BYTES = 256;
const uuid = z.string().uuid();
const schema = z.object({
  electionId: uuid,
  token: z.string().min(40).max(64),        // base64 of 32 bytes
  signature: z.string().min(340).max(400),  // base64 of 256 bytes
  selections: z.array(z.object({
    positionId: uuid,
    candidateIds: z.array(uuid).max(50),
  }).strict()).max(50),
}).strict();

// Generic messages only. Never echo which rule failed, the selections, or any token material.
const INVALID = 'Your ballot could not be accepted. Please review your selections and try again.';
const ALREADY = 'This ballot has already been submitted.';
const CLOSED = 'Voting is closed for this election.';
const UNAVAILABLE = 'Voting is temporarily unavailable. Please try again later.';

/** Voting stays closed until the Phase 9 integration tests have passed in this environment. */
const enabled = () => process.env.PHASE9_VOTING_ENABLED === 'true';

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) return json({ error: 'Request rejected' }, 403);
  if (!enabled()) return json({ error: 'Voting is not available right now.' }, 503);

  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: INVALID }, 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return json({ error: INVALID }, 400);
  const { electionId, selections } = parsed.data;

  let token: Uint8Array;
  let signature: Uint8Array;
  try {
    token = new Uint8Array(Buffer.from(parsed.data.token, 'base64'));
    signature = new Uint8Array(Buffer.from(parsed.data.signature, 'base64'));
  } catch {
    return json({ error: INVALID }, 400);
  }
  if (token.length !== TOKEN_BYTES || signature.length !== RSA_2048_BYTES) {
    return json({ error: INVALID }, 400);
  }

  try {
    const db = serviceDb();
    // Per-IP limit only. Schools often share one network address, so keep this generous.
    if (!(await allow(db, `vote-submit-ip:${hmac('ip', clientIp(req))}`, 1200, 3600))) {
      return json({ error: 'Too many requests. Please try again later.' }, 429);
    }

    const keys = await loadElectionKeys(electionId);
    if (!keys) return json({ error: 'Voting is not available right now.' }, 503);

    // The signature must be valid for THIS election's key. A token from another election fails here.
    if (!(await verifyBallotToken(keys.publicKey, token, signature))) {
      return json({ error: INVALID }, 400);
    }

    // Atomic: lock the election, validate the whole ballot, spend the token, store the anonymous
    // ballot. Any failure rolls back everything, so a refused ballot never spends its token.
    const { error } = await db.rpc('phase9_submit_ballot', {
      p_election: electionId,
      p_token_key: '\\x' + Buffer.from(await tokenSpendKey(token)).toString('hex'),
      p_selections: selections.map(s => ({ position_id: s.positionId, candidate_ids: s.candidateIds })),
    });

    if (error) {
      const msg = error.message ?? '';
      if (msg.includes('token_spent')) return json({ error: ALREADY }, 409);
      if (msg.includes('voting_closed')) return json({ error: CLOSED }, 409);
      if (msg.includes('invalid_') || msg.includes('required_') || msg.includes('too_') || msg.includes('duplicate_')) {
        return json({ error: INVALID }, 400);
      }
      return json({ error: UNAVAILABLE }, 503);
    }

    // Privacy-safe confirmation: no ballot ID, no selections, nothing linked to the student.
    return json({ ok: true });
  } catch {
    return json({ error: UNAVAILABLE }, 503);
  }
}
