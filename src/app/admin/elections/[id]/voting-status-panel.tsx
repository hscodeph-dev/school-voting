'use client';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/components/admin/api';
import './election-detail.css';
import './voting-status.css';

type Status = 'not_voted' | 'in_progress' | 'failed' | 'complete';
type Student = { id: string; studentCode: string; fullName: string; grade: string; section: string; status: Status; issuedAround: string | null; timesCleared: number };
type Summary = {
  eligible: number; not_voted: number; in_progress: number; failed: number; complete: number;
  ballots_accepted: number; times_cleared: number; unconfirmed_ballots: number; clear_is_safe: boolean;
};
type Payload = { electionStatus: string; viewer: 'admin' | 'organizer'; summary: Summary; canClear: boolean; truncated: boolean; students: Student[] };

const LABEL: Record<Status, string> = { complete: 'Complete', failed: 'Failed', in_progress: 'In progress', not_voted: 'Not voted' };
const FILTERS: { key: 'all' | Status; label: string }[] = [
  { key: 'all', label: 'All' }, { key: 'failed', label: 'Failed' }, { key: 'in_progress', label: 'In progress' },
  { key: 'complete', label: 'Complete' }, { key: 'not_voted', label: 'Not voted' },
];
const PAGE = 50;
const REFRESH_MS = 15000;

/**
 * Who voted, who is still in progress and who failed. Progress only: it never shows a choice or links anyone to a ballot.
 * A student is "failed" when they received a ballot but never confirmed finishing (for about 40 minutes).
 * Clearing a failed student lets them verify and vote again.
 */
