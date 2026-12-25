'use client';
import Loader from '@/components/shared/loader';
import {useSiteContent} from '@/lib/use-site-content';
import Image from 'next/image';
import Link from 'next/link';
import {useEffect, useMemo, useState, type ComponentType} from 'react';
import {
  BarChart3, BookOpen, CalendarDays, CheckCircle2, Clock, FileText, Tag, Users, Vote, Bell,
} from 'lucide-react';
import './elections-page.css';

type Election = {
  id: string; title: string; description: string; category: string; status: string;
  startsAt: string | null; endsAt: string | null; schoolYear: string; banner: string | null;
  positions: string[]; eligibleCount: number | null; approvedCandidates: number;
};
type Directory = {schoolName: string | null; elections: Election[]};
type Icon = ComponentType<{size?: number}>;

const NOT_PUBLISHED = 'Not published';
const STATUS: Record<string, {label: string; cls: string; filter: string}> = {
  ongoing: {label: 'Ongoing', cls: 'ongoing', filter: 'Ongoing'},
  scheduled: {label: 'Upcoming', cls: 'upcoming', filter: 'Upcoming'},
  paused: {label: 'Paused', cls: 'paused', filter: 'Paused'},
  completed: {label: 'Completed', cls: 'completed', filter: 'Completed'},
};
const FILTERS = ['All', 'Ongoing', 'Upcoming', 'Completed'] as const;
const dateLabel = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
};
const range = (a: string | null, b: string | null) => {
  const x = dateLabel(a);
  const y = dateLabel(b);
  return x && y ? `${x} - ${y}` : x ?? y ?? 'Dates not set yet';
};
function countdown(target: string | null, now: number) {
  if (!target) return null;
  const t = new Date(target).getTime();
  if (Number.isNaN(t)) return null;
  const s = Math.max(0, Math.floor((t - now) / 1000));
  return {days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60};
}
const pad = (n: number) => String(n).padStart(2, '0');

