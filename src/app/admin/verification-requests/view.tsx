'use client';
import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { CircleCheck, ClipboardCheck, Clock, Inbox, List, Mail, Search } from 'lucide-react';
import { api } from '@/components/admin/api';
import { CardHead, PageHeader, Stat } from '../_ui/kit';

type Request = {
  id: string; name: string; email: string; student_id_text: string | null; concern_type: string;
  message: string; status: string; created_at: string; inRecords: boolean | null;
};
const STATUS: Record<string, { label: string; tone: string }> = {
  submitted: { label: 'New', tone: 'ak-blue' },
  pending: { label: 'Pending', tone: 'ak-amber' },
  in_progress: { label: 'In progress', tone: 'ak-amber' },
  resolved: { label: 'Resolved', tone: 'ak-green' },
  closed: { label: 'Closed', tone: 'ak-grey' },
};
const PAGE = 25;

export default function RequestsManager() {
  const [rows, setRows] = useState<Request[] | null>(null);
  const [limited, setLimited] = useState(false);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    api<{ requests: Request[]; limited: boolean }>('GET', '/api/admin/verification-requests').then((r) => {
      if (!live) return;
      if (!r.ok) { setErr(r.error); return; }
      setRows(r.data.requests);
      setLimited(r.data.limited);
    });
    return () => { live = false; };
  }, []);

  async function change(row: Request, next: string) {
    setBusy(row.id); setMsg(''); setErr('');
    const r = await api('PATCH', `/api/admin/verification-requests/${row.id}`, { status: next });
    setBusy('');
    if (!r.ok) { setErr(r.error); return; }
    setRows((all) => (all ?? []).map((x) => (x.id === row.id ? { ...x, status: next } : x)));
    setMsg(`Request from ${row.name} marked ${STATUS[next].label.toLowerCase()}.`);
  }

  const all = rows ?? [];
  const needle = q.trim().toLowerCase();
  const visible = all.filter((r) => (!status || r.status === status)
    && (!needle || [r.name, r.email, r.student_id_text ?? ''].some((v) => v.toLowerCase().includes(needle))));
  const last = Math.max(1, Math.ceil(visible.length / PAGE));
  const current = Math.min(page, last);
  const shown = visible.slice((current - 1) * PAGE, current * PAGE);
  const count = (...s: string[]) => all.filter((r) => s.includes(r.status)).length;

  return (
    <div className="sm-page">
      <PageHeader icon={ClipboardCheck} title="Verification Requests" text="Help students who could not verify their identity, and track each request until it is solved." />
      {err && <p role="alert" className="sm-alert err">{err}</p>}
      {msg && <p role="status" className="sm-alert ok">{msg}</p>}

      <section className="ak-stats">
        <Stat icon={Inbox} tone="violet" label="Total requests" value={all.length} />
        <Stat icon={Mail} tone="blue" label="New" value={count('submitted')} />
        <Stat icon={Clock} tone="amber" label="Being handled" value={count('pending', 'in_progress')} />
        <Stat icon={CircleCheck} tone="green" label="Resolved or closed" value={count('resolved', 'closed')} />
      </section>

      <p className="ak-note">
        Changing a status does not verify a student or send an email. Correct the record in <Link href="/admin/students">Student Management</Link>, then reply to the student.
        {limited && ' Only the 200 newest requests are shown.'}
      </p>

      <section className="sm-card">
        <div className="sm-records-head">
          <CardHead icon={List} title={`Request Records (${visible.length})`} text="Open a message to read what the student reported." />
          <div className="sm-search">
            <label className="sm-search-field">
              <span className="sm-sr">Search requests</span>
              <Search size={18} aria-hidden="true" />
              <input className="sm-input" placeholder="Search by name, email or student ID..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            </label>
            <select className="sm-input ak-filter" aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
        </div>

        {shown.length === 0 ? <p className="sm-empty">{rows === null && !err ? 'Loading requests…' : 'No requests to show.'}</p> : (
          <div className="sm-table-wrap">
            <table className="sm-table">
              <thead><tr><th>Student</th><th>Student ID</th><th>Concern</th><th>Received</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <Fragment key={r.id}>
                    <tr>
                      <td><span className="sm-name">{r.name}</span><small className="ak-sub">{r.email}</small></td>
                      <td>
                        <span className="sm-id">{r.student_id_text || '—'}</span>
                        {r.inRecords !== null && <small className="ak-sub">{r.inRecords ? 'Found in records' : 'Not in records'}</small>}
                      </td>
                      <td>{r.concern_type}</td>
                      <td>{new Date(r.created_at).toLocaleDateString()}</td>
                      <td>
                        <select className="sm-input ak-filter" aria-label={`Status for ${r.name}`} value={r.status} disabled={busy === r.id} onChange={(e) => void change(r, e.target.value)}>
                          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                      </td>
                      <td className="sm-actions-cell">
                        <div className="sm-row-actions">
                          <button type="button" className="sm-edit" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? '' : r.id)}>{open === r.id ? 'Hide' : 'Message'}</button>
                          <a className="sm-edit" href={`mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent(`Re: ${r.concern_type}`)}`}><Mail size={14} aria-hidden="true" /> Reply</a>
                        </div>
                      </td>
                    </tr>
                    {open === r.id && <tr><td colSpan={6} className="ak-message">{r.message}</td></tr>}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="sm-footer">
          <span>Showing {shown.length} of {visible.length} records</span>
          <div className="sm-pager">
            <button type="button" className="sm-page-btn" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
            <button type="button" className="sm-page-btn current" aria-current="page">{current}</button>
            <button type="button" className="sm-page-btn" disabled={current >= last} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </div>
      </section>
    </div>
  );
}
