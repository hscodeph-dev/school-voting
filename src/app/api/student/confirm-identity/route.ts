import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkOrigin } from '@/lib/auth-security';
import {
  SESSION_COOKIE, SESSION_TTL_SECONDS, allow, audit, clearCookie, clientIp, currentStudentSession, eligibleProfile,
  hmac, newToken, serviceDb, setCookie,
} from '@/lib/student-verification';

const schema = z.object({ confirm: z.boolean() }).strict();
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return json({ error: 'Request rejected' }, 403);
  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);

  try {
    const db = serviceDb();
    if (!(await allow(db, `vid-ip:${hmac('ip', clientIp(req))}`, 1200, 3600))) {
      return json({ error: 'Too many requests. Please try again later.' }, 429);
    }
    const session = await currentStudentSession(db);
    if (!session) return json({ error: 'Your session has expired. Please verify again.', restart: true }, 401);

    // "No, this is not me": terminate authorization immediately.
    if (!parsed.data.confirm) {
      await db.rpc('revoke_student_session', { p_digest: session.digest });
      await clearCookie(SESSION_COOKIE);
      await audit(db, session.schoolId, 'student.identity_rejected', session.studentId, { election_id: session.electionId });
      return json({ ok: true, next: '/student/verify?rejected=1' });
    }
    if (session.confirmed) return json({ ok: true, next: '/student/identity' }); // idempotent

    if (!(await eligibleProfile(db, session))) {
      await db.rpc('revoke_student_session', { p_digest: session.digest });
      await clearCookie(SESSION_COOKIE);
      return json({ error: 'Your eligibility could not be confirmed. Please contact the election organizer.', restart: true }, 403);
    }
    // Rotate the cookie token: the old token stops working, so a replayed request fails.
    const fresh = newToken();
    const rotated = await db.rpc('confirm_student_session', {
      p_old_digest: session.digest, p_new_digest: hmac('session', fresh), p_ttl_seconds: SESSION_TTL_SECONDS,
    });
    if (rotated.data !== true) {
      await clearCookie(SESSION_COOKIE);
      return json({ error: 'Your session has expired. Please verify again.', restart: true }, 409);
    }
    await setCookie(SESSION_COOKIE, fresh, SESSION_TTL_SECONDS);
    await audit(db, session.schoolId, 'student.identity_confirmed', session.studentId, { election_id: session.electionId });
    return json({ ok: true, next: '/student/identity' });
  } catch {
    return json({ error: 'Verification is temporarily unavailable. Please try again later.' }, 503);
  }
}
