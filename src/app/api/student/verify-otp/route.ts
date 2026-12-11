import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkOrigin } from '@/lib/auth-security';
import {
  CHALLENGE_COOKIE, allow, audit, checkOtp, clearCookie, clientIp, hmac, issueSession, padResponse, readCookie,
  securityEvent, serviceDb, unpackChallenge,
} from '@/lib/student-verification';

const schema = z.object({ code: z.string().regex(/^\d{6}$/) }).strict();
const IP_LIMIT_PER_HOUR = 1200;
const FAIL = 'The code is invalid or has expired. Request a new code if needed.';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: NextRequest) {
  const started = Date.now();
  if (!checkOrigin(req)) return json({ error: 'Request rejected' }, 403);
  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return json({ error: 'Enter the 6-digit code from your email.' }, 400);
  const { code } = parsed.data;

  const challenge = unpackChallenge(await readCookie(CHALLENGE_COOKIE));
  if (!challenge) return json({ error: 'Your verification session has expired. Please start again.', restart: true }, 400);

  try {
    const db = serviceDb();
    if (!(await allow(db, `vid-ip:${hmac('ip', clientIp(req))}`, IP_LIMIT_PER_HOUR, 3600))) {
      await padResponse(started);
      return json({ error: 'Too many requests. Please try again later.' }, 429);
    }
    // Volume cap per identifier (also applies to unknown IDs, so it reveals nothing).
    if (!(await allow(db, `otpv:${challenge.b}`, 20, 3600))) {
      await padResponse(started);
      return json({ error: FAIL }, 400);
    }

    const digest = hmac('challenge', challenge.n);
    // Atomic: counts this attempt and refuses once 5 are used, the code expired or it was already consumed.
    const { data: attempt } = await db.rpc('register_otp_attempt', { p_digest: digest });
    const row = Array.isArray(attempt) ? attempt[0] : null;
    if (!row?.r_ok) { await padResponse(started); return json({ error: FAIL }, 400); }

    const studentId: string = row.r_student;
    const electionId: string = row.r_election;
    const [{ data: student }, { data: identity }] = await Promise.all([
      db.from('students').select('school_id,school_email').eq('id', studentId).maybeSingle(),
      db.from('student_identities').select('auth_user_id').eq('student_id', studentId).maybeSingle(),
    ]);
    if (!student || !identity) { await padResponse(started); return json({ error: FAIL }, 400); }

    // Verified by Supabase Auth; the code is never stored or logged here.
    const authUserId = await checkOtp(student.school_email, code);
    if (!authUserId || authUserId !== identity.auth_user_id) {
      await audit(db, student.school_id, 'student.otp_failed', studentId, { election_id: electionId });
      await padResponse(started);
      return json({ error: FAIL }, 400);
    }
    // One-time use: exactly one request can consume the challenge (replay / concurrent-request protection).
    const consumed = await db.rpc('consume_otp_challenge', { p_digest: digest });
    if (consumed.data !== true) { await padResponse(started); return json({ error: FAIL }, 400); }

    // Eligibility is re-checked now, at the moment access is granted.
    const { data: still } = await db.rpc('otp_candidate', { p_election: electionId, p_student: studentId });
    if (!Array.isArray(still) || still.length !== 1) {
      await securityEvent(db, student.school_id, 'student_ineligible_after_otp', 'info', { election_id: electionId });
      await padResponse(started);
      return json({ error: FAIL }, 400);
    }
    if (!(await issueSession(db, studentId, electionId))) {
      await padResponse(started);
      return json({ error: 'Verification is temporarily unavailable. Please try again later.' }, 503);
    }
    await clearCookie(CHALLENGE_COOKIE);
    await audit(db, student.school_id, 'student.otp_verified', studentId, { election_id: electionId });
    await padResponse(started);
    return json({ ok: true, next: '/student/identity' });
  } catch {
    await padResponse(started);
    return json({ error: 'Verification is temporarily unavailable. Please try again later.' }, 503);
  }
}
