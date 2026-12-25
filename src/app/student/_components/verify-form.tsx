'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import QrScanButton from '@/components/voting/qr-scanner';

type Election = { id: string; title: string };

export default function VerifyForm({ elections, defaultElection }: { elections: Election[]; defaultElection: string }) {
  const router = useRouter();
  const [election, setElection] = useState(elections.some((e) => e.id === defaultElection) ? defaultElection : elections[0]?.id ?? '');
  const [studentId, setStudentId] = useState('');

  // The homepage hands over a typed Student ID via sessionStorage (never the URL); use it once.
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const prefill = sessionStorage.getItem('sv_prefill_student_id');
        if (prefill) { sessionStorage.removeItem('sv_prefill_student_id'); setStudentId(prefill.slice(0, 60)); }
      } catch { /* storage unavailable */ }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const dialog = useRef<HTMLDialogElement>(null);
  const votedDialog = useRef<HTMLDialogElement>(null);
  const chosen = elections.find((el) => el.id === election)?.title ?? '';

  // Step 1: the button only asks the student to check the election.
  function ask(e: FormEvent) {
    e.preventDefault();
    if (busy || !election || studentId.trim().length < 3) return;
    setError('');
    dialog.current?.showModal();
  }

  // Step 2: runs only after the student confirms.
  async function proceed() {
    dialog.current?.close();
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/student/verify-id', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: studentId.trim(), electionId: election }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || 'Unable to verify student information.'); return; }
      if (data.alreadyVoted) { votedDialog.current?.showModal(); return; }
      sessionStorage.setItem('sv_otp_sent_at', String(Date.now())); // timestamp only, for the resend countdown
      router.push('/student/otp');
    } catch {
      setError('Connection problem. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <form className="svf-form" onSubmit={ask} noValidate>
      <label>
        Election
        <select value={election} onChange={(e) => setElection(e.target.value)} required>
          {elections.map((el) => <option key={el.id} value={el.id}>{el.title}</option>)}
        </select>
      </label>
      <label>
        Student ID
        <input value={studentId} onChange={(e) => setStudentId(e.target.value)} required minLength={3} maxLength={60}
               autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="Enter your Student ID" />
      </label>
      <QrScanButton className="svf-btn alt" onScan={(id) => { setStudentId(id); setError(''); }} />
      <button className="svf-btn" disabled={busy || !election || studentId.trim().length < 3}>
        {busy ? 'Checking…' : 'Verify Student ID'}
      </button>
      <p className="svf-err" role="alert">{error}</p>
    </form>
    <dialog ref={dialog} className="svf-modal" aria-labelledby="svf-modal-title">
      <h2 id="svf-modal-title">Is this the right election?</h2>
      <p>You are about to verify for:</p>
      <p className="svf-modal-election">{chosen}</p>
      <p>Student ID: <b>{studentId.trim()}</b></p>
      <div className="svf-row">
        <button type="button" className="svf-btn" onClick={proceed}>Yes, continue</button>
        <button type="button" className="svf-btn alt" autoFocus onClick={() => dialog.current?.close()}>No, change election</button>
      </div>
    </dialog>
    <dialog ref={votedDialog} className="svf-modal" aria-labelledby="svf-voted-title">
      <h2 id="svf-voted-title">You have already voted</h2>
      <p>Your vote for <b>{chosen}</b> is complete. Each student can vote only once in an election.</p>
      <div className="svf-row">
        <button type="button" className="svf-btn" autoFocus onClick={() => votedDialog.current?.close()}>OK</button>
      </div>
    </dialog>
    </>
  );
}
