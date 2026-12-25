'use client';
import {useSiteContent} from '@/lib/use-site-content';
import {useOrganizer} from '@/lib/use-organizer';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import QrScanButton from '../voting/qr-scanner';
import {useEffect, useMemo, useState, type ComponentType, type FormEvent} from 'react';
import {
  ArrowRight, CalendarDays, CirclePlay, Clock, Eye, EyeOff, Headset, Lock, Mail, MapPin, Megaphone, Phone,
  ShieldCheck, Star, UserRound, Users, BarChart3, RefreshCw,
} from 'lucide-react';
import './home-page.css';
import HeroImage from './hero-image';
import {rank, type Publication} from '@/lib/results/results-math';

type Icon = ComponentType<{size?: number}>;
type Candidate = {id: string; number: number; name: string; slogan: string; party: string; photo: string | null};
type Position = {id: string; title: string; candidates: Candidate[]};
type Directory = {election: {title: string; status: string; startsAt: string | null; endsAt: string | null} | null; schoolName: string | null; positions: Position[]};
type Stats = {election: {id: string; status: string; startsAt: string | null; endsAt: string | null; schoolYear: string | null} | null; eligible?: number; voted?: number};
type Announcement = {id: string; title: string; body: string; published_at: string};

const dateLabel = (iso: string | null | undefined) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
};
const pad = (n: number) => String(n).padStart(2, '0');
function countdown(target: string | null, now: number) {
  if (!target) return null;
  const t = new Date(target).getTime();
  if (Number.isNaN(t)) return null;
  const s = Math.max(0, Math.floor((t - now) / 1000));
  return {days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60};
}
const TINTS = ['#8cc4f7', '#f7a1b4', '#7fd1a4', '#fcd34d'];

