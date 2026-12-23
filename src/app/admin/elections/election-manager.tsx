'use client';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarCheck, CalendarClock, CalendarDays, CalendarX, ChevronDown, FilePen,
  Filter, List, Plus, RotateCcw, Search, Settings2, Tag, Type, Vote, type LucideIcon,
} from 'lucide-react';
import { api, STATUS_LABEL } from '@/components/admin/api';
import '../students/student-management.css';
import './election-management.css';

type Election = {
  id: string;
  title: string;
  status: string;
  category: string;
  starts_at: string;
  ends_at: string;
};

const CATEGORIES = ['student_council', 'classroom', 'grade_level', 'club', 'organization', 'custom'];

const PAGE_SIZE = 25;
const label = (v: string) => v.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const when = (v: string) => ({
  date: new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
  time: new Date(v).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
});

function Illustration() {
  return (
    <>
      <span className="sm-dots" aria-hidden="true" />
      <svg className="sm-illustration" viewBox="0 0 230 170" aria-hidden="true">
        <path d="M70 18 h90 v70 h-90 z" fill="#fff" stroke="#2f6fe0" strokeWidth="4" />
        <path d="M94 50 l14 14 26-28" fill="none" stroke="#059669" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="42" y="78" width="146" height="18" rx="5" fill="#0b2c5f" />
        <rect x="52" y="96" width="126" height="64" rx="8" fill="#2f6fe0" />
        <rect x="92" y="114" width="46" height="24" rx="5" fill="#f5b400" />
      </svg>
    </>
  );
}

function Label({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="sm-label">
      <Icon size={16} aria-hidden="true" />
      {children}
    </span>
  );
}

function Stat({ label: text, value, icon: Icon, tone }: { label: string; value: number; icon: LucideIcon; tone: string }) {
  return (
    <div className="em-stat">
      <span className={`em-stat-icon ${tone}`} aria-hidden="true"><Icon size={24} /></span>
      <div>
        <strong>{value}</strong>
        <span>{text}</span>
      </div>
    </div>
  );
}

