'use client';
import {useEffect, useState} from 'react';
import {createClient} from '@supabase/supabase-js';
import {rank, type Publication} from '@/lib/results/results-math';

type Live = {electionId: string | null; election: {title: string} | null; elections: {id: string; title: string}[]};
type Pub = {results: Publication; turnout: {voted: number; remaining: number; percent: number}};

/** Phone view of /live-results. Shows only what the server has published; nothing is read from raw tables. */
import VoteActivity from '../vote-activity';

export default function MobileResults() {
  const [live, setLive] = useState<Live | null>(null);
  const [pub, setPub] = useState<Pub | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    fetch(chosen ? `/api/live-results?election=${chosen}` : '/api/live-results', {cache: 'no-store'}).then((r) => (r.ok ? r.json() : Promise.reject())).then(setLive).catch(() => setFailed(true));
  }, [chosen]);
  const id = live?.electionId ?? null;
  useEffect(() => {
    if (!id) return;
    let on = true;
    const load = () => fetch(`/api/results?election=${id}`).then((r) => r.json()).then((b) => { if (on) setPub(b.status === 'published' ? b : null); }).catch(() => {});
    load();
    const poll = setInterval(load, 30000);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const client = url && key ? createClient(url, key, {auth: {persistSession: false}}) : null;
    client?.channel(`m-results-${id}`).on('postgres_changes', {event: '*', schema: 'public', table: 'result_notices', filter: `election_id=eq.${id}`}, load).subscribe();
    return () => { on = false; clearInterval(poll); client?.removeAllChannels(); };
  }, [id]);

  const picker = (live?.elections.length ?? 0) > 1 && (
    <select aria-label="Election" value={live?.electionId ?? ''} onChange={(e) => {setPub(null); setChosen(e.target.value);}} style={{height: 44, borderRadius: 12, border: '1px solid #cfdcec', padding: '0 12px', background: '#fff', font: 'inherit', width: '100%'}}>
      {live!.elections.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
    </select>
  );
  if (failed) return <p className="pm-lead" role="alert">Results could not be loaded.</p>;
  if (!pub) return <>{picker}<p className="pm-lead">{live?.election ? `${live.election.title}: results have not been published yet.` : 'Results will appear here once they are published.'}</p><VoteActivity electionId={id} mobile /></>;
  const t = pub.turnout;
  return (
    <>
      {picker}
      <div className="pm-tiles">
        {([['Eligible', pub.results.eligible], ['Voted', t.voted], ['Not yet', t.remaining], ['Turnout', `${t.percent}%`]] as const).map(([k, v]) => (
          <div key={k}><small>{k}</small><strong>{typeof v === 'number' ? v.toLocaleString('en-US') : v}</strong></div>
        ))}
      </div>
      <p className="pm-lead">{pub.results.isFinal ? 'Final results' : 'Latest published batch'} · {new Date(pub.results.publishedAt).toLocaleString('en-US')}</p>
      {pub.results.positions.map((p) => (
        <section className="pm-card" key={p.id}>
          <h2>{p.title}</h2>
          {rank(p).map((c) => <p key={c.id}><b>{c.rank}. {c.name}</b> · {c.votes.toLocaleString('en-US')} ({c.percent}%)</p>)}
        </section>
      ))}
      <VoteActivity electionId={id} mobile />
    </>
  );
}
