'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from './api';
import { CardHead, PageHeader } from './admin-ui';

const TABS = { election: 'Elections', candidate: 'Candidates', student: 'Students', request: 'Verification Requests' };
type Kind = keyof typeof TABS;
type Row = { id: string; name: string; detail: string };
const WARNING: Record<Kind, string> = {
  election: 'This also deletes its positions, candidates, ballots and results.',
  candidate: 'This removes the candidate from the election.',
  student: 'This also removes their eligibility and verification records.',
  request: 'This removes the message.',
};

export default function DeleteRecords() {
  const [kind, setKind] = useState<Kind>('election');
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [target, setTarget] = useState<Row | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const n = ++latest.current;
    const r = await api('GET', `/api/admin/records?kind=${kind}&q=${encodeURIComponent(q)}`);
    if (n !== latest.current) return; // an older reply must not replace a newer list
    setRows(r.ok ? r.data.rows : []);
    if (!r.ok) setErr(r.error);
  }, [kind, q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  function ask(row: Row) { setTarget(row); setTyped(''); setErr(''); setMsg(''); dialog.current?.showModal(); }

  async function remove() {
    if (!target) return;
    setBusy(true);
    const r = await api('DELETE', '/api/admin/records', { kind, id: target.id });
    dialog.current?.close();
    if (r.ok) { setMsg(`Deleted ${target.name}.`); await load(); } else setErr(r.error);
    setBusy(false);
  }

  return (
    <div className="sm-page">
      <PageHeader icon={Trash2} title="Delete Records">Permanently remove records you no longer need.</PageHeader>
      {err && <p role="alert" className="sm-alert err">{err}</p>}
      {msg && <p role="status" className="sm-alert ok">{msg}</p>}
      <div className="ui-tabs">
        {(Object.keys(TABS) as Kind[]).map((k) => (
          <button type="button" key={k} aria-pressed={k === kind} onClick={() => { setKind(k); setRows([]); setQ(''); setErr(''); setMsg(''); }}>{TABS[k]}</button>
        ))}
      </div>
      <section className="sm-card">
        <CardHead icon={Trash2} title={TABS[kind]} text={kind === 'election' ? 'Only archived elections can be deleted. Deleting cannot be undone.' : 'Shows up to 100 records. Deleting cannot be undone.'}>
          <input className="sm-input" style={{ maxWidth: 280 }} aria-label="Search by name" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
        </CardHead>
        {!rows.length ? <p className="sm-empty">No records to show.</p> : (
          <div className="sm-table-wrap"><table className="sm-table">
            <thead><tr><th>Name</th><th>Details</th><th>Action</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td className="sm-name">{r.name}</td><td>{r.detail}</td>
                <td><button type="button" className="sm-edit danger" disabled={kind === 'election' && r.detail !== 'archived'} onClick={() => ask(r)}><Trash2 size={14} />Delete</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      <dialog ref={dialog} aria-label="Confirm deletion" style={{ margin: 'auto', border: 0, borderRadius: 16, padding: 24, width: 'min(92vw, 420px)' }}>
        <h2>Delete {target?.name}?</h2>
        <p>{WARNING[kind]} It cannot be undone.</p>
        <p>Type <b>DELETE</b> to confirm.</p>
        <input className="sm-input" aria-label="Type DELETE to confirm" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <div className="ui-actions" style={{ marginTop: 16 }}>
          <button type="button" className="sm-btn sm-btn-clear" autoFocus onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="sm-edit danger" disabled={typed !== 'DELETE' || busy} onClick={remove}>Delete permanently</button>
        </div>
      </dialog>
    </div>
  );
}
