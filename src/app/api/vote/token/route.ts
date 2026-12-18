import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { checkOrigin } from '@/lib/auth-security';
import { currentStudentSession, serviceDb, setCookie } from '@/lib/student-verification';
import { VOTE_COOKIE, VOTE_TOKEN_TTL_SECONDS, VOTING_DISABLED_MESSAGE, tokenHash, votingEnabled } from '@/lib/voting';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * Issues one ballot token to a student whose verified session is confirmed.
 * The plaintext token goes only into an HTTP-only cookie; the database keeps its hash.
 */
export async function POST(req: NextRequest) {
  if (!votingEnabled()) return json({ error: VOTING_DISABLED_MESSAGE }, 503);
  if (!checkOrigin(req)) return json({ error: 'Request rejected' }, 403);
  try {
    const db = serviceDb();
    const session = await currentStudentSession(db);
    if (!session || !session.confirmed) return json({ error: 'Please verify your identity first.' }, 401);

    const token = randomBytes(32).toString('base64url');
    const { error } = await db.rpc('issue_voting_token', {
      p_election: session.electionId,
      p_student: session.studentId,
      p_token_hash: tokenHash(token),
    });
    if (error) {
      // Not eligible, already issued, or voting closed. The message is generic on purpose.
      return json({ error: 'A ballot cannot be issued for this election right now. Contact your organizer.' }, 403);
    }
    await setCookie(VOTE_COOKIE, token, VOTE_TOKEN_TTL_SECONDS);
    return json({ ok: true });
  } catch {
    return json({ error: 'Voting is temporarily unavailable. Please try again later.' }, 503);
  }
}
