'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  CloudUpload,
  Download,
  Ellipsis,
  GraduationCap,
  IdCard,
  Landmark,
  LayoutGrid,
  List,
  Mail,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  User,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import StudentIdCard from './student-id-card';
import './student-management.css';

type Student = {
  email_active?: boolean;
  id: string;
  student_id: string;
  full_name: string;
  grade: string | null;
  section: string | null;
  department: string | null;
  school_email: string;
  enrollment_status: string;
  photo_url?: string | null;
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

const PAGE_SIZE = 10;
const empty: FormState = {
  student_id: '',
  full_name: '',
  grade: '',
  section: '',
  department: '',
  school_email: '',
  enrollment_status: 'active',
};
const REQUIRED = ['student_id', 'full_name', 'school_email'];
const TEXT_FIELDS: { key: Exclude<keyof FormState, 'enrollment_status'>; label: string; placeholder: string; icon: LucideIcon }[] = [
  { key: 'student_id', label: 'Student ID', placeholder: 'Enter student ID', icon: IdCard },
  { key: 'full_name', label: 'Full Name', placeholder: 'Enter full name', icon: User },
  { key: 'grade', label: 'Grade', placeholder: 'Enter grade', icon: GraduationCap },
  { key: 'section', label: 'Section', placeholder: 'Enter section', icon: LayoutGrid },
  { key: 'department', label: 'Department', placeholder: 'Enter department', icon: Landmark },
  { key: 'school_email', label: 'School Email', placeholder: 'Enter school email', icon: Mail },
];
const STATUSES = ['inactive', 'active', 'graduated', 'suspended'];

const capitalize = (v: string) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : v);

