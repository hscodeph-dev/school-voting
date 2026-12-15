'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { btn, btnAlt, card, input } from '@/components/admin/api';

type Student = {
  id: string;
  student_id: string;
  full_name: string;
  grade: string | null;
  section: string | null;
  department: string | null;
  school_email: string;
  enrollment_status: string;
};

type FormState = {
  student_id: string;
  full_name: string;
  grade: string;
  section: string;
  department: string;
  school_email: string;
  enrollment_status: string;
};

const PAGE_SIZE = 25;
const empty: FormState = {
  student_id: '',
  full_name: '',
  grade: '',
  section: '',
  department: '',
  school_email: '',
  enrollment_status: 'inactive',
};
const REQUIRED = ['student_id', 'full_name', 'school_email'];
const FIELDS: { key: keyof FormState; label: string }[] = [
  { key: 'student_id', label: 'Student ID' },
  { key: 'full_name', label: 'Full name' },
  { key: 'grade', label: 'Grade' },
  { key: 'section', label: 'Section' },
  { key: 'department', label: 'Department' },
  { key: 'school_email', label: 'School email' },
  { key: 'enrollment_status', label: 'Enrollment status' },
];
const STATUSES = ['inactive', 'active', 'graduated', 'suspended'];

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  active: { bg: '#e6f7ef', fg: '#067647' },
  inactive: { bg: '#eef2f7', fg: '#42566f' },
  graduated: { bg: '#e8f1ff', fg: '#0b5cc9' },
  suspended: { bg: '#fdecec', fg: '#b42318' },
};

const fieldLabel = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 700, color: '#42566f' } as const;
const sectionTitle = { margin: '0 0 4px', fontSize: 17 } as const;
const sectionText = { margin: '0 0 16px', color: '#52739c', fontSize: 13 } as const;

export default function StudentManager() {
  const [rows, setRows] = useState<Student[]>([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [form, setForm] = useState<FormState>(empty);
  const [editing, setEditing] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(p = 1, query = q) {
    try {
      const res = await fetch(`/api/admin/students?q=${encodeURIComponent(query)}&page=${p}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      setRows(data.students || []);
      setTotal(data.count || 0);
      setPage(p);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load students');
    }
  }

  useEffect(() => {
    let live = true;
    fetch('/api/admin/students?q=&page=1', { cache: 'no-store' })
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (!live) return;
        if (!ok) throw Error(data.error);
        setRows(data.students || []);
        setTotal(data.count || 0);
        setPage(1);
      })
      .catch((e) => {
        if (live) setErr(e instanceof Error ? e.message : 'Unable to load students');
      });
    return () => {
      live = false;
    };
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch('/api/admin/students', {
      method: editing ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editing ? { ...form, id: editing } : form),
    });
    const data = await res.json();
    setBusy(false);
    if (res.ok) {
      setMsg('Student saved.');
      setErr('');
      setForm(empty);
      setEditing('');
      await load(page);
    } else {
      setMsg('');
      setErr(data.error || 'Unable to save student');
    }
  }

  async function upload() {
    if (!file) return;
    setBusy(true);
    const data = new FormData();
    data.set('file', file);
    const res = await fetch('/api/admin/students/import', { method: 'POST', body: data });
    const result = await res.json();
    setBusy(false);
    if (res.ok) {
      setMsg(`${result.imported} students imported.`);
      setErr('');
      setFile(null);
      await load(1);
    } else {
      setMsg('');
      setErr(result.error || 'Import failed');
    }
  }

  function startEdit(s: Student) {
    setEditing(s.id);
    setMsg('');
    setErr('');
    setForm({
      student_id: s.student_id,
      full_name: s.full_name,
      grade: s.grade || '',
      section: s.section || '',
      department: s.department || '',
      school_email: s.school_email,
      enrollment_status: s.enrollment_status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <section style={card}>
        <h2 style={sectionTitle}>{editing ? 'Edit student' : 'Add student'}</h2>
        <p style={sectionText}>{editing ? 'Update the record below, then save your changes.' : 'Enter a student record. Required fields are marked by the browser.'}</p>
        <form onSubmit={save} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14, alignItems: 'end' }}>
          {FIELDS.map(({ key, label: text }) => (
            <label key={key} style={fieldLabel}>
              {text}
              {key === 'enrollment_status' ? (
                <select style={input} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}>
                  {STATUSES.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              ) : (
                <input
                  style={input}
                  required={REQUIRED.includes(key)}
                  type={key === 'school_email' ? 'email' : 'text'}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              )}
            </label>
          ))}
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" style={btn} disabled={busy}>
              {editing ? 'Save changes' : 'Add student'}
            </button>
            <button
              type="button"
              style={btnAlt}
              onClick={() => {
                setEditing('');
                setForm(empty);
                setMsg('');
                setErr('');
              }}
            >
              {editing ? 'Cancel' : 'Clear'}
            </button>
          </div>
        </form>
      </section>

      <section style={card}>
        <h2 style={sectionTitle}>Import from CSV or Excel</h2>
        <p style={sectionText}>Maximum 500 rows and 2 MB. Required headers: student_id, full_name, school_email.</p>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="file" accept=".csv,.xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)} style={{ fontSize: 13 }} />
          <button type="button" style={btn} disabled={!file || busy} onClick={upload}>
            {busy ? 'Working…' : 'Validate and import'}
          </button>
        </div>
      </section>

      <section style={{ ...card, marginBottom: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>
            Student records <span style={{ color: '#647a9b', fontWeight: 400, fontSize: 14 }}>({total})</span>
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void load(1);
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input style={{ ...input, minWidth: 240, margin: 0 }} placeholder="Search ID or name" aria-label="Search students" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="submit" style={btn}>Search</button>
          </form>
        </div>

        {err && <p role="alert" style={{ color: '#b42318', fontSize: 13, margin: '0 0 12px' }}>{err}</p>}
        {msg && <p role="status" style={{ color: '#067647', fontSize: 13, margin: '0 0 12px' }}>{msg}</p>}

        {rows.length === 0 ? (
          <p style={{ color: '#647a9b', margin: 0 }}>No students found.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 760 }}>
              <thead>
                <tr style={{ textAlign: 'left', color: '#647a9b', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {['Student ID', 'Name', 'Grade', 'Section', 'Email', 'Status', ''].map((h, i) => (
                    <th key={i} style={{ padding: '10px 8px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const st = STATUS_STYLE[s.enrollment_status] ?? STATUS_STYLE.inactive;
                  return (
                    <tr key={s.id} style={{ borderTop: '1px solid #e6eefb' }}>
                      <td style={{ padding: '12px 8px', fontFamily: 'monospace' }}>{s.student_id}</td>
                      <td style={{ padding: '12px 8px', fontWeight: 700 }}>{s.full_name}</td>
                      <td style={{ padding: '12px 8px' }}>{s.grade}</td>
                      <td style={{ padding: '12px 8px' }}>{s.section}</td>
                      <td style={{ padding: '12px 8px', color: '#42566f' }}>{s.school_email}</td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{ background: st.bg, color: st.fg, borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 700 }}>
                          {s.enrollment_status}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                        <button type="button" style={btnAlt} onClick={() => startEdit(s)}>Edit</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, marginTop: 16, fontSize: 14 }}>
          <button type="button" style={btnAlt} disabled={page === 1} onClick={() => void load(page - 1)}>Previous</button>
          <span>Page {page} of {lastPage}</span>
          <button type="button" style={btnAlt} disabled={page >= lastPage} onClick={() => void load(page + 1)}>Next</button>
        </div>
      </section>
    </div>
  );
}
