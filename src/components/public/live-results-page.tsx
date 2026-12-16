'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useEffect, useState, type ComponentType} from 'react';
import {
  BarChart3, ChevronRight, Clock, Download, Headset, LockKeyhole, RefreshCw, Users, Vote, ListChecks, CircleCheck, Crown,
} from 'lucide-react';
import './live-results-page.css';

type Candidate = {name: string; party: string; photo: string | null};
type Position = {title: string; candidates: Candidate[]};
type Snapshot = {
  updatedAt: string;
  election: {title: string; status: string; startsAt: string; endsAt: string} | null;
  eligibleCount: number | null;
  positions: Position[];
};
type Icon = ComponentType<{size?: number}>;

const NOT_PUBLISHED = 'Not published';
const DAY_TIME = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit'});

function countdown(endsAt: string | null, now: number) {
  if (!endsAt) return null;
  const ms = Math.max(0, new Date(endsAt).getTime() - now);
  const s = Math.floor(ms / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}
const pad = (n: number) => String(n).padStart(2, '0');

export default function LiveResultsPage() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let live = true;
    const run = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/live-results', {cache: 'no-store'});
        const body = await res.json().catch(() => ({}));
        if (!live) return;
        if (!res.ok) {
          setError(body.error || 'Live results could not be loaded.');
        } else {
          setData(body as Snapshot);
          setError(null);
        }
      } catch {
        if (live) setError('Live results could not be loaded.');
      } finally {
        if (live) setLoading(false);
      }
    };
    run();
    const refresh = setInterval(run, 30000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      live = false;
      clearInterval(refresh);
      clearInterval(tick);
    };
  }, [refreshKey]);

  const positions = data?.positions ?? [];
  const current = positions[selected] ?? null;
  const cd = countdown(data?.election?.endsAt ?? null, now);
  const isLive = data?.election?.status === 'ongoing';

  return (
    <div className="lr">
      {/* Hero */}
      <section className="lr-hero">
        <div className="lr-hero-art" aria-hidden="true">
          <Image src="/live-results/hero-campus.jpg" alt="" fill sizes="(max-width:980px) 100vw, 936px" priority className="lr-hero-photo" />
          <p className="lr-script">Students Today<br />Leaders Tomorrow</p>
        </div>
        <div className="lr-wrap lr-hero-inner">
          <p className="lr-kicker">Live Report</p>
          <h1>Live Election <span>Report</span></h1>
          <p className="lr-sub">Real-time election data, turnout statistics, and position results.</p>
          <p className="lr-sub">Transparent results for a stronger, brighter tomorrow.</p>
          <div className="lr-status">
            <div className="lr-status-item">
              <span className={isLive ? 'lr-dot live' : 'lr-dot'} aria-hidden="true" />
              <div>
                <strong>Live Updates</strong>
                <span>Refreshes every 30 seconds while this page is open.</span>
              </div>
            </div>
            <div className="lr-status-item">
              <Clock size={24} />
              <div>
                <span>Last updated:</span>
                <strong>{data ? DAY_TIME(data.updatedAt) : loading ? 'Loading…' : '—'}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && <p className="lr-error" role="alert">{error}</p>}

      <div className="lr-wrap lr-body">
        {/* Summary row */}
        <section className="lr-summary">
          <div className="lr-panel lr-figures">
            <Figure icon={Users} label="Total Eligible Students" value={data?.eligibleCount != null ? data.eligibleCount.toLocaleString() : '—'} note={data?.election ? data.election.title : 'No published election yet'} />
            <Figure icon={CircleCheck} label="Total Votes Cast" value={NOT_PUBLISHED} note="Shown after results are published" tone="ok" />
            <Figure icon={Vote} label="Remaining Votes" value={NOT_PUBLISHED} note="Shown after results are published" />
          </div>
          <div className="lr-panel lr-ends">
            <div className="lr-ends-head">
              <Clock size={26} />
              <strong>Voting Ends In</strong>
            </div>
            <div className="lr-boxes">
              <CountBox label="Days" value={cd ? pad(cd.days) : '--'} />
              <CountBox label="Hours" value={cd ? pad(cd.hours) : '--'} />
              <CountBox label="Minutes" value={cd ? pad(cd.minutes) : '--'} />
              <CountBox label="Seconds" value={cd ? pad(cd.seconds) : '--'} />
            </div>
          </div>
        </section>

        {/* Positions, results, distribution */}
        <section className="lr-main">
          <aside className="lr-panel lr-positions">
            <h2>Positions</h2>
            {positions.length === 0 && <p className="lr-muted">No positions have been published yet.</p>}
            <ul>
              {positions.map((p, i) => (
                <li key={p.title}>
                  <button
                    type="button"
                    className={i === selected ? 'lr-pos active' : 'lr-pos'}
                    aria-pressed={i === selected}
                    onClick={() => setSelected(i)}
                  >
                    <Crown size={18} />
                    <span>{p.title}</span>
                    <ChevronRight size={18} />
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section className="lr-panel lr-results">
            <header className="lr-results-head">
              <Users size={28} />
              <div>
                <h2>{current ? `${current.title} – Live Results` : 'Live Results'}</h2>
                <p>{current ? 'Real-time vote count for this position.' : 'Select a position to see its candidates.'}</p>
              </div>
              {isLive && <span className="lr-live-pill"><i aria-hidden="true" /> Live</span>}
            </header>
            {!current && <p className="lr-muted">No position selected.</p>}
            {current && current.candidates.length === 0 && <p className="lr-muted">No approved candidates for this position yet.</p>}
            {current && current.candidates.map((c) => (
              <div className="lr-cand" key={`${current.title}-${c.name}`}>
                {c.photo ? (
                  <Image src={c.photo} alt={c.name} width={56} height={64} className="lr-cand-photo" unoptimized />
                ) : (
                  <span className="lr-cand-photo lr-cand-blank" aria-hidden="true"><Users size={22} /></span>
                )}
                <div className="lr-cand-name">
                  <strong>{c.name}</strong>
                  <span>{c.party || 'Independent'}</span>
                </div>
                <div className="lr-bar" aria-hidden="true"><span style={{width: '0%'}} /></div>
                <span className="lr-cand-pct">{NOT_PUBLISHED}</span>
              </div>
            ))}
            <div className="lr-detail-btn" aria-disabled="true">
              <BarChart3 size={18} /> Detailed results are not published yet
            </div>
          </section>

          <section className="lr-panel lr-distribution">
            <header className="lr-dist-head">
              <BarChart3 size={26} />
              <div>
                <h2>Overall Vote Distribution</h2>
                <p>Total votes across all positions.</p>
              </div>
            </header>
            <div className="lr-dist-body">
              <div className="lr-donut" aria-label="Vote distribution not published">
                <span>—</span>
                <small>Total Votes</small>
              </div>
              <ul className="lr-legend">
                {positions.map((p) => (
                  <li key={p.title}><i /> <span>{p.title}</span><b>—</b></li>
                ))}
              </ul>
            </div>
            <p className="lr-note">Note: Vote totals and percentages are shown only after results are published, to protect voter privacy.</p>
          </section>
        </section>

        {/* Bottom row */}
        <section className="lr-bottom">
          <section className="lr-panel">
            <header className="lr-card-head">
              <LockKeyhole size={24} />
              <div>
                <h2>Recent Votes</h2>
                <p>Voting activity is not shown.</p>
              </div>
            </header>
            <p className="lr-muted">Individual voting times and selections are never displayed. Activity summaries will appear here only when approved.</p>
          </section>

          <section className="lr-panel">
            <header className="lr-card-head">
              <BarChart3 size={24} />
              <div>
                <h2>Turnout Trend</h2>
                <p>Live voting turnout throughout the day.</p>
              </div>
            </header>
            <div className="lr-trend-empty">Turnout trend will appear here when results are published.</div>
          </section>

          <section className="lr-panel">
            <header className="lr-card-head">
              <ListChecks size={24} />
              <div>
                <h2>Quick Actions</h2>
                <p>Useful links during the election period.</p>
              </div>
            </header>
            <div className="lr-actions">
              <button type="button" className="lr-action" disabled>
                <Download size={22} />
                <span><b>Download Live Report</b><small>Not available yet</small></span>
                <ChevronRight size={18} />
              </button>
              <Link href="/candidates" className="lr-action">
                <BarChart3 size={22} />
                <span><b>View All Positions</b><small>See the candidates for each position</small></span>
                <ChevronRight size={18} />
              </Link>
              <button type="button" className="lr-action" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
                <RefreshCw size={22} />
                <span><b>Refresh Data</b><small>{loading ? 'Updating…' : 'Get the latest results'}</small></span>
                <ChevronRight size={18} />
              </button>
            </div>
          </section>
        </section>

        <section className="lr-help">
          <Headset size={28} />
          <p>Questions about the results? Contact the <Link href="/contact-us">School Election Organizer</Link>.</p>
        </section>
      </div>
    </div>
  );
}

function Figure({icon: I, label, value, note, tone}: {icon: Icon; label: string; value: string; note: string; tone?: 'ok'}) {
  return (
    <div className="lr-figure">
      <span className={tone === 'ok' ? 'lr-fig-icon ok' : 'lr-fig-icon'}><I size={26} /></span>
      <div>
        <span className="lr-fig-label">{label}</span>
        <strong className={value === NOT_PUBLISHED ? 'lr-fig-value muted' : 'lr-fig-value'}>{value}</strong>
        <small>{note}</small>
      </div>
    </div>
  );
}

function CountBox({label, value}: {label: string; value: string}) {
  return (
    <div className="lr-box">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}
