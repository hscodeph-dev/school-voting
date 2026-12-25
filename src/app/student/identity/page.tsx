import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { currentStudentSession, eligibleProfile, serviceDb } from '@/lib/student-verification';
import Stepper from '../_components/stepper';
import IdentityActions from '../_components/identity-actions';
import '../_components/student-flow.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Confirm Identity | School Voting', robots: { index: false, follow: false } };

export default async function Page() {
  // Same server-side flag the ballot API uses. Voting stays off unless it is exactly 'true'.
  const votingEnabled = process.env.PHASE9_VOTING_ENABLED === 'true';
  let session = null, profile = null, electionTitle = '';
  let photoUrl = '';
  try {
    const db = serviceDb();
    session = await currentStudentSession(db);
    if (session) {
      profile = await eligibleProfile(db, session);
      const { data } = await db.from('elections').select('title').eq('id', session.electionId).maybeSingle();
      electionTitle = data?.title ?? '';
      if (profile) {
        // Only reached with a verified session, so the photo belongs to the person who entered the email code.
        const { data: student } = await db.from('students').select('photo_path')
          .eq('id', session.studentId).eq('school_id', session.schoolId).maybeSingle();
        if (student?.photo_path) {
          const signed = await db.storage.from('student-photos').createSignedUrl(student.photo_path, 300);
          photoUrl = signed.data?.signedUrl ?? '';
        }
      }
    }
  } catch { /* handled below */ }
  // No valid verified session (or no longer eligible): nothing about any student is shown.
  if (!session || !profile) redirect('/student/verify');

  const avatar = photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="svf-avatar" src={photoUrl} alt={`Photo of ${profile.fullName}`} width={112} height={112} />
  ) : (
    <Image className="svf-avatar" src="/student/default-avatar.png" alt="" width={112} height={112} priority />
  );

  return (
    <main className="svf-page">
      <section className="svf-card">
        <p className="svf-brand">🎓 School Voting</p>
        <p className="svf-tag">Your School. Your Voice. Our Future.</p>
        <Stepper step={3} />
        {session.confirmed ? (
          <>
            <h1>Identity Confirmed</h1>
            {avatar}
            <p className="svf-info" role="status">
              Thank you, {profile.fullName}. Your identity for <strong>{electionTitle || 'this election'}</strong> is confirmed.
              {votingEnabled
                ? ' You can now choose your candidates.'
                : ' Online voting is not enabled in this development preview yet, so no ballot can be cast.'}
            </p>
            <Link className="svf-btn link" href="/vote-now">
              {votingEnabled ? 'Continue to Ballot' : 'View Ballot (preview only)'}
            </Link>
          </>
        ) : (
          <>
            <h1>Identity Successfully Verified</h1>
            {avatar}
            <table className="svf-details">
              <tbody>
                <tr><th>Election</th><td>{electionTitle || '—'}</td></tr>
                <tr><th>Student ID</th><td>{profile.studentCode}</td></tr>
                <tr><th>Full Name</th><td>{profile.fullName}</td></tr>
                <tr><th>Grade</th><td>{profile.grade || '—'}</td></tr>
                <tr><th>Section</th><td>{profile.section || '—'}</td></tr>
                <tr><th>Eligibility Status</th><td><span className="svf-badge">Eligible to vote</span></td></tr>
              </tbody>
            </table>
            <p><strong>Is this your student information?</strong></p>
            <IdentityActions />
          </>
        )}
        <div className="svf-links"><Link href="/">Return to Homepage</Link></div>
      </section>
    </main>
  );
}
