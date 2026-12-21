'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import AuthShell from '@/components/auth/auth-shell';
import PasswordFields from '@/components/auth/password-fields';
import { passwordProblems } from '@/lib/password-policy';

export default function Page() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const valid = passwordProblems({ password, confirm }).length === 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/auth/update-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      const data = (await r.json().catch(() => ({}))) as { message?: string; error?: string };
      setMsg(r.ok ? { kind: 'ok', text: data.message || 'Password updated. Please sign in again.' } : { kind: 'err', text: data.error || 'Try again later.' });
      if (r.ok) { setPassword(''); setConfirm(''); }
    } catch {
      setMsg({ kind: 'err', text: 'Connection problem. Please try again.' });
    }
    setBusy(false);
  }

  const finished = msg?.kind === 'ok';
  return (
    <AuthShell variant="recovery">
      <span className="svx-pill">Account recovery</span>
      <h1 className="svx-title">Choose a new password</h1>
      <p className="svx-sub">Pick a strong password that only you know.</p>
      {!finished && (
        <form onSubmit={submit} className="svx-form" noValidate>
          <PasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} disabled={busy} autoFocus />
          {msg && <p className="svx-alert err" role="alert"><AlertCircle size={18} /><span>{msg.text}</span></p>}
          <button className="svx-btn" disabled={!valid || busy}>
            {busy ? <><Loader2 size={18} className="svx-spin" /> Saving…</> : 'Update password'}
          </button>
        </form>
      )}
      {finished && (
        <>
          <p className="svx-alert ok" role="status"><CheckCircle2 size={18} /><span>{msg.text}</span></p>
          <p className="svx-foot">
            <Link href="/admin/login" className="svx-small-link">Super Admin sign in</Link>
            <span aria-hidden="true">·</span>
            <Link href="/organizer/login" className="svx-small-link">Organizer sign in</Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
