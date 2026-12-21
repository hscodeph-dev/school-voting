'use client';
import { useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2, Mail } from 'lucide-react';
import AuthShell from '@/components/auth/auth-shell';

export default function Page() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/auth/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) });
      const data = (await r.json().catch(() => ({}))) as { message?: string; error?: string };
      setMsg(r.ok ? { kind: 'ok', text: data.message || 'If the account exists, recovery instructions will be sent.' } : { kind: 'err', text: data.error || 'Try again later.' });
    } catch {
      setMsg({ kind: 'err', text: 'Connection problem. Please try again.' });
    }
    setBusy(false);
  }

  return (
    <AuthShell variant="recovery">
      <span className="svx-pill">Account recovery</span>
      <h1 className="svx-title">Reset your password</h1>
      <p className="svx-sub">Enter the official email on your account and we will send recovery instructions.</p>
      <form onSubmit={submit} className="svx-form">
        <div className="svx-field">
          <label htmlFor={`${id}-email`}>Official email</label>
          <div className="svx-input-wrap">
            <Mail size={18} className="svx-input-icon" aria-hidden="true" />
            <input id={`${id}-email`} type="email" className="svx-input" required autoFocus autoComplete="email" value={email} disabled={busy}
              onChange={(e) => setEmail(e.target.value)} placeholder="name@school.edu" />
          </div>
        </div>
        {msg && (
          <p className={`svx-alert ${msg.kind}`} role={msg.kind === 'err' ? 'alert' : 'status'}>
            {msg.kind === 'ok' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}<span>{msg.text}</span>
          </p>
        )}
        <button className="svx-btn" disabled={busy || email.trim().length < 5}>
          {busy ? <><Loader2 size={18} className="svx-spin" /> Sending…</> : 'Send recovery instructions'}
        </button>
      </form>
      <p className="svx-foot">
        <Link href="/admin/login" className="svx-small-link">Super Admin sign in</Link>
        <span aria-hidden="true">·</span>
        <Link href="/organizer/login" className="svx-small-link">Organizer sign in</Link>
      </p>
    </AuthShell>
  );
}
