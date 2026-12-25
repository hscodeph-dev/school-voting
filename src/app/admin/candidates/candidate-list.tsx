'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Ban, Check, ChevronDown, Eye, Filter, List, Pencil, Search, Users } from 'lucide-react';
import { api } from '@/components/admin/api';
import CandidateEdit from './candidate-edit';
import '../students/student-management.css';
import './candidate-management.css';

type Row = {
  id: string;
  election_id: string;
  candidate_number: number;
  full_name: string;
  party: string;
  approval_status: string;
  positions: string[];
  election_title: string;
  election_status: string;
  photo_url: string | null;
};

const PAGE_SIZE = 25;
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'disqualified', label: 'Disqualified' },
  { value: 'archived', label: 'Archived' },
];

const capitalize = (v: string) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : v);
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function Illustration() {
  return (
    <>
      <span className="sm-dots" aria-hidden="true" />
      <svg className="sm-illustration" viewBox="0 0 230 170" aria-hidden="true">
        <circle cx="62" cy="76" r="22" fill="#8fb8f7" />
        <path d="M24 152 q4-48 38-48 t38 48 z" fill="#4f8df0" />
        <circle cx="168" cy="76" r="22" fill="#8fb8f7" />
        <path d="M130 152 q4-48 38-48 t38 48 z" fill="#4f8df0" />
        <circle cx="115" cy="54" r="28" fill="#0b2c5f" />
        <path d="M66 160 q6-70 49-70 t49 70 z" fill="#1f5bd1" />
        <circle cx="115" cy="128" r="13" fill="#f5b400" />
      </svg>
    </>
  );
}

