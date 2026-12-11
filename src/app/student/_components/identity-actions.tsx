'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function IdentityActions() {
  const router = useRouter();
  const [busy, setBusy] = useState<'yes' | 'no' | ''>('');
  const [error, setError] = useState('');

  async function answer(confirm: boolean) {
    setBusy(confirm ? 'yes' : 'no'); setError('');
    try {
      const res = await fetch('/api/student/confirm-identity', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.next) { router.replace(data.next); router.refresh(); return; }
      if (data.restart) { router.replace('/student/verify'); return; }
      setError(data.error || 'Something went wrong. Please try again.');
    } catch {
      setError('Connection problem. Please try again.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="svf-row">
      <button className="svf-btn" disabled={!!busy} onClick={() => answer(true)}>
        {busy === 'yes' ? 'Confirming…' : 'Yes, This Is Me'}
      </button>
      <button className="svf-btn danger" disabled={!!busy} onClick={() => answer(false)}>
        {busy === 'no' ? 'Ending session…' : 'No, This Is Not Me'}
      </button>
      <Link className="svf-btn alt" style={{ textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' }} href="/contact-us">
        Contact Election Organizer
      </Link>
      <p className="svf-err" role="alert">{error}</p>
    </div>
  );
}
