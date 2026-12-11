import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { CHALLENGE_COOKIE, readCookie, unpackChallenge } from '@/lib/student-verification';
import Stepper from '../_components/stepper';
import OtpForm from '../_components/otp-form';
import '../_components/student-flow.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Email Verification | School Voting', robots: { index: false, follow: false } };

export default async function Page() {
  // Only browsers that just submitted a Student ID have this signed cookie (it looks identical for unknown IDs).
  if (!unpackChallenge(await readCookie(CHALLENGE_COOKIE))) redirect('/student/verify');
  return (
    <main className="svf-page">
      <section className="svf-card">
        <p className="svf-brand">🎓 School Voting</p>
        <p className="svf-tag">Your School. Your Voice. Our Future.</p>
        <Stepper step={2} />
        <h1>Email OTP Verification</h1>
        <p>If your details match an eligible student, we sent a 6-digit code to your registered school email. Enter it below.</p>
        <OtpForm />
        <div className="svf-links">
          <Link href="/contact-us">Contact Organizer</Link>
          <Link href="/student/verify">Use a different Student ID</Link>
          <Link href="/">Return to Homepage</Link>
        </div>
      </section>
    </main>
  );
}
