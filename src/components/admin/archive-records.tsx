'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Archive } from 'lucide-react';
import { api } from './api';
import { CardHead, PageHeader } from './admin-ui';

const TABS = { election: 'Elections', request: 'Verification Requests', candidate: 'Candidates' };
type Row = { id: string; name: string; detail: string; electionId?: string };
type Data = Record<keyof typeof TABS, Row[]>;

export default function ArchiveRecords() {
  const [tab, setTab] = useState<keyof typeof TABS>('election');
  const [data, setData] = useState<Data>({ election: [], request: [], candidate: [] });
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([api('GET', '/api/admin/archive'), api('GET', '/api/admin/verification-requests?archived=1')]);
    setErr(a.error || b.error);
    setData({
      election: a.ok ? a.data.elections.map((e: { id: string; title: string }) => ({ id: e.id, name: e.title, detail: 'Archived election', electionId: e.id })) : [],
      candidate: a.ok ? a.data.candidates.map((c: { id: string; full_name: string; election_id: string; elections: { title: string } }) => ({ id: c.id, name: c.full_name, detail: c.elections.title, electionId: c.election_id })) : [],
      request: b.ok ? b.data.requests.map((r: { id: string; name: string; concern_type: string; message: string }) => ({ id: r.id, name: r.name, detail: `${r.concern_type}: ${r.message}` })) : [],
    });
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function restore(id: string) {
    const r = await api('PATCH', '/api/admin/verification-requests', { id, archived: false });
    if (r.ok) await load(); else setErr(r.error);
  }

  return (
    <div className="sm-page">
      <PageHeader icon={Archive} title="Archive">View everything that has been archived.</PageHeader>
      {err && <p role="alert" className="sm-alert err">{err}</p>}
      <div className="ui-tabs">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => (
          <button type="button" key={k} aria-pressed={k === tab} onClick={() => setTab(k)}>{TABS[k]} ({data[k].length})</button>
        ))}
      </div>
      <section className="sm-card">
        <CardHead icon={Archive} title={`Archived ${TABS[tab]}`} />
        {!data[tab].length ? <p className="sm-empty">Nothing archived here.</p> : (
          <div className="sm-table-wrap"><table className="sm-table">
            <thead><tr><th>Name</th><th>Details</th><th>Action</th></tr></thead>
            <tbody>{data[tab].map((r) => (
              <tr key={r.id}>
                <td className="sm-name">{r.name}</td>
                <td style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.detail}</td>
                <td>{r.electionId
                  ? <Link className="sm-edit" href={`/admin/elections/${r.electionId}`}>Open</Link>
                  : <button type="button" className="sm-edit" onClick={() => restore(r.id)}>Restore</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
