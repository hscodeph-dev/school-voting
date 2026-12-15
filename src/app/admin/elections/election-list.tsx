/* eslint-disable @typescript-eslint/no-explicit-any -- JSON from our own validated routes */
'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api, STATUS_LABEL, btn, card, input } from '@/components/admin/api';

type Row = { id: string; title: string; status: string; category: string; starts_at: string; ends_at: string; positions: number; candidate_count: number };
const CATS = ['student_council', 'classroom', 'grade_level', 'club', 'organization', 'custom'];

export default function ElectionList({ base = '/admin/elections' }: { base?: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [canCreate, setCanCreate] = useState(false);
  const [q, setQ] = useState(''); const [status, setStatus] = useState('');
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(''), [category, setCategory] = useState('custom'), [start, setStart] = useState(''), [end, setEnd] = useState('');

  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    const qs = new URLSearchParams(); if (q) qs.set('q', q); if (status) qs.set('status', status);
    api('GET', `/api/admin/elections?${qs}`).then((r) => {
      if (!live) return;
      if (r.ok) { setRows(r.data.elections); setCanCreate(!!r.data.canCreate); } else setMsg(r.error);
    });
    return () => { live = false; };
  }, [q, status, tick]);

  async function create(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    const r = await api('POST', '/api/admin/elections', { title, category, description: '', school_year: '', starts_at: new Date(start).toISOString(), ends_at: new Date(end).toISOString() });
    setBusy(false);
    if (r.ok) { setTitle(''); setStart(''); setEnd(''); setMsg('Draft election created.'); setTick((t) => t + 1); window.location.href = `${base}/${r.data.id}`; }
    else setMsg(r.error);
  }

  return (
    <>
      {canCreate && (
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Create draft election</h2>
          <form onSubmit={create}>
            <input style={input} required minLength={3} maxLength={160} placeholder="Election name" value={title} onChange={(e) => setTitle(e.target.value)} />
            <select style={input} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
              {CATS.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
            </select>
            <label>Starts <input style={input} required type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>{' '}
            <label>Ends <input style={input} required type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></label>{' '}
            <button style={btn} disabled={busy}>{busy ? 'Creating…' : 'Create draft'}</button>
          </form>
        </section>
      )}
      <section style={card}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <input style={{ ...input, minWidth: 240 }} placeholder="Search elections" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search elections" />
          <select style={input} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {rows.length === 0 ? <p>No elections match. {canCreate ? 'Create a draft above.' : ''}</p> : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead><tr style={{ textAlign: 'left', color: '#647a9b' }}><th>Name</th><th>Status</th><th>Dates</th><th>Positions</th><th>Candidates</th><th /></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} style={{ borderTop: '1px solid #e6eefb' }}>
                <td style={{ padding: '10px 0' }}><strong>{r.title}</strong><br /><small>{r.category.replace(/_/g, ' ')}</small></td>
                <td>{STATUS_LABEL[r.status] ?? r.status}</td>
                <td>{new Date(r.starts_at).toLocaleString()}<br /><small>to {new Date(r.ends_at).toLocaleString()}</small></td>
                <td>{r.positions}</td><td>{r.candidate_count}</td>
                <td><Link href={`${base}/${r.id}`} style={{ color: '#0866f5', fontWeight: 700 }}>Manage →</Link></td>
              </tr>))}</tbody>
          </table>
        )}
        <p role="status">{msg}</p>
      </section>
    </>
  );
}
