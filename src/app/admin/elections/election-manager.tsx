'use client';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, STATUS_LABEL } from '@/components/admin/api';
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

function Pill({ status }: { status: string }) {
  return <span className={`em-status s-${status}`}>{STATUS_LABEL[status] ?? status}</span>;
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="em-stat">
      <small>{label}</small>
      <strong>{value}</strong>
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
    <div className="em-page">
      <header className="em-header">
        <div>
          <h1>Elections</h1>
          <p>Create draft elections, then open one to manage its positions and candidates.</p>
        </div>
      </header>

      <section className="em-stats">
        <Stat label="Total elections" value={counts.total} />
        <Stat label="Ongoing" value={counts.ongoing} />
        <Stat label="Scheduled" value={counts.scheduled} />
        <Stat label="Drafts" value={counts.draft} />
      </section>

      <section className="em-card">
        <div className="em-card-head">
          <div>
            <h2>Create draft election</h2>
            <p>New elections start as drafts. Add positions and candidates, then publish when ready.</p>
          </div>
        </div>
        <form onSubmit={create} className="em-form">
          <label className="em-field">
            <span>Election name</span>
            <input className="em-input" required minLength={3} maxLength={160} placeholder="e.g. Student Council 2026" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="em-field">
            <span>Category</span>
            <select className="em-input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </label>
          <label className="em-field">
            <span>Starts</span>
            <input className="em-input" required type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="em-field">
            <span>Ends</span>
            <input className="em-input" required type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <div className="em-form-action">
            <button type="submit" className="em-btn" disabled={busy}>
              {busy ? 'Creating…' : 'Create draft'}
            </button>
          </div>
        </form>
        {err && <p role="alert" className="em-alert err">{err}</p>}
        {msg && <p role="status" className="em-alert ok">{msg}</p>}
      </section>

      <section className="em-card">
        <div className="em-card-head em-list-head">
          <h2>All elections <span className="em-count">({visible.length})</span></h2>
          <div className="em-toolbar">
            <label className="em-search">
              <span className="em-sr">Search elections</span>
              <input className="em-input" placeholder="Search elections" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <select className="em-input em-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <p className="em-empty">Loading elections…</p>
        ) : visible.length === 0 ? (
          <p className="em-empty">
            {items.length === 0 ? 'No elections yet. Create a draft above to get started.' : 'No elections match your search.'}
          </p>
        ) : (
          <div className="em-table-wrap">
            <table className="em-table">
              <thead>
                <tr>
                  <th>Election</th>
                  <th>Status</th>
                  <th>Voting window</th>
                  <th className="em-col-action"><span className="em-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <strong className="em-name">{e.title}</strong>
                      <small className="em-sub">{e.category.replace(/_/g, ' ')}</small>
                    </td>
                    <td className="em-col-status"><Pill status={e.status} /></td>
                    <td>
                      <span className="em-window">{new Date(e.starts_at).toLocaleString()}</span>
                      <small className="em-sub">to {new Date(e.ends_at).toLocaleString()}</small>
                    </td>
                    <td className="em-col-action">
                      <Link href={`/admin/elections/${e.id}`} className="em-manage">Manage</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
