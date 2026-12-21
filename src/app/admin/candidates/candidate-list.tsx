'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Ban, Briefcase, Check, ChevronDown, CircleCheck, Eye, Filter, Search, Users, Vote, type LucideIcon } from 'lucide-react';
import { api } from '@/components/admin/api';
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

function ApprovalBadge({ status }: { status: string }) {
  return <span className={`cm-badge s-${status}`}>{status === 'approved' && <CircleCheck size={16} aria-hidden="true" />}{status}</span>;
}

function Icon({ icon: I, className }: { icon: LucideIcon; className?: string }) {
  return <I size={18} className={className} aria-hidden="true" />;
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

  useEffect(() => {
    let live = true;
    const qs = new URLSearchParams({ page: String(page) });
    if (q) qs.set('q', q);
    if (status) qs.set('status', status);
    api('GET', `/api/admin/candidates?${qs}`).then((r) => {
      if (!live) return;
      if (r.ok) {
        setRows(r.data.candidates);
        setTotal(r.data.count);
        setErr('');
      } else {
        setErr(r.error);
      }
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [q, status, page, tick]);

  async function set(id: string, s: string) {
    const reason = s === 'disqualified' ? window.prompt('Reason for disqualification (required, recorded in the audit log):') ?? '' : undefined;
    if (s === 'disqualified' && (reason ?? '').trim().length < 3) return setErr('A reason of at least 3 characters is required.');
    const r = await api('POST', `/api/admin/candidates/${id}/status`, { status: s, reason });
    if (r.ok) {
      setErr('');
      setMsg(`Candidate ${s}.`);
      setTick((t) => t + 1);
    } else {
      setErr(r.error);
    }
  }

  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeFrom = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeTo = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="cm-page">
      <p className="cm-top-sub">Approve candidates before publishing their election. Candidates only appear publicly once approved.</p>
      <header className="cm-header">
        <span className="cm-header-icon" aria-hidden="true">
          <Users size={36} />
        </span>
        <div>
          <h1>Candidates</h1>
        </div>
        <span className="cm-blob" aria-hidden="true" />
      </header>

      {err && <p role="alert" className="cm-alert err">{err}</p>}
      {msg && <p role="status" className="cm-alert ok">{msg}</p>}

      <section className="cm-card">
        <div className="cm-filters">
          <label className="cm-search">
            <Icon icon={Search} className="cm-icon" />
            <input
              className="cm-input"
              placeholder="Search name or party..."
              aria-label="Search candidates"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="cm-select">
            <Icon icon={Filter} className="cm-icon" />
            <select className="cm-input" aria-label="Filter by approval status" value={status} onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}>
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown size={18} className="cm-chevron" aria-hidden="true" />
          </label>
        </div>

        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr>
                <th className="cm-col-num">#</th>
                <th className="cm-col-candidate">Candidate</th>
                <th className="cm-col-election">Election</th>
                <th className="cm-col-positions">Positions</th>
                <th className="cm-col-approval">Approval</th>
                <th className="cm-col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="cm-num cm-col-num">#{c.candidate_number}</td>
                  <td>
                    <strong className="cm-name">{c.full_name}</strong>
                    <small className="cm-sub">{c.party || `${c.election_title} ${c.election_status}`}</small>
                  </td>
                  <td>
                    <div className="cm-with-icon">
                      <Icon icon={Vote} className="cm-blue" />
                      <span>
                        {c.election_title}
                        <small className="cm-sub">{c.election_status}</small>
                      </span>
                    </div>
                  </td>
                  <td className="cm-col-positions">
                    <div className="cm-with-icon">
                      <Icon icon={Briefcase} className="cm-blue" />
                      <span>{c.positions.join(', ') || '—'}</span>
                    </div>
                  </td>
                  <td className="cm-col-approval">
                    <ApprovalBadge status={c.approval_status} />
                  </td>
                  <td className="cm-col-actions">
                    <div className="cm-actions">
                      {c.approval_status === 'pending' && (
                        <button type="button" className="cm-btn cm-btn-approve" onClick={() => set(c.id, 'approved')}>
                          <Check size={16} aria-hidden="true" />
                          Approve
                        </button>
                      )}
                      {!['disqualified', 'archived'].includes(c.approval_status) && (
                        <button type="button" className="cm-btn cm-btn-danger" onClick={() => set(c.id, 'disqualified')}>
                          <Ban size={16} aria-hidden="true" />
                          Disqualify
                        </button>
                      )}
                      <Link className="cm-btn cm-btn-open" href={`/admin/elections/${c.election_id}`}>
                        <Eye size={16} aria-hidden="true" />
                        Open
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && rows.length === 0 && <p className="cm-empty">No candidates match.</p>}
          {loading && rows.length === 0 && <p className="cm-empty">Loading candidates…</p>}
        </div>

        <div className="cm-footer">
          <span>
            Showing {rangeFrom} to {rangeTo} of {total} candidates
          </span>
          <div className="cm-pager">
            <button type="button" className="cm-page-btn" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <button type="button" className="cm-page-btn current" aria-current="page">
              {page}
            </button>
            <button type="button" className="cm-page-btn" disabled={page >= lastPage} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
