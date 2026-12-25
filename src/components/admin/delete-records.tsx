'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from './api';
import './website/hero-editor.css';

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
    <div className="he he-lg he-xl">
      <header className="he-head">
        <div>
          <h1>Delete Records</h1>
          <p>Permanently remove records you no longer need.</p>
        </div>
      </header>

      <div className="he-bar">
        <label className="he-field he-select">
          <span>Search by name</span>
          <input value={q} placeholder="Search by name" onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {err && <p role="alert" className="he-alert err">{err}</p>}
      {msg && <p role="status" className="he-alert">{msg}</p>}

      <div className="he-body">
        <nav className="he-tabs" aria-label="Record type">
          {(Object.keys(TABS) as Kind[]).map((k) => (
            <button type="button" key={k} aria-current={k === kind} onClick={() => { setKind(k); setRows([]); setQ(''); setErr(''); setMsg(''); }}>{TABS[k]}</button>
          ))}
        </nav>
        <section className="he-card he-panel">
          <div>
            <h2>{TABS[kind]}</h2>
            <p className="he-hint">{kind === 'election' ? 'Only archived elections can be deleted. Deleting cannot be undone.' : 'Shows up to 100 records. Deleting cannot be undone.'}</p>
          </div>
          {!rows.length ? <p className="he-hint">No records to show.</p> : (
            <div className="he-table-wrap"><table className="he-table">
              <thead><tr><th>Name</th><th>Details</th><th>Action</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.name}</b></td><td>{r.detail}</td>
                  <td><button type="button" className="he-btn he-danger" disabled={kind === 'election' && r.detail !== 'archived'} onClick={() => ask(r)}><Trash2 size={16} aria-hidden="true" />Delete</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      </div>

      <dialog ref={dialog} className="he-dialog" aria-label="Confirm deletion">
        <h2>Delete {target?.name}?</h2>
        <p>{WARNING[kind]} It cannot be undone.</p>
        <label className="he-field">
          <span>Type DELETE to confirm</span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} />
        </label>
        <div className="he-actions">
          <button type="button" className="he-btn" autoFocus onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="he-btn he-danger" disabled={typed !== 'DELETE' || busy} onClick={remove}>Delete permanently</button>
        </div>
      </dialog>
    </div>
  );
}
