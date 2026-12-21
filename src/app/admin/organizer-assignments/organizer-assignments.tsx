'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, STATUS_LABEL } from '@/components/admin/api';
import '../organizers/organizer-management.css';

type Election = { id: string; title: string; status: string };
type Org = { id: string; full_name: string; username: string; account_active: boolean; assigned: boolean; can_manage_candidates: boolean; can_manage_students: boolean };

export default function OrganizerAssignments() {
  const [elections, setElections] = useState<Election[]>([]);
  const [electionId, setElectionId] = useState('');
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [editPerm, setEditPerm] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    api<{ elections: Election[] }>('GET', '/api/admin/elections').then((r) => {
      if (!r.ok) { setMsg({ kind: 'err', text: r.error }); return; }
      setElections(r.data.elections);
      if (r.data.elections[0]) setElectionId(r.data.elections[0].id);
    });
  }, []);

  const [loadedFor, setLoadedFor] = useState('');
  useEffect(() => {
    if (!electionId) return;
    let current = true;
    api<{ organizers: Org[]; editPermission: boolean }>('GET', `/api/admin/elections/${electionId}/organizers`).then((r) => {
      if (!current) return;
      if (!r.ok) setMsg({ kind: 'err', text: r.error });
      else { setOrgs(r.data.organizers); setEditPerm(r.data.editPermission); }
      setLoadedFor(electionId);
    });
    return () => { current = false; };
  }, [electionId]);
  const loading = !!electionId && loadedFor !== electionId;

  const election = elections.find((e) => e.id === electionId);
  const locked = election?.status === 'archived';

  async function save(o: Org, change: Partial<Pick<Org, 'assigned' | 'can_manage_candidates' | 'can_manage_students'>>) {
    setMsg(null);
    const next = { ...o, ...change };
    const r = await api('POST', `/api/admin/elections/${electionId}/organizers`, {
      organizer_id: o.id, active: next.assigned,
      can_manage_candidates: next.can_manage_candidates, can_manage_students: next.can_manage_students,
    });
    if (!r.ok) { setMsg({ kind: 'err', text: r.error }); return; }
    setMsg({ kind: 'ok', text: `${o.full_name} updated.` });
    setOrgs((list) => list.map((x) => (x.id === o.id ? next : x)));
  }

  async function toggleEdit(enabled: boolean) {
    setMsg(null);
    const r = await api('POST', '/api/admin/organizer-permissions', { enabled });
    if (!r.ok) { setMsg({ kind: 'err', text: r.error }); return; }
    setEditPerm(enabled);
    setMsg({ kind: 'ok', text: `Assigned organizers ${enabled ? 'can now' : 'can no longer'} edit election details.` });
  }

  const assigned = orgs.filter((o) => o.assigned).length;

  return (
    <div className="om-page">
      <header className="om-header">
        <h1>Organizer Assignments</h1>
        <p>Choose an election, then assign organizers and set what each may manage. An election needs at least one assigned organizer before it can be published.</p>
      </header>

      <section className="om-card">
        <div className="om-head">
          <label className="om-field" style={{ minWidth: 280 }}>
            <span>Election</span>
            <select className="om-input" value={electionId} onChange={(e) => setElectionId(e.target.value)}>
              {elections.length === 0 && <option value="">No elections yet</option>}
              {elections.map((e) => <option key={e.id} value={e.id}>{e.title} ({STATUS_LABEL[e.status] ?? e.status})</option>)}
            </select>
          </label>
          <span className="om-badge on">{assigned} assigned</span>
        </div>

        {locked && <p className="om-alert err" style={{ marginBottom: 14 }}>This election is archived, so assignments can no longer be changed.</p>}

        <div className="om-table-wrap">
          <table className="om-table">
            <thead><tr><th>Organizer</th><th>Assigned</th><th>Manage candidates</th><th>Manage students</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={4} className="om-empty">Loading…</td></tr>}
              {!loading && orgs.length === 0 && (
                <tr><td colSpan={4} className="om-empty">No organizer accounts yet. <Link href="/admin/organizers">Create one in Organizers</Link>.</td></tr>
              )}
              {orgs.map((o) => (
                <tr key={o.id}>
                  <td><b>{o.full_name}</b><small>{o.username}{o.account_active ? '' : ' · account inactive'}</small></td>
                  <td><label className="om-check"><input type="checkbox" checked={o.assigned} disabled={locked || !o.account_active} onChange={(e) => save(o, { assigned: e.target.checked })} /> Assigned</label></td>
                  <td><label className="om-check"><input type="checkbox" checked={o.can_manage_candidates} disabled={locked || !o.assigned} onChange={(e) => save(o, { can_manage_candidates: e.target.checked })} /> Allowed</label></td>
                  <td><label className="om-check"><input type="checkbox" checked={o.can_manage_students} disabled={locked || !o.assigned} onChange={(e) => save(o, { can_manage_students: e.target.checked })} /> Allowed</label></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {msg && <p className={`om-alert ${msg.kind}`} role="status" style={{ marginTop: 14 }}>{msg.text}</p>}
      </section>

      <section className="om-card">
        <h2>School-wide permission</h2>
        <p className="om-sub">Organizers can never change election status or eligibility rules.</p>
        <label className="om-check" style={{ marginTop: 14 }}>
          <input type="checkbox" checked={editPerm} onChange={(e) => toggleEdit(e.target.checked)} />
          Assigned organizers may edit this school&apos;s election details (off by default)
        </label>
      </section>
    </div>
  );
}