export default function CandidateList() {
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<Row | null>(null);
  const [election, setElection] = useState('');
  const [position, setPosition] = useState('');
  const [elections, setElections] = useState<{ id: string; title: string }[]>([]);
  const [positions, setPositions] = useState<{ title: string; election_id: string }[]>([]);

  useEffect(() => {
    api('GET', '/api/admin/elections').then((r) => { if (r.ok) setElections(r.data.elections); });
  }, []);
  const positionOptions = [...new Set(positions.filter((p) => !election || p.election_id === election).map((p) => p.title))];

  useEffect(() => {
    let live = true;
    const qs = new URLSearchParams({ page: String(page) });
    if (q) qs.set('q', q);
    if (status) qs.set('status', status);
    if (election) qs.set('election', election);
    if (position) qs.set('position', position);
    api('GET', `/api/admin/candidates?${qs}`).then((r) => {
      if (!live) return;
      if (r.ok) {
        setRows(r.data.candidates);
        setTotal(r.data.count);
        setPositions(r.data.positions ?? []);
        setErr('');
      } else {
        setErr(r.error);
      }
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [q, status, election, position, page, tick]);

  async function set(id: string, s: string) {
    const reason = s === 'disqualified' ? window.prompt('Reason for disqualification (required, recorded in the audit log):') ?? '' : undefined;
    if (s === 'disqualified' && (reason ?? '').trim().length < 3) return setErr('A reason of at least 3 characters is required.');
    const r = await api('POST', `/api/admin/candidates/${id}/status`, { status: s, reason });
    if (r.ok) {
      setErr('');
      setMsg(`Candidate ${s}.`);
      setTick((t) => t + 1);
    } else {
      setMsg('');
      setErr(r.error);
    }
  }

  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeFrom = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeTo = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="sm-page">
      <header className="sm-header">
        <span className="sm-header-icon" aria-hidden="true"><Users size={36} /></span>
        <div>
          <h1>Candidates</h1>
          <p>Approve candidates before publishing their election. Only approved candidates appear publicly.</p>
        </div>
        <Illustration />
      </header>

      {err && <p role="alert" className="sm-alert err">{err}</p>}
      {msg && <p role="status" className="sm-alert ok">{msg}</p>}

      <section className="sm-card sm-card-accent">
        <div className="sm-records-head">
          <div className="sm-records-title">
            <span className="sm-square" aria-hidden="true"><List size={24} /></span>
            <div>
              <h2>Candidate Records <span>({total})</span></h2>
              <p>Review, approve and manage all candidates.</p>
            </div>
          </div>
          <div className="sm-search">
            <label className="sm-search-field">
              <span className="sm-sr">Search candidates</span>
              <Search size={18} aria-hidden="true" />
              <input className="sm-input" placeholder="Search by name or party..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            </label>
            <label className="sm-select-wrap cm-filter">
              <span className="sm-sr">Filter by election</span>
              <Filter size={16} className="cm-filter-icon" aria-hidden="true" />
              <select className="sm-input sm-select" value={election} onChange={(e) => { setElection(e.target.value); setPosition(''); setPage(1); }}>
                <option value="">All elections</option>
                {elections.map((el) => <option key={el.id} value={el.id}>{el.title}</option>)}
              </select>
              <ChevronDown size={18} className="sm-select-chevron" aria-hidden="true" />
            </label>
            <label className="sm-select-wrap cm-filter">
              <span className="sm-sr">Filter by position</span>
              <Filter size={16} className="cm-filter-icon" aria-hidden="true" />
              <select className="sm-input sm-select" value={position} onChange={(e) => { setPosition(e.target.value); setPage(1); }}>
                <option value="">All positions</option>
                {positionOptions.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <ChevronDown size={18} className="sm-select-chevron" aria-hidden="true" />
            </label>
            <label className="sm-select-wrap cm-filter">
              <span className="sm-sr">Filter by approval status</span>
              <Filter size={16} className="cm-filter-icon" aria-hidden="true" />
              <select className="sm-input sm-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <ChevronDown size={18} className="sm-select-chevron" aria-hidden="true" />
            </label>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="sm-empty">{loading ? 'Loading candidates…' : 'No candidates match.'}</p>
        ) : (
          <div className="sm-table-wrap">
            <table className="sm-table cm-table">
              <thead>
                <tr><th>No.</th><th>Candidate</th><th>Election</th><th>Positions</th><th>Approval</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td className="sm-num">{c.candidate_number}</td>
                    <td>
                      <div className="cm-person">
                        {c.photo_url ? (
                          // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
                          <img className="cm-avatar" src={c.photo_url} alt="" />
                        ) : (
                          <span className="cm-avatar" aria-hidden="true">{initials(c.full_name)}</span>
                        )}
                        <span>
                          <strong className="cm-name">{c.full_name}</strong>
                          <small className="cm-sub">{c.party || 'No party'}</small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="cm-election">{c.election_title}</span>
                      <small className="cm-sub">{capitalize(c.election_status)}</small>
                    </td>
                    <td>{c.positions.join(', ') || '—'}</td>
                    <td><span className={`sm-badge cm-s-${c.approval_status}`}>{capitalize(c.approval_status)}</span></td>
                    <td className="sm-actions-cell">
                      <div className="sm-row-actions">
                        {['draft', 'scheduled', 'ongoing', 'paused', 'completed'].includes(c.election_status) && c.approval_status !== 'archived' && (
                          <button type="button" className="sm-edit" onClick={() => setEditing(c)}>
                            <Pencil size={14} aria-hidden="true" />
                            Edit
                          </button>
                        )}
                        {c.approval_status === 'pending' && (
                          <button type="button" className="sm-edit cm-approve" onClick={() => set(c.id, 'approved')}>
                            <Check size={14} aria-hidden="true" />
                            Approve
                          </button>
                        )}
                        {!['disqualified', 'archived'].includes(c.approval_status) && (
                          <button type="button" className="sm-edit cm-danger" onClick={() => set(c.id, 'disqualified')}>
                            <Ban size={14} aria-hidden="true" />
                            Disqualify
                          </button>
                        )}
                        <Link className="sm-edit cm-open" href={`/admin/elections/${c.election_id}`}>
                          <Eye size={14} aria-hidden="true" />
                          Open
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="sm-footer">
          <span>Showing {rangeFrom} to {rangeTo} of {total} records</span>
          <div className="sm-pager">
            <button type="button" className="sm-page-btn" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <button type="button" className="sm-page-btn current" aria-current="page">{page}</button>
            <button type="button" className="sm-page-btn" disabled={page >= lastPage} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </section>
      {editing && <CandidateEdit id={editing.id} locked={!['draft', 'scheduled'].includes(editing.election_status)} onClose={() => setEditing(null)} onSaved={() => setTick((t) => t + 1)} />}
    </div>
  );
}
