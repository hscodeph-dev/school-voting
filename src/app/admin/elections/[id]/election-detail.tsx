/* eslint-disable @typescript-eslint/no-explicit-any -- JSON from our own validated routes */
'use client';
import Loader from '@/components/shared/loader';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { api, upload, STATUS_LABEL, NEXT } from '@/components/admin/api';
import {
  ArrowDown, ArrowLeft, ArrowUp, BadgeCheck, CalendarDays, ChartNoAxesColumnIncreasing, ImageIcon, ListOrdered,
  Settings2, ShieldCheck, SlidersHorizontal, UserCheck, UserCog, UserPlus, Users, Vote, type LucideIcon,
} from 'lucide-react';
import VotingStatusPanel from './voting-status-panel';
import ResultsPanel from './results-panel';
import CandidateImport from './candidate-import';
import '../../students/student-management.css';
import './election-detail.css';

type Election = { id: string; title: string; description: string; category: string; school_year: string; status: string; starts_at: string; ends_at: string; results_visibility: string; eligibility_rule: any; banner_url: string | null; voting_rules: Record<string, boolean> | null };
type Detail = { election: Election; stats: any; problems: { code: string; message: string }[]; permissions: Record<string, boolean> };
type Pos = { id: string; title: string; sort_order: number; min_selections: number; max_selections: number; allow_abstain: boolean; candidate_count: number };
type Cand = { id: string; candidate_number: number; full_name: string; grade: string; section: string; party: string; slogan: string; biography: string; platform: string; achievements: string[]; approval_status: string; status_reason: string | null; photo_url: string | null; position_ids: string[]; positions: string[] };
type Org = { id: string; full_name: string; username: string; account_active: boolean; assigned: boolean; can_manage_candidates: boolean; can_manage_students: boolean };

const CATS = ['student_council', 'classroom', 'grade_level', 'club', 'organization', 'custom'];
const toLocal = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

function Stat({ label, value, hint, icon: Icon, tone }: { label: string; value: number | string; hint?: string; icon: LucideIcon; tone: string }) {
  return (
    <div className="ed-stat">
      <span className={`ed-stat-icon ${tone}`} aria-hidden="true"><Icon size={24} /></span>
      <div>
        <strong>{value}</strong>
        <small>{label}</small>
        {hint && <span>{hint}</span>}
      </div>
    </div>
  );
}

function Head({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="ed-head">
      <span className="ed-head-icon" aria-hidden="true"><Icon size={22} /></span>
      <div>
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
    </div>
  );
}

