'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, ClipboardCheck, Clock, Inbox } from 'lucide-react';
import { api } from './api';
import { CardHead, PageHeader } from './admin-ui';

type Request = { id: string; name: string; email: string; student_id_text: string | null; concern_type: string; message: string; status: string; created_at: string };
const LABEL: Record<string, string> = { submitted: 'New', pending: 'Pending', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed' };
const BADGE: Record<string, string> = { submitted: 's-graduated', pending: 's-warn', in_progress: 's-warn', resolved: 's-active', closed: 's-inactive' };

export default function VerificationRequests() {
  const [rows, setRows] = useState<Request[]>([]);
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const r = await api('GET', '/api/admin/verification-requests');
    setErr(r.error);
    if (r.ok) setRows(r.data.requests);
    setLoading(false);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  const [open, setOpen] = useState<Request | null>(null);
  const [reply, setReply] = useState('');
  const [history, setHistory] = useState<{ created_at: string; metadata: { message: string } }[]>([]);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = useRef('');

  async function view(r: Request) {
    current.current = r.id;
    setOpen(r); setReply(''); setNote(''); setHistory([]);
    dialog.current?.showModal();
    const res = await api('GET', `/api/admin/verification-requests/${r.id}/reply`);
    if (current.current !== r.id) return; // another request was opened meanwhile
    if (res.ok) setHistory(res.data.replies); else setNote(res.error);
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!open || sending) return;
    setSending(true); setNote('');
    const res = await api('POST', `/api/admin/verification-requests/${open.id}/reply`, { message: reply });
    setSending(false);
    if (!res.ok) { setNote(res.error); return; }
    setReply('');
    setHistory((h) => [...h, { created_at: new Date().toISOString(), metadata: { message: reply.trim() } }]);
    setNote('Reply sent.');
    await load();
  }

  async function change(id: string, status: string) {
    const r = await api('PATCH', '/api/admin/verification-requests', { id, status });
    if (r.ok) await load(); else setErr(r.error);
  }

  async function archive(id: string) {
    const r = await api('PATCH', '/api/admin/verification-requests', { id, archived: true });
    if (r.ok) await load(); else setErr(r.error);
  }

  const shown = rows.filter((r) => (!filter || r.status === filter) && `${r.name} ${r.email} ${r.student_id_text ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const count = (...s: string[]) => rows.filter((r) => s.includes(r.status)).length;

  return (
    <div className="sm-page">
      <PageHeader icon={ClipboardCheck} title="Verification Requests">Review and reply to messages sent from the Contact Us and verification forms.</PageHeader>
      {err && <p role="alert" className="sm-alert err">{err}</p>}
      <div className="ui-stats">
        <div className="ui-stat"><span><Inbox /></span><div><small>New</small><strong>{count('submitted')}</strong></div></div>
        <div className="ui-stat"><span className="grey"><Clock /></span><div><small>Open</small><strong>{count('pending', 'in_progress')}</strong></div></div>
        <div className="ui-stat"><span className="green"><CheckCircle2 /></span><div><small>Resolved or closed</small><strong>{count('resolved', 'closed')}</strong></div></div>
      </div>
      <section className="sm-card">
        <CardHead icon={ClipboardCheck} title={`Requests (${shown.length})`} text="Latest 200 requests. Changing a status does not edit the student record.">
          <div className="ui-row">
            <input className="sm-input" aria-label="Search requests" placeholder="Search name, email or ID" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="sm-input" aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">All statuses</option>
              {Object.entries(LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </CardHead>
        {!shown.length ? <p className="sm-empty">{loading ? 'Loading…' : 'No requests to show.'}</p> : (
          <div className="sm-table-wrap"><table className="sm-table">
            <thead><tr><th>Student</th><th>Concern</th><th>Received</th><th>Status</th><th>Set status</th><th>Actions</th></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.id}>
                <td className="sm-name">{r.name}<div className="ui-hint">{r.student_id_text || 'No ID given'} · {r.email}</div></td>
                <td><b>{r.concern_type}</b><div>{r.message.length > 60 ? `${r.message.slice(0, 60)}…` : r.message}</div></td>
                <td>{new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                <td><span className={`sm-badge ${BADGE[r.status]}`}>{LABEL[r.status]}</span></td>
                <td><select className="sm-input" aria-label={`Status for ${r.name}`} value={r.status} onChange={(e) => change(r.id, e.target.value)}>
                  {Object.entries(LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></td>
                <td><button type="button" className="sm-edit" onClick={() => view(r)}>View &amp; reply</button>
                  {r.status === 'closed' && <button type="button" className="sm-edit" onClick={() => archive(r.id)}>Archive</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      <dialog ref={dialog} aria-label="Request message" style={{ margin: 'auto', border: 0, borderRadius: 16, padding: 24, width: 'min(94vw, 560px)', maxHeight: '90vh' }}>
        {open && (
          <form onSubmit={send} style={{ display: 'grid', gap: 12, overflowWrap: 'anywhere' }}>
            <h2>{open.concern_type}</h2>
            <p className="ui-hint">From {open.name} ({open.email}) · {open.student_id_text || 'No ID given'}</p>
            <p style={{ whiteSpace: 'pre-wrap', background: '#f1f6ff', borderRadius: 10, padding: 12 }}>{open.message}</p>
            {history.map((h) => (
              <p key={h.created_at} style={{ whiteSpace: 'pre-wrap', border: '1px solid #dbe8f8', borderRadius: 10, padding: 12 }}>
                <b>You replied, {new Date(h.created_at).toLocaleString('en-US')}</b><br />{h.metadata.message}
              </p>
            ))}
            <label className="sm-field">Your reply
              <textarea className="sm-input" style={{ height: 120, padding: 10 }} required minLength={2} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} />
            </label>
            {note && <p role="status" className={`sm-alert ${note === 'Reply sent.' ? 'ok' : 'err'}`}>{note}</p>}
            <div className="ui-actions">
              <button type="button" className="sm-btn sm-btn-clear" onClick={() => dialog.current?.close()}>Close</button>
              <button type="submit" className="sm-btn sm-btn-primary" disabled={sending}>{sending ? 'Sending…' : 'Send reply'}</button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
