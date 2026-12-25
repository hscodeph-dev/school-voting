'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, upload } from '@/components/admin/api';

type Form = Record<'full_name' | 'grade' | 'section' | 'party' | 'slogan' | 'biography' | 'platform' | 'achievements', string>;
const SHORT: [keyof Form, string, number][] = [['full_name', 'Full name', 160], ['grade', 'Grade', 40], ['section', 'Section', 80], ['party', 'Party', 120], ['slogan', 'Slogan', 300]];
const LONG: [keyof Form, string, number | undefined][] = [['biography', 'Biography', 3000], ['platform', 'Platform', 5000], ['achievements', 'Achievements (one per line, up to 20)', undefined]];

export default function CandidateEdit({ id, locked, onClose, onSaved }: { id: string; locked: boolean; onClose: () => void; onSaved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    let live = true;
    api('GET', `/api/admin/candidates/${id}`).then((r) => {
      if (!live) return;
      if (!r.ok) return setError(r.error);
      const c = r.data.candidate;
      setForm({
        full_name: c.full_name, grade: c.grade ?? '', section: c.section ?? '', party: c.party ?? '', slogan: c.slogan ?? '',
        biography: c.biography ?? '', platform: c.platform ?? '', achievements: (c.achievements ?? []).join('\n'),
      });
      setPhotoUrl(c.photo_url ?? '');
    });
    return () => { live = false; };
  }, [id]);

  function pick(next: File | null) {
    if (next && (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type) || next.size > 2 * 1024 * 1024)) {
      setFile(null);
      return setError('Choose a JPG, PNG or WebP photo of 2 MB or less.');
    }
    setError('');
    setFile(next);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setError('');
    const achievements = form.achievements.split('\n').map((x) => x.trim()).filter(Boolean);
    const saved = await api('PATCH', `/api/admin/candidates/${id}`, { ...form, full_name: locked ? undefined : form.full_name, achievements });
    if (!saved.ok) {
      setBusy(false);
      return setError(saved.error);
    }
    if (file) {
      const up = await upload('candidate-photo', id, file);
      if (!up.ok) {
        setBusy(false);
        onSaved();
        return setError(`Details saved, but the photo was not uploaded. ${up.error}`);
      }
    }
    onSaved();
    dialog.current?.close();
  }

  return (
    <dialog ref={dialog} className="sm-id-dialog cm-edit-dialog" aria-labelledby="cm-edit-title" onClose={onClose}>
      <h2 id="cm-edit-title">Edit candidate</h2>
      {error && <p role="alert" className="sm-alert err">{error}</p>}
      {!form ? (
        <>
          {!error && <p role="status">Loading candidate…</p>}
          <button type="button" className="sm-edit" onClick={() => dialog.current?.close()}>Close</button>
        </>
      ) : (
        <form onSubmit={save} className="cm-edit-form">
          <div className="cm-edit-photo">
            {photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
              <img src={photoUrl} alt="Current candidate photo" />
            )}
            <label className="sm-field">
              <span className="sm-label">{photoUrl ? 'Replace photo' : 'Profile photo'} (up to 2 MB)</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          {SHORT.map(([key, label, max]) => (
            <label key={key} className="sm-field">
              <span className="sm-label">{label}</span>
              <input className="sm-input" maxLength={max} required={key === 'full_name'} disabled={locked && key === 'full_name'} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}
          {locked && <p className="cm-wide cm-sub">Voting has started, so the name, candidate number and position are locked. Your other changes show on the public pages.</p>}
          {LONG.map(([key, label, max]) => (
            <label key={key} className="sm-field cm-wide">
              <span className="sm-label">{label}</span>
              <textarea className="sm-input" rows={3} maxLength={max} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}
          <div className="sm-id-actions cm-wide">
            <button type="button" className="sm-edit" onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="submit" className="sm-btn sm-btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
