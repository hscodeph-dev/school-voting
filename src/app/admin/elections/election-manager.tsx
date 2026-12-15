'use client';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, STATUS_LABEL, btn, card, input } from '@/components/admin/api';

type Election = {
  id: string;
  title: string;
  status: string;
  category: string;
  starts_at: string;
  ends_at: string;
};

const CATEGORIES = ['student_council', 'classroom', 'grade_level', 'club', 'organization', 'custom'];

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  draft: { bg: '#eef2f7', fg: '#42566f' },
  scheduled: { bg: '#e8f1ff', fg: '#0b5cc9' },
  ongoing: { bg: '#e6f7ef', fg: '#067647' },
  paused: { bg: '#fff6e0', fg: '#8a5a00' },
  completed: { bg: '#f1ecff', fg: '#5b3bb0' },
  cancelled: { bg: '#fdecec', fg: '#b42318' },
  archived: { bg: '#eef2f7', fg: '#42566f' },
};

function Pill({ status }: { status: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.draft;
  return (
    <span style={{ background: s.bg, color: s.fg, borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

const label = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 700, color: '#42566f' } as const;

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
    <div style={{ display: 'grid', gap: 18 }}>
      <section style={card}>
        <h2 style={{ margin: '0 0 4px', fontSize: 17 }}>Create draft election</h2>
        <p style={{ margin: '0 0 16px', color: '#52739c', fontSize: 13 }}>
          New elections start as drafts. Add positions and candidates, then publish when ready.
        </p>
        <form onSubmit={create} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14, alignItems: 'end' }}>
          <label style={label}>
            Election name
            <input style={input} required minLength={3} maxLength={160} placeholder="e.g. Student Council 2026" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label style={label}>
            Category
            <select style={input} value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>
          <label style={label}>
            Starts
            <input style={input} required type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label style={label}>
            Ends
            <input style={input} required type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <div>
            <button type="submit" style={btn} disabled={busy}>
              {busy ? 'Creating…' : 'Create draft'}
            </button>
          </div>
        </form>
        {err && <p role="alert" style={{ color: '#b42318', fontSize: 13, margin: '12px 0 0' }}>{err}</p>}
        {msg && <p role="status" style={{ color: '#067647', fontSize: 13, margin: '12px 0 0' }}>{msg}</p>}
      </section>

      <section style={{ ...card, marginBottom: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>All elections <span style={{ color: '#647a9b', fontWeight: 400, fontSize: 14 }}>({visible.length})</span></h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input style={{ ...input, minWidth: 220, margin: 0 }} placeholder="Search elections" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search elections" />
            <select style={{ ...input, margin: 0 }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <p style={{ color: '#647a9b', margin: 0 }}>Loading elections…</p>
        ) : visible.length === 0 ? (
          <p style={{ color: '#647a9b', margin: 0 }}>
            {items.length === 0 ? 'No elections yet. Create a draft above to get started.' : 'No elections match your search.'}
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 620 }}>
              <thead>
                <tr style={{ textAlign: 'left', color: '#647a9b', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  <th style={{ padding: '10px 8px' }}>Election</th>
                  <th style={{ padding: '10px 8px' }}>Status</th>
                  <th style={{ padding: '10px 8px' }}>Voting window</th>
                  <th style={{ padding: '10px 8px' }} />
                </tr>
              </thead>
              <tbody>
                {visible.map((e) => (
                  <tr key={e.id} style={{ borderTop: '1px solid #e6eefb' }}>
                    <td style={{ padding: '14px 8px' }}>
                      <strong>{e.title}</strong>
                      <br />
                      <small style={{ color: '#647a9b', textTransform: 'capitalize' }}>{e.category.replace(/_/g, ' ')}</small>
                    </td>
                    <td style={{ padding: '14px 8px' }}><Pill status={e.status} /></td>
                    <td style={{ padding: '14px 8px', color: '#42566f' }}>
                      {new Date(e.starts_at).toLocaleString()}
                      <br />
                      <small style={{ color: '#647a9b' }}>to {new Date(e.ends_at).toLocaleString()}</small>
                    </td>
                    <td style={{ padding: '14px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Link href={`/admin/elections/${e.id}`} style={{ color: '#0866f5', fontWeight: 700, textDecoration: 'none' }}>
                        Manage →
                      </Link>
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
