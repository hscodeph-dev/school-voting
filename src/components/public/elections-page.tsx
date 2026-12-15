'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useState} from 'react';
import {
  CalendarDays, CircleCheck, Clock, FileText, Tag, Users, BarChart3, Bell, ChartNoAxesColumnIncreasing,
} from 'lucide-react';
import './elections-page.css';

// Demonstration data only. Replace with real election data in a later phase.
type Status = 'Ongoing' | 'Upcoming' | 'Completed';
type Election = {
  id: string;
  title: string;
  status: Status;
  blurb: string;
  dates: string;
  audience: string;
  positions: string;
  banner: string[];
  tone: 'blue' | 'slate' | 'dark';
  timer?: {label: string; values: [string, string, string, string]};
  turnout?: {label: string; pct: number; detail: string};
};

const elections: Election[] = [
  {
    id: 'council', title: 'Student Council Election 2026', status: 'Ongoing', tone: 'blue',
    blurb: 'Vote for your student leaders and be part of a stronger, more united school community.',
    dates: 'Dec 1, 2026 - Dec 5, 2026', audience: 'All Students (Grades 7 - 12)',
    positions: 'President, Vice President, Secretary, Treasurer, Auditor, PIO',
    banner: ['STUDENT COUNCIL', 'ELECTION 2026'],
    timer: {label: 'Voting Ends In', values: ['03', '12', '28', '45']},
    turnout: {label: 'Voter Turnout', pct: 73.7, detail: '1,842 of 2,500 students have voted'},
  },
  {
    id: 'classroom', title: 'Class Officers Election 2026', status: 'Upcoming', tone: 'slate',
    blurb: 'Choose your classroom leaders and help create a better learning environment.',
    dates: 'Dec 10, 2026 - Dec 15, 2026', audience: 'Per Class (All Grade Levels)',
    positions: 'President, Vice President, Secretary, Treasurer',
    banner: ['CLASS OFFICERS', 'ELECTION 2026'],
    timer: {label: 'Starts In', values: ['05', '14', '30', '00']},
  },
  {
    id: 'clubs', title: 'Club and Organization Elections 2026', status: 'Upcoming', tone: 'blue',
    blurb: 'Support your fellow students and help your club grow.',
    dates: 'Dec 20, 2026 - Dec 22, 2026', audience: 'Club Members Only',
    positions: 'Varies per Club',
    banner: ['CLUB & ORGANIZATION', 'ELECTIONS 2026'],
    timer: {label: 'Starts In', values: ['15', '14', '30', '00']},
  },
  {
    id: 'sports', title: 'Sports Council Election 2025', status: 'Completed', tone: 'dark',
    blurb: 'Thank you to all students who participated!',
    dates: 'Aug 15, 2025 - Aug 18, 2025', audience: 'All Students',
    positions: 'President, Vice President, Secretary, Treasurer',
    banner: ['SPORTS COUNCIL', 'ELECTIONS 2025'],
    turnout: {label: 'Final Turnout', pct: 68.4, detail: '1,710 of 2,500 students voted'},
  },
];

const filters: ('All' | Status)[] = ['All', 'Ongoing', 'Upcoming', 'Completed'];

const stats = [
  {icon: Users, label: 'Total Eligible Students', value: '2,500', sub: 'For SY 2026 - 2027', tone: 'soft'},
  {icon: CircleCheck, label: 'Students Voted', value: '1,842', sub: '73.7% turnout', tone: 'green', bar: 73.7},
  {icon: Clock, label: 'Ongoing Elections', value: '1', sub: 'Active right now', tone: 'soft'},
  {icon: FileText, label: 'Total Elections', value: '4', sub: 'This school year', tone: 'soft'},
];

const timerUnits = ['Days', 'Hours', 'Minutes', 'Seconds'];

function StatusBadge({status}: {status: Status}) {
  return <span className={`elp-badge elp-badge-${status.toLowerCase()}`}>{status}</span>;
}

