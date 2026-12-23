'use client';
import { useCallback, useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api, STATUS_LABEL } from './api';
import { CardHead, PageHeader } from './admin-ui';

type Row = { id: string; title: string; status: string; key: 'admin' | 'server' | 'none' };

export default function BallotKeys() {
  const [rows, setRows] = useState<Row[]>([]);
  const [votingOn, setVotingOn] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const r = await api('GET', '/api/admin/ballot-keys');
    if (r.ok) { setRows(r.data.elections); setVotingOn(r.data.votingOn); } else setErr(r.error);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function create(row: Row) {
    if (row.key !== 'none' && !window.confirm(`Replace the key for ${row.title}?`)) return;
    setBusy(row.id); setErr(''); setMsg('');
    const r = await api('POST', '/api/admin/ballot-keys', { electionId: row.id });
    if (r.ok) { setMsg(`Key saved for ${row.title}.`); await load(); } else setErr(r.error);
    setBusy('');
  }

  return (
    <div className="sm-page">
      <PageHeader icon={KeyRound} title="Ballot Keys">Each election needs its own signing key before students can vote.</PageHeader>
      {!votingOn && <p className="sm-alert err">Voting is switched off on the server (PHASE9_VOTING_ENABLED).</p>}
      {err && <p role="alert" className="sm-alert err">{err}</p>}
      {msg && <p role="status" className="sm-alert ok">{msg}</p>}
      <section className="sm-card">
        <CardHead icon={KeyRound} title="Elections" text="Keys are stored encrypted and are never shown. Several elections can run at the same time." />
        {!rows.length ? <p className="sm-empty">No open elections.</p> : (
          <div className="sm-table-wrap"><table className="sm-table">
            <thead><tr><th>Election</th><th>Status</th><th>Key</th><th>Action</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td className="sm-name">{r.title}</td>
                <td>{STATUS_LABEL[r.status] ?? r.status}</td>
                <td><span className={`sm-badge ${r.key === 'none' ? 's-warn' : 's-active'}`}>{r.key === 'none' ? 'Missing' : r.key === 'server' ? 'Ready (server setting)' : 'Ready'}</span></td>
                <td><button type="button" className="sm-edit" disabled={!!busy} onClick={() => create(r)}><KeyRound size={14} />{busy === r.id ? 'Creating…' : r.key === 'none' ? 'Create key' : 'Replace key'}</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
