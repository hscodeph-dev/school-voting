'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Counts = { activeStudents: number; provisioned: number };
type Result = { created: number; linked: number; conflicts: number; failed: number; remaining: number };

export default function ProvisionPanel({ initial }: { initial: Counts }) {
  const router = useRouter();
  const [counts, setCounts] = useState<Counts>(initial);
  const [result, setResult] = useState<Result | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true); setMessage(''); setResult(null);
    try {
      const res = await fetch('/api/admin/students/provision', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      });
      if (res.status === 401) { router.push('/admin/login'); return; }
      const data = await res.json();
      if (!res.ok) { setMessage(data.error || 'Provisioning failed.'); return; }
      setResult(data);
      const fresh = await fetch('/api/admin/students/provision', { cache: 'no-store' });
      if (fresh.ok) setCounts(await fresh.json());
    } catch {
      setMessage('Connection error.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <p>Active students: <strong>{counts.activeStudents}</strong> · Identities ready: <strong>{counts.provisioned}</strong></p>
      <button onClick={run} disabled={busy}
        style={{ background: '#0866f5', color: 'white', border: 0, borderRadius: 8, padding: '12px 18px', fontWeight: 700, cursor: 'pointer' }}>
        {busy ? 'Provisioning…' : 'Provision next batch (up to 100)'}
      </button>
      <p role="status">{message}</p>
      {result && (
        <ul>
          <li>New identities created: {result.created}</li>
          <li>Existing identities linked: {result.linked}</li>
          <li>Conflicts skipped (staff email or duplicate): {result.conflicts}</li>
          <li>Failed: {result.failed}</li>
          <li>Still waiting: {result.remaining}{result.remaining > 0 ? ' — click again to continue' : ''}</li>
        </ul>
      )}
      <small>No emails are sent by this step. Students only receive a code when they start verification during an ongoing election.</small>
    </section>
  );
}
