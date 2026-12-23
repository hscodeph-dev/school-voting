'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { List, Search, SlidersHorizontal, UserCheck, UserPlus, UserX, Users } from 'lucide-react';
import { api } from '@/components/admin/api';
import { CardHead, ElectionPicker, PageHeader, Stat, useElections } from '../_ui/kit';

type Mode = 'all' | 'grade' | 'section' | 'department' | 'manual';
type Info = { rule: { mode?: string } | null; status: string; stats: { eligible: number; eligible_unprovisioned: number } | null; canEdit: boolean };
type Voter = { student_id: string; full_name: string; grade: string | null; section: string | null };
type Match = Voter & { id: string; enrollment_status: string; eligible: boolean };
type Groups = Record<'grade' | 'section' | 'department', string[]>;
const MODES: Record<Mode, string> = { all: 'All active students', grade: 'By grade', section: 'By section', department: 'By department', manual: 'Manual (choose students one by one)' };
const PAGE = 25;

function Manager({ electionId }: { electionId: string }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [voters, setVoters] = useState<Voter[]>([]);
  const [page, setPage] = useState(1);
  const [groups, setGroups] = useState<Groups>({ grade: [], section: [], department: [] });
  const [mode, setMode] = useState<Mode>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const [preview, setPreview] = useState('');
  const [q, setQ] = useState('');
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const url = `/api/admin/elections/${electionId}/eligibility`;

  useEffect(() => {
    let live = true;
    void Promise.all([
      api<Info>('GET', url),
      api<{ students: Voter[] }>('GET', `${url}?list=1&limit=${PAGE}&offset=${(page - 1) * PAGE}`),
      api<Groups>('GET', '/api/admin/eligibility?options=1'),
    ]).then(([a, b, c]) => {
      if (!live) return;
      if (a.ok) setInfo(a.data); else setErr(a.error);
      if (b.ok) setVoters(b.data.students); else setErr(b.error);
      if (c.ok) setGroups(c.data); else setErr(c.error);
    });
    return () => { live = false; };
  }, [url, page, tick]);

  const search = useCallback(async () => {
    const r = await api<{ students: Match[] }>('GET', `/api/admin/eligibility?electionId=${electionId}&q=${encodeURIComponent(q)}`);
    if (r.ok) setMatches(r.data.students); else setErr(r.error);
  }, [electionId, q]);

  const editable = !!info?.canEdit && ['draft', 'scheduled'].includes(info.status);
  const needsValues = mode === 'grade' || mode === 'section' || mode === 'department';

  async function run(action: 'preview' | 'apply') {
    setMsg(''); setErr(''); setPreview('');
    if (needsValues && picked.length === 0) { setErr('Select at least one group first.'); return; }
    if (action === 'apply' && mode !== 'manual' && !window.confirm('Apply this rule? Students outside it will no longer be able to vote, including any you added one by one.')) return;
    setBusy(true);
    const rule = needsValues ? { mode, [`${mode}s`]: picked } : { mode };
    const r = await api<{ result: { matching: number; active_students: number; eligible_total: number } }>('POST', url, { action, rule });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    if (action === 'preview') setPreview(mode === 'manual' ? 'Manual mode keeps the current voter list.' : `This rule matches ${r.data.result.matching} of ${r.data.result.active_students} active students.`);
    else { setMsg(`Rule applied. ${r.data.result.eligible_total} students can vote.`); setPage(1); setTick((t) => t + 1); if (matches) void search(); }
  }

  async function toggle(s: Match) {
    setMsg(''); setErr(''); setBusy(true);
    const r = await api('POST', '/api/admin/eligibility', { studentId: s.id, electionId, eligible: !s.eligible });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setMsg(`${s.full_name} ${s.eligible ? 'was removed from' : 'was added to'} the voter list.`);
    setTick((t) => t + 1);
    void search();
  }

  const eligible = info?.stats?.eligible ?? 0;
  const unready = info?.stats?.eligible_unprovisioned ?? 0;
  const last = Math.max(1, Math.ceil(eligible / PAGE));

  return (
    <>
      {err && <p role="alert" className="sm-alert err">{err}</p>}
      {msg && <p role="status" className="sm-alert ok">{msg}</p>}
      <section className="ak-stats">
        <Stat icon={UserCheck} tone="green" label="Eligible voters" value={info ? eligible : '…'} />
        <Stat icon={UserPlus} tone="blue" label="Ready to sign in" value={info ? eligible - unready : '…'} />
        <Stat icon={UserX} tone="amber" label="Sign-in not set up" value={info ? unready : '…'} />
        <Stat icon={SlidersHorizontal} tone="violet" label="Current rule" value={info?.rule?.mode ?? 'Not set'} />
      </section>
      {unready > 0 && <p className="ak-note warn">{unready} eligible students cannot sign in yet. <Link href="/admin/students/provision">Set up their sign-in</Link>.</p>}
      {info && !editable && <p className="ak-note">The voter list is locked. It can only change while an election is a draft or scheduled.</p>}

      {editable && (
        <>
          <section className="sm-card sm-card-accent">
            <CardHead icon={SlidersHorizontal} title="Eligibility Rule" text="Choose who can vote, preview the count, then apply." />
            <div className="ak-rule">
              <select className="sm-input" aria-label="Eligibility rule" value={mode} onChange={(e) => { setMode(e.target.value as Mode); setPicked([]); setPreview(''); }}>
                {Object.entries(MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {needsValues && (
              <fieldset className="ak-chips">
                <legend className="sm-sr">Groups</legend>
                {groups[mode].length === 0 && <span>No active students have a {mode} recorded.</span>}
                {groups[mode].map((v) => (
                  <label key={v} className={`ak-chip${picked.includes(v) ? ' on' : ''}`}>
                    <input type="checkbox" checked={picked.includes(v)} onChange={() => { setPicked(picked.includes(v) ? picked.filter((x) => x !== v) : [...picked, v]); setPreview(''); }} />
                    {v}
                  </label>
                ))}
              </fieldset>
            )}
            <div className="ak-actions">
              {preview && <span>{preview}</span>}
              <button type="button" className="sm-btn sm-btn-clear" disabled={busy} onClick={() => void run('preview')}>Preview count</button>
              <button type="button" className="sm-btn sm-btn-primary" disabled={busy} onClick={() => void run('apply')}>Apply rule</button>
            </div>
          </section>

          <section className="sm-card">
            <div className="sm-records-head">
              <CardHead icon={UserPlus} title="Individual Students" text="Add or remove one student. Only active students can be added." />
              <form className="sm-search" onSubmit={(e: FormEvent) => { e.preventDefault(); void search(); }}>
                <label className="sm-search-field">
                  <span className="sm-sr">Find a student</span>
                  <Search size={18} aria-hidden="true" />
                  <input className="sm-input" minLength={2} required placeholder="Search by name or student ID..." value={q} onChange={(e) => setQ(e.target.value)} />
                </label>
                <button type="submit" className="sm-btn sm-btn-primary">Search</button>
              </form>
            </div>
            {matches && (matches.length === 0 ? <p className="sm-empty">No students match.</p> : (
              <div className="sm-table-wrap">
                <table className="sm-table">
                  <thead><tr><th>Student ID</th><th>Name</th><th>Grade / Section</th><th>Voting</th><th>Actions</th></tr></thead>
                  <tbody>
                    {matches.map((s) => (
                      <tr key={s.id}>
                        <td className="sm-id">{s.student_id}</td>
                        <td className="sm-name">{s.full_name}</td>
                        <td>{[s.grade, s.section].filter(Boolean).join(' / ') || '—'}</td>
                        <td><span className={`sm-badge ${s.eligible ? 'ak-green' : 'ak-grey'}`}>{s.eligible ? 'Eligible' : 'Not eligible'}</span></td>
                        <td>
                          <button type="button" className="sm-edit" disabled={busy || (!s.eligible && s.enrollment_status !== 'active')} onClick={() => void toggle(s)}>
                            {s.eligible ? 'Remove' : 'Allow to vote'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </section>
        </>
      )}

      <section className="sm-card">
        <div className="sm-records-head"><CardHead icon={List} title={`Voter List (${eligible})`} text="Students who can vote in this election." /></div>
        {voters.length === 0 ? <p className="sm-empty">No eligible students yet.</p> : (
          <div className="sm-table-wrap">
            <table className="sm-table">
              <thead><tr><th>#</th><th>Student ID</th><th>Name</th><th>Grade</th><th>Section</th></tr></thead>
              <tbody>
                {voters.map((v, i) => (
                  <tr key={v.student_id}>
                    <td className="sm-num">{(page - 1) * PAGE + i + 1}</td><td className="sm-id">{v.student_id}</td><td className="sm-name">{v.full_name}</td><td>{v.grade}</td><td>{v.section}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="sm-footer">
          <span>Page {page} of {last}</span>
          <div className="sm-pager">
            <button type="button" className="sm-page-btn" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <button type="button" className="sm-page-btn current" aria-current="page">{page}</button>
            <button type="button" className="sm-page-btn" disabled={page >= last} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </section>
    </>
  );
}

export default function EligibilityManager() {
  const { list, id, setId, error } = useElections(['draft', 'scheduled', 'ongoing', 'paused', 'completed']);
  return (
    <div className="sm-page">
      <PageHeader icon={Users} title="Voting Eligibility" text="Decide which students can vote in each election." />
      {error && <p role="alert" className="sm-alert err">{error}</p>}
      {list?.length === 0 && <p className="ak-note">No elections yet. <Link href="/admin/elections">Create an election</Link> first.</p>}
      {list && list.length > 0 && (
        <>
          <ElectionPicker list={list} id={id} onChange={setId} />
          <Manager key={id} electionId={id} />
        </>
      )}
    </div>
  );
}
