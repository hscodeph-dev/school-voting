import { NextRequest, NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/voting/request-origin';
import {
  allow, clearCookie, clientIp, hmac, readCookie, serviceDb,
} from '@/lib/student-verification';
import { COMPLETE_COOKIE } from '@/lib/voting/completion-cookie';
import { verifyCompletion } from '@/lib/voting/completion-token';

export const runtime = 'nodejs';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * POST: the student's browser confirms its ballot was accepted. Marks the student "complete" so staff can tell
 * finished students from failed ones. This is a SEPARATE request from /api/vote/submit: submit carries no
 * student identity, and this one carries no ballot, token or selection. Idempotent.
 */
export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) return json({ error: 'Request rejected' }, 403);
  try {
    const db = serviceDb();
    if (!(await allow(db, `vote-complete-ip:${hmac('ip', clientIp(req))}`, 600, 3600))) {
      return json({ error: 'Too many requests. Please try again later.' }, 429);
    }
    const who = verifyCompletion((p) => hmac('vote-complete', p), await readCookie(COMPLETE_COOKIE));
    if (!who) return json({ error: 'There is nothing to confirm.' }, 401);

    const { error } = await db.rpc('phase9_complete_ballot', { p_election: who.electionId, p_student: who.studentId });
    if (error) return json({ error: 'Could not confirm right now. Please try again.' }, 503);

    await clearCookie(COMPLETE_COOKIE);
    return json({ ok: true });
  } catch {
    return json({ error: 'Could not confirm right now. Please try again.' }, 503);
  }
}