export default function VotingStatusPanel({ electionId }: { electionId: string }) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [clearing, setClearing] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const apply = useCallback((r: Awaited<ReturnType<typeof api<Payload>>>) => {
    if (r.ok) { setData(r.data); setError(''); } else { setError(r.error); }
  }, []);
  const reload = useCallback(() => api<Payload>('GET', `/api/admin/elections/${electionId}/voting`).then(apply), [electionId, apply]);

  useEffect(() => {
    let live = true;
    const tick = () => api<Payload>('GET', `/api/admin/elections/${electionId}/voting`).then((r) => { if (live) apply(r); });
    void tick();
    const t = setInterval(tick, REFRESH_MS);
    return () => { live = false; clearInterval(t); };
  }, [electionId, apply]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.students ?? []).filter((s) =>
      (filter === 'all' || s.status === filter) &&
      (!q || s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q)));
  }, [data, filter, query]);

  async function clearStudent(s: Student) {
    setBusy(true); setNotice(''); setError('');
    const r = await api('POST', `/api/admin/elections/${electionId}/voting/clear`, { student_id: s.id, reason });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setNotice(`${s.fullName} was cleared and can verify and vote again.`);
    setClearing(null); setReason('');
    void reload();
  }

  if (!data) {
    return <section className="vs-card"><h2>Voting status</h2><p className="vs-sub">{error || 'Loading…'}</p></section>;
  }
  const sum = data.summary;
  const count = (k: 'all' | Status) => (k === 'all' ? sum.eligible : sum[k]);
  const when = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');
  const open = ['scheduled', 'ongoing', 'paused'].includes(data.electionStatus);

  return (
    <section className="vs-card" aria-label="Voting status">
      <div className="vs-head">
        <div>
          <h2>Voting status</h2>
          <p className="vs-sub">Who voted and who did not finish. This list shows progress only, never who anyone voted for.</p>
        </div>
        <button type="button" className="ed-btn ghost sm" onClick={() => { void reload(); }}>Refresh</button>
      </div>

      <div className="vs-tiles">
        <div className="vs-tile"><small>Eligible</small><strong>{sum.eligible}</strong></div>
        <div className="vs-tile"><small>Not voted</small><strong>{sum.not_voted}</strong></div>
        <div className="vs-tile progress"><small>In progress</small><strong>{sum.in_progress}</strong></div>
        <div className={sum.failed > 0 ? "vs-tile failed" : "vs-tile"}><small>Failed</small><strong>{sum.failed}</strong></div>
        <div className="vs-tile complete"><small>Complete</small><strong>{sum.complete}</strong></div>
      </div>

      {sum.failed > 0 && (
        sum.clear_is_safe ? (
          <p className="vs-note safe" role="status">
            All {sum.ballots_accepted} recorded ballot{sum.ballots_accepted === 1 ? '' : 's'} are confirmed, so none of the failed students has a recorded ballot.
            Clearing a failed student is safe.
          </p>
        ) : (
          <p className="vs-note risk" role="alert">
            {sum.unconfirmed_ballots > 0
              ? `${sum.unconfirmed_ballots} recorded ballot${sum.unconfirmed_ballots === 1 ? ' has' : 's have'} no confirmation. A failed or in-progress student may already have voted, and clearing them would let them vote twice. `
              : 'There are more confirmations than recorded ballots, which should not happen. '}
            {data.viewer === 'admin'
              ? 'You can still clear a student, but check with them first.'
              : 'Ask a Super Admin to review and clear failed students.'}
          </p>
        )
      )}
      {sum.times_cleared > 0 && <p className="vs-note info">{sum.times_cleared} clear{sum.times_cleared === 1 ? '' : 's'} so far in this election.</p>}
      {notice && <p className="vs-note safe" role="status">{notice}</p>}
      {error && <p className="vs-note risk" role="alert">{error}</p>}

      <div className="vs-toolbar">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" className="vs-chip" aria-pressed={filter === f.key} onClick={() => { setFilter(f.key); setLimit(PAGE); }}>
            {f.label} ({count(f.key)})
          </button>
        ))}
        <input className="ed-input vs-search" placeholder="Search name or student ID" aria-label="Search students" value={query}
          onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} />
      </div>

      <div className="vs-wrap">
        <table className="vs-table">
          <thead><tr><th>Student</th><th>Grade / Section</th><th>Status</th><th>Details</th><th>Action</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} className="vs-empty">No students match.</td></tr>}
            {rows.slice(0, limit).map((s) => (
              <Fragment key={s.id}>
                <tr>
                  <td><b>{s.fullName}</b><small>{s.studentCode}</small></td>
                  <td>{[s.grade, s.section].filter(Boolean).join(' · ') || '—'}</td>
                  <td><span className={`vs-badge ${s.status}`}>{LABEL[s.status]}</span></td>
                  <td>
                    {s.status === 'failed' && <>Got a ballot{s.issuedAround ? ` around ${when(s.issuedAround)}` : ''} but never confirmed finishing</>}
                    {s.status === 'in_progress' && <>Got a ballot{s.issuedAround ? ` around ${when(s.issuedAround)}` : ''}, still finishing</>}
                    {s.status === 'complete' && 'Vote submitted'}
                    {s.status === 'not_voted' && '—'}
                    {s.timesCleared > 0 && <small>Cleared {s.timesCleared} time{s.timesCleared === 1 ? '' : 's'}</small>}
                  </td>
                  <td>
                    {s.status === 'failed' && open && (
                      <button type="button" className="ed-btn danger sm" disabled={!data.canClear || busy}
                        title={data.canClear ? 'Let this student verify and vote again' : 'A Super Admin must clear this student'}
                        onClick={() => { setClearing(s.id); setReason(''); setNotice(''); setError(''); }}>
                        Clear
                      </button>
                    )}
                  </td>
                </tr>
                {clearing === s.id && (
                  <tr className="vs-confirm">
                    <td colSpan={5}>
                      <p className="vs-sub" style={{ margin: '0 0 8px' }}>
                        Clearing <b>{s.fullName}</b> lets them verify with an email code and vote again. Their old attempt is discarded.
                        {!sum.clear_is_safe && ' Some recorded ballots are unconfirmed, so this student may have voted already.'}
                      </p>
                      <div className="vs-confirm-row">
                        <input className="ed-input" placeholder="Reason (for example: student lost connection)" aria-label="Reason" maxLength={200}
                          value={reason} onChange={(e) => setReason(e.target.value)} />
                        <button type="button" className="ed-btn danger sm" disabled={busy || reason.trim().length < 3} onClick={() => { void clearStudent(s); }}>
                          {busy ? 'Clearing…' : 'Confirm clear'}
                        </button>
                        <button type="button" className="ed-btn ghost sm" disabled={busy} onClick={() => setClearing(null)}>Cancel</button>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <button type="button" className="ed-btn ghost sm vs-more" onClick={() => setLimit(limit + PAGE)}>Show more ({rows.length - limit} left)</button>
      )}
      {data.truncated && <p className="vs-foot">Showing the first 5,000 students only.</p>}
      <p className="vs-foot">
        Updates every 15 seconds. A student counts as failed after about 40 minutes without confirming. Every clear is recorded in the audit log.
      </p>
    </section>
  );
}
