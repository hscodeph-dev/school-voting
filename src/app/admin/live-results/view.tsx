'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, ChartNoAxesColumnIncreasing, Clock, RefreshCw, TriangleAlert, Trophy, UserCheck, Users } from 'lucide-react';
import { api } from '@/components/admin/api';
import { CardHead, ElectionPicker, PageHeader, Stat, useElections } from '../_ui/kit';
import Positions from '../_ui/positions';
import { REASON, type ResultsPayload } from '../_ui/results';
import PublicationSettings from '../_ui/settings';

const REFRESH_MS = 30000;
type Progress = { summary: { in_progress: number; failed: number } };

function Board({ electionId, status, visibility, onSaved }: { electionId: string; status: string; visibility: string; onSaved: () => void }) {
  const [data, setData] = useState<ResultsPayload | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      api<ResultsPayload>('GET', `/api/admin/elections/${electionId}/results`),
      api<Progress>('GET', `/api/admin/elections/${electionId}/voting`),
    ]);
    if (a.ok) setData(a.data);
    if (b.ok) setProgress(b.data);
    setErr(a.ok ? (b.ok ? '' : b.error) : a.error);
  }, [electionId]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, REFRESH_MS);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [load]);

  const t = data?.turnout;
  return (
    <>
      {err && <p role="alert" className="sm-alert err">{err}</p>}
      <section className="ak-stats">
        <Stat icon={Users} tone="blue" label="Eligible voters" value={t ? t.eligible.toLocaleString() : '…'} />
        <Stat icon={BadgeCheck} tone="green" label="Ballots received" value={t ? t.voted.toLocaleString() : '…'} />
        <Stat icon={Clock} tone="amber" label="Voting in progress" value={progress?.summary.in_progress ?? '…'} />
        <Stat icon={TriangleAlert} tone="violet" label="Did not finish" value={progress?.summary.failed ?? '…'} />
      </section>

      <section className="sm-card sm-card-accent">
        <div className="sm-records-head">
          <CardHead icon={UserCheck} title="Voter Turnout" text={data ? `Updated ${new Date(data.updatedAt).toLocaleTimeString()}. Refreshes every 30 seconds.` : 'Loading…'} />
          <button type="button" className="sm-btn sm-btn-clear" onClick={() => void load()}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
        </div>
        <div className="ak-big"><strong>{t?.percent ?? 0}%</strong><span>{t ? `${t.remaining.toLocaleString()} still to vote` : ''}</span></div>
        <div className="ak-track" role="progressbar" aria-label="Turnout" aria-valuemin={0} aria-valuemax={100} aria-valuenow={t?.percent ?? 0}><i style={{ width: `${t?.percent ?? 0}%` }} /></div>
      </section>

      <section className="sm-card">
        <CardHead icon={Trophy} title="Candidate Standings" text="Totals are released in batches to protect voter privacy." />
        {data && !data.results && (
          <p className="sm-empty">
            {!data.enabled ? 'Result publication is switched off on the server (PHASE10_RESULTS_ENABLED).'
              : (data.reason && REASON[data.reason]) || 'No totals have been published yet.'}
          </p>
        )}
        {data?.results && (
          <>
            <p className="ak-sub">{data.results.isFinal ? 'Final results' : 'Latest batch'}: {data.results.ballots.toLocaleString()} ballots, published {new Date(data.results.publishedAt).toLocaleString()}</p>
            <Positions positions={data.results.positions} final={data.results.isFinal} />
          </>
        )}
      </section>

      {data && <PublicationSettings electionId={electionId} status={status} visibility={visibility} data={data} onSaved={() => { onSaved(); void load(); }} />}
    </>
  );
}

export default function LiveResults() {
  const { list, id, setId, error, selected, reload } = useElections(['ongoing', 'paused', 'scheduled']);
  return (
    <div className="sm-page">
      <PageHeader icon={ChartNoAxesColumnIncreasing} title="Live Results" text="Follow turnout and published standings while voting is open." />
      {error && <p role="alert" className="sm-alert err">{error}</p>}
      {list?.length === 0 && <p className="ak-note">No election is scheduled or running. Finished elections are under <Link href="/admin/election-results">Election Results</Link>.</p>}
      {list && selected && (
        <>
          <ElectionPicker list={list} id={id} onChange={setId} />
          <Board key={id} electionId={id} status={selected.status} visibility={selected.results_visibility} onSaved={reload} />
        </>
      )}
    </div>
  );
}
