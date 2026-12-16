/* eslint-disable @typescript-eslint/no-explicit-any -- JSON from our own validated routes */
'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { api, upload, STATUS_LABEL, NEXT, btn, btnAlt, btnDanger, card, input } from '@/components/admin/api';

type Election = { id: string; title: string; description: string; category: string; school_year: string; status: string; starts_at: string; ends_at: string; results_visibility: string; eligibility_rule: any; banner_url: string | null; voting_rules: Record<string, boolean> | null };
type Detail = { election: Election; stats: any; problems: { code: string; message: string }[]; permissions: Record<string, boolean> };
type Pos = { id: string; title: string; sort_order: number; min_selections: number; max_selections: number; allow_abstain: boolean; candidate_count: number };
type Cand = { id: string; candidate_number: number; full_name: string; grade: string; section: string; party: string; slogan: string; biography: string; platform: string; achievements: string[]; approval_status: string; status_reason: string | null; photo_url: string | null; position_ids: string[]; positions: string[] };
type Org = { id: string; full_name: string; username: string; account_active: boolean; assigned: boolean; can_manage_candidates: boolean; can_manage_students: boolean };

const CATS = ['student_council', 'classroom', 'grade_level', 'club', 'organization', 'custom'];
const toLocal = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

export default function ElectionDetail({ id, base = '/admin/elections' }: { id: string; base?: string }) {
  const [d, setD] = useState<Detail | null>(null);
  const [pos, setPos] = useState<Pos[]>([]);
  const [cands, setCands] = useState<Cand[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [orgEditPerm, setOrgEditPerm] = useState(false);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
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
    r.ok ? ok('Election saved.') : fail(r.error);
  }
  async function uploadBanner() {
    if (!banner) return;
    const r = await upload('election-banner', id, banner);
    if (r.ok) { setBanner(undefined); ok('Banner saved.'); } else fail(r.error);
  }
  async function removeBanner() {
    const r = await api('DELETE', '/api/admin/uploads', { kind: 'election-banner', targetId: id });
    r.ok ? ok('Banner removed.') : fail(r.error);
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
    r.ok ? ok('Position deleted.') : fail(r.error);
  }
  async function movePosition(index: number, dir: -1 | 1) {
    const ids = pos.map((p) => p.id); const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    const r = await api('POST', '/api/admin/positions/reorder', { election_id: id, ids });
    r.ok ? ok('Order saved.') : fail(r.error);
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
    r.ok ? ok('Photo saved.') : fail(r.error);
  }
  async function removePhoto(cid: string) {
    const r = await api('DELETE', '/api/admin/uploads', { kind: 'candidate-photo', targetId: cid });
    r.ok ? ok('Photo removed.') : fail(r.error);
  }

  async function setOrg(o: Org, patch: Partial<Pick<Org, 'assigned' | 'can_manage_candidates' | 'can_manage_students'>>) {
    const next = { assigned: o.assigned, can_manage_candidates: o.can_manage_candidates, can_manage_students: o.can_manage_students, ...patch };
    const r = await api('POST', `/api/admin/elections/${id}/organizers`, { organizer_id: o.id, active: next.assigned, can_manage_candidates: next.can_manage_candidates, can_manage_students: next.can_manage_students });
    r.ok ? ok(`Organizer ${o.full_name} updated.`) : fail(r.error);
  }
  async function toggleOrgEdit(enabled: boolean) {
    const r = await api('POST', '/api/admin/organizer-permissions', { enabled });
    r.ok ? ok(`Assigned organizers ${enabled ? 'can now' : 'can no longer'} edit election details.`) : fail(r.error);
  }

  async function runRule(action: 'preview' | 'apply') {
    const values = ruleVals.split(',').map((s) => s.trim()).filter(Boolean);
    const body: any = rule === 'all' ? { mode: 'all' } : rule === 'manual' ? { mode: 'manual' }
      : rule === 'grade' ? { mode: 'grade', grades: values } : rule === 'section' ? { mode: 'section', sections: values } : { mode: 'department', departments: values };
    const r = await api('POST', `/api/admin/elections/${id}/eligibility`, { action, rule: body });
    if (!r.ok) return fail(r.error);
    if (action === 'preview') { setPreview(r.data.result); setMsg(''); } else ok(`Eligibility applied: ${r.data.result.eligible_total} eligible students.`);
  }

  if (err && !d) return <p role="alert" style={{ color: '#b42318' }}>{err}</p>;
  if (!d) return <p>Loading…</p>;
  const e = d.election; const p = d.permissions; const actions = NEXT[e.status] ?? [];

  return (
    <>
      <section style={card}>
        <p style={{ margin: 0, color: '#647a9b' }}>{e.category.replace(/_/g, ' ')} · {e.school_year || 'School year not set'}</p>
        <h2 style={{ margin: '4px 0' }}>{e.title}</h2>
        <p><strong>Status: {STATUS_LABEL[e.status]}</strong> · {new Date(e.starts_at).toLocaleString()} to {new Date(e.ends_at).toLocaleString()}</p>
        {e.banner_url && <img src={e.banner_url} alt="Election banner" style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 10 }} />}
        {d.stats && <p>Positions {d.stats.positions} · Candidates {d.stats.candidates.total} ({d.stats.candidates.approved} approved, {d.stats.candidates.pending} pending) · Eligible {d.stats.eligible} · Voted {d.stats.voted}</p>}
        {p.lifecycle && actions.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <input style={{ ...input, minWidth: 280 }} placeholder="Reason (required for pause, cancel, close)" value={reason} onChange={(x) => setReason(x.target.value)} aria-label="Reason" />
            {actions.map((a) => <button key={a.to} style={a.to === 'cancelled' ? btnDanger : btnAlt} onClick={() => transition(a.to, a.needsReason)}>{a.label}</button>)}
          </div>
        )}
        {e.status === 'draft' && d.problems.length > 0 && (
          <div role="alert" style={{ background: '#fff8e6', border: '1px solid #f3dca0', borderRadius: 10, padding: 12, marginTop: 12 }}>
            <strong>Not ready to publish. Fix these first:</strong>
            <ul>{d.problems.map((x, i) => <li key={`${x.code}-${i}`}>{x.message}</li>)}</ul>
          </div>
        )}
        {e.status === 'draft' && d.problems.length === 0 && <p style={{ color: '#1a7f45' }}>All publishing checks pass.</p>}
        <p role="status" style={{ color: '#1a7f45' }}>{msg}</p>
        {err && <p role="alert" style={{ color: '#b42318' }}>{err}</p>}
      </section>

      <section style={card}>
        <h3 style={{ marginTop: 0 }}>Election details</h3>
        {p.edit ? (
          <form onSubmit={saveElection}>
            <label style={{ display: 'block', margin: '6px 0' }}>Name <input style={{ ...input, width: '100%' }} minLength={3} maxLength={160} value={f.title} onChange={(x) => setF({ ...f, title: x.target.value })} disabled={!(editable)} /></label>
            <label>Category <select style={input} value={f.category} onChange={(x) => setF({ ...f, category: x.target.value })} disabled={e.status !== 'draft'}>{CATS.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}</select></label>{' '}
            <label>School year <input style={input} maxLength={40} value={f.school_year} onChange={(x) => setF({ ...f, school_year: x.target.value })} disabled={!editable} /></label>
            <div style={{ margin: '6px 0' }}>
              <label>Starts <input style={input} type="datetime-local" value={f.starts_at} onChange={(x) => setF({ ...f, starts_at: x.target.value })} disabled={!editable} /></label>{' '}
              <label>Ends <input style={input} type="datetime-local" value={f.ends_at} onChange={(x) => setF({ ...f, ends_at: x.target.value })} disabled={running ? false : !editable} /></label>
            </div>
            <textarea style={{ ...input, width: '100%', minHeight: 80 }} value={f.description} onChange={(x) => setF({ ...f, description: x.target.value })} maxLength={3000} placeholder="Description (at least 10 characters to publish)" aria-label="Description" />
            <label>Result visibility: <select style={input} value={f.results_visibility} onChange={(x) => setF({ ...f, results_visibility: x.target.value })}>
              <option value="hidden">Hidden</option><option value="delayed">Delayed</option><option value="final_only">Final only</option><option value="public">Public</option></select></label>
            <fieldset style={{ border: '1px solid #e6eefb', borderRadius: 8, margin: '10px 0', padding: 10 }}>
              <legend>Voting rules</legend>
              <label style={{ display: 'block' }}><input type="checkbox" checked={rules.require_all_positions} onChange={(x) => setRules({ ...rules, require_all_positions: x.target.checked })} disabled={!editable} /> Voters must answer every position (or abstain where allowed)</label>
              <label style={{ display: 'block' }}><input type="checkbox" checked={rules.require_organizer} onChange={(x) => setRules({ ...rules, require_organizer: x.target.checked })} disabled={!editable} /> Require at least one assigned organizer before publishing</label>
              <small>Voting rules must be set before the election can be published.</small>
            </fieldset>
            <button style={btn} disabled={!p.edit}>Save election</button>
          </form>
        ) : <p>You can view this election. Only the Super Admin or a permitted organizer can edit it.</p>}
        {p.edit && (
          <div style={{ marginTop: 14, borderTop: '1px solid #e6eefb', paddingTop: 12 }}>
            <h4 style={{ margin: '0 0 6px' }}>Banner image</h4>
            <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Banner image file" onChange={(x) => setBanner(x.target.files?.[0])} />{' '}
            <button style={btnAlt} onClick={uploadBanner} disabled={!banner}>Upload banner</button>{' '}
            {e.banner_url && <button style={btnDanger} onClick={removeBanner}>Remove banner</button>}
            <br /><small>JPG, PNG or WebP, up to 3 MB.</small>
          </div>
        )}
      </section>

      <section style={card}>
        <h3 style={{ marginTop: 0 }}>Positions</h3>
        {pos.length === 0 && <p>No positions yet.</p>}
        {pos.map((x, i) => (
          <div key={x.id} style={{ borderTop: '1px solid #e6eefb', padding: '8px 0' }}>
            {editPos === x.id ? (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input style={input} aria-label="Position name" value={pEdit.title} onChange={(y) => setPEdit({ ...pEdit, title: y.target.value })} />
                <label>Min <input style={{ ...input, width: 70 }} type="number" min={0} max={20} value={pEdit.min_selections} onChange={(y) => setPEdit({ ...pEdit, min_selections: Number(y.target.value) })} /></label>
                <label>Max <input style={{ ...input, width: 70 }} type="number" min={1} max={20} value={pEdit.max_selections} onChange={(y) => setPEdit({ ...pEdit, max_selections: Number(y.target.value) })} /></label>
                <label><input type="checkbox" checked={pEdit.allow_abstain} onChange={(y) => setPEdit({ ...pEdit, allow_abstain: y.target.checked })} /> Allow abstain</label>
                <button style={btn} onClick={() => savePosition(x.id)}>Save</button>
                <button style={btnAlt} onClick={() => setEditPos(null)}>Cancel</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <strong style={{ minWidth: 200 }}>{x.title}</strong>
                <span>Select {x.min_selections}–{x.max_selections}{x.allow_abstain ? ' · abstain allowed' : ''} · {x.candidate_count} candidate(s)</span>
                {editable && p.edit && <>
                  <button style={btnAlt} onClick={() => movePosition(i, -1)} aria-label={`Move ${x.title} up`}>↑</button>
                  <button style={btnAlt} onClick={() => movePosition(i, 1)} aria-label={`Move ${x.title} down`}>↓</button>
                  <button style={btnAlt} onClick={() => { setEditPos(x.id); setPEdit({ title: x.title, min_selections: x.min_selections, max_selections: x.max_selections, allow_abstain: x.allow_abstain }); }}>Edit</button>
                  <button style={btnDanger} onClick={() => delPosition(x.id)}>Delete</button>
                </>}
              </div>)}
          </div>))}
        {editable && p.edit && (
          <form onSubmit={addPosition} style={{ marginTop: 12 }}>
            <input style={input} required minLength={2} maxLength={120} placeholder="Position name (e.g. President)" value={pTitle} onChange={(x) => setPTitle(x.target.value)} />
            <label>Min <input style={{ ...input, width: 70 }} type="number" min={0} max={20} value={pMin} onChange={(x) => setPMin(Number(x.target.value))} /></label>
            <label>Max <input style={{ ...input, width: 70 }} type="number" min={1} max={20} value={pMax} onChange={(x) => setPMax(Number(x.target.value))} /></label>
            <label><input type="checkbox" checked={pAbs} onChange={(x) => setPAbs(x.target.checked)} /> Allow abstain</label>{' '}
            <button style={btn}>Add position</button>
          </form>)}
      </section>

      <section style={card}>
        <h3 style={{ marginTop: 0 }}>Candidates</h3>
        {cands.length === 0 && <p>No candidates yet.</p>}
        {cands.map((c) => (
          <div key={c.id} style={{ borderTop: '1px solid #e6eefb', padding: '10px 0' }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              {c.photo_url ? <img src={c.photo_url} alt={`Photo of ${c.full_name}`} width={56} height={56} style={{ borderRadius: 8, objectFit: 'cover' }} /> : <div style={{ width: 56, height: 56, borderRadius: 8, background: '#e6eefb' }} aria-hidden />}
              <div style={{ flex: 1, minWidth: 220 }}>
                <strong>#{c.candidate_number} {c.full_name}</strong> <span style={{ color: '#647a9b' }}>· {c.approval_status}</span><br />
                <small>{c.positions.join(', ') || 'No position assigned'}{c.party ? ` · ${c.party}` : ''}</small>
                {c.status_reason && <><br /><small style={{ color: '#b42318' }}>Reason: {c.status_reason}</small></>}
              </div>
              <button style={btnAlt} onClick={() => setOpenCand(openCand === c.id ? null : c.id)}>{openCand === c.id ? 'Hide details' : 'View details'}</button>
              {p.candidates && editable && c.approval_status === 'pending' && <button style={btn} onClick={() => setStatus(c.id, 'approved')}>Approve</button>}
              {p.candidates && editable && c.approval_status === 'approved' && <button style={btnAlt} onClick={() => setStatus(c.id, 'pending')}>Back to pending</button>}
              {p.candidates && (editable || running) && !['archived', 'disqualified'].includes(c.approval_status) && (
                <button style={btnDanger} onClick={() => setStatus(c.id, 'disqualified')}>Disqualify</button>)}
              {p.candidates && editable && c.approval_status !== 'archived' && <button style={btnAlt} onClick={() => setStatus(c.id, 'archived')}>Archive</button>}
              {p.candidates && editable && <button style={btnAlt} onClick={() => startEditCand(c)}>Edit</button>}
              {p.candidates && editable && <label style={{ ...btnAlt, display: 'inline-block' }}>{c.photo_url ? 'Replace photo' : 'Add photo'}<input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(x) => photo(c.id, x.target.files?.[0])} /></label>}
              {p.candidates && editable && c.photo_url && <button style={btnDanger} onClick={() => removePhoto(c.id)}>Remove photo</button>}
            </div>
            {openCand === c.id && (
              <dl style={{ background: '#f4f8fd', borderRadius: 8, padding: 12, fontSize: 14 }}>
                <dt><strong>Grade / section</strong></dt><dd>{c.grade || '—'} / {c.section || '—'}</dd>
                <dt><strong>Party</strong></dt><dd>{c.party || '—'}</dd>
                <dt><strong>Slogan</strong></dt><dd>{c.slogan || '—'}</dd>
                <dt><strong>Biography</strong></dt><dd>{c.biography || '—'}</dd>
                <dt><strong>Platform</strong></dt><dd>{c.platform || '—'}</dd>
                <dt><strong>Achievements</strong></dt><dd>{c.achievements?.length ? <ul>{c.achievements.map((a) => <li key={a}>{a}</li>)}</ul> : '—'}</dd>
              </dl>)}
            {editCand === c.id && (
              <div style={{ background: '#f4f8fd', borderRadius: 8, padding: 12, marginTop: 8 }}>
                <input style={input} type="number" min={1} aria-label="Candidate number" value={cEdit.candidate_number} onChange={(x) => setCEdit({ ...cEdit, candidate_number: Number(x.target.value) })} />
                <input style={input} aria-label="Full name" placeholder="Full name" value={cEdit.full_name} onChange={(x) => setCEdit({ ...cEdit, full_name: x.target.value })} />
                <input style={input} aria-label="Grade" placeholder="Grade" value={cEdit.grade} onChange={(x) => setCEdit({ ...cEdit, grade: x.target.value })} />
                <input style={input} aria-label="Section" placeholder="Section" value={cEdit.section} onChange={(x) => setCEdit({ ...cEdit, section: x.target.value })} />
                <input style={input} aria-label="Party" placeholder="Party" value={cEdit.party} onChange={(x) => setCEdit({ ...cEdit, party: x.target.value })} />
                <input style={input} aria-label="Slogan" placeholder="Campaign slogan" value={cEdit.slogan} onChange={(x) => setCEdit({ ...cEdit, slogan: x.target.value })} />
                <textarea style={{ ...input, width: '100%', minHeight: 60 }} aria-label="Biography" placeholder="Biography" value={cEdit.biography} onChange={(x) => setCEdit({ ...cEdit, biography: x.target.value })} />
                <textarea style={{ ...input, width: '100%', minHeight: 60 }} aria-label="Platform" placeholder="Campaign platform" value={cEdit.platform} onChange={(x) => setCEdit({ ...cEdit, platform: x.target.value })} />
                <textarea style={{ ...input, width: '100%', minHeight: 60 }} aria-label="Achievements" placeholder="Achievements, one per line" value={cEdit.achievements} onChange={(x) => setCEdit({ ...cEdit, achievements: x.target.value })} />
                <div>{pos.map((x) => (
                  <label key={x.id} style={{ marginRight: 12 }}><input type="checkbox" checked={cEdit.position_ids.includes(x.id)} onChange={(y) => setCEdit({ ...cEdit, position_ids: y.target.checked ? [...cEdit.position_ids, x.id] : cEdit.position_ids.filter((z: string) => z !== x.id) })} /> {x.title}</label>))}</div>
                <button style={btn} disabled={cEdit.position_ids.length === 0} onClick={() => saveCandidate(c.id)}>Save candidate</button>{' '}
                <button style={btnAlt} onClick={() => setEditCand(null)}>Cancel</button>
              </div>)}
          </div>))}
        {p.candidates && editable && pos.length > 0 && (
          <form onSubmit={addCandidate} style={{ marginTop: 14, borderTop: '1px solid #e6eefb', paddingTop: 14 }}>
            <h4 style={{ margin: '0 0 8px' }}>Add candidate</h4>
            <input style={input} required min={1} type="number" value={cNum} onChange={(x) => setCNum(Number(x.target.value))} aria-label="Candidate number" />
            <input style={input} required minLength={2} maxLength={160} placeholder="Full name" value={cName} onChange={(x) => setCName(x.target.value)} />
            <input style={input} maxLength={120} placeholder="Party (optional)" value={cParty} onChange={(x) => setCParty(x.target.value)} />
            <input style={input} maxLength={300} placeholder="Campaign slogan (optional)" value={cSlogan} onChange={(x) => setCSlogan(x.target.value)} />
            <div style={{ margin: '6px 0' }}>{pos.map((x) => (
              <label key={x.id} style={{ marginRight: 12 }}><input type="checkbox" checked={cPos.includes(x.id)} onChange={(y) => setCPos(y.target.checked ? [...cPos, x.id] : cPos.filter((z) => z !== x.id))} /> {x.title}</label>))}</div>
            <button style={btn} disabled={cPos.length === 0}>Register candidate</button>
          </form>)}
        <small>Reason box above is used for disqualification. Archived candidates are kept for records and cannot be edited.</small>
      </section>

      {p.lifecycle && (
        <section style={card}>
          <h3 style={{ marginTop: 0 }}>Organizers</h3>
          <label style={{ display: 'block', marginBottom: 10 }}>
            <input type="checkbox" checked={orgEditPerm} onChange={(x) => toggleOrgEdit(x.target.checked)} /> Assigned organizers may edit this school&apos;s election details (off by default)
          </label>
          {orgs.length === 0 && <p>No organizer accounts exist yet. Create them in Organizer Management first.</p>}
          {orgs.map((o) => (
            <div key={o.id} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid #e6eefb', padding: '8px 0' }}>
              <strong style={{ minWidth: 200 }}>{o.full_name}</strong><small>{o.username}{o.account_active ? '' : ' (account inactive)'}</small>
              <label><input type="checkbox" checked={o.assigned} onChange={(x) => setOrg(o, { assigned: x.target.checked })} /> Assigned</label>
              <label><input type="checkbox" checked={o.can_manage_candidates} disabled={!o.assigned} onChange={(x) => setOrg(o, { can_manage_candidates: x.target.checked })} /> Manage candidates</label>
              <label><input type="checkbox" checked={o.can_manage_students} disabled={!o.assigned} onChange={(x) => setOrg(o, { can_manage_students: x.target.checked })} /> View eligible students</label>
            </div>))}
          <small>Organizers can never change election status or eligibility rules.</small>
        </section>
      )}

      <section style={card}>
        <h3 style={{ marginTop: 0 }}>Eligible students</h3>
        <p>Eligible: <strong>{d.stats?.eligible ?? 0}</strong> · Current rule: {e.eligibility_rule?.mode ?? 'not set'}</p>
        {p.eligibility && editable && (
          <>
            <select style={input} value={rule} onChange={(x) => setRule(x.target.value as any)} aria-label="Eligibility rule">
              <option value="all">All active students</option><option value="grade">By grade</option><option value="section">By section</option><option value="department">By department</option><option value="manual">Manual only (keep current list)</option>
            </select>
            {(rule === 'grade' || rule === 'section' || rule === 'department') && <input style={{ ...input, minWidth: 260 }} placeholder="Comma-separated, e.g. 10, 11" value={ruleVals} onChange={(x) => setRuleVals(x.target.value)} aria-label="Rule values" />}
            <button style={btnAlt} onClick={() => runRule('preview')}>Preview count</button>{' '}
            <button style={btn} onClick={() => runRule('apply')}>Apply rule</button>
            {preview && <p>Would match <strong>{preview.matching}</strong> of {preview.active_students} active students.</p>}
            <small>Applying never removes students who have already voted.</small>
          </>)}
      </section>
    </>
  );
}