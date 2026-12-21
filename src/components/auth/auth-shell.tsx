import Link from 'next/link';
import type { ReactNode } from 'react';
import { BarChart3, GraduationCap, KeyRound, ShieldCheck, Users } from 'lucide-react';

export type ShellVariant = 'admin' | 'organizer' | 'recovery';

const COPY: Record<ShellVariant, { title: string; text: string; points: { icon: typeof ShieldCheck; text: string }[] }> = {
  admin: {
    title: 'Run fair, transparent school elections.',
    text: 'Set up elections, manage students and candidates, and oversee every step from one place.',
    points: [
      { icon: ShieldCheck, text: 'Role-based access for every staff member' },
      { icon: BarChart3, text: 'Live view of turnout and voting progress' },
      { icon: KeyRound, text: 'Sign-ins and changes are recorded in an audit log' },
    ],
  },
  organizer: {
    title: 'Support your election, step by step.',
    text: 'Help manage candidates and eligible students for the elections you are assigned to.',
    points: [
      { icon: Users, text: 'Manage candidates and students for your elections' },
      { icon: BarChart3, text: 'See who has voted and who needs help' },
      { icon: ShieldCheck, text: 'Access limited to the elections assigned to you' },
    ],
  },
  recovery: {
    title: 'Get back into your account safely.',
    text: 'Recovery links are sent to the official email on your account and expire quickly.',
    points: [
      { icon: KeyRound, text: 'Choose a strong password only you know' },
      { icon: ShieldCheck, text: 'Old sessions stop working after a reset' },
      { icon: Users, text: 'Need help? Contact your Super Admin' },
    ],
  },
};

/** Split-screen frame shared by every staff sign-in and password page. Purely presentational. */
export default function AuthShell({ variant, children }: { variant: ShellVariant; children: ReactNode }) {
  const c = COPY[variant];
  return (
    <div className="svx-page">
      <aside className="svx-brand">
        <Link href="/" className="svx-logo" aria-label="School Voting home">
          <span className="svx-logo-mark"><GraduationCap size={24} /></span>
          <span>School Voting</span>
        </Link>
        <div className="svx-brand-body">
          <h2>{c.title}</h2>
          <p>{c.text}</p>
          <ul className="svx-points">
            {c.points.map(({ icon: Icon, text }) => (
              <li key={text}><span className="svx-point-icon"><Icon size={18} /></span><span>{text}</span></li>
            ))}
          </ul>
        </div>
        <p className="svx-brand-foot">Your School. Your Voice. Our Future.</p>
      </aside>
      <main className="svx-main">
        <div className="svx-card">{children}</div>
      </main>
    </div>
  );
}