export default function ElectionManager() {
  const router = useRouter();
  const [items, setItems] = useState<Election[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('custom');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let live = true;
    api<{ elections: Election[] }>('GET', '/api/admin/elections').then((r) => {
      if (!live) return;
      setLoading(false);
      if (r.ok) setItems(r.data.elections ?? []);
      else setErr(r.error);
    });
    return () => {
      live = false;
    };
  }, []);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter(
      (e) => (!needle || e.title.toLowerCase().includes(needle)) && (!status || e.status === status),
    );
  }, [items, q, status]);

  const counts = useMemo(() => {
    const by = (s: string) => items.filter((e) => e.status === s).length;
    return { total: items.length, ongoing: by('ongoing'), scheduled: by('scheduled'), draft: by('draft') };
  }, [items]);

  const lastPage = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, lastPage);
  const offset = (current - 1) * PAGE_SIZE;
  const rows = visible.slice(offset, offset + PAGE_SIZE);

  function clearForm() {
    setTitle('');
    setCategory('custom');
    setStart('');
    setEnd('');
    setErr('');
    setMsg('');
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setMsg('');
    const r = await api<{ id: string }>('POST', '/api/admin/elections', {
      title,
      category,
      description: '',
      school_year: '',
      starts_at: new Date(start).toISOString(),
      ends_at: new Date(end).toISOString(),
    });
    setBusy(false);
    if (r.ok) {
      setMsg('Draft election created. Opening it now…');
      router.push(`/admin/elections/${r.data.id}`);
    } else {
      setErr(r.error);
    }
  }

  return (
    <div className="sm-page">
      <header className="sm-header">
        <span className="sm-header-icon" aria-hidden="true"><Vote size={36} /></span>
        <div>
          <h1>Elections</h1>
          <p>Create draft elections, then open one to manage its positions and candidates.</p>
        </div>
        <Illustration />
      </header>

      {err && <p role="alert" className="sm-alert err">{err}</p>}
      {msg && <p role="status" className="sm-alert ok">{msg}</p>}

      <section className="em-stats" aria-label="Election totals">
        <Stat label="Total elections" value={counts.total} icon={CalendarDays} tone="blue" />
        <Stat label="Ongoing" value={counts.ongoing} icon={CalendarCheck} tone="green" />
        <Stat label="Scheduled" value={counts.scheduled} icon={CalendarClock} tone="violet" />
        <Stat label="Drafts" value={counts.draft} icon={FilePen} tone="amber" />
      </section>

      <section className="sm-card sm-card-accent">
        <div className="sm-card-head">
          <span className="sm-circle" aria-hidden="true"><Plus size={28} /></span>
          <div>
            <h2>Create Draft Election</h2>
            <p>New elections start as drafts. Add positions and candidates, then publish when ready.</p>
          </div>
        </div>

        <form onSubmit={create} className="sm-form em-form">
          <label className="sm-field em-wide">
            <Label icon={Type}>Election Name</Label>
            <input className="sm-input" required minLength={3} maxLength={160} placeholder="e.g. Student Council 2027" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="sm-field">
            <Label icon={Tag}>Category</Label>
            <span className="sm-select-wrap">
              <select className="sm-input sm-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{label(c)}</option>)}
              </select>
              <ChevronDown size={18} className="sm-select-chevron" aria-hidden="true" />
            </span>
          </label>
          <label className="sm-field">
            <Label icon={CalendarClock}>Starts</Label>
            <input className="sm-input" required type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="sm-field">
            <Label icon={CalendarX}>Ends</Label>
            <input className="sm-input" required type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <div className="em-form-actions">
            <button type="button" className="sm-btn sm-btn-clear" onClick={clearForm}>
              <RotateCcw size={17} aria-hidden="true" />
              Clear
            </button>
            <button type="submit" className="sm-btn sm-btn-primary" disabled={busy}>
              <Plus size={18} aria-hidden="true" />
              {busy ? 'Creating…' : 'Create Draft'}
            </button>
          </div>
        </form>
      </section>

      <section className="sm-card">
        <div className="sm-records-head">
          <div className="sm-records-title">
            <span className="sm-square" aria-hidden="true"><List size={24} /></span>
            <div>
              <h2>Election Records <span>({visible.length})</span></h2>
              <p>View and manage all elections.</p>
            </div>
          </div>
          <div className="sm-search">
            <label className="sm-search-field">
              <span className="sm-sr">Search elections</span>
              <Search size={18} aria-hidden="true" />
              <input className="sm-input" placeholder="Search by election name..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            </label>
            <label className="sm-select-wrap em-filter">
              <span className="sm-sr">Filter by status</span>
              <Filter size={16} className="em-filter-icon" aria-hidden="true" />
              <select className="sm-input sm-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                <option value="">All statuses</option>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <ChevronDown size={18} className="sm-select-chevron" aria-hidden="true" />
            </label>
          </div>
        </div>

        {loading ? (
          <p className="sm-empty">Loading elections…</p>
        ) : visible.length === 0 ? (
          <p className="sm-empty">
            {items.length === 0 ? 'No elections yet. Create a draft above to get started.' : 'No elections match your search.'}
          </p>
        ) : (
          <div className="sm-table-wrap">
            <table className="sm-table">
              <thead>
                <tr><th>#</th><th>Election</th><th>Category</th><th>Status</th><th>Starts</th><th>Ends</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {rows.map((e, i) => {
                  const from = when(e.starts_at);
                  const to = when(e.ends_at);
                  return (
                    <tr key={e.id}>
                      <td className="sm-num">{offset + i + 1}</td>
                      <td className="sm-name">{e.title}</td>
                      <td>{label(e.category)}</td>
                      <td><span className={`sm-badge em-s-${e.status}`}>{STATUS_LABEL[e.status] ?? e.status}</span></td>
                      <td><span className="em-date">{from.date}</span><small className="em-time">{from.time}</small></td>
                      <td><span className="em-date">{to.date}</span><small className="em-time">{to.time}</small></td>
                      <td className="sm-actions-cell">
                        <Link href={`/admin/elections/${e.id}`} className="sm-edit em-manage">
                          <Settings2 size={14} aria-hidden="true" />
                          Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="sm-footer">
          <span>Showing {visible.length === 0 ? 0 : offset + 1} to {offset + rows.length} of {visible.length} records</span>
          <div className="sm-pager">
            <button type="button" className="sm-page-btn" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
            <button type="button" className="sm-page-btn current" aria-current="page">{current}</button>
            <button type="button" className="sm-page-btn" disabled={current >= lastPage} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </div>
      </section>
    </div>
  );
}
