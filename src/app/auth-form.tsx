'use client';
import { useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, User } from 'lucide-react';
import AuthShell from '@/components/auth/auth-shell';

type Portal = 'admin' | 'organizer';

const COPY: Record<Portal, { badge: string; sub: string; other: { href: string; label: string } }> = {
  admin: {
    badge: 'Super Admin',
    sub: 'Sign in to manage elections, students and organizers.',
    other: { href: '/organizer/login', label: 'Election organizer? Sign in here' },
  },
  organizer: {
    badge: 'Election Organizer',
    sub: 'Sign in to support the elections assigned to you.',
    other: { href: '/admin/login', label: 'Super Admin? Sign in here' },
  },
};

export default function AuthForm({ portal }: { portal: Portal }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const id = useId();
  const c = COPY[portal];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portal, username: username.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; redirect?: string };
      if (!res.ok || !data.redirect) { setMessage(data.error || 'Sign in failed. Please try again.'); setBusy(false); return; }
      window.location.assign(data.redirect); // keep the button busy while the next page loads
    } catch {
      setMessage('Connection problem. Please check your internet and try again.');
      setBusy(false);
    }
  }

  return (
    <AuthShell variant={portal}>
      <span className="svx-pill">{c.badge}</span>
      <h1 className="svx-title">Welcome back</h1>
      <p className="svx-sub">{c.sub}</p>

      <form onSubmit={submit} className="svx-form" noValidate>
        <div className="svx-field">
          <label htmlFor={`${id}-user`}>Username</label>
          <div className="svx-input-wrap">
            <User size={18} className="svx-input-icon" aria-hidden="true" />
            <input id={`${id}-user`} name="username" className="svx-input" autoComplete="username" autoCapitalize="none" spellCheck={false}
              required autoFocus value={username} disabled={busy} onChange={(e) => setUsername(e.target.value)} placeholder="Enter your username" />
          </div>
        </div>

        <div className="svx-field">
          <div className="svx-label-row">
            <label htmlFor={`${id}-pw`}>Password</label>
            <Link href="/forgot-password" className="svx-small-link">Forgot password?</Link>
          </div>
          <div className="svx-input-wrap">
            <Lock size={18} className="svx-input-icon" aria-hidden="true" />
            <input id={`${id}-pw`} name="password" className="svx-input has-toggle" type={show ? 'text' : 'password'} autoComplete="current-password"
              required value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" />
            <button type="button" className="svx-toggle" onClick={() => setShow(!show)} aria-pressed={show}
              aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {message && <p className="svx-alert err" role="alert"><AlertCircle size={18} /><span>{message}</span></p>}

        <button className="svx-btn" disabled={busy || username.trim().length < 3 || password.length === 0}>
          {busy ? <><Loader2 size={18} className="svx-spin" /> Signing in…</> : <>Sign in <ArrowRight size={18} /></>}
        </button>
      </form>

      <div className="svx-divider"><span>or</span></div>
      <Link href={c.other.href} className="svx-alt">{c.other.label}</Link>

      <p className="svx-foot">
        <Link href="/" className="svx-small-link"><ArrowLeft size={14} /> Return to homepage</Link>
      </p>
      <p className="svx-note">Authorized personnel only. Sign-in activity is recorded.</p>
    </AuthShell>
  );
}