export default function ElectionsPage() {
  const [filter, setFilter] = useState<'All' | Status>('All');
  const visible = elections.filter(e => filter === 'All' || e.status === filter);
  const count = (f: 'All' | Status) => (f === 'All' ? elections.length : elections.filter(e => e.status === f).length);

  return (
    <div className="elp">
      {/* ---------- Hero ---------- */}
      <section className="elp-hero">
        <div className="elp-wrap elp-hero-grid">
          <div className="elp-hero-copy">
            <p className="elp-kicker">Elections</p>
            <h1>School Elections</h1>
            <p className="elp-lead">Be informed. Get involved. Make a difference.</p>
            <p className="elp-sub">
              Explore the ongoing, upcoming, and past elections. Cast your vote and help shape a brighter future for our school community.
            </p>
          </div>
          <div className="elp-hero-art" aria-hidden="true">
            <Image src="/images/how-to-vote/hero.jpg" alt="" fill priority sizes="(max-width: 900px) 100vw, 60vw" className="elp-hero-photo" />
            <span className="elp-handwrite">Students<br />Today<br />Leaders<br />Tomorrow</span>
          </div>
        </div>
      </section>

      <div className="elp-wrap">
        {/* ---------- Stat cards ---------- */}
        <section className="elp-stats" aria-label="Election summary">
          {stats.map(s => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="elp-card elp-stat">
                <span className={`elp-stat-icon elp-tone-${s.tone}`}><Icon size={24} /></span>
                <div className="elp-stat-body">
                  <small>{s.label}</small>
                  <strong>{s.value}</strong>
                  {s.bar !== undefined ? (
                    <>
                      <span className="elp-stat-sub-green">{s.sub}</span>
                      <span className="elp-bar"><i style={{width: `${s.bar}%`}} /></span>
                    </>
                  ) : (
                    <span className="elp-stat-sub">{s.sub}</span>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* ---------- Filter tabs ---------- */}
        <div className="elp-tabs" role="tablist" aria-label="Filter elections">
          {filters.map(f => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              className={filter === f ? 'elp-tab is-active' : 'elp-tab'}
              onClick={() => setFilter(f)}
            >
              {f === 'All' && 'All Elections'}
              {f === 'Ongoing' && <><i className="elp-dot elp-dot-green" /> Ongoing</>}
              {f === 'Upcoming' && <><i className="elp-dot elp-dot-blue" /> Upcoming</>}
              {f === 'Completed' && <><i className="elp-dot elp-dot-gray" /> Completed</>}
              {' '}({count(f)})
            </button>
          ))}
        </div>

        {/* ---------- Election list ---------- */}
        <section className="elp-list">
          {visible.map(e => (
            <article key={e.id} className="elp-card elp-row">
              <div className={`elp-banner elp-banner-${e.tone}`}>
                <div className="elp-banner-text">
                  <span>{e.banner[0]}</span>
                  <span>{e.banner[1]}</span>
                </div>
                <div className="elp-banner-badge"><StatusBadge status={e.status} /></div>
              </div>

              <div className="elp-info">
                <h2>{e.title}</h2>
                <p className="elp-blurb">{e.blurb}</p>
                <p className="elp-meta"><CalendarDays size={16} /> {e.dates}</p>
                <p className="elp-meta"><Users size={16} /> {e.audience}</p>
                <p className="elp-meta"><Tag size={16} /> {e.positions}</p>
              </div>

              <div className={`elp-panel elp-panel-${e.status.toLowerCase()}`}>
                {e.timer && (
                  <>
                    <span className="elp-panel-label">{e.timer.label}</span>
                    <div className="elp-units">
                      {e.timer.values.map((v, i) => (
                        <div key={timerUnits[i]}><b>{v}</b><small>{timerUnits[i]}</small></div>
                      ))}
                    </div>
                  </>
                )}
                {e.turnout && (
                  <>
                    <div className="elp-turnout-head">
                      <span>{e.turnout.label}</span>
                      <b>{e.turnout.pct.toFixed(1)}%</b>
                    </div>
                    <span className="elp-bar"><i style={{width: `${e.turnout.pct}%`}} /></span>
                    <small className="elp-turnout-detail">{e.turnout.detail}</small>
                  </>
                )}
              </div>

              <div className="elp-actions">
                {e.status === 'Ongoing' && (
                  <>
                    <Link href="/vote-now" className="elp-btn elp-btn-primary">Vote Now &rarr;</Link>
                    <Link href="/candidates" className="elp-btn elp-btn-outline"><Users size={17} /> View Candidates</Link>
                    <Link href="/live-results" className="elp-btn elp-btn-outline"><BarChart3 size={17} /> Live Results</Link>
                  </>
                )}
                {e.status === 'Upcoming' && (
                  <>
                    <button type="button" className="elp-btn elp-btn-notify" disabled>
                      <Bell size={17} /> Notify Me
                      <small>Get notified when voting starts.</small>
                    </button>
                    <Link href="/candidates" className="elp-btn elp-btn-outline"><Users size={17} /> View Candidates</Link>
                  </>
                )}
                {e.status === 'Completed' && (
                  <>
                    <Link href="/live-results" className="elp-btn elp-btn-outline"><ChartNoAxesColumnIncreasing size={17} /> View Final Results</Link>
                    <Link href="/live-results" className="elp-btn elp-btn-outline"><FileText size={17} /> Election Summary</Link>
                  </>
                )}
              </div>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
