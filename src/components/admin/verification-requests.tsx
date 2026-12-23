'use client';
import { useCallback, useEffect, useState } from 'react';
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

  async function change(id: string, status: string) {
    const r = await api('PATCH', '/api/admin/verification-requests', { id, status });
    if (r.ok) await load(); else setErr(r.error);
  }

  const shown = rows.filter((r) => (!filter || r.status === filter) && `${r.name} ${r.email} ${r.student_id_text ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const count = (...s: string[]) => rows.filter((r) => s.includes(r.status)).length;

  return (
    <div className="sm-page">
      <PageHeader icon={ClipboardCheck} title="Verification Requests">Review students who could not verify their identity.</PageHeader>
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
            <thead><tr><th>Student</th><th>Concern</th><th>Received</th><th>Status</th><th>Set status</th></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.id}>
                <td className="sm-name">{r.name}<div className="ui-hint">{r.student_id_text || 'No ID given'} · {r.email}</div></td>
                <td><b>{r.concern_type}</b><div>{r.message}</div></td>
                <td>{new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                <td><span className={`sm-badge ${BADGE[r.status]}`}>{LABEL[r.status]}</span></td>
                <td><select className="sm-input" aria-label={`Status for ${r.name}`} value={r.status} onChange={(e) => change(r.id, e.target.value)}>
                  {Object.entries(LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
