'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useSyncExternalStore} from 'react';
import {CircleCheck, ShieldCheck, Trophy} from 'lucide-react';
import {wasSubmitted} from '@/lib/voting/ballot-draft';
import './voting-flow.css';

// Shows success only when this tab's submission was confirmed by the server. It never shows
// which candidates were chosen and is not linked to any ballot.
export default function VoteConfirmation() {
  const router = useRouter();
  // Read the flag from sessionStorage without a state update in an effect. The server render
  // sees "not submitted", so nothing is shown until the browser confirms the submission.
  const submitted = useSyncExternalStore(
    () => () => {},
    () => wasSubmitted(),
    () => false,
  );

  useEffect(() => {
    if (!submitted) router.replace('/');
  }, [submitted, router]);

  if (!submitted) return null;

  return (
    <div className="vf">
      <header className="vf-top">
        <div className="vf-brand"><span className="vf-brand-mark"><ShieldCheck size={18} /></span> School Voting</div>
      </header>
      <div className="vf-wrap">
        <section className="vf-card vf-done">
          <svg className="vf-confetti" viewBox="0 0 320 60" aria-hidden="true" focusable="false">
            <g fill="#0866f5"><rect x="28" y="8" width="6" height="12" rx="2" transform="rotate(-20 31 14)" /><circle cx="78" cy="14" r="3" /><rect x="120" y="6" width="5" height="10" rx="2" transform="rotate(15 122 11)" /></g>
            <g fill="#ff9f1c"><circle cx="200" cy="10" r="3" /><rect x="250" y="8" width="6" height="12" rx="2" transform="rotate(25 253 14)" /><circle cx="290" cy="18" r="2.5" /></g>
            <g fill="#1f9d55"><rect x="60" y="34" width="5" height="10" rx="2" transform="rotate(40 62 39)" /><circle cx="150" cy="40" r="2.5" /><rect x="230" y="36" width="5" height="10" rx="2" transform="rotate(-35 232 41)" /></g>
          </svg>
          <div className="vf-check"><CircleCheck size={56} strokeWidth={2.2} /></div>
          <h1 style={{color: 'var(--navy)', fontSize: 26}}>Your Vote Has Been Successfully Submitted!</h1>
          <p className="vf-sub" style={{marginTop: 10}}>Thank you for participating in your school&apos;s election.</p>
          <div className="vf-secure"><ShieldCheck size={18} /> Your ballot has been recorded anonymously.</div>
          <div className="vf-sub" style={{display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'center'}}>
            <Trophy size={18} /> Every vote counts. Together we build a better school.
          </div>
          <div className="vf-actions">
            <Link className="primary" href="/live-results">View Live Results</Link>
            <Link className="secondary" href="/">Return to Homepage</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
