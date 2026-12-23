'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { UserRoundCheck } from 'lucide-react';
import { api } from './api';
import { CardHead, PageHeader } from './admin-ui';
import { ElectionSelect, useElections } from './election-picker';

type Student = { id: string; student_id: string; full_name: string; grade: string | null; section: string | null; enrollment_status: string; eligible: boolean; locked: boolean };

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

  const load = useCallback(async () => {
    if (!id) return;
    const r = await api('GET', `/api/admin/eligibility?electionId=${id}&page=${page}&q=${encodeURIComponent(q)}`);
    setErr(r.error);
    setRows(r.ok ? r.data.students : []);
    setTotal(r.ok ? r.data.count : 0);
  }, [id, page, q]);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function toggle(s: Student) {
    setBusy(s.id);
    const r = await api('POST', '/api/admin/eligibility', { studentId: s.id, electionId: id, eligible: !s.eligible });
    if (r.ok) await load(); else setErr(r.error);
    setBusy('');
  }

  return (
    <div className="sm-page">
      <PageHeader icon={UserRoundCheck} title="Voting Eligibility">Choose which students can vote in each election.</PageHeader>
      {(error || err) && <p role="alert" className="sm-alert err">{error || err}</p>}
      <section className="sm-card sm-card-accent">
        <CardHead icon={UserRoundCheck} title="Election" text={editable ? 'Switch students on or off below. Applying a group rule again can override these changes.' : 'Eligibility can only be changed while an election is a draft or scheduled.'}>
          {id && <Link className="sm-edit" href={`/admin/elections/${id}`}>Set group rule</Link>}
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
            <thead><tr><th>Student ID</th><th>Name</th><th>Grade</th><th>Section</th><th>Enrollment</th><th>Eligible to vote</th></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}>
                <td className="sm-id">{s.student_id}</td><td className="sm-name">{s.full_name}</td><td>{s.grade}</td><td>{s.section}</td>
                <td><span className={`sm-badge s-${s.enrollment_status}`}>{s.enrollment_status}</span></td>
                <td><label className="ui-switch">
                  <input type="checkbox" aria-label={`Eligibility for ${s.full_name}`} checked={s.eligible}
                    disabled={!editable || s.locked || !!busy || (!s.eligible && s.enrollment_status !== 'active')} onChange={() => toggle(s)} />
                  {s.locked ? 'Locked' : s.eligible ? 'Yes' : 'No'}
                </label></td>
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
    </div>
  );
}
