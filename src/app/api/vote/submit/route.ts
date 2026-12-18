import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { checkOrigin } from '@/lib/auth-security';
import { clearCookie, serviceDb } from '@/lib/student-verification';
import { VOTE_COOKIE, VOTING_DISABLED_MESSAGE, tokenHash, votingEnabled } from '@/lib/voting';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const schema = z.object({
  selections: z.array(z.object({ position_id: z.string().uuid(), candidate_id: z.string().uuid() }).strict()).max(200),
}).strict();

/** Maps database rule failures to safe, generic messages. No ballot content is ever echoed. */
function userMessage(detail: string): { message: string; status: number } {
  if (detail.includes('voting_closed')) return { message: 'Voting is closed for this election.', status: 403 };
  if (detail.includes('invalid_token')) return { message: 'Your ballot session is no longer valid. Please verify again.', status: 403 };
  return { message: 'Your selections could not be accepted. Please review your ballot and try again.', status: 400 };
}

export async function POST(req: NextRequest) {
  if (!votingEnabled()) return json({ error: VOTING_DISABLED_MESSAGE }, 503);
  if (!checkOrigin(req)) return json({ error: 'Request rejected' }, 403);

  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return json({ error: 'Your selections could not be accepted. Please review your ballot and try again.' }, 400);

  const token = (await cookies()).get(VOTE_COOKIE)?.value;
  if (!token || token.length > 100) return json({ error: 'Your ballot session is no longer valid. Please verify again.' }, 403);

  try {
    const db = serviceDb();
    const { data, error } = await db.rpc('submit_ballot', {
      p_token_hash: tokenHash(token),
      p_selections: parsed.data.selections,
    });
    // The token is removed only when a ballot is accepted, so a rejected attempt can be corrected and resent.
    if (error) {
      const { message, status } = userMessage(error.message ?? '');
      return json({ error: message }, status);
    }
    await clearCookie(VOTE_COOKIE);
    // The receipt is the random ballot id. It is not linked to the student in any stored row.
    return json({ ok: true, receipt: data });
  } catch {
    return json({ error: 'Voting is temporarily unavailable. Please try again later.' }, 503);
  }
}
