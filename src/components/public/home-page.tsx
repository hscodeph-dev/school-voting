'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing, CircleCheck, CirclePlay, Clock, Headset,
  Lock, Mail, MapPin, Megaphone, Phone, RefreshCw, ScanQrCode, ShieldCheck, Star, UserRound, Users,
} from 'lucide-react';
import './home-page.css';

/* ------------------------------------------------------------------ */
/* Demonstration data. Replace with real election data in a later phase. */
/* ------------------------------------------------------------------ */
const TOTAL_ELIGIBLE = 2500;
const TOTAL_VOTED = 1842;
const NOT_VOTED = TOTAL_ELIGIBLE - TOTAL_VOTED;
const TURNOUT = ((TOTAL_VOTED / TOTAL_ELIGIBLE) * 100).toFixed(1);
const REMAINING = (100 - Number(TURNOUT)).toFixed(1);

const featured = [
  { name: 'Juan Dela Cruz', position: 'President', slogan: ['A Stronger', 'Student Community'], img: '/images/home/juan.jpg', tone: 'blue' },
  { name: 'Maria Santos', position: 'Vice President', slogan: ['Progress', 'With You'], img: '/images/home/maria.jpg', tone: 'red' },
  { name: 'Pedro Reyes', position: 'Secretary', slogan: ['Service', 'Beyond Limits'], img: '/images/home/pedro.jpg', tone: 'green' },
  { name: 'Anna Villanueva', position: 'Treasurer', slogan: ['Transparent', 'And Accountable'], img: '/images/home/anna.jpg', tone: 'gold' },
] as const;

const results: Record<string, { name: string; votes: number; pct: number; img: string; tone: string }[]> = {
  President: [
    { name: 'Juan Dela Cruz', votes: 850, pct: 45.9, img: '/images/home/juan.jpg', tone: 'blue' },
    { name: 'Maria Santos', votes: 650, pct: 35.1, img: '/images/home/maria.jpg', tone: 'red' },
    { name: 'Pedro Reyes', votes: 350, pct: 18.9, img: '/images/home/pedro.jpg', tone: 'green' },
  ],
  'Vice President': [
    { name: 'Maria Santos', votes: 790, pct: 42.9, img: '/images/home/maria.jpg', tone: 'red' },
    { name: 'Anna Villanueva', votes: 610, pct: 33.1, img: '/images/home/anna.jpg', tone: 'gold' },
    { name: 'Juan Dela Cruz', votes: 442, pct: 24.0, img: '/images/home/juan.jpg', tone: 'blue' },
  ],
  Secretary: [
    { name: 'Pedro Reyes', votes: 905, pct: 49.1, img: '/images/home/pedro.jpg', tone: 'green' },
    { name: 'Anna Villanueva', votes: 560, pct: 30.4, img: '/images/home/anna.jpg', tone: 'gold' },
    { name: 'Maria Santos', votes: 377, pct: 20.5, img: '/images/home/maria.jpg', tone: 'red' },
  ],
  Treasurer: [
    { name: 'Anna Villanueva', votes: 870, pct: 47.2, img: '/images/home/anna.jpg', tone: 'gold' },
    { name: 'Juan Dela Cruz', votes: 640, pct: 34.7, img: '/images/home/juan.jpg', tone: 'blue' },
    { name: 'Pedro Reyes', votes: 332, pct: 18.0, img: '/images/home/pedro.jpg', tone: 'green' },
  ],
  Auditor: [
    { name: 'Pedro Reyes', votes: 820, pct: 44.5, img: '/images/home/pedro.jpg', tone: 'green' },
    { name: 'Maria Santos', votes: 700, pct: 38.0, img: '/images/home/maria.jpg', tone: 'red' },
    { name: 'Juan Dela Cruz', votes: 322, pct: 17.5, img: '/images/home/juan.jpg', tone: 'blue' },
  ],
};

