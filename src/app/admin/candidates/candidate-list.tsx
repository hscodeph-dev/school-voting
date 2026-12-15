/* eslint-disable @typescript-eslint/no-explicit-any -- JSON from our own validated routes */
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, btn, btnAlt, btnDanger, card, input } from '@/components/admin/api';

type Row = { id: string; election_id: string; candidate_number: number; full_name: string; party: string; approval_status: string; positions: string[]; election_title: string; election_status: string; photo_url: string | null };

export default function CandidateList() {
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState(''), [status, setStatus] = useState('');
  const [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    const qs = new URLSearchParams(); if (q) qs.set('q', q); if (status) qs.set('status', status);
    api('GET', `/api/admin/candidates?${qs}`).then((r) => {
      if (!live) return;
      if (r.ok) setRows(r.data.candidates); else setErr(r.error);
    });
    return () => { live = false; };
  }, [q, status, tick]);
  async function set(id: string, s: string) {
    const reason = s === 'disqualified' ? window.prompt('Reason for disqualification (required, recorded in the audit log):') ?? '' : undefined;
    if (s === 'disqualified' && (reason ?? '').trim().length < 3) return setErr('A reason of at least 3 characters is required.');
    const r = await api('POST', `/api/admin/candidates/${id}/status`, { status: s, reason });
    if (r.ok) { setErr(''); setMsg(`Candidate ${s}.`); setTick((t) => t + 1); } else setErr(r.error);
  }
  return (
    <section style={card}>
      <p style={{ marginTop: 0 }}>Approve candidates before publishing their election. Candidates only appear publicly once approved.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <input style={{ ...input, minWidth: 240 }} placeholder="Search name or party" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search candidates" />
        <select style={input} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by approval status">
          <option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="disqualified">Disqualified</option><option value="archived">Archived</option>
        </select>
      </div>
      {rows.length === 0 ? <p>No candidates match.</p> : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead><tr style={{ textAlign: 'left', color: '#647a9b' }}><th>Candidate</th><th>Election</th><th>Positions</th><th>Approval</th><th /></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id} style={{ borderTop: '1px solid #e6eefb' }}>
              <td style={{ padding: '10px 0' }}>#{c.candidate_number} <strong>{c.full_name}</strong><br /><small>{c.party}</small></td>
              <td>{c.election_title}<br /><small>{c.election_status}</small></td>
              <td>{c.positions.join(', ') || '—'}</td>
              <td>{c.approval_status}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                {c.approval_status === 'pending' && <button style={btn} onClick={() => set(c.id, 'approved')}>Approve</button>}{' '}
                {!['disqualified', 'archived'].includes(c.approval_status) && <button style={btnDanger} onClick={() => set(c.id, 'disqualified')}>Disqualify</button>}{' '}
                <Link style={{ ...btnAlt, textDecoration: 'none', display: 'inline-block' }} href={`/admin/elections/${c.election_id}`}>Open</Link>
              </td>
            </tr>))}</tbody>
        </table>)}
      <p role="status">{msg}</p><p role="alert" style={{ color: '#b42318' }}>{err}</p>
    </section>
  );
}
