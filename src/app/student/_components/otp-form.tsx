'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

const COOLDOWN = 60;

export default function OtpForm() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [left, setLeft] = useState(COOLDOWN);

  // Countdown is cosmetic: the 60-second cooldown and 3-per-hour cap are enforced by the server.
  useEffect(() => {
    const sent = Number(sessionStorage.getItem('sv_otp_sent_at')) || Date.now();
    const tick = () => setLeft(Math.max(0, COOLDOWN - Math.floor((Date.now() - sent) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const restart = useCallback(() => router.replace('/student/verify'), [router]);

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(''); setInfo('');
    try {
      const res = await fetch('/api/student/verify-otp', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.next) { sessionStorage.removeItem('sv_otp_sent_at'); router.replace(data.next); return; }
      if (data.restart) { restart(); return; }
      setError(data.error || 'The code is invalid or has expired.');
      setCode('');
    } catch {
      setError('Connection problem. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setResending(true); setError(''); setInfo('');
    try {
      const res = await fetch('/api/student/resend-otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const data = await res.json().catch(() => ({}));
      if (data.restart) { restart(); return; }
      if (!res.ok) { setError(data.error || 'Unable to resend the code.'); return; }
      sessionStorage.setItem('sv_otp_sent_at', String(Date.now()));
      setLeft(COOLDOWN);
      setCode('');
      setInfo(data.message || 'A new code was requested.');
    } catch {
      setError('Connection problem. Please try again.');
    } finally {
      setResending(false);
    }
  }

  return (
    <>
      <form className="svf-form" onSubmit={verify} noValidate>
        <label>
          6-digit code
          <input className="svf-code" value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                 pattern="[0-9]{6}" aria-describedby="otp-help" placeholder="••••••"
                 onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required />
        </label>
        <button className="svf-btn" disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify Code'}</button>
        <p className="svf-err" role="alert">{error}</p>
        <p className="svf-ok" role="status">{info}</p>
      </form>
      <button type="button" className="svf-btn alt" onClick={resend} disabled={left > 0 || resending}>
        {resending ? 'Sending…' : left > 0 ? `Resend code in ${left}s` : 'Resend Code'}
      </button>
      <p id="otp-help" className="svf-small">The code expires in 5 minutes. You get 5 attempts per code and up to 3 codes per hour.</p>
    </>
  );
}
