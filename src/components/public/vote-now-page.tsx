'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState, type ComponentType, type FormEvent} from 'react';
import {
  ArrowRight, CalendarDays, Check, ChevronRight, CircleCheck, FileText, Info, Lightbulb, Lock, QrCode,
  ShieldCheck, Users, UserRound, Vote, BarChart3,
} from 'lucide-react';
import './vote-now-page.css';

type Icon = ComponentType<{size?: number}>;
type Candidate = {id: string; number: number; name: string; party: string; slogan: string; photo: string | null};
type Position = {id: string; title: string; minSelections: number; maxSelections: number; candidates: Candidate[]};
type Directory = {election: {title: string; status: string; startsAt: string | null; endsAt: string | null} | null; schoolName: string | null; positions: Position[]};

const STEPS = ['Verify Identity', 'Select Candidates', 'Review Ballot', 'Submit Vote', 'Confirmation'];
const TINTS = ['#8cc4f7', '#f7a1b4', '#7fd1a4', '#c4b5fd', '#fcd34d'];
const dateLabel = (iso: string | null) => {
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
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export default function VoteNowPage() {
  const router = useRouter();
  const [dir, setDir] = useState<Directory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [studentId, setStudentId] = useState('');
  const [active, setActive] = useState(0);
  // Local draft only. Nothing here is submitted: ballot submission is not built yet.
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [profileId, setProfileId] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch('/api/candidates', {cache: 'no-store'})
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!live) return;
        if (!r.ok) setError(body.error || 'Ballot information could not be loaded.');
        else setDir(body as Directory);
      })
      .catch(() => live && setError('Ballot information could not be loaded.'));
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      live = false;
      clearInterval(tick);
    };
  }, []);

  const positions = useMemo(() => dir?.positions ?? [], [dir]);
  const pos = positions[active] ?? null;
  const picked = (id: string) => draft[id] ?? [];
  const chosenCount = positions.filter((p) => picked(p.id).length > 0).length;
  const election = dir?.election ?? null;
  const isOngoing = election?.status === 'ongoing';
  const timer = countdown(election?.endsAt ?? null, now);
  const startLabel = dateLabel(election?.startsAt ?? null);
  const endLabel = dateLabel(election?.endsAt ?? null);
  const profile = pos?.candidates.find((c) => c.id === profileId) ?? null;

  function toggle(p: Position, c: Candidate) {
    setDraft((d) => {
      const cur = d[p.id] ?? [];
      if (cur.includes(c.id)) return {...d, [p.id]: cur.filter((x) => x !== c.id)};
      if (p.maxSelections <= 1) return {...d, [p.id]: [c.id]};
      if (cur.length >= p.maxSelections) return d;
      return {...d, [p.id]: [...cur, c.id]};
    });
  }

  function verify(e: FormEvent) {
    e.preventDefault();
    const value = studentId.trim();
    // Same handoff as the homepage: the ID goes through sessionStorage, never the URL.
    try { if (value) sessionStorage.setItem('sv_prefill_student_id', value); } catch { /* storage unavailable */ }
    router.push('/student/verify');
  }

  return (
    <div className="vn">
      {/* Hero */}
      <section className="vn-hero">
        <div className="vn-hero-art" aria-hidden="true">
          <Image src="/vote-now/hero-campus.jpg" alt="" fill sizes="1156px" priority className="vn-hero-photo" />
          <p className="vn-script">Your Vote Builds<br />a Better<br />Tomorrow</p>
        </div>
        <div className="vn-wrap vn-hero-inner">
          <p className="vn-kicker">{election?.title ?? 'School Election'}</p>
          <h1>Vote <span>Now</span></h1>
          <p className="vn-tagline">Choose today. A brighter tomorrow.</p>
          <p className="vn-lead">Select your student leaders and help shape a stronger, more united school community.</p>
        </div>
      </section>

      {/* Steps */}
      <div className="vn-wrap">
        <ol className="vn-steps" aria-label="Voting steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i === 0 ? 'current' : ''} aria-current={i === 0 ? 'step' : undefined}>
              <span className="vn-step-num">{i + 1}</span>
              <span className="vn-step-label">{s}</span>
            </li>
          ))}
        </ol>
      </div>

      {error && <div className="vn-wrap"><p className="vn-error" role="alert">{error}</p></div>}

      <div className="vn-wrap vn-body">
        {/* Left: verification */}
        <aside className="vn-panel vn-verify">
          <header className="vn-head">
            <span className="vn-icon"><UserRound size={24} /></span>
            <div><h2>Student Verification</h2><p>Enter your Student ID to start voting.</p></div>
          </header>
          <form onSubmit={verify}>
            <label className="vn-label" htmlFor="vn-sid">Student ID</label>
            <div className="vn-input">
              <UserRound size={18} />
              <input id="vn-sid" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="e.g. 2026-00125" autoComplete="off" maxLength={60} />
            </div>
            <button type="submit" className="vn-primary-btn">Verify Student ID</button>
          </form>
          <div className="vn-or"><span>or</span></div>
          <Link href="/student/verify" className="vn-outline-btn"><QrCode size={18} /> Scan Student ID (QR Code)</Link>
          <div className="vn-status">
            <Info size={20} />
            <div>
              <strong>Not verified yet</strong>
              <span>You will be asked to confirm your identity with a one-time code sent to your school email.</span>
            </div>
          </div>
        </aside>

        {/* Middle */}
        <section className="vn-middle">
          <div className="vn-panel vn-election">
            <div className="vn-election-main">
              <span className="vn-icon lg"><Users size={28} /></span>
              <div>
                <div className="vn-election-title">
                  <h2>{election?.title ?? 'School Election'}</h2>
                  {election && <span className={`vn-status-pill ${election.status}`}>{isOngoing ? 'Ongoing' : election.status === 'scheduled' ? 'Upcoming' : election.status === 'completed' ? 'Completed' : election.status}</span>}
                </div>
                <ul className="vn-meta">
                  <li><CalendarDays size={16} /> {startLabel && endLabel ? `${startLabel} - ${endLabel}` : 'Dates not set yet'}</li>
                  <li><Vote size={16} /> {positions.reduce((n, p) => n + p.candidates.length, 0)} approved candidates</li>
                </ul>
              </div>
            </div>
            <div className="vn-timer">
              <span>Voting Ends In</span>
              <div className="vn-boxes">
                {(() => {
                  const items: [string, string][] = timer
                    ? [['Days', pad(timer.days)], ['Hours', pad(timer.hours)], ['Minutes', pad(timer.minutes)], ['Seconds', pad(timer.seconds)]]
                    : [['Days', '--'], ['Hours', '--'], ['Minutes', '--'], ['Seconds', '--']];
                  return items.map(([l, v]) => <div className="vn-box" key={l}><strong>{v}</strong><small>{l}</small></div>);
                })()}
              </div>
            </div>
          </div>

          <div className="vn-panel vn-select">
            <header className="vn-head">
              <span className="vn-icon"><Users size={24} /></span>
              <div><h2>Select a Position</h2><p>Choose a position to view the candidates running for it.</p></div>
            </header>
            {positions.length === 0 && <p className="vn-muted">No positions have been published yet.</p>}
            <div className="vn-tabs" role="tablist">
              {positions.map((p, i) => (
                <button key={p.id} type="button" role="tab" aria-selected={i === active} className={i === active ? 'vn-tab active' : 'vn-tab'} onClick={() => { setActive(i); setProfileId(null); }}>
                  {p.title}
                  {picked(p.id).length > 0 && <Check size={14} />}
                </button>
              ))}
            </div>

            {pos && (
              <>
                <div className="vn-cands-head">
                  <h3>Candidates for <span>{pos.title}</span></h3>
                  <small>Select {pos.minSelections === pos.maxSelections ? pos.maxSelections : `${pos.minSelections}–${pos.maxSelections}`} candidate{pos.maxSelections === 1 ? '' : 's'}</small>
                  <span className="vn-required">Required</span>
                </div>
                {pos.candidates.length === 0 && <p className="vn-muted">No approved candidates for this position yet.</p>}
                <div className="vn-cards">
                  {pos.candidates.map((c, i) => {
                    const on = picked(pos.id).includes(c.id);
                    const slogan = c.slogan.length > 40 ? `${c.slogan.slice(0, 40).trimEnd()}…` : c.slogan;
                    return (
                      <article className={on ? 'vn-card on' : 'vn-card'} key={c.id}>
                        <div className="vn-card-photo" style={{background: TINTS[i % TINTS.length]}}>
                          {c.photo ? <Image src={c.photo} alt={c.name} fill sizes="240px" unoptimized className="vn-img" /> : <span>{initials(c.name)}</span>}
                          <span className="vn-rank">#{c.number}</span>
                          {on && <span className="vn-check"><Check size={16} /></span>}
                        </div>
                        <div className="vn-card-body">
                          <h4>{c.name}</h4>
                          {c.party && <p className="vn-party">{c.party}</p>}
                          {slogan && <p className="vn-slogan">“{slogan}”</p>}
                          <button type="button" className="vn-profile-btn" onClick={() => setProfileId(c.id)}>View Profile</button>
                          <button type="button" className={on ? 'vn-select-btn on' : 'vn-select-btn'} aria-pressed={on} onClick={() => toggle(pos, c)}>
                            <span className="vn-radio">{on && <i />}</span>
                            {on ? 'Selected' : 'Select Candidate'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                {profile && (
                  <div className="vn-profile-note" role="status">
                    <strong>{profile.name}</strong>
                    <span>{profile.party || 'Independent'}{profile.slogan ? ` · “${profile.slogan}”` : ''}</span>
                    <button type="button" onClick={() => setProfileId(null)}>Close</button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Right: ballot */}
        <aside className="vn-panel vn-ballot">
          <header className="vn-ballot-head">
            <span className="vn-icon"><FileText size={24} /></span>
            <h2>Your Ballot</h2>
            <span className="vn-count">{chosenCount} of {positions.length} selected</span>
          </header>
          <ul className="vn-ballot-list">
            {positions.map((p, i) => {
              const ids = picked(p.id);
              const chosen = p.candidates.find((c) => c.id === ids[0]);
              return (
                <li key={p.id}>
                  <button type="button" className="vn-ballot-row" onClick={() => { setActive(i); setProfileId(null); }}>
                    <span className={ids.length ? 'vn-ring on' : 'vn-ring'}>{ids.length ? <i /> : null}</span>
                    <span className="vn-ballot-text">
                      <strong>{p.title}</strong>
                      <small className={ids.length ? 'chosen' : ''}>{chosen ? chosen.name : 'Not selected'}</small>
                    </span>
                    <ChevronRight size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="vn-reminder">
            <Lightbulb size={20} />
            <div>
              <strong>Reminder:</strong>
              <ul>
                <li>Select one (1) candidate per position, unless the rules say otherwise.</li>
                <li>You can review your selections before submitting.</li>
                <li>Your vote is anonymous and cannot be changed once submitted.</li>
              </ul>
            </div>
          </div>
          <button type="button" className="vn-review-btn" disabled>
            Review My Ballot <ArrowRight size={18} />
          </button>
          <p className="vn-muted vn-note">Ballot review and submission are not available yet. Your selections are only kept on this page.</p>
        </aside>
      </div>

      {/* Assurances */}
      <div className="vn-wrap">
        <section className="vn-assure">
          <Assure icon={ShieldCheck} title="Secure & Fair" text="One student, one vote" />
          <Assure icon={Lock} title="Anonymous" text="Your identity and vote are private" />
          <Assure icon={BarChart3} title="Real-Time Results" text="See live counts after voting" />
          <Assure icon={CircleCheck} title="Your Voice Matters" text="Help build a better school" />
        </section>
      </div>
    </div>
  );
}

function Assure({icon: I, title, text}: {icon: Icon; title: string; text: string}) {
  return (
    <div className="vn-assure-item">
      <span className="vn-assure-icon"><I size={24} /></span>
      <div><strong>{title}</strong><small>{text}</small></div>
    </div>
  );
}