export default function ElectionsPage() {
  const cms = useSiteContent('page:elections');
  const [data, setData] = useState<Directory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [pubs, setPubs] = useState<Record<string, {isFinal: boolean; ballots: number; eligible: number; percent: number}>>({});

  // Published totals for running and finished elections.
  useEffect(() => {
    let live = true;
    const wanted = (data?.elections ?? []).filter((e) => e.status === 'ongoing' || e.status === 'completed').slice(-12);
    wanted.forEach((e) => {
      fetch(`/api/results?election=${e.id}`, {cache: 'no-store'})
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => {
          if (live && body?.results) setPubs((all) => ({...all, [e.id]: {isFinal: body.results.isFinal, ballots: body.results.ballots, eligible: body.results.eligible, percent: body.turnout.percent}}));
        })
        .catch(() => { /* stays "Not published" */ });
    });
    return () => { live = false; };
  }, [data]);

  useEffect(() => {
    let live = true;
    let loaded = false;
    // A failed refresh keeps the figures already on screen; only a failed first load shows an error.
    const load = () => fetch('/api/elections', {cache: 'no-store'})
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!live) return;
        if (r.ok) {
          loaded = true;
          setData(body as Directory);
          setError(null);
        } else if (!loaded) setError(body.error || 'Elections could not be loaded.');
      })
      .catch(() => { if (live && !loaded) setError('Elections could not be loaded.'); });
    load();
    const refresh = setInterval(load, 30000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      live = false;
      clearInterval(refresh);
      clearInterval(tick);
    };
  }, []);

  const all = useMemo(() => data?.elections ?? [], [data]);
  const counts = useMemo(() => ({
    Ongoing: all.filter((e) => e.status === 'ongoing').length,
    Upcoming: all.filter((e) => e.status === 'scheduled').length,
    Completed: all.filter((e) => e.status === 'completed').length,
  }), [all]);
  const ongoing = all.find((e) => e.status === 'ongoing') ?? all.at(-1) ?? null;
  const q = query.trim().toLowerCase();
  const visible = all
    .filter((e) => filter === 'All' || (filter === 'Ongoing' && e.status === 'ongoing') || (filter === 'Upcoming' && e.status === 'scheduled') || (filter === 'Completed' && e.status === 'completed'))
    .filter((e) => !q || `${e.title} ${e.description}`.toLowerCase().includes(q));

  return (
    <div className="el">
      {/* Hero: photo at natural size on the right; handwriting positioned in photo coordinates. */}
      <section className="el-hero">
        <div className="el-hero-art" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cms.image && <img src={cms.image} alt="" style={{display: 'block', position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} />}
          <p className="el-script">Students<br />Today<br />Leaders<br />Tomorrow</p>
        </div>
        <div className="el-wrap el-hero-inner">
          <p className="el-kicker">Elections</p>
          <h1>{cms.title || <>School Elections</>}</h1>
          <p className="el-tagline">{cms.intro || <>Be informed. Get involved. Make a difference.</>}</p>
          <p className="el-lead">Explore the ongoing, upcoming, and past elections. Cast your vote and help shape a brighter future for our school community.</p>
        </div>
      </section>

      <div className="el-wrap el-body">
        {/* Summary cards */}
        <section className="el-stats">
          <Stat icon={Users} label="Total Eligible Students" value={ongoing?.eligibleCount != null ? ongoing.eligibleCount.toLocaleString() : '—'} note={ongoing?.schoolYear || 'Not set'} />
          <Stat icon={CheckCircle2} label="Students Voted" value={ongoing && pubs[ongoing.id] ? pubs[ongoing.id].ballots.toLocaleString() : NOT_PUBLISHED} note="Shown after results are published" muted={!(ongoing && pubs[ongoing.id])} tone="ok" />
          <Stat icon={Clock} label="Ongoing Elections" value={String(counts.Ongoing)} note={counts.Ongoing ? 'Active right now' : 'None active right now'} />
          <Stat icon={FileText} label="Total Elections" value={String(all.length)} note={ongoing?.schoolYear ? `This school year` : 'Published elections'} />
        </section>

        {error && <p className="el-error" role="alert">{error}</p>}

        {/* Filters */}
        <div className="el-toolbar">
          <div className="el-pills" role="tablist" aria-label="Filter elections">
            {FILTERS.map((f) => {
              const n = f === 'All' ? all.length : counts[f];
              const dot = f === 'Ongoing' ? 'ongoing' : f === 'Upcoming' ? 'upcoming' : f === 'Completed' ? 'completed' : '';
              return (
                <button key={f} type="button" role="tab" aria-selected={filter === f} className={filter === f ? 'el-pill active' : 'el-pill'} onClick={() => setFilter(f)}>
                  {dot && <i className={`el-dot ${dot}`} aria-hidden="true" />}
                  {f === 'All' ? 'All Elections' : `${f} (${n})`}
                </button>
              );
            })}
          </div>
          <input className="el-search" type="search" aria-label="Search elections" placeholder="Search elections…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>

        {/* Election cards */}
        <div className="el-list">
          {data === null && !error && <Loader label="Loading elections…" />}
          {data !== null && all.length === 0 && <p className="el-state">No elections have been published yet.</p>}
          {data !== null && all.length > 0 && visible.length === 0 && <p className="el-state">No elections match your filters.</p>}
          {visible.map((e) => {
            const st = STATUS[e.status] ?? {label: e.status, cls: 'paused', filter: e.status};
            const isOngoing = e.status === 'ongoing';
            const isUpcoming = e.status === 'scheduled';
            const isDone = e.status === 'completed';
            const timer = isOngoing ? countdown(e.endsAt, now) : isUpcoming ? countdown(e.startsAt, now) : null;
            return (
              <article className="el-card" key={e.id}>
                <div className="el-banner">
                  {e.banner ? <Image src={e.banner} alt="" fill sizes="289px" unoptimized className="el-banner-img" /> : <span className="el-banner-fallback">{e.title}</span>}
                  <span className={`el-status ${st.cls}`}>{st.label}</span>
                </div>
                <div className="el-info">
                  <h2>{e.title}</h2>
                  {e.description && <p className="el-desc">{e.description}</p>}
                  <ul className="el-meta">
                    <li><CalendarDays size={16} /> {range(e.startsAt, e.endsAt)}</li>
                    {e.eligibleCount != null && <li className="el-desk"><Users size={16} /> {e.eligibleCount.toLocaleString()} eligible students</li>}
                    {e.positions.length > 0 && <li><Tag size={16} /> {e.positions.join(', ')}</li>}
                    {e.category && e.category !== 'custom' && <li><BookOpen size={16} /> {e.category}</li>}
                  </ul>
                </div>
                <div className={`el-timer ${st.cls}`}>
                  {isOngoing && (
                    <>
                      <span className="el-timer-title">Voting Ends In</span>
                      <Boxes t={timer} />
                      <div className="el-turnout"><span>Voter Turnout</span><b>{pubs[e.id] ? `${pubs[e.id].percent}%` : NOT_PUBLISHED}</b></div>
                      <i className="el-desk el-bar" aria-hidden="true" />
                    </>
                  )}
                  {isUpcoming && (
                    <>
                      <span className="el-timer-title">Starts In</span>
                      <Boxes t={timer} />
                    </>
                  )}
                  {isDone && (
                    <div className="el-final">
                      <span className="el-timer-title">Final Turnout</span>
                      <b>{pubs[e.id] ? `${pubs[e.id].percent}%` : NOT_PUBLISHED}</b>
                      <i className="el-desk el-bar" aria-hidden="true">
                        {pubs[e.id] && <span style={{display: 'block', height: '100%', width: `${pubs[e.id].percent}%`, borderRadius: 'inherit', background: '#16a34a'}} />}
                      </i>
                      <small>{pubs[e.id] ? `${pubs[e.id].ballots.toLocaleString()} of ${pubs[e.id].eligible.toLocaleString()} voted${pubs[e.id].isFinal ? '' : ' (partial count)'}` : 'Results have not been published yet.'}</small>
                    </div>
                  )}
                  {!isOngoing && !isUpcoming && !isDone && <p className="el-muted">Status: {st.label}</p>}
                </div>
                <div className="el-actions">
                  {isOngoing && <Link href="/vote-now" className="el-btn primary"><Vote size={18} /> Vote Now →</Link>}
                  {isUpcoming && <span className="el-btn disabled" aria-disabled="true"><Bell size={18} /> Notify Me<small className="el-desk">Notifications are not available yet.</small></span>}
                  <Link href={`/candidates?election=${e.id}`} className="el-btn outline"><Users size={18} /> View Candidates</Link>
                  {isOngoing && <Link href={`/live-results?election=${e.id}`} className="el-btn outline"><BarChart3 size={18} /> Live Results</Link>}
                  {isDone && <Link href={`/live-results?election=${e.id}`} className="el-btn outline"><BarChart3 size={18} /> View Final Results</Link>}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Stat({icon: I, label, value, note, muted, tone}: {icon: Icon; label: string; value: string; note: string; muted?: boolean; tone?: 'ok'}) {
  return (
    <div className="el-stat">
      <span className={tone === 'ok' ? 'el-stat-icon ok' : 'el-stat-icon'}><I size={26} /></span>
      <div>
        <span className="el-stat-label">{label}</span>
        <strong className={muted ? 'el-stat-value muted' : 'el-stat-value'}>{value}</strong>
        <small>{note}</small>
        {tone === 'ok' && <i className="el-desk el-bar" aria-hidden="true" />}
      </div>
    </div>
  );
}

function Boxes({t}: {t: {days: number; hours: number; minutes: number; seconds: number} | null}) {
  const items: [string, string][] = t
    ? [['Days', pad(t.days)], ['Hours', pad(t.hours)], ['Minutes', pad(t.minutes)], ['Seconds', pad(t.seconds)]]
    : [['Days', '--'], ['Hours', '--'], ['Minutes', '--'], ['Seconds', '--']];
  return (
    <div className="el-boxes">
      {items.map(([l, v]) => (
        <div className="el-box" key={l}><strong>{v}</strong><span>{l}</span></div>
      ))}
    </div>
  );
}
