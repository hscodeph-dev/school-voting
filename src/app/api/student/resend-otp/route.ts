import { NextRequest, NextResponse } from 'next/server';
import { checkOrigin } from '@/lib/auth-security';
import {
  CHALLENGE_COOKIE, CHALLENGE_COOKIE_TTL_SECONDS, MAX_REQUESTS_PER_HOUR, OTP_TTL_SECONDS, RESEND_COOLDOWN_SECONDS,
  allow, audit, clientIp, hmac, newToken, packChallenge, padResponse, readCookie, securityEvent, sendOtp,
  serviceDb, setCookie, unpackChallenge,
} from '@/lib/student-verification';

const IP_LIMIT_PER_HOUR = 600;
const GENERIC = 'If your details match an eligible student, a new 6-digit code has been sent to your registered school email.';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

type Candidate = { c_student: string; c_school: string; c_email: string };

export async function POST(req: NextRequest) {
  const started = Date.now();
  if (!checkOrigin(req)) return json({ error: 'Request rejected' }, 403);
  const challenge = unpackChallenge(await readCookie(CHALLENGE_COOKIE));
  if (!challenge) return json({ error: 'Your verification session has expired. Please start again.', restart: true }, 400);

  try {
    const db = serviceDb();
    if (!(await allow(db, `vid-ip:${hmac('ip', clientIp(req))}`, IP_LIMIT_PER_HOUR, 3600))) {
      await padResponse(started);
      return json({ error: 'Too many requests. Please try again later.' }, 429);
    }
    // Same bucket as the original request: 60-second cooldown and 3 codes per hour, server-side.
    if (!(await allow(db, `otp:${challenge.b}`, MAX_REQUESTS_PER_HOUR, 3600, RESEND_COOLDOWN_SECONDS))) {
      await padResponse(started);
      return json({ error: 'Please wait a minute before requesting another code, or try again later.' }, 429);
    }

    const next = { ...challenge, n: newToken(), x: Date.now() + CHALLENGE_COOKIE_TTL_SECONDS * 1000 };
    const { data: prior } = await db
      .from('verification_challenges').select('student_id,election_id')
      .eq('challenge_digest', hmac('challenge', challenge.n)).maybeSingle();

    if (prior) {
      const { data } = await db.rpc('otp_candidate', { p_election: prior.election_id, p_student: prior.student_id });
      const candidate: Candidate | null = Array.isArray(data) && data.length === 1 ? (data[0] as Candidate) : null;
      if (candidate) {
        const reserved = await db.rpc('reserve_student_otp', { p_student: candidate.c_student, p_election: prior.election_id });
        if (reserved.data === true) {
          const created = await db.rpc('create_otp_challenge', {
            p_student: candidate.c_student, p_election: prior.election_id,
            p_digest: hmac('challenge', next.n), p_ttl_seconds: OTP_TTL_SECONDS,
          });
          if (!created.error) {
            if (await sendOtp(candidate.c_email)) {
              await audit(db, candidate.c_school, 'student.otp_resent', candidate.c_student, { election_id: prior.election_id });
            } else {
              await securityEvent(db, candidate.c_school, 'student_otp_send_failed', 'warning', { election_id: prior.election_id });
            }
          }
        }
      }
    }
    await setCookie(CHALLENGE_COOKIE, packChallenge(next), CHALLENGE_COOKIE_TTL_SECONDS);
    await padResponse(started);
    return json({ ok: true, message: GENERIC });
  } catch {
    await padResponse(started);
    return json({ error: 'Verification is temporarily unavailable. Please try again later.' }, 503);
  }
}
