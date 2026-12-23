'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Download, Percent, Trophy, UserCheck, Users } from 'lucide-react';
import { api } from '@/components/admin/api';
import type { Publication } from '@/lib/results/results-math';
import { rank } from '@/lib/results/results-math';
import { CardHead, ElectionPicker, PageHeader, Stat, useElections } from '../_ui/kit';
import Positions from '../_ui/positions';
import { REASON, type ResultsPayload } from '../_ui/results';
import PublicationSettings from '../_ui/settings';

/** Quotes a CSV cell and stops spreadsheet programs from running it as a formula. */
const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;

function download(title: string, results: Publication) {
  const rows: (string | number)[][] = [['Position', 'Rank', 'Candidate', 'Party', 'Votes', 'Percent', 'Status']];
  for (const p of results.positions) {
    for (const c of rank(p)) rows.push([p.title, c.rank, c.name, c.party ?? '', c.votes, c.percent, results.isFinal ? 'Final' : 'Partial']);
  }
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${title.replace(/[^\w-]+/g, '-').toLowerCase() || 'election'}-results.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function Report({ electionId, title, status, visibility, onSaved }: { electionId: string; title: string; status: string; visibility: string; onSaved: () => void }) {
  const [data, setData] = useState<ResultsPayload | null>(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const r = await api<ResultsPayload>('GET', `/api/admin/elections/${electionId}/results`);
    if (r.ok) { setData(r.data); setErr(''); } else setErr(r.error);
  }, [electionId]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [load]);

  const t = data?.turnout;
  const results = data?.results;
  return (
    <>
      {err && <p role="alert" className="sm-alert err">{err}</p>}
      <section className="ak-stats">
        <Stat icon={Users} tone="blue" label="Eligible voters" value={t ? t.eligible.toLocaleString() : '…'} />
        <Stat icon={BadgeCheck} tone="green" label="Ballots received" value={t ? t.voted.toLocaleString() : '…'} />
        <Stat icon={UserCheck} tone="amber" label="Did not vote" value={t ? t.remaining.toLocaleString() : '…'} />
        <Stat icon={Percent} tone="violet" label="Turnout" value={t ? `${t.percent}%` : '…'} />
      </section>

      <section className="sm-card sm-card-accent">
        <div className="sm-records-head">
          <CardHead icon={Trophy} title={results?.isFinal ? 'Final Results' : 'Results'} text={results ? `${results.ballots.toLocaleString()} ballots, published ${new Date(results.publishedAt).toLocaleString()}` : 'Totals only. Individual ballots are never shown.'} />
          {results && <button type="button" className="sm-btn sm-btn-clear" onClick={() => download(title, results)}><Download size={16} aria-hidden="true" /> Export CSV</button>}
        </div>
        {data && !results && (
          <p className="sm-empty">
            {!data.enabled ? 'Result publication is switched off on the server (PHASE10_RESULTS_ENABLED).'
              : (data.reason && REASON[data.reason]) || 'No results have been published for this election.'}
          </p>
        )}
        {results && <Positions positions={results.positions} final={results.isFinal} />}
      </section>

      {data && <PublicationSettings electionId={electionId} status={status} visibility={visibility} data={data} onSaved={() => { onSaved(); void load(); }} />}
    </>
  );
}

export default function ElectionResults() {
  const { list, id, setId, error, selected, reload } = useElections(['completed', 'archived']);
  return (
    <div className="sm-page">
      <PageHeader icon={Trophy} title="Election Results" text="Review finished elections, publish totals and export them." />
      {error && <p role="alert" className="sm-alert err">{error}</p>}
      {list?.length === 0 && <p className="ak-note">No election has finished yet. Follow running elections in <Link href="/admin/live-results">Live Results</Link>.</p>}
      {list && selected && (
        <>
          <ElectionPicker list={list} id={id} onChange={setId} />
          <Report key={id} electionId={id} title={selected.title} status={selected.status} visibility={selected.results_visibility} onSaved={reload} />
        </>
      )}
    </div>
  );
}
