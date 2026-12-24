'use client';
import {useEffect, useState} from 'react';
import {BarChart3, Clock} from 'lucide-react';

type Activity = {eligible: number; blocks: {time: string; votes: number}[]};
const when = (iso: string) => new Date(iso).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});

/** "Recent Votes" and "Turnout Trend" panels, refreshed every 20 seconds. */
export default function VoteActivity({electionId, mobile}: {electionId: string | null; mobile?: boolean}) {
  const [loaded, setLoaded] = useState<{id: string; data: Activity} | null>(null);
  useEffect(() => {
    if (!electionId) return;
    let live = true;
    const load = () => fetch(`/api/vote-activity?election=${electionId}`, {cache: 'no-store'})
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (live && data) setLoaded({id: electionId, data}); })
      .catch(() => {});
    load();
    const poll = setInterval(load, 20000);
    return () => { live = false; clearInterval(poll); };
  }, [electionId]);

  const data = loaded?.id === electionId ? loaded.data : null;
  const blocks = data?.blocks ?? [];
  // Running total of voters as a share of eligible students.
  const points = blocks.map((b, i) => ({time: b.time, pct: data?.eligible ? Math.min(100, (blocks.slice(0, i + 1).reduce((t, x) => t + x.votes, 0) / data.eligible) * 100) : 0}));
  const x = (i: number) => (points.length === 1 ? 150 : 10 + (i / (points.length - 1)) * 280);
  const y = (pct: number) => 110 - pct;
  const panel = mobile ? 'pm-card' : 'lr-panel';
  const empty = data ? 'No votes yet.' : 'Loading…';

  return (
    <>
      <section className={panel}>
        <header className="lr-card-head"><Clock size={24} /><div><h2>Recent Votes</h2><p>Anonymous totals in 10-minute blocks.</p></div></header>
        {!blocks.length ? <p className="lr-muted">{empty}</p> : (
          <ul style={{listStyle: 'none', margin: 0, padding: 0}}>
            {blocks.slice(-5).reverse().map((b) => (
              <li key={b.time} style={{display: 'flex', justifyContent: 'space-between', gap: 12, padding: '7px 0', borderBottom: '1px solid #e6edf7'}}>
                <span>{when(b.time)}</span><b>{b.votes} {b.votes === 1 ? 'vote' : 'votes'}</b>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className={panel}>
        <header className="lr-card-head"><BarChart3 size={24} /><div><h2>Turnout Trend</h2><p>Share of eligible students who have voted.</p></div></header>
        {!points.length ? <p className="lr-muted">{empty}</p> : (
          <>
            <svg viewBox="0 0 300 120" role="img" aria-label={`Turnout is ${Math.round(points[points.length - 1].pct)} percent`} style={{width: '100%', height: 'auto'}}>
              <line x1="10" x2="290" y1="110" y2="110" stroke="#dbe5f3" />
              <line x1="10" x2="290" y1="10" y2="10" stroke="#dbe5f3" strokeDasharray="4" />
              <polyline fill="none" stroke="#0b63f6" strokeWidth="2.5" points={points.map((p, i) => `${x(i)},${y(p.pct)}`).join(' ')} />
              {points.map((p, i) => <circle key={p.time} cx={x(i)} cy={y(p.pct)} r="3" fill="#0b63f6" />)}
            </svg>
            <p className="lr-muted">{when(points[0].time)} to {when(points[points.length - 1].time)} · now {Math.round(points[points.length - 1].pct)}%</p>
          </>
        )}
      </section>
    </>
  );
}