const announcements = [
  { date: 'Dec 1, 2026', title: 'Voting Period Is Now Open!', text: 'Cast your vote now using your Student ID.' },
  { date: 'Nov 28, 2026', title: 'Meet the Candidates', text: 'Candidate profiles are now available.' },
  { date: 'Nov 25, 2026', title: 'Election Guidelines', text: 'Please read the updated voting guidelines.' },
];

const schedule = [
  { date: 'Nov 15, 2026', label: 'Candidate Filing Period', status: 'Completed', state: 'done' },
  { date: 'Nov 28, 2026', label: 'Campaign Period', status: 'Completed', state: 'done' },
  { date: 'Dec 1, 2026', label: 'Start of Online Voting', status: 'Ongoing', state: 'live' },
  { date: 'Dec 5, 2026', label: 'End of Online Voting', status: '11:59 PM', state: 'next' },
  { date: 'Dec 6, 2026', label: 'Announcement of Results', status: 'To be announced', state: 'next' },
] as const;

const pillars = [
  { icon: ShieldCheck, title: 'Secure & Fair', text: ['One student,', 'one vote'] },
  { icon: ChartNoAxesColumnIncreasing, title: 'Transparent', text: ['Live and real-time', 'results'] },
  { icon: Lock, title: 'Anonymous', text: ['Your identity and vote,', 'always protected'] },
];

const pad = (n: number) => String(Math.max(0, n)).padStart(2, '0');

