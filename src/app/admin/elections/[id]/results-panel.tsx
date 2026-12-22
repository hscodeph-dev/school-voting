'use client';
import { useCallback, useEffect, useState } from 'react';
import { rank, type Publication } from '@/lib/results/results-math';
import './results-panel.css';

type Settings = { publishCandidateTotals: boolean; minimumCohortSize: number; publishAfter: string | null };
type Payload = {
  turnout: { eligible: number; voted: number; remaining: number; percent: number };
  results: Publication | null; enabled: boolean; reason: string | null; settings: Settings | null;
  viewer: 'admin' | 'organizer'; updatedAt: string;
};

const REASON: Record<string, string> = {
  published: 'Published.', unchanged: 'The final results are already published.',
  disabled: 'Publication is switched off for this election.', hidden: 'This election\u2019s results visibility is Hidden.',
  not_due: 'Not due yet (check the election status, visibility and publish-after time).',
  below_threshold: 'Waiting for enough ballots to protect voter privacy.',
  waiting_for_batch: 'Waiting for the next batch of ballots to protect voter privacy.',
  needs_admin_review: 'The final count differs from the last batch by only a few ballots, which could reveal them. A Super Admin must approve publishing.',
};

/** Aggregate results for staff. Raw ballots are never available here. Only Super Admins see the settings form. */
export default function ResultsPanel({ electionId }: { electionId: string }) {
  const [d, setD] = useState<Payload | null>(null);
  const [hidden, setHidden] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({ on: false, cohort: 20, after: '' });
  const [force, setForce] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/elections/${electionId}/results`, { cache: 'no-store' });
      if (res.status === 403 || res.status === 404) { setHidden(true); return; }
      if (!res.ok) return;
      const body = (await res.json()) as Payload;
      setD(body);
      if (body.settings) setForm((f) => (f.on || f.after ? f : {
        on: body.settings!.publishCandidateTotals, cohort: body.settings!.minimumCohortSize,
        after: body.settings!.publishAfter ? body.settings!.publishAfter.slice(0, 16) : '',
      }));
    } catch { /* keep the last data */ }
  }, [electionId]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 30000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [load]);

  async function save() {
    setMsg('Saving…');
    const res = await fetch(`/api/admin/elections/${electionId}/results`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        publishCandidateTotals: form.on, minimumCohortSize: Number(form.cohort),
        publishAfter: form.after ? new Date(form.after).toISOString() : null, forceFinal: force || undefined,
      }),
    });
    const body = await res.json().catch(() => ({}));
    setMsg(res.ok ? (body.publication === 'off' ? 'Saved. Public results are switched off on the server.' : `Saved. ${REASON[body.publication] ?? ''}`) : body.error || 'Could not save.');
    setForce(false);
    load();
  }

  if (hidden || !d) return null;
  return (
    <section className="rp-card" aria-label="Election results">
      <h2>Results</h2>
      <p className="rp-sub">Totals only. Individual ballots and choices are never shown.</p>
      <div className="rp-tiles">
        <div><b>{d.turnout.eligible.toLocaleString()}</b><span>Eligible</span></div>
        <div><b>{d.turnout.voted.toLocaleString()}</b><span>Voted</span></div>
        <div><b>{d.turnout.remaining.toLocaleString()}</b><span>Remaining</span></div>
        <div><b>{d.turnout.percent}%</b><span>Turnout</span></div>
      </div>
      {!d.enabled && <p className="rp-note">Result publication is switched off on the server (PHASE10_RESULTS_ENABLED).</p>}
      {d.enabled && d.reason && d.reason !== 'published' && <p className="rp-note">{REASON[d.reason] ?? d.reason}</p>}
      {!d.results && <p className="rp-sub">No results have been published for this election.</p>}
      {d.results && (
        <>
          <p className="rp-sub">{d.results.isFinal ? 'Final results' : 'Latest published batch'} · {d.results.ballots.toLocaleString()} ballots · {new Date(d.results.publishedAt).toLocaleString('en-US')}</p>
          {d.results.positions.map((p) => (
            <div key={p.id} className="rp-pos">
              <h3>{p.title}</h3>
              {rank(p).map((c) => (
                <div key={c.id} className="rp-row">
                  <span>{c.rank}. {c.name}</span>
                  <div className="rp-bar" aria-hidden="true"><i style={{ width: `${c.percent}%` }} /></div>
                  <b>{c.votes.toLocaleString()} ({c.percent}%)</b>
                </div>
              ))}
            </div>
          ))}
        </>
      )}
      {d.viewer === 'admin' && (
        <div className="rp-form">
          <h3>Publication settings</h3>
          <label className="rp-check"><input type="checkbox" checked={form.on} onChange={(e) => setForm({ ...form, on: e.target.checked })} /> Allow candidate totals to be published</label>
          <label>Minimum ballots per batch (at least 20)
            <input type="number" min={20} value={form.cohort} onChange={(e) => setForm({ ...form, cohort: Number(e.target.value) })} />
          </label>
          <label>Do not publish before (optional)
            <input type="datetime-local" value={form.after} onChange={(e) => setForm({ ...form, after: e.target.value })} />
          </label>
          {d.reason === 'needs_admin_review' && (
            <label className="rp-check"><input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} /> I understand and approve publishing the final count anyway</label>
          )}
          <button type="button" onClick={save}>Save settings</button>
          {msg && <p role="status" className="rp-note">{msg}</p>}
        </div>
      )}
    </section>
  );
}
