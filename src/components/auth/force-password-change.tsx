'use client';
import { useState, type FormEvent } from 'react';
import { CheckCircle2, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { passwordProblems } from '@/lib/password-policy';
import PasswordFields from './password-fields';

/** A full page load on purpose: the organizer layout runs on the server and must see the new password state. */
const hardNavigate = (path: string) => { window.location.href = path; };

/**
 * Full-screen window shown to an organizer who signed in with a temporary password.
 * The page behind it is not rendered at all (see src/app/organizer/layout.tsx), so nothing can be reached around it.
 * It has no close button and ignores Escape on purpose: choosing a password is required.
 */
export default function ForcePasswordChange({ fullName, username }: { fullName: string; username: string }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const valid = passwordProblems({ password, confirm, username }).length === 0;
  const firstName = fullName.trim().split(/\s+/)[0] || 'there';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ password, confirm }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        if (res.status === 401) { hardNavigate('/organizer/login'); return; }
        setError(data.error || 'Your password could not be updated. Please try again.');
        setBusy(false);
        return;
      }
      setDone(true);
      setTimeout(() => hardNavigate('/organizer/dashboard'), 1100);
    } catch {
      setError('Connection problem. Please check your internet and try again.');
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    hardNavigate('/organizer/login');
  }

  return (
    <div className="svx-backdrop">
      <div className="svx-modal" role="dialog" aria-modal="true" aria-labelledby="svx-fp-title" aria-describedby="svx-fp-desc">
        {done ? (
          <div className="svx-done" role="status">
            <CheckCircle2 size={44} />
            <h1 id="svx-fp-title">Password updated</h1>
            <p id="svx-fp-desc">Taking you to your dashboard…</p>
          </div>
        ) : (
          <>
            <span className="svx-modal-icon"><ShieldCheck size={26} /></span>
            <h1 id="svx-fp-title">Set your new password</h1>
            <p id="svx-fp-desc" className="svx-sub">
              Welcome, {firstName}. You signed in with a temporary password. Choose your own password to continue to your dashboard.
            </p>
            <form onSubmit={submit} noValidate>
              <PasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm}
                username={username} disabled={busy} autoFocus />
              {error && <p className="svx-alert err" role="alert"><AlertCircle size={18} /><span>{error}</span></p>}
              <button className="svx-btn" disabled={!valid || busy}>
                {busy ? <><Loader2 size={18} className="svx-spin" /> Saving…</> : 'Save and continue'}
              </button>
            </form>
            <button type="button" className="svx-link-btn" onClick={signOut} disabled={busy}>Sign out instead</button>
          </>
        )}
      </div>
    </div>
  );
}