export default function ElectionDetail({ id, base = '/admin/elections' }: { id: string; base?: string }) {
  const [d, setD] = useState<Detail | null>(null);
  const [pos, setPos] = useState<Pos[]>([]);
  const [cands, setCands] = useState<Cand[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [orgEditPerm, setOrgEditPerm] = useState(false);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [tab, setTab] = useState('');
  const [reason, setReason] = useState('');
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  // Election details form (draft/scheduled fields; the server decides which fields are allowed)
  const [f, setF] = useState({ title: '', category: 'custom', school_year: '', starts_at: '', ends_at: '', description: '', results_visibility: 'hidden' });
  const [rules, setRules] = useState({ require_all_positions: false, require_organizer: false });
  const [banner, setBanner] = useState<File | undefined>();
  // Position editing
  const [editPos, setEditPos] = useState<string | null>(null);
  const [pEdit, setPEdit] = useState({ title: '', min_selections: 0, max_selections: 1, allow_abstain: false });
  const [pTitle, setPTitle] = useState(''), [pMin, setPMin] = useState(0), [pMax, setPMax] = useState(1), [pAbs, setPAbs] = useState(false);
  // Candidate editing / details
  const [editCand, setEditCand] = useState<string | null>(null);
  const [cEdit, setCEdit] = useState<any>({});
  const [openCand, setOpenCand] = useState<string | null>(null);
  const [cNum, setCNum] = useState(1), [cName, setCName] = useState(''), [cParty, setCParty] = useState(''), [cSlogan, setCSlogan] = useState(''), [cPos, setCPos] = useState<string[]>([]);
  // Eligibility
  const [rule, setRule] = useState<'all' | 'grade' | 'section' | 'department' | 'manual'>('all'), [ruleVals, setRuleVals] = useState('');
  const [preview, setPreview] = useState<any>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const [a, b, c] = await Promise.all([
        api<Detail>('GET', `/api/admin/elections/${id}`),
        api('GET', `/api/admin/positions?electionId=${id}`),
        api('GET', `/api/admin/candidates?electionId=${id}`),
      ]);
      if (!live) return;
      if (!a.ok) { setErr(a.error); return; }
      setD(a.data);
      const e = a.data.election;
      setF((prev) => (prev.title === '' || tick === 0 ? { title: e.title, category: e.category, school_year: e.school_year ?? '', starts_at: toLocal(e.starts_at), ends_at: toLocal(e.ends_at), description: e.description ?? '', results_visibility: e.results_visibility } : prev));
      setRules({ require_all_positions: !!e.voting_rules?.require_all_positions, require_organizer: !!e.voting_rules?.require_organizer });
      setPos(b.ok ? b.data.positions : []); setCands(c.ok ? c.data.candidates : []);
    })();
    return () => { live = false; };
  }, [id, tick]);

  // Organizer list is admin-only; loaded separately so organizers never call it.
  useEffect(() => {
    let live = true;
    if (!d?.permissions.lifecycle) return () => { live = false; };
    api<{ organizers: Org[]; editPermission: boolean }>('GET', `/api/admin/elections/${id}/organizers`).then((r) => {
      if (!live || !r.ok) return;
      setOrgs(r.data.organizers); setOrgEditPerm(r.data.editPermission);
    });
    return () => { live = false; };
  }, [id, d?.permissions.lifecycle, tick]);

  const ok = (m: string) => { setErr(''); setMsg(m); refresh(); };
  const fail = (m: string) => { setMsg(''); setErr(m); };
  const editable = d ? (d.election.status === 'draft' || d.election.status === 'scheduled') : false;
  const running = d ? (d.election.status === 'ongoing' || d.election.status === 'paused') : false;

  async function transition(to: string, needsReason?: boolean) {
    if (needsReason && reason.trim().length < 3) return fail('Please enter a reason (at least 3 characters) first.');
    const r = await api('POST', `/api/admin/elections/${id}/status`, { to, reason: reason.trim() || undefined });
    if (!r.ok) return fail(r.error + (r.data.problems ? ' See the checklist below.' : ''));
    setReason(''); ok(`Status changed to ${STATUS_LABEL[to]}.`);
  }

  async function saveElection(e: FormEvent) {
    e.preventDefault();
    if (!d) return;
    const cur = d.election;
    const body: Record<string, unknown> = {};
    if (f.title !== cur.title) body.title = f.title;
    if (f.category !== cur.category) body.category = f.category;
    if (f.school_year !== (cur.school_year ?? '')) body.school_year = f.school_year;
    if (f.starts_at && f.starts_at !== toLocal(cur.starts_at)) body.starts_at = new Date(f.starts_at).toISOString();
    if (f.ends_at && f.ends_at !== toLocal(cur.ends_at)) body.ends_at = new Date(f.ends_at).toISOString();
    if (f.description !== (cur.description ?? '')) body.description = f.description;
    if (f.results_visibility !== cur.results_visibility) body.results_visibility = f.results_visibility;
    if (JSON.stringify(rules) !== JSON.stringify(cur.voting_rules ?? {})) body.voting_rules = rules;
    if (Object.keys(body).length === 0) return fail('Nothing has changed.');
    const r = await api('PATCH', `/api/admin/elections/${id}`, body);
    if (r.ok) ok('Election saved.'); else fail(r.error);
  }
  async function uploadBanner() {
    if (!banner) return;
    const r = await upload('election-banner', id, banner);
    if (r.ok) { setBanner(undefined); ok('Banner saved.'); } else fail(r.error);
  }
  async function removeBanner() {
    const r = await api('DELETE', '/api/admin/uploads', { kind: 'election-banner', targetId: id });
    if (r.ok) ok('Banner removed.'); else fail(r.error);
  }

  async function addPosition(e: FormEvent) {
    e.preventDefault();
    const r = await api('POST', '/api/admin/positions', { election_id: id, title: pTitle, min_selections: pMin, max_selections: pMax, allow_abstain: pAbs });
    if (r.ok) { setPTitle(''); ok('Position added.'); } else fail(r.error);
  }
  async function savePosition(pid: string) {
    const r = await api('PATCH', `/api/admin/positions/${pid}`, pEdit);
    if (r.ok) { setEditPos(null); ok('Position saved.'); } else fail(r.error);
  }
  async function delPosition(pid: string) {
    const r = await api('DELETE', `/api/admin/positions/${pid}`);
    if (r.ok) ok('Position deleted.'); else fail(r.error);
  }
  async function movePosition(index: number, dir: -1 | 1) {
    const ids = pos.map((p) => p.id); const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    const r = await api('POST', '/api/admin/positions/reorder', { election_id: id, ids });
    if (r.ok) ok('Order saved.'); else fail(r.error);
  }

  async function addCandidate(e: FormEvent) {
    e.preventDefault();
    const r = await api('POST', '/api/admin/candidates', { election_id: id, candidate_number: cNum, full_name: cName, party: cParty, slogan: cSlogan, position_ids: cPos });
    if (r.ok) { setCName(''); setCSlogan(''); setCParty(''); setCPos([]); setCNum(cNum + 1); ok('Candidate registered (pending approval).'); } else fail(r.error);
  }
  function startEditCand(c: Cand) {
    setEditCand(c.id);
    setCEdit({ candidate_number: c.candidate_number, full_name: c.full_name, grade: c.grade ?? '', section: c.section ?? '', party: c.party ?? '', slogan: c.slogan ?? '', biography: c.biography ?? '', platform: c.platform ?? '', achievements: (c.achievements ?? []).join('\n'), position_ids: c.position_ids });
  }
  async function saveCandidate(cid: string) {
    const body = { ...cEdit, achievements: String(cEdit.achievements).split('\n').map((x: string) => x.trim()).filter(Boolean) };
    const r = await api('PATCH', `/api/admin/candidates/${cid}`, body);
    if (r.ok) { setEditCand(null); ok('Candidate saved.'); } else fail(r.error);
  }
  async function setStatus(cid: string, status: string) {
    const needs = status === 'disqualified';
    if (needs && reason.trim().length < 3) return fail('Enter a reason in the box above first (at least 3 characters).');
    const r = await api('POST', `/api/admin/candidates/${cid}/status`, { status, reason: needs ? reason.trim() : undefined });
    if (r.ok) { setReason(''); ok(`Candidate ${status}.`); } else fail(r.error);
  }
  async function photo(cid: string, file: File | undefined) {
    if (!file) return;
    const r = await upload('candidate-photo', cid, file);
    if (r.ok) ok('Photo saved.'); else fail(r.error);
  }
  async function removePhoto(cid: string) {
    const r = await api('DELETE', '/api/admin/uploads', { kind: 'candidate-photo', targetId: cid });
    if (r.ok) ok('Photo removed.'); else fail(r.error);
  }

  async function setOrg(o: Org, patch: Partial<Pick<Org, 'assigned' | 'can_manage_candidates' | 'can_manage_students'>>) {
    const next = { assigned: o.assigned, can_manage_candidates: o.can_manage_candidates, can_manage_students: o.can_manage_students, ...patch };
    const r = await api('POST', `/api/admin/elections/${id}/organizers`, { organizer_id: o.id, active: next.assigned, can_manage_candidates: next.can_manage_candidates, can_manage_students: next.can_manage_students });
    if (r.ok) ok(`Organizer ${o.full_name} updated.`); else fail(r.error);
  }
  async function toggleOrgEdit(enabled: boolean) {
    const r = await api('POST', '/api/admin/organizer-permissions', { enabled });
    if (r.ok) ok(`Assigned organizers ${enabled ? 'can now' : 'can no longer'} edit election details.`); else fail(r.error);
  }

  async function runRule(action: 'preview' | 'apply') {
    const values = ruleVals.split(',').map((s) => s.trim()).filter(Boolean);
    const body: any = rule === 'all' ? { mode: 'all' } : rule === 'manual' ? { mode: 'manual' }
      : rule === 'grade' ? { mode: 'grade', grades: values } : rule === 'section' ? { mode: 'section', sections: values } : { mode: 'department', departments: values };
    const r = await api('POST', `/api/admin/elections/${id}/eligibility`, { action, rule: body });
    if (!r.ok) return fail(r.error);
    if (action === 'preview') { setPreview(r.data.result); setMsg(''); } else ok(`Eligibility applied: ${r.data.result.eligible_total} eligible students.`);
  }

  if (err && !d) return <p role="alert" className="ed-alert err">{err}</p>;
  if (!d) return <Loader />;
  const e = d.election; const p = d.permissions; const actions = NEXT[e.status] ?? [];
  const stats = d.stats;
  const voting = ['ongoing', 'paused', 'completed'].includes(e.status);
  const current = tab || (voting ? 'voting' : 'details');
  const tabs: { key: string; label: string; icon: LucideIcon }[] = [
    ...(voting ? [{ key: 'voting', label: 'Voting & results', icon: ChartNoAxesColumnIncreasing }] : []),
    { key: 'details', label: 'Details', icon: Settings2 },
    { key: 'positions', label: `Positions (${pos.length})`, icon: ListOrdered },
    { key: 'candidates', label: `Candidates (${cands.length})`, icon: Users },
    { key: 'access', label: p.lifecycle ? 'Voters & organizers' : 'Voters', icon: UserCheck },
  ];

  return (
    <div className="sm-page ed-page">
      <Link href={base} className="ed-back"><ArrowLeft size={16} aria-hidden="true" /> All elections</Link>
      <header className="sm-header">
        <span className="sm-header-icon" aria-hidden="true"><Vote size={36} /></span>
        <div>
          <h1>{e.title}</h1>
          <div className="ed-meta">
            <span className={`ed-status s-${e.status}`}>{STATUS_LABEL[e.status]}</span>
            <span className="ed-chip">{e.category.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())}</span>
            <span className="ed-chip">{e.school_year || 'School year not set'}</span>
            <span className="ed-chip"><CalendarDays size={14} aria-hidden="true" /> {new Date(e.starts_at).toLocaleString()} to {new Date(e.ends_at).toLocaleString()}</span>
          </div>
        </div>
        <span className="sm-dots" aria-hidden="true" />
      </header>

      {p.lifecycle && actions.length > 0 && (
        <section className="ed-card ed-controls">
          <Head icon={SlidersHorizontal} title="Election controls">A reason is required to pause, cancel or close an election, and to disqualify a candidate.</Head>
          <div className="ed-actionbar">
            <input className="ed-input ed-reason" placeholder="Reason" value={reason} onChange={(x) => setReason(x.target.value)} aria-label="Reason" />
            {actions.map((a) => (
              <button key={a.to} type="button" className={`ed-btn ${a.to === 'cancelled' ? 'danger' : ''}`} onClick={() => transition(a.to, a.needsReason)}>{a.label}</button>
            ))}
          </div>
        </section>
      )}

      {e.status === 'draft' && d.problems.length > 0 && (
        <div role="alert" className="ed-alert warn">
          <strong>Not ready to publish. Fix these first:</strong>
          <ul>{d.problems.map((x, i) => <li key={`${x.code}-${i}`}>{x.message}</li>)}</ul>
        </div>
      )}
      {e.status === 'draft' && d.problems.length === 0 && <div className="ed-alert ok">All publishing checks pass.</div>}
      {msg && <div role="status" className="ed-alert ok">{msg}</div>}
      {err && <div role="alert" className="ed-alert err">{err}</div>}

      <section className="ed-stats">
        <Stat label="Positions" value={stats?.positions ?? pos.length} icon={ListOrdered} tone="blue" />
        <Stat label="Candidates" value={stats?.candidates.total ?? cands.length} hint={`${stats?.candidates.approved ?? 0} approved · ${stats?.candidates.pending ?? 0} pending`} icon={Users} tone="violet" />
        <Stat label="Eligible students" value={stats?.eligible ?? 0} icon={UserCheck} tone="amber" />
        <Stat label="Voted" value={stats?.voted ?? 0} icon={BadgeCheck} tone="green" />
      </section>

      <nav className="ed-tabs" aria-label="Election sections">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" className="ed-tab" aria-pressed={current === key} onClick={() => setTab(key)}>
            <Icon size={17} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>

      {voting && (
        <div hidden={current !== 'voting'}>
          {p.students && <VotingStatusPanel electionId={id} />}
          <ResultsPanel electionId={id} />
        </div>
      )}

      <div className="ed-grid" hidden={current !== 'details'}>
          <section className="ed-card">
            <Head icon={Settings2} title="Election details">Draft and scheduled elections can be edited. The server decides which fields are allowed.</Head>
            {p.edit ? (
              <form onSubmit={saveElection}>
                <div className="ed-form-grid">
                  <label className="ed-field full">
                    <span>Name</span>
                    <input className="ed-input" minLength={3} maxLength={160} value={f.title} onChange={(x) => setF({ ...f, title: x.target.value })} disabled={!(editable)} />
                  </label>
                  <label className="ed-field">
                    <span>Category</span>
                    <select className="ed-input" value={f.category} onChange={(x) => setF({ ...f, category: x.target.value })} disabled={e.status !== 'draft'}>
                      {CATS.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
                    </select>
                  </label>
                  <label className="ed-field">
                    <span>School year</span>
                    <input className="ed-input" maxLength={40} value={f.school_year} onChange={(x) => setF({ ...f, school_year: x.target.value })} disabled={!editable} />
                  </label>
                  <label className="ed-field">
                    <span>Starts</span>
                    <input className="ed-input" type="datetime-local" value={f.starts_at} onChange={(x) => setF({ ...f, starts_at: x.target.value })} disabled={!editable} />
                  </label>
                  <label className="ed-field">
                    <span>Ends</span>
                    <input className="ed-input" type="datetime-local" value={f.ends_at} onChange={(x) => setF({ ...f, ends_at: x.target.value })} disabled={running ? false : !editable} />
                  </label>
                  <label className="ed-field full">
                    <span>Description</span>
                    <textarea className="ed-input" value={f.description} onChange={(x) => setF({ ...f, description: x.target.value })} maxLength={3000} placeholder="Description (at least 10 characters to publish)" aria-label="Description" />
                  </label>
                  <label className="ed-field">
                    <span>Result visibility</span>
                    <select className="ed-input" value={f.results_visibility} onChange={(x) => setF({ ...f, results_visibility: x.target.value })}>
                      <option value="hidden">Hidden</option><option value="delayed">Delayed</option><option value="final_only">Final only</option><option value="public">Public</option>
                    </select>
                  </label>
                </div>
                <fieldset className="ed-rules">
                  <legend>Voting rules</legend>
                  <label className="ed-check"><input type="checkbox" checked={rules.require_all_positions} onChange={(x) => setRules({ ...rules, require_all_positions: x.target.checked })} disabled={!editable} /> Voters must answer every position (or abstain where allowed)</label>
                  <label className="ed-check"><input type="checkbox" checked={rules.require_organizer} onChange={(x) => setRules({ ...rules, require_organizer: x.target.checked })} disabled={!editable} /> Require at least one assigned organizer before publishing</label>
                  <small className="ed-muted">Voting rules must be set before the election can be published.</small>
                </fieldset>
                <div className="ed-footer-action"><button type="submit" className="ed-btn" disabled={!p.edit}>Save election</button></div>
              </form>
            ) : <p className="ed-muted">You can view this election. Only the Super Admin or a permitted organizer can edit it.</p>}
          </section>

          <section className="ed-card">
            <Head icon={ImageIcon} title="Banner image">Shown at the top of the public election page.</Head>
            {e.banner_url && <img src={e.banner_url} alt="Election banner" className="ed-banner" />}
            {p.edit ? (
              <>
                <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Banner image file" className="ed-file" onChange={(x) => setBanner(x.target.files?.[0])} />
                <div className="ed-actions ed-banner-actions">
                  <button type="button" className="ed-btn sm" onClick={uploadBanner} disabled={!banner}>Upload banner</button>
                  {e.banner_url && <button type="button" className="ed-btn danger sm" onClick={removeBanner}>Remove banner</button>}
                </div>
                <small className="ed-muted">JPG, PNG or WebP, up to 3 MB.</small>
              </>
            ) : !e.banner_url && <p className="ed-muted">No banner uploaded.</p>}
          </section>
      </div>

          <section className="ed-card" hidden={current !== 'positions'}>
            <Head icon={ListOrdered} title="Positions">Voters choose from these positions, in this order.</Head>
            {pos.length === 0 && <p className="ed-muted">No positions yet.</p>}
            {pos.map((x, i) => (
              <div key={x.id} className="ed-row">
                {editPos === x.id ? (
                  <div className="ed-inline">
                    <input className="ed-input" aria-label="Position name" value={pEdit.title} onChange={(y) => setPEdit({ ...pEdit, title: y.target.value })} />
                    <label className="ed-inline-label">Min <input className="ed-input ed-small" type="number" min={0} max={20} value={pEdit.min_selections} onChange={(y) => setPEdit({ ...pEdit, min_selections: Number(y.target.value) })} /></label>
                    <label className="ed-inline-label">Max <input className="ed-input ed-small" type="number" min={1} max={20} value={pEdit.max_selections} onChange={(y) => setPEdit({ ...pEdit, max_selections: Number(y.target.value) })} /></label>
                    <label className="ed-check"><input type="checkbox" checked={pEdit.allow_abstain} onChange={(y) => setPEdit({ ...pEdit, allow_abstain: y.target.checked })} /> Allow abstain</label>
                    <button type="button" className="ed-btn sm" onClick={() => savePosition(x.id)}>Save</button>
                    <button type="button" className="ed-btn ghost sm" onClick={() => setEditPos(null)}>Cancel</button>
                  </div>
                ) : (
                  <>
                    <span className="ed-index">{i + 1}</span>
                    <div className="ed-row-info">
                      <strong>{x.title}</strong>
                      <span className="ed-muted">Select {x.min_selections}–{x.max_selections}{x.allow_abstain ? ' · abstain allowed' : ''} · {x.candidate_count} candidate(s)</span>
                    </div>
                    {editable && p.edit && (
                      <div className="ed-actions">
                        <button type="button" className="ed-btn ghost sm" onClick={() => movePosition(i, -1)} aria-label={`Move ${x.title} up`}><ArrowUp size={15} /></button>
                        <button type="button" className="ed-btn ghost sm" onClick={() => movePosition(i, 1)} aria-label={`Move ${x.title} down`}><ArrowDown size={15} /></button>
                        <button type="button" className="ed-btn ghost sm" onClick={() => { setEditPos(x.id); setPEdit({ title: x.title, min_selections: x.min_selections, max_selections: x.max_selections, allow_abstain: x.allow_abstain }); }}>Edit</button>
                        <button type="button" className="ed-btn danger sm" onClick={() => delPosition(x.id)}>Delete</button>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
            {editable && p.edit && (
              <form onSubmit={addPosition} className="ed-add">
                <input className="ed-input" required minLength={2} maxLength={120} placeholder="Position name (e.g. President)" value={pTitle} onChange={(x) => setPTitle(x.target.value)} />
                <label className="ed-inline-label">Min <input className="ed-input ed-small" type="number" min={0} max={20} value={pMin} onChange={(x) => setPMin(Number(x.target.value))} /></label>
                <label className="ed-inline-label">Max <input className="ed-input ed-small" type="number" min={1} max={20} value={pMax} onChange={(x) => setPMax(Number(x.target.value))} /></label>
                <label className="ed-check"><input type="checkbox" checked={pAbs} onChange={(x) => setPAbs(x.target.checked)} /> Allow abstain</label>
                <button type="submit" className="ed-btn">Add position</button>
              </form>
            )}
          </section>

          <section className="ed-card" hidden={current !== 'candidates'}>
            <Head icon={Users} title="Candidates">Only approved candidates appear publicly. Use the reason box under Election controls to disqualify a candidate.</Head>
            {cands.length === 0 && <p className="ed-muted">No candidates yet.</p>}
            {cands.map((c) => (
              <div key={c.id} className="ed-cand">
                <div className="ed-cand-main">
                  {c.photo_url
                    ? <img src={c.photo_url} alt={`Photo of ${c.full_name}`} width={52} height={52} className="ed-photo" />
                    : <div className="ed-photo ed-photo-empty" aria-hidden />}
                  <div className="ed-row-info">
                    <strong>#{c.candidate_number} {c.full_name}</strong>
                    <span className="ed-muted">{c.positions.join(', ') || 'No position assigned'}{c.party ? ` · ${c.party}` : ''}</span>
                    {c.status_reason && <span className="ed-danger-text">Reason: {c.status_reason}</span>}
                  </div>
                  <span className={`ed-approval a-${c.approval_status}`}>{c.approval_status}</span>
                  <div className="ed-actions">
                    <button type="button" className="ed-btn ghost sm" onClick={() => setOpenCand(openCand === c.id ? null : c.id)}>{openCand === c.id ? 'Hide details' : 'View details'}</button>
                    {p.candidates && editable && c.approval_status === 'pending' && <button type="button" className="ed-btn sm" onClick={() => setStatus(c.id, 'approved')}>Approve</button>}
                    {p.candidates && editable && c.approval_status === 'approved' && <button type="button" className="ed-btn ghost sm" onClick={() => setStatus(c.id, 'pending')}>Back to pending</button>}
                    {p.candidates && (editable || running) && !['archived', 'disqualified'].includes(c.approval_status) && (
                      <button type="button" className="ed-btn danger sm" onClick={() => setStatus(c.id, 'disqualified')}>Disqualify</button>)}
                    {p.candidates && editable && c.approval_status !== 'archived' && <button type="button" className="ed-btn ghost sm" onClick={() => setStatus(c.id, 'archived')}>Archive</button>}
                    {p.candidates && editable && <button type="button" className="ed-btn ghost sm" onClick={() => startEditCand(c)}>Edit</button>}
                    {p.candidates && editable && (
                      <label className="ed-btn ghost sm ed-file-label">
                        {c.photo_url ? 'Replace photo' : 'Add photo'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="ed-hidden" onChange={(x) => photo(c.id, x.target.files?.[0])} />
                      </label>)}
                    {p.candidates && editable && c.photo_url && <button type="button" className="ed-btn danger sm" onClick={() => removePhoto(c.id)}>Remove photo</button>}
                  </div>
                </div>
                {openCand === c.id && (
                  <dl className="ed-details">
                    <div><dt>Grade / section</dt><dd>{c.grade || '—'} / {c.section || '—'}</dd></div>
                    <div><dt>Party</dt><dd>{c.party || '—'}</dd></div>
                    <div><dt>Slogan</dt><dd>{c.slogan || '—'}</dd></div>
                    <div><dt>Biography</dt><dd>{c.biography || '—'}</dd></div>
                    <div><dt>Platform</dt><dd>{c.platform || '—'}</dd></div>
                    <div><dt>Achievements</dt><dd>{c.achievements?.length ? <ul>{c.achievements.map((a) => <li key={a}>{a}</li>)}</ul> : '—'}</dd></div>
                  </dl>)}
                {editCand === c.id && (
                  <div className="ed-edit-cand">
                    <div className="ed-form-grid">
                      <input className="ed-input" type="number" min={1} aria-label="Candidate number" value={cEdit.candidate_number} onChange={(x) => setCEdit({ ...cEdit, candidate_number: Number(x.target.value) })} />
                      <input className="ed-input" aria-label="Full name" placeholder="Full name" value={cEdit.full_name} onChange={(x) => setCEdit({ ...cEdit, full_name: x.target.value })} />
                      <input className="ed-input" aria-label="Grade" placeholder="Grade" value={cEdit.grade} onChange={(x) => setCEdit({ ...cEdit, grade: x.target.value })} />
                      <input className="ed-input" aria-label="Section" placeholder="Section" value={cEdit.section} onChange={(x) => setCEdit({ ...cEdit, section: x.target.value })} />
                      <input className="ed-input" aria-label="Party" placeholder="Party" value={cEdit.party} onChange={(x) => setCEdit({ ...cEdit, party: x.target.value })} />
                      <input className="ed-input" aria-label="Slogan" placeholder="Campaign slogan" value={cEdit.slogan} onChange={(x) => setCEdit({ ...cEdit, slogan: x.target.value })} />
                      <textarea className="ed-input ed-full" aria-label="Biography" placeholder="Biography" value={cEdit.biography} onChange={(x) => setCEdit({ ...cEdit, biography: x.target.value })} />
                      <textarea className="ed-input ed-full" aria-label="Platform" placeholder="Campaign platform" value={cEdit.platform} onChange={(x) => setCEdit({ ...cEdit, platform: x.target.value })} />
                      <textarea className="ed-input ed-full" aria-label="Achievements" placeholder="Achievements, one per line" value={cEdit.achievements} onChange={(x) => setCEdit({ ...cEdit, achievements: x.target.value })} />
                    </div>
                    <div className="ed-checks">{pos.map((x) => (
                      <label key={x.id} className="ed-check"><input type="checkbox" checked={cEdit.position_ids.includes(x.id)} onChange={(y) => setCEdit({ ...cEdit, position_ids: y.target.checked ? [...cEdit.position_ids, x.id] : cEdit.position_ids.filter((z: string) => z !== x.id) })} /> {x.title}</label>))}</div>
                    <div className="ed-actions">
                      <button type="button" className="ed-btn" disabled={cEdit.position_ids.length === 0} onClick={() => saveCandidate(c.id)}>Save candidate</button>
                      <button type="button" className="ed-btn ghost" onClick={() => setEditCand(null)}>Cancel</button>
                    </div>
                  </div>)}
              </div>))}
            {p.candidates && editable && pos.length > 0 && <CandidateImport electionId={id} onDone={ok} />}
            {p.candidates && editable && pos.length > 0 && (
              <form onSubmit={addCandidate} className="ed-add-cand">
                <h3><UserPlus size={18} aria-hidden="true" /> Add candidate</h3>
                <div className="ed-form-grid">
                  <input className="ed-input" required min={1} type="number" value={cNum} onChange={(x) => setCNum(Number(x.target.value))} aria-label="Candidate number" />
                  <input className="ed-input" required minLength={2} maxLength={160} placeholder="Full name" value={cName} onChange={(x) => setCName(x.target.value)} />
                  <input className="ed-input" maxLength={120} placeholder="Party (optional)" value={cParty} onChange={(x) => setCParty(x.target.value)} />
                  <input className="ed-input" maxLength={300} placeholder="Campaign slogan (optional)" value={cSlogan} onChange={(x) => setCSlogan(x.target.value)} />
                </div>
                <div className="ed-checks">{pos.map((x) => (
                  <label key={x.id} className="ed-check"><input type="checkbox" checked={cPos.includes(x.id)} onChange={(y) => setCPos(y.target.checked ? [...cPos, x.id] : cPos.filter((z) => z !== x.id))} /> {x.title}</label>))}</div>
                <div className="ed-footer-action"><button type="submit" className="ed-btn" disabled={cPos.length === 0}>Register candidate</button></div>
              </form>)}
            <small className="ed-muted">Archived candidates are kept for records and cannot be edited.</small>
          </section>

      <div className="ed-grid even" hidden={current !== 'access'}>
          {p.lifecycle && (
            <section className="ed-card">
              <Head icon={UserCog} title="Organizers">Organizers can never change election status or eligibility rules.</Head>
              <label className="ed-check ed-check-block">
                <input type="checkbox" checked={orgEditPerm} onChange={(x) => toggleOrgEdit(x.target.checked)} /> Assigned organizers may edit this school&apos;s election details (off by default)
              </label>
              {orgs.length === 0 && <p className="ed-muted">No organizer accounts exist yet. <a href="/admin/organizers">Create them in Organizers</a> first.</p>}
              {orgs.map((o) => (
                <div key={o.id} className="ed-org">
                  <div className="ed-row-info">
                    <strong>{o.full_name}</strong>
                    <span className="ed-muted">{o.username}{o.account_active ? '' : ' (account inactive)'}</span>
                  </div>
                  <label className="ed-check"><input type="checkbox" checked={o.assigned} onChange={(x) => setOrg(o, { assigned: x.target.checked })} /> Assigned</label>
                  <label className="ed-check"><input type="checkbox" checked={o.can_manage_candidates} disabled={!o.assigned} onChange={(x) => setOrg(o, { can_manage_candidates: x.target.checked })} /> Manage candidates</label>
                  <label className="ed-check"><input type="checkbox" checked={o.can_manage_students} disabled={!o.assigned} onChange={(x) => setOrg(o, { can_manage_students: x.target.checked })} /> View eligible students</label>
                </div>))}
            </section>
          )}

          <section className="ed-card">
            <Head icon={ShieldCheck} title="Eligible students">Eligible: <strong>{d.stats?.eligible ?? 0}</strong>. Current rule: {e.eligibility_rule?.mode ?? 'not set'}.</Head>
            {p.eligibility && editable && (
              <div className="ed-eligibility">
                <select className="ed-input" value={rule} onChange={(x) => setRule(x.target.value as any)} aria-label="Eligibility rule">
                  <option value="all">All active students</option><option value="grade">By grade</option><option value="section">By section</option><option value="department">By department</option><option value="manual">Manual only (keep current list)</option>
                </select>
                {(rule === 'grade' || rule === 'section' || rule === 'department') && <input className="ed-input" placeholder="Comma-separated, e.g. 10, 11" value={ruleVals} onChange={(x) => setRuleVals(x.target.value)} aria-label="Rule values" />}
                <div className="ed-actions">
                  <button type="button" className="ed-btn ghost sm" onClick={() => runRule('preview')}>Preview count</button>
                  <button type="button" className="ed-btn sm" onClick={() => runRule('apply')}>Apply rule</button>
                </div>
                {preview && <p>Would match <strong>{preview.matching}</strong> of {preview.active_students} active students.</p>}
                <small className="ed-muted">Applying never removes students who have already voted.</small>
              </div>)}
          </section>
      </div>
    </div>
  );
}
