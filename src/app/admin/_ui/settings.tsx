'use client';
import { useState, type FormEvent } from 'react';
import { Settings2 } from 'lucide-react';
import { api } from '@/components/admin/api';
import { CardHead } from './kit';
import { REASON, type ResultsPayload } from './results';

type Props = { electionId: string; status: string; visibility: string; data: ResultsPayload; onSaved: () => void };

const toLocal = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

/** Controls when totals are released. The database allows a visibility change only before an election is finished. */
export default function PublicationSettings({ electionId, status, visibility, data, onSaved }: Props) {
  const s = data.settings;
  const [form, setForm] = useState({ on: !!s?.publishCandidateTotals, cohort: s?.minimumCohortSize ?? 20, after: s?.publishAfter ? toLocal(s.publishAfter) : '' });
  const [shown, setShown] = useState(visibility);
  const [force, setForce] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const canChangeVisibility = ['draft', 'scheduled', 'ongoing', 'paused'].includes(status);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(''); setErr('');
    if (canChangeVisibility && shown !== visibility) {
      const v = await api('PATCH', `/api/admin/elections/${electionId}`, { results_visibility: shown });
      if (!v.ok) { setBusy(false); setErr(v.error); return; }
    }
    const r = await api<{ publication: string | null }>('PUT', `/api/admin/elections/${electionId}/results`, {
      publishCandidateTotals: form.on, minimumCohortSize: form.cohort,
      publishAfter: form.after ? new Date(form.after).toISOString() : null, forceFinal: force || undefined,
    });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setForce(false);
    setMsg(r.data.publication === 'off' ? 'Saved. Publication is switched off on the server.' : `Saved. ${REASON[r.data.publication ?? ''] ?? ''}`);
    onSaved();
  }

  return (
    <section className="sm-card">
      <CardHead icon={Settings2} title="Publication Settings" text="These control when totals are released, including on the public site." />
      {err && <p role="alert" className="sm-alert err">{err}</p>}
      {msg && <p role="status" className="sm-alert ok">{msg}</p>}
      <form onSubmit={save}>
        <div className="ak-settings">
          <label className="sm-field"><span className="sm-label">Result visibility</span>
            <select className="sm-input" value={shown} disabled={!canChangeVisibility} onChange={(e) => setShown(e.target.value)}>
              <option value="hidden">Hidden</option><option value="delayed">Delayed</option><option value="final_only">Final only</option><option value="public">Public</option>
            </select>
            {!canChangeVisibility && <small className="ak-sub">Locked because the election is finished.</small>}
          </label>
          <label className="sm-field"><span className="sm-label">Minimum ballots per batch</span>
            <input className="sm-input" type="number" min={20} max={100000} required value={form.cohort} onChange={(e) => setForm({ ...form, cohort: Number(e.target.value) })} />
          </label>
          <label className="sm-field"><span className="sm-label">Do not publish before (optional)</span>
            <input className="sm-input" type="datetime-local" value={form.after} onChange={(e) => setForm({ ...form, after: e.target.value })} />
          </label>
        </div>
        <label className="ak-check"><input type="checkbox" checked={form.on} onChange={(e) => setForm({ ...form, on: e.target.checked })} /> Allow candidate totals to be published</label>
        {data.reason === 'needs_admin_review' && (
          <label className="ak-check"><input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} /> I approve publishing the final count anyway</label>
        )}
        <div className="ak-actions"><button type="submit" className="sm-btn sm-btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
      </form>
    </section>
  );
}