export default function HomePage() {
  const hero = useSiteContent('hero');
  const org = useOrganizer();
  const [orgOpen, setOrgOpen] = useState(false);
  const [dir, setDir] = useState<Directory | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [results, setResults] = useState<Publication | null>(null);
  const [updated, setUpdated] = useState('');
  const [reload, setReload] = useState(0);
  const [announcements, setAnnouncements] = useState<Announcement[] | null>(null);
  const [selectedPos, setSelectedPos] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const get = async (url: string) => {
      const r = await fetch(url, {cache: 'no-store'});
      if (!r.ok) throw new Error(url);
      return r.json();
    };
    // Each section loads on its own, so one failure does not blank the others.
    const load = async () => {
      const [c, a, t] = await Promise.allSettled([get('/api/candidates'), get('/api/announcements'), get('/api/home-stats')]);
      if (!live) return;
      if (c.status === 'fulfilled') setDir(c.value as Directory);
      if (a.status === 'fulfilled') setAnnouncements((a.value.items ?? []) as Announcement[]);
      if (t.status === 'fulfilled') {
        const next = t.value as Stats;
        setStats(next);
        const res = next.election ? await get(`/api/results?election=${next.election.id}`).catch(() => null) : null;
        if (!live) return;
        if (res) setResults(res.results ?? null);
        setUpdated(new Date().toLocaleTimeString('en-US'));
      }
      setError([c, a, t].some((x) => x.status === 'rejected') ? 'Some information could not be loaded right now.' : null);
    };
    load();
    const poll = setInterval(load, 20000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      live = false;
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [reload]);

  const current = stats?.election ?? null;
  const eligible = stats?.eligible;
  const voted = stats?.voted;
  const share = (n?: number) => (eligible && n != null ? Math.round((n / eligible) * 1000) / 10 : 0);
  const positions = useMemo(() => dir?.positions ?? [], [dir]);
  const featured = useMemo(() => {
    const seen = new Set<string>();
    const out: Candidate[] = [];
    for (const p of positions) for (const c of p.candidates) if (!seen.has(c.id) && out.length < 4) { seen.add(c.id); out.push(c); }
    return out;
  }, [positions]);
  const selected = positions[selectedPos] ?? null;
  const published = results?.positions.find((p) => p.id === selected?.id);
  const rows = published
    ? rank(published).map((r) => ({id: r.id, name: r.name, votes: r.votes as number | null, percent: r.percent, photo: selected?.candidates.find((c) => c.id === r.id)?.photo ?? null}))
    : (selected?.candidates ?? []).map((c) => ({id: c.id, name: c.name, votes: null, percent: 0, photo: c.photo}));
  const cd = countdown(current?.endsAt ?? null, now);
  const isLive = current?.status === 'ongoing';
  const endLabel = dateLabel(current?.endsAt);
  const startLabel = dateLabel(current?.startsAt);

  return (
    <div className="hp">
      {/* Hero */}
      <section className="hp-hero">
        <HeroImage slot="home" src={hero.image} />
        <div className="hp-wrap hp-hero-inner">
          <div className="hp-hero-copy">
            <p className="hp-kicker">{hero.kicker || (dir?.election?.title ?? 'School Elections')}</p>
            <h1><span className="hp-h1-navy">{hero.line1 || 'Your Vote.'}</span><span className="hp-h1-blue">{hero.line2 || 'Your School.'}</span><span className="hp-h1-blue">{hero.line3 || 'Our Future.'}</span></h1>
            <p className="hp-lead">{hero.lead || 'A secure, transparent, and modern voting platform that empowers every student to make a difference.'}</p>
            <ul className="hp-features">
              <li><span className="hp-feat-icon"><ShieldCheck size={20} /></span><div><b>Secure &amp; Fair</b><small>One student,<br />one vote</small></div></li>
              <li><span className="hp-feat-icon"><BarChart3 size={20} /></span><div><b>Transparent</b><small>Live and real-time<br />results</small></div></li>
              <li><span className="hp-feat-icon"><Lock size={20} /></span><div><b>Anonymous</b><small>Your identity and vote,<br />always protected</small></div></li>
            </ul>
            <div className="hp-cta">
              <Link href={hero.primaryLink || '/elections'} className="hp-btn primary">{hero.primaryLabel || 'View Elections'} <ArrowRight size={19} /></Link>
              <Link href={hero.secondaryLink || '/how-to-vote'} className="hp-btn ghost"><CirclePlay size={22} /> {hero.secondaryLabel || 'Learn How to Vote'}</Link>
            </div>
          </div>
          <VerifyCard />
        </div>
      </section>

      <div className="hp-wrap hp-body">
        {error && <p className="hp-error" role="alert">{error}</p>}

        {/* Summary band */}
        <section className="hp-summary">
          <div className="hp-panel hp-figures">
            <Figure icon={Users} label="Total Eligible Students" value={eligible?.toLocaleString() ?? '—'} note={current?.schoolYear ? `For SY ${current.schoolYear}` : 'Current election'} />
            <Figure icon={ShieldCheck} tone="ok" label="Students Who Voted" value={voted?.toLocaleString() ?? '—'} note={`${share(voted)}% turnout`} bar={share(voted)} />
            <Figure icon={UserRound} label="Students Not Yet Voted" value={eligible != null && voted != null ? (eligible - voted).toLocaleString() : '—'} note={`${share(eligible != null && voted != null ? eligible - voted : 0)}% remaining`} bar={share(eligible != null && voted != null ? eligible - voted : 0)} />
          </div>
          <div className="hp-panel hp-ends">
            <div className="hp-ends-head"><Clock size={26} /><strong>{current?.status === 'scheduled' ? 'Voting Starts In' : 'Voting Ends In'}</strong></div>
            <div className="hp-boxes">
              {(() => {
                const t = current?.status === 'scheduled' ? countdown(current.startsAt, now) : cd;
                const items: [string, string][] = t
                  ? [['Days', pad(t.days)], ['Hours', pad(t.hours)], ['Minutes', pad(t.minutes)], ['Seconds', pad(t.seconds)]]
                  : [['Days', '--'], ['Hours', '--'], ['Minutes', '--'], ['Seconds', '--']];
                return items.map(([l, v]) => <div className="hp-box" key={l}><strong>{v}</strong><span>{l}</span></div>);
              })()}
            </div>
          </div>
        </section>

        {/* Featured candidates + live results */}
        <section className="hp-middle">
          <div className="hp-panel hp-featured">
            <header className="hp-section-head">
              <Star size={24} className="hp-star" />
              <div><h2>Featured Candidates</h2><p>Meet the candidates and learn about their platforms.</p></div>
              <Link href="/candidates" className="hp-small-btn">View All Candidates <ArrowRight size={16} /></Link>
            </header>
            {dir === null && !error && <p className="hp-state">Loading candidates…</p>}
            {dir !== null && featured.length === 0 && <p className="hp-state">No approved candidates have been published yet.</p>}
            <div className="hp-cands">
              {featured.map((c, i) => {
                const pos = positions.find((p) => p.candidates.some((x) => x.id === c.id))?.title ?? '';
                return (
                  <article className="hp-cand" key={c.id}>
                    <div className="hp-cand-photo" style={{background: TINTS[i % TINTS.length]}}>
                      {c.photo ? <Image src={c.photo} alt={c.name} fill sizes="200px" unoptimized className="hp-img" /> : <span>{c.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>}
                      <span className="hp-rank">#{c.number}</span>
                    </div>
                    <div className="hp-cand-body">
                      <h3>{c.name}</h3>
                      <p className="hp-cand-pos">{pos}</p>
                      {c.slogan && <p className="hp-cand-slogan">“{c.slogan}”</p>}
                      <Link href="/candidates" className="hp-view">View Profile <ArrowRight size={13} /></Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="hp-panel hp-results">
            <header className="hp-results-head">
              <BarChart3 size={24} />
              <h2>Live Election Results</h2>
              {isLive && <span className="hp-live"><i /> LIVE</span>}
              <span className="hp-updated">{updated ? `Last updated: ${updated}` : 'Loading…'}</span>
              <button type="button" className="hp-refresh-btn" aria-label="Refresh results" onClick={() => setReload((n) => n + 1)}><RefreshCw size={18} className="hp-refresh-icon" aria-hidden="true" /></button>
            </header>
            <div className="hp-tabs" role="tablist">
              {positions.map((p, i) => (
                <button key={p.id} type="button" role="tab" aria-selected={i === selectedPos} className={i === selectedPos ? 'hp-tab active' : 'hp-tab'} onClick={() => setSelectedPos(i)}>{p.title}</button>
              ))}
              {positions.length === 0 && <span className="hp-muted">No positions published yet.</span>}
            </div>
            <ul className="hp-rows">
              {rows.map((c, i) => (
                <li key={c.id}>
                  <span className={`hp-pos-badge b${i + 1}`}>{i + 1}</span>
                  {c.photo ? <Image src={c.photo} alt="" width={40} height={44} unoptimized className="hp-row-photo" /> : <span className="hp-row-photo blank"><Users size={16} /></span>}
                  <div className="hp-row-name"><strong>{c.name}</strong><span>{c.votes == null ? 'Votes not released yet' : `${c.votes.toLocaleString()} votes`}</span></div>
                  <div className="hp-bar"><span style={{width: `${c.percent}%`, background: ['#0b63f6', '#e8324f', '#16a34a'][i % 3]}} /></div>
                  <b className="hp-pct">{c.votes == null ? '—' : `${c.percent}%`}</b>
                </li>
              ))}
            </ul>
            <Link href="/live-results" className="hp-detail-link"><BarChart3 size={18} /> View Detailed Results <ArrowRight size={16} /></Link>
          </div>
        </section>

        {/* Bottom row */}
        <section className="hp-bottom">
          <div className="hp-panel">
            <header className="hp-card-head"><Megaphone size={22} /><h2>Latest Announcements</h2><Link href="/announcements" className="hp-more">View All <ArrowRight size={14} /></Link></header>
            {announcements === null && <p className="hp-muted">Loading…</p>}
            {announcements !== null && announcements.length === 0 && <p className="hp-muted">No announcements have been published yet.</p>}
            <ul className="hp-ann">
              {(announcements ?? []).slice(0, 3).map((a) => (
                <li key={a.id}><span className="hp-date">{dateLabel(a.published_at)}</span><strong>{a.title}</strong><span className="hp-ann-body">{a.body.length > 80 ? `${a.body.slice(0, 80).trimEnd()}…` : a.body}</span></li>
              ))}
            </ul>
          </div>

          <div className="hp-panel">
            <header className="hp-card-head"><CalendarDays size={22} /><h2>Important Dates</h2><Link href="/elections" className="hp-more">View Full Schedule <ArrowRight size={14} /></Link></header>
            {startLabel || endLabel ? (
              <ul className="hp-dates">
                {startLabel && <li><i className="blue" /><span>{startLabel}</span><b>Start of Voting</b><em>{current?.status === 'scheduled' ? 'Upcoming' : 'Started'}</em></li>}
                {endLabel && <li><i className="red" /><span>{endLabel}</span><b>End of Voting</b><em>{current?.status === 'completed' ? 'Completed' : current?.status === 'ongoing' ? 'Ongoing' : current?.status === 'paused' ? 'Paused' : 'Upcoming'}</em></li>}
              </ul>
            ) : <p className="hp-muted">Election dates have not been set yet.</p>}
          </div>

          <div className={orgOpen ? "hp-panel hp-organizer open" : "hp-panel hp-organizer"}>
            <header className="hp-card-head"><Headset size={24} /><div><h2>School Election Organizer</h2><button type="button" className="hp-org-toggle" style={{transform: 'none'}} aria-expanded={orgOpen} aria-label={orgOpen ? 'Hide organizer contact' : 'Show organizer contact'} onClick={() => setOrgOpen(!orgOpen)}>{orgOpen ? <EyeOff size={22} aria-hidden="true" /> : <Eye size={22} aria-hidden="true" />}</button><p>Need assistance? Contact the School Election Organizer.</p></div></header>
            <div className="hp-org">
              <div className="hp-org-person">
                <Image src={org('orgPhoto') || '/organizer-placeholder.svg'} unoptimized alt={org('orgName')} width={70} height={70} className="hp-org-photo" />
                <div><strong>{org('orgName')}</strong><span>{org('orgPosition')}</span><span>{org('orgOffice')}</span></div>
              </div>
              <ul className="hp-org-contact">
                <li><Phone size={15} /><a href={`tel:${org('orgPhone').replace(/\D/g, '')}`}>{org('orgPhone')}</a></li>
                <li><Mail size={15} /><a href={`mailto:${org('orgEmail')}`}>{org('orgEmail')}</a></li>
                <li><MapPin size={15} /><span>{org('orgOffice')}</span></li>
                <li><Clock size={15} /><span>{org('orgHours')}</span></li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function VerifyCard() {
  const router = useRouter();
  const [studentId, setStudentId] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const value = studentId.trim();
    // Hand the ID to the verification page through sessionStorage, never the URL.
    try { if (value) sessionStorage.setItem('sv_prefill_student_id', value); } catch { /* storage unavailable */ }
    router.push('/student/verify');
  }
  return (
    <aside className="hp-vote-card" aria-labelledby="hp-vote-title">
      <h2 id="hp-vote-title">Cast Your Vote</h2>
      <p>No account needed. Verify your Student ID to get started.</p>
      <form onSubmit={submit}>
        <label className="hp-input">
          <UserRound size={20} />
          <input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter your Student ID" autoComplete="off" aria-label="Student ID" maxLength={60} />
        </label>
        <button type="submit" className="hp-verify-btn">Verify Student ID <ArrowRight size={18} /></button>
      </form>
      <div className="hp-or"><span>or</span></div>
      <QrScanButton className="hp-qr-btn" iconSize={20} onScan={(id) => {
        try { sessionStorage.setItem('sv_prefill_student_id', id); } catch { /* the verify page asks again */ }
        router.push('/student/verify');
      }} />
      <p className="hp-fine">Only registered and eligible students can vote.</p>
      <p className="hp-fine">If your Student ID is not recognized, please contact the School Election Organizer.</p>
    </aside>
  );
}

function Figure({icon: I, label, value, note, tone, bar}: {icon: Icon; label: string; value: string; note: string; tone?: 'ok'; bar?: number}) {
  return (
    <div className="hp-figure">
      <span className={tone === 'ok' ? 'hp-fig-icon ok' : 'hp-fig-icon'}><I size={26} /></span>
      <div className="hp-fig-text">
        <span className="hp-fig-label">{label}</span>
        <strong className="hp-fig-value">{value}</strong>
        <small>{note}</small>
        {bar != null && <span className="hp-fig-bar" aria-hidden="true"><i style={{width: `${bar}%`, background: tone === 'ok' ? '#16a34a' : '#0b63f6'}} /></span>}
      </div>
    </div>
  );
}