function Illustration() {
  return (
    <>
      <span className="sm-dots" aria-hidden="true" />
      <svg className="sm-illustration" viewBox="0 0 230 170" aria-hidden="true">
        <rect x="30" y="128" width="172" height="24" rx="5" fill="#1f5bd1" />
        <rect x="40" y="104" width="160" height="22" rx="5" fill="#4f8df0" />
        <rect x="26" y="82" width="170" height="20" rx="5" fill="#2f6fe0" />
        <rect x="52" y="150" width="140" height="16" rx="5" fill="#8fb8f7" />
        <polygon points="112,18 200,54 112,90 24,54" fill="#0b2c5f" />
        <path d="M66 70 V100 Q112 118 158 100 V70 L112 90 Z" fill="#12396f" />
        <line x1="186" y1="58" x2="186" y2="96" stroke="#f5b400" strokeWidth="3" />
        <rect x="181" y="92" width="10" height="16" rx="2" fill="#f5b400" />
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
  const fileInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [currentPhoto, setCurrentPhoto] = useState('');
  const [idStudent, setIdStudent] = useState<Student | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  function pickPhoto(next: File | null) {
    if (next && (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type) || next.size > 2 * 1024 * 1024)) {
      setErr('Choose a JPG, PNG or WebP photo of 2 MB or less.');
      if (photoInput.current) photoInput.current.value = '';
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setPhoto(next);
    setPreview(next ? URL.createObjectURL(next) : '');
    if (!next && photoInput.current) photoInput.current.value = '';
  }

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
    if (!res.ok) {
      setBusy(false);
      setMsg('');
      setErr(data.error || 'Unable to save student');
      return;
    }
    const id = editing || data.id;
    if (photo) {
      const body = new FormData();
      body.set('id', id);
      body.set('file', photo);
      const up = await fetch('/api/admin/students/photo', { method: 'POST', body }).catch(() => null);
      if (!up?.ok) {
        const reason = (await up?.json().catch(() => null))?.error || 'Please try again.';
        setEditing(id); // the record exists now, so a retry must update it
        setBusy(false);
        setMsg('');
        setErr(`Student saved, but the photo was not uploaded. ${reason}`);
        await load(page);
        return;
      }
    }
    setBusy(false);
    setMsg('Student saved.');
    setErr('');
    setForm(empty);
    setEditing('');
    pickPhoto(null);
    setCurrentPhoto('');
    await load(page);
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
      if (fileInput.current) fileInput.current.value = '';
      await load(1);
    } else {
      setMsg('');
      setErr(result.error || 'Import failed');
    }
  }

  const [switching, setSwitching] = useState('');

  async function toggleEmail(s: Student) {
    if (s.email_active && !window.confirm(`Stop sending voting codes to ${s.full_name}?`)) return;
    setSwitching(s.id); setMsg('');
    try {
      const res = await fetch('/api/admin/students/provision', {
        method: s.email_active ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s.email_active ? { studentId: s.id } : { studentIds: [s.id] }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (!s.email_active && !data.created && !data.linked) throw Error('Email could not be activated. Check that the address is valid and not used by a staff account.');
      setRows((list) => list.map((r) => (r.id === s.id ? { ...r, email_active: !s.email_active } : r)));
      setMsg(`Email codes ${s.email_active ? 'turned off' : 'activated'} for ${s.full_name}.`);
    } catch (e) {
      setMsg(e instanceof Error && e.message ? e.message : 'Unable to change the email status.');
    } finally {
      setSwitching('');
    }
  }

  function startEdit(s: Student) {
    setEditing(s.id);
    pickPhoto(null);
    setCurrentPhoto(s.photo_url || '');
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

  function clearForm() {
    setEditing('');
    pickPhoto(null);
    setCurrentPhoto('');
    setForm(empty);
    setMsg('');
    setErr('');
  }

  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeFrom = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeTo = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="sm-page">
      <header className="sm-header">
        <span className="sm-header-icon" aria-hidden="true">
          <GraduationCap size={36} />
        </span>
        <div>
          <h1>Student Management</h1>
          <p>Manage student records, import data, and track information efficiently.</p>
        </div>
        <Illustration />
      </header>

      {err && <p role="alert" className="sm-alert err">{err}</p>}
      {msg && <p role="status" className="sm-alert ok">{msg}</p>}

      {/* Add / edit student */}
      <section className="sm-card sm-card-accent">
        <div className="sm-card-head">
          <span className="sm-circle" aria-hidden="true">
            <UserPlus size={26} />
          </span>
          <div>
            <h2>{editing ? 'Edit Student' : 'Add Student'}</h2>
            <p>{editing ? 'Update the record below, then save your changes.' : 'Enter student details below to add a new record.'}</p>
          </div>
        </div>

        <form onSubmit={save} className="sm-form">
          {TEXT_FIELDS.map(({ key, label, placeholder, icon }) => (
            <label key={key} className="sm-field">
              <Label icon={icon}>{label}</Label>
              <input
                className="sm-input"
                placeholder={placeholder}
                required={REQUIRED.includes(key)}
                type={key === 'school_email' ? 'email' : 'text'}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}

          <label className="sm-field">
            <Label icon={Activity}>Enrollment Status</Label>
            <span className="sm-select-wrap">
              <span className={`sm-select-dot ${form.enrollment_status}`} aria-hidden="true" />
              <select
                className="sm-input sm-select has-dot"
                value={form.enrollment_status}
                onChange={(e) => setForm({ ...form, enrollment_status: e.target.value })}
              >
                {STATUSES.map((v) => (
                  <option key={v} value={v}>
                    {capitalize(v)}
                  </option>
                ))}
              </select>
              <ChevronDown size={18} className="sm-select-chevron" aria-hidden="true" />
            </span>
          </label>

          <div className="sm-photo">
            <span className="sm-photo-frame">
              {preview || currentPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview || currentPhoto} alt="Student photo preview" />
              ) : (
                <User size={28} aria-hidden="true" />
              )}
            </span>
            <label className="sm-field">
              <Label icon={CloudUpload}>Student Photo (JPG, PNG or WebP, up to 2 MB)</Label>
              <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pickPhoto(e.target.files?.[0] || null)} />
            </label>
          </div>

          <div className="sm-form-actions">
            <button type="button" className="sm-btn sm-btn-clear" onClick={clearForm}>
              <RotateCcw size={17} aria-hidden="true" />
              {editing ? 'Cancel' : 'Clear'}
            </button>
            <button type="submit" className="sm-btn sm-btn-primary" disabled={busy}>
              <Plus size={18} aria-hidden="true" />
              {editing ? 'Save changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </section>

      {/* Import */}
      <section className="sm-card sm-import">
        <span className="sm-import-icon" aria-hidden="true">
          <CloudUpload size={34} />
        </span>
        <div className="sm-import-text">
          <h2>Import Students</h2>
          <p>Import from CSV or Excel file (Max: 500 rows, 2 MB).</p>
        </div>
        <span className="sm-divider" aria-hidden="true" />
        <div className="sm-file">
          <label className="sm-file-btn">
            <Download size={18} aria-hidden="true" />
            Choose File
            <input
              ref={fileInput}
              className="sm-file-input"
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
          <span className="sm-file-name">{file ? file.name : 'No file chosen'}</span>
        </div>
        <div className="sm-import-action">
          <button type="button" className="sm-btn sm-btn-primary" disabled={!file || busy} onClick={upload}>
            <Check size={18} aria-hidden="true" />
            {busy ? 'Working…' : 'Validate and Import'}
          </button>
        </div>
      </section>

      {/* Records */}
      <section className="sm-card">
        <div className="sm-records-head">
          <div className="sm-records-title">
            <span className="sm-square" aria-hidden="true">
              <List size={24} />
            </span>
            <div>
              <h2>
                Student Records <span>({total})</span>
              </h2>
              <p>View and manage all student records.</p>
            </div>
          </div>
          <form
            className="sm-search"
            onSubmit={(e) => {
              e.preventDefault();
              void load(1);
            }}
          >
            <label className="sm-search-field">
              <span className="sm-sr">
                Search students
              </span>
              <Search size={18} aria-hidden="true" />
              <input
                className="sm-input"
                placeholder="Search by ID or name..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
            <button type="submit" className="sm-btn sm-btn-primary">
              Search
            </button>
          </form>
        </div>

        {rows.length === 0 ? (
          <p className="sm-empty">No students found.</p>
        ) : (
          <div className="sm-table-wrap">
            <table className="sm-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Grade</th>
                  <th>Section</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <tr key={s.id}>
                    <td className="sm-num">{(page - 1) * PAGE_SIZE + i + 1}</td>
                    <td className="sm-id">{s.student_id}</td>
                    <td className="sm-name">{s.full_name}</td>
                    <td>{s.grade}</td>
                    <td>{s.section}</td>
                    <td>{s.school_email}</td>
                    <td>
                      <span className={`sm-badge s-${STATUSES.includes(s.enrollment_status) ? s.enrollment_status : 'inactive'}`}>
                        {capitalize(s.enrollment_status)}
                      </span>
                    </td>
                    <td className="sm-actions-cell">
                      <div className="sm-row-actions">
                        <button type="button" className="sm-edit" onClick={() => startEdit(s)}>
                          <Pencil size={14} aria-hidden="true" />
                          Edit
                        </button>
                        <button type="button" className="sm-edit" onClick={() => setIdStudent(s)}>
                          <QrCode size={14} aria-hidden="true" />
                          ID QR
                        </button>
                        <button type="button" className={`sm-edit${s.email_active ? ' danger' : ''}`} onClick={() => toggleEmail(s)}
                          disabled={switching === s.id || (!s.email_active && s.enrollment_status !== 'active')}
                          title={!s.email_active && s.enrollment_status !== 'active' ? 'Set the student to active first' : undefined}>
                          {switching === s.id ? 'Saving…' : s.email_active ? 'Deactivate email' : 'Activate email'}
                        </button>
                        <button type="button" className="sm-more" disabled aria-label="More options" title="More options are not available yet">
                          <Ellipsis size={18} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="sm-footer">
          <span>
            Showing {rangeFrom} to {rangeTo} of {total} records
          </span>
          <div className="sm-pager">
            <button type="button" className="sm-page-btn" disabled={page === 1} onClick={() => void load(page - 1)}>
              Previous
            </button>
            <button type="button" className="sm-page-btn current" aria-current="page">
              {page}
            </button>
            <button type="button" className="sm-page-btn" disabled={page >= lastPage} onClick={() => void load(page + 1)}>
              Next
            </button>
          </div>
        </div>
      </section>
      {idStudent && <StudentIdCard student={idStudent} onClose={() => setIdStudent(null)} />}
    </div>
  );
}
