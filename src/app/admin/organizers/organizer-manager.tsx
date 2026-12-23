'use client';
import { Fragment, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AtSign, Briefcase, KeyRound, List, LockKeyhole, Mail, Plus, RotateCcw, Trash2, User, UserCheck, UserCog, UserPlus, Users, UserX } from 'lucide-react';
import { api } from '@/components/admin/api';
import { CardHead, PageHeader } from '@/components/admin/admin-ui';

type Org = { id: string; full_name: string; username: string; email: string; position: string | null; active: boolean; must_change_password: boolean; assignments: number };
const EMPTY = { full_name: '', username: '', email: '', position: '', password: '' };
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');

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

  async function remove(o: Org) {
    if (!window.confirm(`Delete ${o.full_name}? Their account and election assignments are removed permanently.`)) return;
    setMsg(null); setCreated(null);
    const r = await api('DELETE', `/api/admin/organizers/${o.id}`);
    if (!r.ok) { setMsg({ kind: 'err', text: r.error }); return; }
    setMsg({ kind: 'ok', text: `${o.full_name} was deleted.` });
    void load();
  }

  const active = orgs.filter((o) => o.active).length;
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="sm-page">
      <PageHeader icon={UserCog} title="Organizers">Create organizer accounts, then assign them to elections.</PageHeader>

      {msg && <p className={`sm-alert ${msg.kind}`} role="status">{msg.text}</p>}
      {created && (
        <p className="sm-alert ok">
          Username <b>{created.username}</b> · Password <b>{created.password}</b> (shown once, copy it now).
        </p>
      )}

      <section className="ui-stats" aria-label="Organizer totals">
        <div className="ui-stat"><span aria-hidden="true"><Users size={24} /></span><div><small>Total organizers</small><strong>{orgs.length}</strong></div></div>
        <div className="ui-stat"><span className="green" aria-hidden="true"><UserCheck size={24} /></span><div><small>Active</small><strong>{active}</strong></div></div>
        <div className="ui-stat"><span className="grey" aria-hidden="true"><UserX size={24} /></span><div><small>Inactive</small><strong>{orgs.length - active}</strong></div></div>
      </section>

      <section className="sm-card sm-card-accent">
        <CardHead icon={UserPlus} title="Create Organizer" text="The organizer signs in at the Organizer portal. Organizers can never change election status or eligibility rules." />
        <form className="ui-form" onSubmit={submit}>
          <label className="sm-field"><span className="sm-label"><User size={16} />Full name</span><input className="sm-input" required minLength={2} maxLength={120} value={form.full_name} onChange={set('full_name')} placeholder="e.g. Maria Santos" /></label>
          <label className="sm-field"><span className="sm-label"><AtSign size={16} />Username</span><input className="sm-input" required minLength={3} maxLength={40} pattern="[A-Za-z0-9_.\-]+" value={form.username} onChange={set('username')} placeholder="e.g. msantos" autoComplete="off" /></label>
          <label className="sm-field"><span className="sm-label"><Mail size={16} />Email</span><input className="sm-input" type="email" required value={form.email} onChange={set('email')} placeholder="organizer@school.edu" autoComplete="off" /></label>
          <label className="sm-field"><span className="sm-label"><Briefcase size={16} />Position (optional)</span><input className="sm-input" maxLength={80} value={form.position} onChange={set('position')} placeholder="e.g. Faculty Adviser" /></label>
          <label className="sm-field" style={{ gridColumn: 'span 2' }}><span className="sm-label"><LockKeyhole size={16} />Initial password</span>
            <span className="ui-row">
              <input className="sm-input" required minLength={12} maxLength={128} value={form.password} onChange={set('password')} autoComplete="new-password" placeholder="At least 12 characters" />
              <button type="button" className="sm-btn sm-btn-clear" onClick={() => setForm({ ...form, password: generatePassword() })}><KeyRound size={17} />Generate</button>
            </span>
          </label>
          <div className="ui-actions">
            <span className="ui-hint">Share the password securely. The organizer chooses their own at first sign-in.</span>
            <button type="button" className="sm-btn sm-btn-clear" onClick={() => { setForm(EMPTY); setMsg(null); setCreated(null); }}><RotateCcw size={17} />Clear</button>
            <button type="submit" className="sm-btn sm-btn-primary" disabled={busy}><Plus size={18} />{busy ? 'Creating…' : 'Create organizer'}</button>
          </div>
        </form>
      </section>

      <section className="sm-card">
        <CardHead icon={List} title={`All Organizers (${orgs.length})`} text="Reset passwords, activate, deactivate or delete accounts.">
          <Link className="sm-btn sm-btn-clear" href="/admin/organizer-assignments">Organizer Assignments</Link>
        </CardHead>
        <div className="sm-table-wrap">
          <table className="sm-table">
            <thead><tr><th>Organizer</th><th>Username</th><th>Status</th><th>Active assignments</th><th>Actions</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="sm-empty">Loading…</td></tr>}
              {!loading && orgs.length === 0 && <tr><td colSpan={5} className="sm-empty">No organizers yet. Create the first one above.</td></tr>}
              {orgs.map((o) => (
                <Fragment key={o.id}>
                  <tr>
                    <td><span className="ui-person"><span className="ui-avatar" aria-hidden="true">{initials(o.full_name)}</span><span><b>{o.full_name}</b><small>{o.email}{o.position ? ` · ${o.position}` : ''}</small></span></span></td>
                    <td className="sm-id">{o.username}</td>
                    <td>
                      <span className="ui-badges">
                        <span className={`sm-badge s-${o.active ? 'active' : 'inactive'}`}>{o.active ? 'Active' : 'Inactive'}</span>
                        {o.must_change_password && <span className="sm-badge s-warn" title="Still on the temporary password">Temporary password</span>}
                      </span>
                    </td>
                    <td>{o.assignments}</td>
                    <td>
                      <div className="sm-row-actions">
                        <button type="button" className="sm-edit" onClick={() => { setResetting(resetting === o.id ? null : o.id); setResetPw(''); }}><KeyRound size={14} />Reset password</button>
                        <button type="button" className={`sm-edit ${o.active ? 'danger' : ''}`} onClick={() => toggle(o)}>{o.active ? 'Deactivate' : 'Activate'}</button>
                        <button type="button" className="sm-edit danger" onClick={() => remove(o)}><Trash2 size={14} />Delete</button>
                      </div>
                    </td>
                  </tr>
                  {resetting === o.id && (
                    <tr className="ui-edit-row">
                      <td colSpan={5}>
                        <p className="ui-hint" style={{ marginBottom: 10 }}>
                          Set a new temporary password for <b>{o.full_name}</b>. They must choose their own the next time they sign in.
                        </p>
                        <span className="ui-row">
                          <input className="sm-input" style={{ maxWidth: 360 }} value={resetPw} minLength={12} maxLength={128} autoComplete="new-password" aria-label="Temporary password"
                            placeholder="At least 12 characters" onChange={(e) => setResetPw(e.target.value)} />
                          <button type="button" className="sm-btn sm-btn-clear" onClick={() => setResetPw(generatePassword())}>Generate</button>
                          <button type="button" className="sm-btn sm-btn-primary" disabled={resetBusy || resetPw.length < 12} onClick={() => doReset(o)}>{resetBusy ? 'Saving…' : 'Save'}</button>
                          <button type="button" className="sm-btn sm-btn-clear" disabled={resetBusy} onClick={() => setResetting(null)}>Cancel</button>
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