/** Seconds left until voting closes. Uses NEXT_PUBLIC_VOTING_ENDS_AT when set, otherwise a demo countdown. */
function useCountdown() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const configured = Date.parse(process.env.NEXT_PUBLIC_VOTING_ENDS_AT ?? '');
    const target = Number.isFinite(configured) ? configured : Date.now() + ((3 * 24 + 12) * 3600 + 28 * 60 + 45) * 1000;
    const tick = () => setLeft(Math.max(0, Math.floor((target - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return left;
}

function Countdown() {
  const left = useCountdown();
  const parts: [string, string][] = [
    [left === null ? '--' : pad(Math.floor(left / 86400)), 'Days'],
    [left === null ? '--' : pad(Math.floor((left % 86400) / 3600)), 'Hours'],
    [left === null ? '--' : pad(Math.floor((left % 3600) / 60)), 'Minutes'],
    [left === null ? '--' : pad(left % 60), 'Seconds'],
  ];
  return (
    <section className="hp-panel hp-countdown" aria-label="Voting ends in">
      <span className="hp-round hp-round-lg" aria-hidden="true"><Clock size={34} /></span>
      <div className="hp-countdown-body">
        <h2>Voting Ends In</h2>
        <div className="hp-timer" role="timer">
          {parts.map(([value, label]) => (
            <div key={label}><strong>{value}</strong><span>{label}</span></div>
          ))}
        </div>
      </div>
    </section>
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
          <span className="sr-only">Student ID</span>
          <UserRound size={20} aria-hidden="true" />
          <input
            value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter your Student ID"
            autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={60}
          />
        </label>
        <button type="submit" className="hp-btn hp-btn-primary hp-btn-block">Verify Student ID <ArrowRight size={19} aria-hidden="true" /></button>
      </form>
      <div className="hp-or"><span>or</span></div>
      <button type="button" className="hp-btn hp-btn-ghost hp-btn-block" disabled title="QR scanning is not available yet">
        <ScanQrCode size={21} aria-hidden="true" /> Scan Student ID (QR Code)
      </button>
      <small>
        Only registered and eligible students can vote.<br />
        If your Student ID is not recognized, please contact the School Election Organizer.
      </small>
    </aside>
  );
}

function LiveResults() {
  const tabs = Object.keys(results);
  const [tab, setTab] = useState(tabs[0]);
  const [updated, setUpdated] = useState('');
  const stamp = () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  useEffect(() => {
    const id = window.setTimeout(() => setUpdated(stamp()), 0); // client-only timestamp, avoids a hydration mismatch
    return () => window.clearTimeout(id);
  }, []);
  return (
    <section className="hp-panel hp-results" aria-labelledby="hp-results-title">
      <div className="hp-head hp-head-wrap">
        <ChartNoAxesColumnIncreasing size={24} className="hp-accent" aria-hidden="true" />
        <h2 id="hp-results-title">Live Election Results</h2>
        <span className="hp-live" title="Figures on this preview are fictional">Sample data</span>
        <span className="hp-updated">Last updated: {updated || '--:--:--'}</span>
        <button type="button" className="hp-icon-btn" aria-label="Refresh results" onClick={() => setUpdated(stamp())}><RefreshCw size={18} /></button>
      </div>
      <div className="hp-tabs" role="tablist" aria-label="Position">
        {tabs.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
      <ol className="hp-rank">
        {results[tab].map((r, i) => (
          <li key={r.name}>
            <span className={`hp-medal m${i + 1}`} aria-label={`Rank ${i + 1}`}>{i + 1}</span>
            <Image className={`hp-avatar ${r.tone}`} src={r.img} alt="" width={44} height={44} />
            <div className="hp-rank-name"><strong>{r.name}</strong><span>{r.votes.toLocaleString('en-US')} votes</span></div>
            <div className="hp-bar" aria-hidden="true"><i className={r.tone} style={{ width: `${r.pct}%` }} /></div>
            <b>{r.pct.toFixed(1)}%</b>
          </li>
        ))}
      </ol>
      <Link href="/live-results" className="hp-link-bar"><ChartNoAxesColumnIncreasing size={18} aria-hidden="true" /> View Detailed Results</Link>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="hp">
      {/* ---------- Hero ---------- */}
      <section className="hp-hero">
        <div className="hp-photo" aria-hidden="true">
          <Image src="/images/home/hero.jpg" alt="" width={532} height={377} priority sizes="(max-width: 900px) 100vw, 640px" />
        </div>
        <div className="hp-tagline" aria-hidden="true"><span>Students Today</span><span>Leaders Tomorrow</span></div>
        <div className="hp-wrap hp-hero-grid">
          <div className="hp-hero-copy">
            <p className="hp-kicker">School Elections 2026</p>
            <h1>Your Vote.<br /><em>Your School.<br />Our Future.</em></h1>
            <p className="hp-lede">A secure, transparent, and modern voting platform that empowers every student to make a difference.</p>
            <ul className="hp-pillars">
              {pillars.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <span className="hp-tile" aria-hidden="true"><Icon size={22} /></span>
                  <span><strong>{title}</strong>{text.map((t) => <small key={t}>{t}</small>)}</span>
                </li>
              ))}
            </ul>
            <div className="hp-actions">
              <Link href="/elections" className="hp-btn hp-btn-primary">View Elections <ArrowRight size={19} aria-hidden="true" /></Link>
              <Link href="/how-to-vote" className="hp-btn hp-btn-ghost"><CirclePlay size={24} aria-hidden="true" /> Learn How to Vote</Link>
            </div>
          </div>
          <VerifyCard />
        </div>
      </section>

      <div className="hp-wrap hp-body">
        {/* ---------- Stats + countdown ---------- */}
        <div className="hp-top">
          <section className="hp-panel hp-stats" aria-label="Voter turnout">
            <div className="hp-stat">
              <span className="hp-round hp-round-blue" aria-hidden="true"><Users size={32} /></span>
              <div><span>Total Eligible Students</span><strong>{TOTAL_ELIGIBLE.toLocaleString('en-US')}</strong><small>For SY 2026 - 2027</small></div>
            </div>
            <div className="hp-stat">
              <span className="hp-round hp-round-green" aria-hidden="true"><CircleCheck size={34} /></span>
              <div>
                <span>Students Who Voted</span><strong>{TOTAL_VOTED.toLocaleString('en-US')}</strong><small>{TURNOUT}% turnout</small>
                <div className="hp-meter green" aria-hidden="true"><i style={{ width: `${TURNOUT}%` }} /></div>
              </div>
            </div>
            <div className="hp-stat">
              <span className="hp-round hp-round-blue" aria-hidden="true"><UserRound size={32} /></span>
              <div>
                <span>Students Not Yet Voted</span><strong>{NOT_VOTED.toLocaleString('en-US')}</strong><small>{REMAINING}% remaining</small>
                <div className="hp-meter" aria-hidden="true"><i style={{ width: `${REMAINING}%` }} /></div>
              </div>
            </div>
          </section>
          <Countdown />
        </div>

        {/* ---------- Main grid ---------- */}
        <div className="hp-grid">
          <section className="hp-featured" aria-labelledby="hp-feat-title">
            <div className="hp-head hp-head-split">
              <Star size={30} className="hp-star" fill="currentColor" aria-hidden="true" />
              <div><h2 id="hp-feat-title">Featured Candidates</h2><p>Meet the candidates and learn about their platforms.</p></div>
              <Link href="/candidates" className="hp-btn hp-btn-small">View All Candidates <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className="hp-cands">
              {featured.map((c, i) => (
                <article key={c.name} className="hp-cand">
                  <div className={`hp-cand-photo ${c.tone}`}>
                    <Image src={c.img} alt={`Portrait of ${c.name}`} width={378} height={190} />
                    <span>#{i + 1}</span>
                  </div>
                  <div className="hp-cand-body">
                    <h3>{c.name}</h3>
                    <b>{c.position}</b>
                    <p>“{c.slogan[0]}<br />{c.slogan[1]}”</p>
                    <Link href="/candidates">View Profile <ArrowRight size={13} aria-hidden="true" /></Link>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <LiveResults />

          <div className="hp-pair">
            <section className="hp-panel" aria-labelledby="hp-ann-title">
              <div className="hp-head hp-head-between">
                <h2 id="hp-ann-title"><Megaphone size={26} className="hp-accent" aria-hidden="true" /> Latest Announcements</h2>
                <Link href="/announcements" className="hp-more">View All <ArrowRight size={14} aria-hidden="true" /></Link>
              </div>
              <ul className="hp-news">
                {announcements.map((a) => (
                  <li key={a.title}><time>{a.date}</time><p><strong>{a.title}</strong> {a.text}</p></li>
                ))}
              </ul>
            </section>

            <section className="hp-panel" aria-labelledby="hp-dates-title">
              <div className="hp-head hp-head-between">
                <h2 id="hp-dates-title"><CalendarDays size={26} className="hp-accent" aria-hidden="true" /> Important Dates</h2>
                <Link href="/elections" className="hp-more">View Full Schedule <ArrowRight size={14} aria-hidden="true" /></Link>
              </div>
              <ol className="hp-dates">
                {schedule.map((s) => (
                  <li key={s.label} className={s.state}>
                    <i aria-hidden="true" /><time>{s.date}</time><span>{s.label}</span><em>{s.status}</em>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <section className="hp-panel hp-organizer" aria-labelledby="hp-org-title">
            <div className="hp-head">
              <Headset size={30} className="hp-accent" aria-hidden="true" />
              <div><h2 id="hp-org-title">School Election Organizer</h2><p>Need assistance? Contact the School Election Organizer.</p></div>
            </div>
            <div className="hp-org-row">
              <div className="hp-org-person">
                <span className="hp-org-avatar" aria-hidden="true"><UserRound size={44} /></span>
                <div><strong>To Be Announced</strong><span>School Election Coordinator</span><span>Student Affairs Office</span></div>
              </div>
              <ul className="hp-contact">
                <li><Phone size={17} aria-hidden="true" /> 09XX-XXX-XXXX</li>
                <li><Mail size={17} aria-hidden="true" /> elections@school.edu.ph</li>
                <li><MapPin size={17} aria-hidden="true" /> Student Affairs Office</li>
                <li><Clock size={17} aria-hidden="true" /> Mon - Fri, 8:00 AM - 5:00 PM</li>
              </ul>
            </div>
          </section>
        </div>

        <p className="hp-note">Preview: candidate names, photos, figures, dates and contact details on this page are fictional demonstration data.</p>
      </div>
    </div>
  );
}
