import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isSameOriginRequest } from '@/lib/voting/request-origin';
import {
  SESSION_COOKIE, allow, clearCookie, clientIp, currentStudentSession, eligibleProfile, hmac, serviceDb,
} from '@/lib/student-verification';
import { loadElectionKeys, electionPublicSpkiB64 } from '@/lib/voting/ballot-keys';
import { signBlindedToken } from '@/lib/voting/blind-ballot-token';
import { setCompletionCookie } from '@/lib/voting/completion-cookie';

export const runtime = 'nodejs';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const RSA_2048_BYTES = 256;
const blindedSchema = z.object({ blinded: z.string().min(300).max(400) }).strict();

/** Voting stays closed until the Phase 9 integration tests have passed in this environment. */
const enabled = () => process.env.PHASE9_VOTING_ENABLED === 'true';

/** GET: the confirmed student's election public key, so the browser can blind its token. */
export async function GET(req: NextRequest) {
  if (!enabled()) return json({ error: 'Voting is not available right now.' }, 503);
  try {
    const db = serviceDb();
    if (!(await allow(db, `vote-key-ip:${hmac('ip', clientIp(req))}`, 600, 3600))) {
      return json({ error: 'Too many requests. Please try again later.' }, 429);
    }
    const session = await currentStudentSession(db);
    if (!session || !session.confirmed) {
      return json({ error: 'Please verify your identity first.', restart: true }, 401);
    }
    const spki = await electionPublicSpkiB64(session.electionId);
    if (!spki) return json({ error: 'Voting is not available right now.' }, 503);
    return json({ publicKey: spki, electionId: session.electionId });
  } catch {
    return json({ error: 'Voting is temporarily unavailable. Please try again later.' }, 503);
  }
}

/**
 * POST: blind-sign one student's blinded token.
 * Order: session -> identity confirmed -> eligibility -> sign -> atomic claim -> respond.
 * The claim happens last so a request that fails any check never consumes the student's right.
 * The server never sees the unblinded token and stores nothing that links the student to it.
 */
export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) return json({ error: 'Request rejected' }, 403);
  if (!enabled()) return json({ error: 'Voting is not available right now.' }, 503);

  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const parsed = blindedSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);

  let blinded: Uint8Array;
  try {
    blinded = new Uint8Array(Buffer.from(parsed.data.blinded, 'base64'));
  } catch {
    return json({ error: 'Invalid request' }, 400);
  }
  if (blinded.length !== RSA_2048_BYTES) return json({ error: 'Invalid request' }, 400);

  try {
    const db = serviceDb();
    if (!(await allow(db, `vote-token-ip:${hmac('ip', clientIp(req))}`, 600, 3600))) {
      return json({ error: 'Too many requests. Please try again later.' }, 429);
    }
    const session = await currentStudentSession(db);
    if (!session || !session.confirmed) {
      return json({ error: 'Your session has expired. Please verify again.', restart: true }, 401);
    }
    if (!(await eligibleProfile(db, session))) {
      return json({ error: 'Your ballot cannot be issued. Please contact the election organizer.' }, 403);
    }

    const keys = await loadElectionKeys(session.electionId);
    if (!keys) return json({ error: 'Voting is not available right now.' }, 503);

    // Sign BEFORE claiming: a signature that is never returned is harmless, and a crash here
    // leaves the student's right intact.
    const blindSig = await signBlindedToken(keys.privateKey, blinded);

    // Atomic one-per-student claim. Fails for ineligible, already-issued or closed elections.
    const { data: claimed, error } = await db.rpc('phase9_claim_ballot_token', {
      p_election: session.electionId,
      p_student: session.studentId,
    });
    if (error || claimed !== true) {
      return json({ error: 'Your ballot cannot be issued. Please contact the election organizer.' }, 403);
    }

    // Ends the verified session: one ballot per student, and the session cannot be reused to ask again.
    await db.rpc('revoke_student_session', { p_digest: session.digest });
    await clearCookie(SESSION_COOKIE);

    // Lets the browser confirm completion later without the submit request carrying any identity.
    // Best effort: if this fails the vote still works; staff would simply see the student as unconfirmed.
    try { await setCompletionCookie(session.studentId, session.electionId); } catch { /* non-fatal */ }

    return json({ signature: Buffer.from(blindSig).toString('base64') });
  } catch {
    return json({ error: 'Voting is temporarily unavailable. Please try again later.' }, 503);
  }
}
