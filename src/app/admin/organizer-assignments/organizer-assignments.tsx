'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { api, STATUS_LABEL } from '@/components/admin/api';
import { CardHead, PageHeader } from '@/components/admin/admin-ui';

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
    <div className="sm-page">
      <PageHeader icon={UserCheck} title="Organizer Assignments">Choose an election, then assign organizers and set what each may manage.</PageHeader>

      {msg && <p className={`sm-alert ${msg.kind}`} role="status">{msg.text}</p>}
      {locked && <p className="sm-alert err">This election is archived, so assignments can no longer be changed.</p>}

      <section className="sm-card sm-card-accent">
        <CardHead icon={Users} title="Assign Organizers" text="An election needs at least one assigned organizer before it can be published.">
          <span className="sm-badge s-active">{assigned} assigned</span>
        </CardHead>
        <label className="sm-field" style={{ maxWidth: 520, marginBottom: 18 }}>
          <span className="sm-label">Election</span>
          <span className="sm-select-wrap">
            <select className="sm-input sm-select" value={electionId} onChange={(e) => setElectionId(e.target.value)}>
              {elections.length === 0 && <option value="">No elections yet</option>}
              {elections.map((e) => <option key={e.id} value={e.id}>{e.title} ({STATUS_LABEL[e.status] ?? e.status})</option>)}
            </select>
            <ChevronDown size={18} className="sm-select-chevron" aria-hidden="true" />
          </span>
        </label>

        <div className="sm-table-wrap">
          <table className="sm-table">
            <thead><tr><th>Organizer</th><th>Assigned</th><th>Manage candidates</th><th>Manage students</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={4} className="sm-empty">Loading…</td></tr>}
              {!loading && orgs.length === 0 && (
                <tr><td colSpan={4} className="sm-empty">No organizer accounts yet. <Link href="/admin/organizers">Create one in Organizers</Link>.</td></tr>
              )}
              {orgs.map((o) => (
                <tr key={o.id}>
                  <td><span className="ui-person"><span className="ui-avatar" aria-hidden="true">{o.full_name.slice(0, 1).toUpperCase()}</span><span><b>{o.full_name}</b><small>{o.username}{o.account_active ? '' : ' · account inactive'}</small></span></span></td>
                  <td><label className="ui-switch"><input type="checkbox" checked={o.assigned} disabled={locked || !o.account_active} onChange={(e) => save(o, { assigned: e.target.checked })} /> Assigned</label></td>
                  <td><label className="ui-switch"><input type="checkbox" checked={o.can_manage_candidates} disabled={locked || !o.assigned} onChange={(e) => save(o, { can_manage_candidates: e.target.checked })} /> Allowed</label></td>
                  <td><label className="ui-switch"><input type="checkbox" checked={o.can_manage_students} disabled={locked || !o.assigned} onChange={(e) => save(o, { can_manage_students: e.target.checked })} /> Allowed</label></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sm-card">
        <CardHead icon={ShieldCheck} title="School-wide Permission" text="Organizers can never change election status or eligibility rules." />
        <label className="ui-switch">
          <input type="checkbox" checked={editPerm} onChange={(e) => toggleEdit(e.target.checked)} />
          Assigned organizers may edit this school&apos;s election details (off by default)
        </label>
      </section>
    </div>
  );
}
