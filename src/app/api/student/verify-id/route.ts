import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkOrigin } from '@/lib/auth-security';
import {
  CHALLENGE_COOKIE, CHALLENGE_COOKIE_TTL_SECONDS, MAX_REQUESTS_PER_HOUR, OTP_TTL_SECONDS, RESEND_COOLDOWN_SECONDS,
  allow, audit, clientIp, hmac, newChallenge, normalizeStudentId, packChallenge, padResponse, securityEvent,
  sendOtp, serviceDb, setCookie,
} from '@/lib/student-verification';

const schema = z.object({ studentId: z.string().min(3).max(60), electionId: z.string().uuid() }).strict();
const IP_LIMIT_PER_HOUR = 600; // schools share one public IP; per-student limits do the real work
const GENERIC = 'If your details match an eligible student, a 6-digit code has been sent to your registered school email.';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

type Candidate = { c_student: string; c_school: string; c_email: string };

async function hasVoted(db: ReturnType<typeof serviceDb>, electionId: string, studentId: string) {
  const { data: election } = await db.from('elections').select('school_id').eq('id', electionId).eq('status', 'ongoing').maybeSingle();
  if (!election) return false;
  // Case-insensitive exact match: % _ and \ are escaped so they are not wildcards.
  const { data: student } = await db.from('students').select('id').eq('school_id', election.school_id)
    .ilike('student_id', studentId.replace(/[\\%_]/g, '\\$&')).maybeSingle();
  if (!student) return false;
  const { data } = await db.from('election_eligibility').select('ballot_completed')
    .eq('election_id', electionId).eq('student_id', student.id).maybeSingle();
  return data?.ballot_completed === true;
}

export async function POST(req: NextRequest) {
  const started = Date.now();
  if (!checkOrigin(req)) return json({ error: 'Request rejected' }, 403);
  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);
  const { studentId, electionId } = parsed.data;

  try {
    const db = serviceDb();
    if (!(await allow(db, `vid-ip:${hmac('ip', clientIp(req))}`, IP_LIMIT_PER_HOUR, 3600))) {
      await padResponse(started);
      return json({ error: 'Too many requests. Please try again later.' }, 429);
    }
    // Same bucket whether or not the student exists, so throttling reveals nothing.
    const bucket = hmac('bucket', `${electionId}|${normalizeStudentId(studentId)}`);
    if (!(await allow(db, `otp:${bucket}`, MAX_REQUESTS_PER_HOUR, 3600, RESEND_COOLDOWN_SECONDS))) {
      await padResponse(started);
      return json({ error: 'Please wait a minute before requesting another code, or try again later.' }, 429);
    }

    // Tell a student who has already finished voting (rate limits above also cover this check).
    if (await hasVoted(db, electionId, studentId.trim())) {
      await padResponse(started);
      return json({ alreadyVoted: true });
    }

    // One query applies: ongoing election, active enrollment, eligible, not already voted, identity provisioned.
    const { data } = await db.rpc('otp_candidate', { p_election: electionId, p_student_text: studentId });
    const candidate: Candidate | null = Array.isArray(data) && data.length === 1 ? (data[0] as Candidate) : null;

    const challenge = newChallenge(bucket, electionId);
    if (candidate) {
      const reserved = await db.rpc('reserve_student_otp', { p_student: candidate.c_student, p_election: electionId });
      if (reserved.data === true) {
        const created = await db.rpc('create_otp_challenge', {
          p_student: candidate.c_student, p_election: electionId,
          p_digest: hmac('challenge', challenge.n), p_ttl_seconds: OTP_TTL_SECONDS,
        });
        if (!created.error) {
          // A delivery failure never grants access; it is logged and the student sees the same generic message.
          if (await sendOtp(candidate.c_email)) {
            await audit(db, candidate.c_school, 'student.otp_requested', candidate.c_student, { election_id: electionId });
          } else {
            await securityEvent(db, candidate.c_school, 'student_otp_send_failed', 'warning', { election_id: electionId });
          }
        }
      }
    }
    // The cookie is always set, with the same shape, for real and unknown IDs.
    await setCookie(CHALLENGE_COOKIE, packChallenge(challenge), CHALLENGE_COOKIE_TTL_SECONDS);
    await padResponse(started);
    return json({ ok: true, message: GENERIC });
  } catch {
    await padResponse(started);
    return json({ error: 'Verification is temporarily unavailable. Please try again later.' }, 503);
  }
}
