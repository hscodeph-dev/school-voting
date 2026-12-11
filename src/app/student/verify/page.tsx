import Link from 'next/link';
import type { Metadata } from 'next';
import { serviceDb } from '@/lib/student-verification';
import Stepper from '../_components/stepper';
import VerifyForm from '../_components/verify-form';
import '../_components/student-flow.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Student ID Verification | School Voting', robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ election?: string; rejected?: string }> }) {
  const sp = await searchParams;
  let elections: { id: string; title: string }[] = [];
  let unavailable = false;
  try {
    const { data, error } = await serviceDb().from('elections').select('id,title').eq('status', 'ongoing').order('starts_at', { ascending: true }).limit(50);
    if (error) unavailable = true; else elections = data ?? [];
  } catch { unavailable = true; }

  return (
    <main className="svf-page">
      <section className="svf-card">
        <p className="svf-brand">🎓 School Voting</p>
        <p className="svf-tag">Your School. Your Voice. Our Future.</p>
        <Stepper step={1} />
        <h1>Student ID Verification</h1>
        <p>Select the election and enter your Student ID. We will email a 6-digit code to your registered school email.</p>
        {sp.rejected && <p className="svf-info" role="status">Your session was ended. Start again, or contact the election organizer if your details are wrong.</p>}
        {unavailable ? (
          <p className="svf-note" role="alert">Verification is temporarily unavailable. Please try again later or contact the election organizer.</p>
        ) : elections.length === 0 ? (
          <p className="svf-note" role="status">There is no election open for voting right now.</p>
        ) : (
          <VerifyForm elections={elections} defaultElection={sp.election ?? ''} />
        )}
        <p className="svf-small">Development preview. Use fictional test students only.</p>
        <div className="svf-links"><Link href="/contact-us">Contact Organizer</Link><Link href="/">Return to Homepage</Link></div>
      </section>
    </main>
  );
}
