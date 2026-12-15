import Link from 'next/link';
import type { ReactNode } from 'react';
/** Organizer-facing shell. Same look as the admin shell; only the navigation differs. */
export default function StaffShell({ title, children, role }: { title: string; children: ReactNode; role: string }) {
  return (
    <main style={{ minHeight: '100vh', background: '#f4f8fd', fontFamily: 'Arial, Helvetica, sans-serif', color: '#08265f' }}>
      <header style={{ background: '#0b2a5b', color: '#fff', padding: '14px 24px', display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', justifyContent: 'space-between' }}>
        <strong>🎓 School Voting · {role}</strong>
        <nav style={{ display: 'flex', gap: 14, fontSize: 14 }}>
          <Link style={{ color: '#fff' }} href="/organizer/dashboard">Dashboard</Link>
          <Link style={{ color: '#fff' }} href="/organizer/elections">My elections</Link>
        </nav>
      </header>
      <div style={{ maxWidth: 1150, margin: '0 auto', padding: 24 }}>
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}
