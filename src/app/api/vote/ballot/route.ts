import { NextRequest, NextResponse } from 'next/server';
import {
  allow, clientIp, currentStudentSession, eligibleProfile, hmac, serviceDb,
} from '@/lib/student-verification';
import { loadBallotOptions } from '@/lib/voting/ballot-options';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** The ballot for the verified student's own election. Reads only; nothing here records a vote. */
export async function GET(req: NextRequest) {
  try {
    const db = serviceDb();
    if (!(await allow(db, `vote-ballot-ip:${hmac('ip', clientIp(req))}`, 1200, 3600))) {
      return json({ error: 'Too many requests. Please try again later.' }, 429);
    }
    const session = await currentStudentSession(db);
    if (!session || !session.confirmed) {
      return json({ error: 'Please verify your identity first.', restart: true }, 401);
    }
    const profile = await eligibleProfile(db, session);
    if (!profile) return json({ error: 'Your eligibility could not be confirmed.', restart: true }, 403);

    const { data: elig } = await db.from('election_eligibility')
      .select('ballot_token_issued')
      .eq('election_id', session.electionId).eq('student_id', session.studentId)
      .maybeSingle();

    const options = await loadBallotOptions(db, session.electionId);
    if (!options) return json({ error: 'This election could not be found.' }, 404);

    return json({
      votingEnabled: process.env.PHASE9_VOTING_ENABLED === 'true',
      // Only the student's own profile, and only for their own verified session.
      profile: {
        fullName: profile.fullName,
        studentCode: profile.studentCode,
        grade: profile.grade,
        section: profile.section,
      },
      // The student's own status: true once their one ballot token has been issued.
      issued: !!elig?.ballot_token_issued,
      ...options,
    });
  } catch {
    return json({ error: 'Voting is temporarily unavailable. Please try again later.' }, 503);
  }
}
