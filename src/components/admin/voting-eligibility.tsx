'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { UserRoundCheck } from 'lucide-react';
import { api } from './api';
import { CardHead, PageHeader } from './admin-ui';
import { ElectionSelect, useElections } from './election-picker';

type Student = { id: string; student_id: string; full_name: string; grade: string | null; section: string | null; enrollment_status: string; eligible: boolean; locked: boolean; department: string | null; school_email: string };
const FIELDS = [['student_id', 'Student ID'], ['full_name', 'Full name'], ['school_email', 'School email'], ['grade', 'Grade'], ['section', 'Section'], ['department', 'Department']] as const;
const EMPTY = { student_id: '', full_name: '', school_email: '', grade: '', section: '', department: '', enrollment_status: 'active' };

export default function VotingEligibility() {
  const { list, id, setId, error, current } = useElections();
  const [rows, setRows] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const editable = current?.status === 'draft' || current?.status === 'scheduled';
  const running = current?.status === 'ongoing' || current?.status === 'paused';
  const canAdd = editable || running;
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState('');
  const [formErr, setFormErr] = useState('');
  const [msg, setMsg] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const r = await api('GET', `/api/admin/eligibility?electionId=${id}&page=${page}&q=${encodeURIComponent(q)}`);
    setErr(r.error);
    setRows(r.ok ? r.data.students : []);
    setTotal(r.ok ? r.data.count : 0);
  }, [id, page, q]);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function toggle(s: Student) {
    if (running && !window.confirm(`Voting has started. Add ${s.full_name}? You will not be able to remove them.`)) return;
    setBusy(s.id);
    const r = await api('POST', '/api/admin/eligibility', { studentId: s.id, electionId: id, eligible: !s.eligible });
    if (r.ok) await load(); else setErr(r.error);
    setBusy('');
  }

  function open(s?: Student) {
    setEditing(s?.id ?? '');
    setForm(s ? { student_id: s.student_id, full_name: s.full_name, school_email: s.school_email, grade: s.grade ?? '', section: s.section ?? '', department: s.department ?? '', enrollment_status: s.enrollment_status } : EMPTY);
    setFormErr(''); setMsg('');
    dialog.current?.showModal();
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy('form'); setFormErr('');
    const saved = await api(editing ? 'PATCH' : 'POST', '/api/admin/students', editing ? { id: editing, ...form } : form);
    if (!saved.ok) { setFormErr(saved.error); setBusy(''); return; }
    const studentId = editing || (saved.data.id as string);
    let note = 'Student updated.';
    if (!editing) {
      const added = await api('POST', '/api/admin/eligibility', { studentId, electionId: id, eligible: true });
      const account = await api('POST', '/api/admin/students/provision', { studentIds: [studentId] });
      note = !added.ok ? `Student saved, but not made eligible: ${added.error}`
        : !account.ok || account.data.failed || account.data.conflicts ? 'Student added, but their sign-in account was not created. Check Student Management.'
        : 'Student added and eligible to vote.';
    }
    dialog.current?.close();
    setMsg(note); setBusy('');
    await load();
  }

  return (
    <div className="sm-page">
      <PageHeader icon={UserRoundCheck} title="Voting Eligibility">Choose which students can vote in each election.</PageHeader>
      {(error || err) && <p role="alert" className="sm-alert err">{error || err}</p>}
      {msg && <p role="status" className="sm-alert ok">{msg}</p>}
      <section className="sm-card sm-card-accent">
        <CardHead icon={UserRoundCheck} title="Election" text={editable ? 'Switch students on or off below. Applying a group rule again can override these changes.' : running ? 'Voting has started: you can add students, but not remove them.' : 'This election is closed to eligibility changes.'}>
          {editable && <Link className="sm-edit" href={`/admin/elections/${id}`}>Set group rule</Link>}
          <button type="button" className="sm-btn sm-btn-primary" disabled={!canAdd} onClick={() => open()}>Add student</button>
        </CardHead>
        <ElectionSelect list={list} id={id} setId={(v) => { setId(v); setPage(1); }} />
      </section>
      <section className="sm-card">
        <CardHead icon={UserRoundCheck} title={`Students (${total})`}>
          <form className="ui-row" onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(text); }}>
            <input className="sm-input" aria-label="Search students" placeholder="Search by ID or name" value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="sm-btn sm-btn-primary">Search</button>
          </form>
        </CardHead>
        {!rows.length ? <p className="sm-empty">No students to show.</p> : (
          <div className="sm-table-wrap"><table className="sm-table">
            <thead><tr><th>Student ID</th><th>Name</th><th>Grade</th><th>Section</th><th>Enrollment</th><th>Eligible to vote</th><th>Actions</th></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}>
                <td className="sm-id">{s.student_id}</td><td className="sm-name">{s.full_name}</td><td>{s.grade}</td><td>{s.section}</td>
                <td><span className={`sm-badge s-${s.enrollment_status}`}>{s.enrollment_status}</span></td>
                <td><label className="ui-switch">
                  <input type="checkbox" aria-label={`Eligibility for ${s.full_name}`} checked={s.eligible}
                    disabled={!canAdd || (running && s.eligible) || s.locked || !!busy || (!s.eligible && s.enrollment_status !== 'active')} onChange={() => toggle(s)} />
                  {s.locked ? 'Locked' : s.eligible ? 'Yes' : 'No'}
                </label></td>
                <td><button type="button" className="sm-edit" onClick={() => open(s)}>Edit</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <div className="sm-footer">
          <span>Page {page} of {Math.max(1, Math.ceil(total / 25))}</span>
          <div className="sm-pager">
            <button type="button" className="sm-page-btn" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <button type="button" className="sm-page-btn" disabled={page * 25 >= total} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </section>
      <dialog ref={dialog} aria-label={editing ? 'Edit student' : 'Add student'} style={{ margin: 'auto', border: 0, borderRadius: 16, padding: 24, width: 'min(94vw, 520px)' }}>
        <h2>{editing ? 'Edit student' : 'Add student'}</h2>
        {formErr && <p role="alert" className="sm-alert err">{formErr}</p>}
        <form onSubmit={save} className="ui-fields" style={{ marginTop: 16 }}>
          {FIELDS.map(([key, label]) => (
            <label key={key} className="sm-field">{label}
              <input className="sm-input" type={key === 'school_email' ? 'email' : 'text'} required={['student_id', 'full_name', 'school_email'].includes(key)}
                value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}
          <label className="sm-field wide">Enrollment status
            <select className="sm-input" value={form.enrollment_status} onChange={(e) => setForm({ ...form, enrollment_status: e.target.value })}>
              {['active', 'inactive', 'graduated', 'suspended'].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <div className="ui-actions">
            <button type="button" className="sm-btn sm-btn-clear" onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="submit" className="sm-btn sm-btn-primary" disabled={!!busy}>{editing ? 'Save changes' : 'Add student'}</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
