'use client';
import { Fragment, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/components/admin/api';
import './organizer-management.css';

type Org = { id: string; full_name: string; username: string; email: string; position: string | null; active: boolean; must_change_password: boolean; assignments: number };
const EMPTY = { full_name: '', username: '', email: '', position: '', password: '' };

/** Random 16-character password from an unambiguous alphabet. */
function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%*-_';
  const bytes = new Uint32Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export default function OrganizerManager() {
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [created, setCreated] = useState<{ username: string; password: string } | null>(null);
  const [resetting, setResetting] = useState<string | null>(null);
  const [resetPw, setResetPw] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const apply = useCallback((r: Awaited<ReturnType<typeof api<{ organizers: Org[] }>>>) => {
    if (r.ok) setOrgs(r.data.organizers); else setMsg({ kind: 'err', text: r.error });
    setLoading(false);
  }, []);
  const load = useCallback(() => api<{ organizers: Org[] }>('GET', '/api/admin/organizers').then(apply), [apply]);
  useEffect(() => {
    api<{ organizers: Org[] }>('GET', '/api/admin/organizers').then(apply);
  }, [apply]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null); setCreated(null);
    const r = await api('POST', '/api/admin/organizers', form);
    setBusy(false);
    if (!r.ok) { setMsg({ kind: 'err', text: r.error }); return; }
    setCreated({ username: form.username, password: form.password });
    setMsg({ kind: 'ok', text: `Organizer ${form.full_name} was created.` });
    setForm(EMPTY);
    void load();
  }

  async function toggle(o: Org) {
    setMsg(null);
    const r = await api('PATCH', `/api/admin/organizers/${o.id}`, { active: !o.active });
    if (!r.ok) { setMsg({ kind: 'err', text: r.error }); return; }
    setMsg({ kind: 'ok', text: `${o.full_name} is now ${o.active ? 'inactive' : 'active'}.` });
    void load();
  }

  async function doReset(o: Org) {
    setResetBusy(true); setMsg(null); setCreated(null);
    const r = await api('POST', `/api/admin/organizers/${o.id}/reset-password`, { password: resetPw });
    setResetBusy(false);
    if (!r.ok) { setMsg({ kind: 'err', text: r.error }); return; }
    setCreated({ username: o.username, password: resetPw });
    setMsg({ kind: 'ok', text: `${o.full_name} must choose a new password the next time they sign in.` });
    setResetting(null); setResetPw('');
    void load();
  }

  const active = orgs.filter((o) => o.active).length;
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="om-page">
      <header className="om-header">
        <h1>Organizers</h1>
        <p>Create organizer accounts, then assign them to elections.</p>
      </header>

      <section className="om-stats" aria-label="Organizer totals">
        <div className="om-stat"><small>Total organizers</small><strong>{orgs.length}</strong></div>
        <div className="om-stat"><small>Active</small><strong>{active}</strong></div>
        <div className="om-stat"><small>Inactive</small><strong>{orgs.length - active}</strong></div>
      </section>

      <section className="om-card">
        <h2>Create organizer</h2>
        <p className="om-sub">The organizer signs in at the Organizer portal with this username and password. Organizers can never change election status or eligibility rules.</p>
        <form className="om-form" onSubmit={submit}>
          <label className="om-field"><span>Full name</span><input className="om-input" required minLength={2} maxLength={120} value={form.full_name} onChange={set('full_name')} placeholder="e.g. Maria Santos" /></label>
          <label className="om-field"><span>Username</span><input className="om-input" required minLength={3} maxLength={40} pattern="[A-Za-z0-9_.\-]+" value={form.username} onChange={set('username')} placeholder="e.g. msantos" autoComplete="off" /></label>
          <label className="om-field"><span>Email</span><input className="om-input" type="email" required value={form.email} onChange={set('email')} placeholder="organizer@school.edu" autoComplete="off" /></label>
          <label className="om-field"><span>Position (optional)</span><input className="om-input" maxLength={80} value={form.position} onChange={set('position')} placeholder="e.g. Faculty Adviser" /></label>
          <label className="om-field"><span>Initial password</span>
            <span className="om-pw">
              <input className="om-input" required minLength={12} maxLength={128} value={form.password} onChange={set('password')} autoComplete="new-password" placeholder="At least 12 characters" />
              <button type="button" className="om-btn-alt" onClick={() => setForm({ ...form, password: generatePassword() })}>Generate</button>
            </span>
          </label>
          <div className="om-actions">
            <button className="om-btn" disabled={busy}>{busy ? 'Creating…' : 'Create organizer'}</button>
            <span className="om-hint">Share the password securely. The organizer is asked to choose their own password when they first sign in.</span>
          </div>
        </form>
        {msg && <p className={`om-alert ${msg.kind}`} role="status" style={{ marginTop: 14 }}>{msg.text}</p>}
        {created && (
          <p className="om-alert ok" style={{ marginTop: 10 }}>
            Username <b>{created.username}</b> · Password <b>{created.password}</b> — shown once. Copy it now.
          </p>
        )}
      </section>

      <section className="om-card">
        <div className="om-head">
          <div><h2>All organizers <span className="om-sub">({orgs.length})</span></h2></div>
          <Link className="om-btn-alt" href="/admin/organizer-assignments">Organizer Assignments</Link>
        </div>
        <div className="om-table-wrap">
          <table className="om-table">
            <thead><tr><th>Organizer</th><th>Username</th><th>Status</th><th>Active assignments</th><th>Action</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="om-empty">Loading…</td></tr>}
              {!loading && orgs.length === 0 && <tr><td colSpan={5} className="om-empty">No organizers yet. Create the first one above.</td></tr>}
              {orgs.map((o) => (
                <Fragment key={o.id}>
                  <tr>
                    <td><b>{o.full_name}</b><small>{o.email}{o.position ? ` · ${o.position}` : ''}</small></td>
                    <td>{o.username}</td>
                    <td>
                      <span className={`om-badge ${o.active ? 'on' : 'off'}`}>{o.active ? 'Active' : 'Inactive'}</span>
                      {o.must_change_password && <span className="om-badge warn" title="Still on the temporary password">Temporary password</span>}
                    </td>
                    <td>{o.assignments}</td>
                    <td className="om-actions-cell">
                      <button className="om-btn-sm" onClick={() => { setResetting(resetting === o.id ? null : o.id); setResetPw(''); }}>Reset password</button>
                      <button className={`om-btn-sm ${o.active ? 'danger' : ''}`} onClick={() => toggle(o)}>{o.active ? 'Deactivate' : 'Activate'}</button>
                    </td>
                  </tr>
                  {resetting === o.id && (
                    <tr className="om-row-edit">
                      <td colSpan={5}>
                        <p className="om-hint" style={{ margin: '0 0 8px' }}>
                          Set a new temporary password for <b>{o.full_name}</b>. They must choose their own the next time they sign in.
                        </p>
                        <span className="om-pw">
                          <input className="om-input" value={resetPw} minLength={12} maxLength={128} autoComplete="new-password" aria-label="Temporary password"
                            placeholder="At least 12 characters" onChange={(e) => setResetPw(e.target.value)} />
                          <button type="button" className="om-btn-alt" onClick={() => setResetPw(generatePassword())}>Generate</button>
                          <button type="button" className="om-btn" disabled={resetBusy || resetPw.length < 12} onClick={() => doReset(o)}>{resetBusy ? 'Saving…' : 'Save'}</button>
                          <button type="button" className="om-btn-alt" disabled={resetBusy} onClick={() => setResetting(null)}>Cancel</button>
                        </span>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
