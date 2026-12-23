'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChartNoAxesColumnIncreasing, CheckCircle2, Clock, Download, RefreshCw, Trophy, Users } from 'lucide-react';
import { rank, type Publication } from '@/lib/results/results-math';
import { api } from './api';
import { CardHead, PageHeader } from './admin-ui';
import { ElectionSelect, useElections } from './election-picker';
import '@/app/admin/elections/[id]/results-panel.css';

type Payload = { turnout: { eligible: number; voted: number; remaining: number; percent: number }; results: Publication | null; enabled: boolean; updatedAt: string };

function exportCsv(title: string, results: Publication) {
  // Quote every cell and neutralise spreadsheet formulas.
  const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [['Position', 'Rank', 'Candidate', 'Party', 'Votes', 'Percent', 'Status'],
    ...results.positions.flatMap((p) => rank(p).map((c) => [p.title, c.rank, c.name, c.party ?? '', c.votes, c.percent, results.isFinal ? 'Final' : 'Partial']))];
  const url = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${title.replace(/[^a-z0-9]+/gi, '-')}-results.csv` });
  a.click();
  URL.revokeObjectURL(url);
}

function Results({ live }: { live: boolean }) {
  const { list, id, setId, error, current } = useElections(live ? 'ongoing,paused' : 'completed,archived');
  const [loaded, setLoaded] = useState<{ id: string; data: Payload } | null>(null);
  const [err, setErr] = useState('');
  const d = loaded?.id === id ? loaded.data : null;

  const load = useCallback(async () => {
    if (!id) return;
    const r = await api<Payload>('GET', `/api/admin/elections/${id}/results`);
    setErr(r.error);
    if (r.ok) setLoaded({ id, data: r.data });
  }, [id]);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = live ? setInterval(load, 30000) : undefined;
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [load, live]);

  const stats = d && [
    ['Eligible', d.turnout.eligible, Users, ''], ['Voted', d.turnout.voted, CheckCircle2, 'green'], ['Not yet voted', d.turnout.remaining, Clock, 'grey'],
  ] as const;
  const Icon = live ? ChartNoAxesColumnIncreasing : Trophy;

  return (
    <div className="sm-page">
      <PageHeader icon={Icon} title={live ? 'Live Results' : 'Election Results'}>
        {live ? 'Follow turnout and published standings while voting is open.' : 'See the outcome of finished elections and export it.'}
      </PageHeader>
      {(error || err) && <p role="alert" className="sm-alert err">{error || err}</p>}
      <section className="sm-card sm-card-accent">
        <CardHead icon={Icon} title="Election" text={d ? `Updated ${new Date(d.updatedAt).toLocaleTimeString('en-US')}${live ? '. Refreshes every 30 seconds.' : ''}` : undefined}>
          <button type="button" className="sm-edit" disabled={!id} onClick={load}><RefreshCw size={14} />Refresh</button>
          {id && <Link className="sm-edit" href={`/admin/elections/${id}`}>Publication settings</Link>}
          {!live && d?.results && <button type="button" className="sm-btn sm-btn-primary" onClick={() => exportCsv(current?.title ?? 'election', d.results!)}><Download size={16} />Export CSV</button>}
        </CardHead>
        <ElectionSelect list={list} id={id} setId={setId} />
      </section>
      {stats && <div className="ui-stats">{stats.map(([label, value, I, tone]) => (
        <div className="ui-stat" key={label}><span className={tone}><I /></span><div><small>{label}</small><strong>{value.toLocaleString()}</strong></div></div>
      ))}</div>}
      {d && (
        <section className="sm-card">
          <CardHead icon={Icon} title={`${d.turnout.percent}% turnout`} text={d.results ? `${d.results.isFinal ? 'Final results' : 'Partial results'}, ${d.results.ballots.toLocaleString()} ballots counted` : undefined} />
          {!d.results && <p className="sm-empty">{d.enabled ? 'No candidate totals have been published for this election yet.' : 'Result publication is switched off on the server.'}</p>}
          {d.results?.positions.map((p) => {
            const ranked = rank(p);
            return (
              <div key={p.id} className="rp-pos">
                <h3>{p.title}</h3>
                {ranked.map((c) => {
                  const inSeats = d.results!.isFinal && c.votes > 0 && c.rank <= p.maxSelections;
                  const tied = inSeats && ranked.filter((x) => x.votes >= c.votes).length > p.maxSelections;
                  return (
                    <div key={c.id} className="rp-row">
                      <span>{c.rank}. {c.name} {inSeats && <span className={`sm-badge ${tied ? 's-warn' : 's-active'}`}>{tied ? 'Tied' : 'Winner'}</span>}</span>
                      <div className="rp-bar" aria-hidden="true"><i style={{ width: `${c.percent}%` }} /></div>
                      <b>{c.votes.toLocaleString()} ({c.percent}%)</b>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

export const LiveResults = () => <Results live />;
export const ElectionResults = () => <Results live={false} />;
