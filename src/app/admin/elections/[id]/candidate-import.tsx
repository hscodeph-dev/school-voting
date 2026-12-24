'use client';
import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';

/** Add many candidates at once from the Excel template. */
export default function CandidateImport({ electionId, onDone }: { electionId: string; onDone: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<{ text: string; details: string[] } | null>(null);

  async function send(file?: File) {
    if (!file) return;
    setBusy(true); setError(null);
    const body = new FormData();
    body.set('electionId', electionId);
    body.set('file', file);
    try {
      const res = await fetch('/api/admin/candidates/import', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (res.ok) onDone(`${data.imported} candidate(s) uploaded (pending approval).`);
      else setError({ text: data.error || 'Upload failed.', details: data.details ?? [] });
    } catch {
      setError({ text: 'Connection problem. Check the candidate list before trying again.', details: [] });
    }
    setBusy(false);
  }

  return (
    <div className="ed-add-cand">
      <h3><Upload size={18} aria-hidden="true" /> Upload candidates from Excel</h3>
      <p className="ed-muted">Download the template, fill in one candidate per row, then upload it. Add photos afterwards.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '12px 0' }}>
        <a className="ed-btn ghost" href={`/api/admin/candidates/import?electionId=${electionId}`} download><Download size={16} aria-hidden="true" /> Download template</a>
        <button type="button" className="ed-btn" disabled={busy} onClick={() => picker.current?.click()}><Upload size={16} aria-hidden="true" /> {busy ? 'Uploading…' : 'Upload Excel file'}</button>
        <input ref={picker} type="file" accept=".xlsx" hidden onChange={(e) => { void send(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {error && (
        <div role="alert" className="ed-alert err">
          <strong>{error.text}</strong>
          {error.details.length > 0 && <ul>{error.details.map((d, i) => <li key={i}>{d}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}
