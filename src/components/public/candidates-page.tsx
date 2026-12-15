'use client';
import Image from 'next/image';
import {useMemo, useState} from 'react';
import {
  CalendarDays, ChevronDown, CircleCheck, Headset, Info, Mail, MapPin, Megaphone, Phone, Scale,
  Search, Share2, UserRound, Users, Vote, X, Clock, Plus,
} from 'lucide-react';
import './candidates-page.css';

// Demonstration data only. Replace with real candidate data in a later phase.
type Candidate = {
  id: string;
  name: string;
  position: 'President' | 'Vice President';
  party: string;
  partyTone: 'blue' | 'red' | 'green';
  status: 'Active' | 'Independent';
  slogan: string;
  summary: string;
  photo?: string;
  initials: string;
  tint: string;
  grade: string;
  dept: string;
  school: string;
  about: string;
  platform: string[];
};

const candidates: Candidate[] = [
  {
    id: 'juan', name: 'Juan Dela Cruz', position: 'President', party: 'Student Unity Party', partyTone: 'blue', status: 'Active',
    slogan: 'Together, We Lead.', summary: 'A stronger, brighter, and more united school for every student.',
    photo: '/images/home/juan.jpg', initials: 'JD', tint: '#8cc4f7', grade: 'Grade 12 - STEM', dept: 'Science Department',
    school: 'Brightwood National High School',
    about: 'Juan Dela Cruz is a dedicated student leader with a strong passion for education, innovation, and student welfare. He has actively participated in various school organizations and aims to create a more inclusive and progressive school environment.',
    platform: ['Expand peer tutoring for STEM subjects.', 'Create a student welfare desk.', 'Make student council decisions open to all.'],
  },
  {
    id: 'maria', name: 'Maria Santos', position: 'President', party: 'Progressive Students Alliance', partyTone: 'red', status: 'Active',
    slogan: 'Students Today, Leaders Tomorrow.', summary: 'Building opportunities, creating change, empowering every voice.',
    photo: '/images/home/maria.jpg', initials: 'MS', tint: '#f6a7bb', grade: 'Grade 11 - HUMSS', dept: 'Social Sciences Department',
    school: 'Brightwood National High School',
    about: 'Maria Santos believes that every student deserves a voice. She has led several community projects and wants to build more opportunities for students to grow, lead, and participate in school life.',
    platform: ['Monthly student forums.', 'Support for school clubs and organizations.', 'Clear reporting on council projects.'],
  },
  {
    id: 'carlo', name: 'Carlo Ramirez', position: 'President', party: 'Independent', partyTone: 'green', status: 'Independent',
    slogan: 'Real Ideas. Real Action.', summary: 'Practical solutions for real student concerns.',
    initials: 'CR', tint: '#9fd9b3', grade: 'Grade 12 - ABM', dept: 'Business Department',
    school: 'Brightwood National High School',
    about: 'Carlo Ramirez focuses on practical solutions. He wants to address everyday concerns such as school facilities, canteen services, and transparent budgeting for student activities.',
    platform: ['Improve canteen and facility services.', 'Publish the student council budget.', 'Fast response to student concerns.'],
  },
  {
    id: 'ana', name: 'Ana Reyes', position: 'Vice President', party: 'Student Unity Party', partyTone: 'blue', status: 'Active',
    slogan: 'A Stronger Tomorrow, Together.', summary: 'Supporting the president and leading key initiatives.',
    photo: '/images/home/anna.jpg', initials: 'AR', tint: '#cfe3ff', grade: 'Grade 12 - HUMSS', dept: 'Humanities Department',
    school: 'Brightwood National High School',
    about: 'Ana Reyes is committed to teamwork and service. As vice president, she will support the president and lead initiatives on student events and activities.',
    platform: ['Lead the student events committee.', 'Support clubs and organizations.', 'Keep the student body informed.'],
  },
  {
    id: 'miguel', name: 'Miguel Torres', position: 'Vice President', party: 'Innovate Party', partyTone: 'blue', status: 'Active',
    slogan: 'Ideas into Action.', summary: 'Turning student ideas into projects that matter.',
    initials: 'MT', tint: '#d8d3fb', grade: 'Grade 11 - TVL', dept: 'Technical Department',
    school: 'Brightwood National High School',
    about: 'Miguel Torres turns ideas into action. He wants to make student projects more practical and to bring student voices into planning from the start.',
    platform: ['Student innovation fair.', 'Project planning workshops.', 'Regular updates on ongoing projects.'],
  },
];

const tabs = ['About', 'Platform', 'Projects', 'Media', 'Q&A'] as const;
type Tab = typeof tabs[number];

const positionsList = ['President', 'Vice President', 'Secretary', 'Treasurer', 'Auditor', 'Public Information Officer', 'Grade 12 Representative'];

const announcements = [
  {date: 'Dec 1, 2026', title: 'Voting Period is Now Open!', text: 'Cast your vote now using your Student ID.'},
  {date: 'Nov 28, 2026', title: 'Meet the Candidates', text: 'Candidate profiles are now available.'},
  {date: 'Nov 25, 2026', title: 'Election Guidelines', text: 'Please read the updated voting guidelines.'},
];

const dates = [
  {dot: 'blue', date: 'Nov 15, 2026', label: 'Candidate Filing Period', status: 'Completed'},
  {dot: 'green', date: 'Nov 28, 2026', label: 'Campaign Period', status: 'Completed'},
  {dot: 'red', date: 'Dec 1, 2026', label: 'Start of Online Voting', status: 'Ongoing'},
  {dot: 'red', date: 'Dec 5, 2026', label: 'End of Online Voting', status: '11:59 PM'},
  {dot: 'red', date: 'Dec 6, 2026', label: 'Announcement of Results', status: 'To be announced'},
];

export default function CandidatesPage() {
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState('All Positions');
  const [activeId, setActiveId] = useState('juan');
  const [tab, setTab] = useState<Tab>('About');
  const [compare, setCompare] = useState<string[]>(['juan', 'maria']);

  const active = candidates.find(c => c.id === activeId) ?? candidates[0];

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (['President', 'Vice President'] as const)
      .filter(p => position === 'All Positions' || position === p)
      .map(p => ({
        position: p,
        items: candidates.filter(c => c.position === p && c.name.toLowerCase().includes(q)),
      }))
      .filter(s => s.items.length > 0);
  }, [query, position]);

  function toggleCompare(id: string) {
    setCompare(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  }

  function tabBody(c: Candidate, t: Tab) {
    if (t === 'About') return <p>{c.about}</p>;
    if (t === 'Platform') return <ul className="cnd-list">{c.platform.map(p => <li key={p}><CircleCheck size={15} /> {p}</li>)}</ul>;
    return <p className="cnd-muted">Details for this section will be shared by the candidate in a later phase.</p>;
  }

  return (
    <div className="cnd">
      {/* ---------- Hero ---------- */}
      <section className="cnd-hero">
        <div className="cnd-wrap cnd-hero-grid">
          <div className="cnd-hero-copy">
            <p className="cnd-kicker">School Elections 2026</p>
            <h1>Meet Your Future<br />Student Leaders</h1>
            <p className="cnd-lead">
              Get to know the students running for office. Explore their backgrounds, leadership goals, and campaign platforms to make an informed voting decision.
            </p>
            <ul className="cnd-hero-stats">
              <li><span className="cnd-hs-icon"><Users size={22} /></span><span><small>Total Candidates</small><b>24</b><small>Across 8 positions</small></span></li>
              <li><span className="cnd-hs-icon"><CalendarDays size={22} /></span><span><small>Election Period</small><b>Jan 15 - Jan 17, 2026</b><small>SY 2026 - 2027</small></span></li>
              <li><span className="cnd-hs-icon"><Vote size={22} /></span><span><small>Your Vote</small><b>A Brighter Tomorrow</b><small>Starts With You.</small></span></li>
            </ul>
          </div>
          <div className="cnd-hero-art" aria-hidden="true">
            <Image src="/images/home/hero.jpg" alt="" fill priority sizes="(max-width: 900px) 100vw, 55vw" className="cnd-hero-photo" />
            <span className="cnd-handwrite">Students Today<br />Leaders Tomorrow</span>
          </div>
        </div>
      </section>

      <div className="cnd-wrap">
        {/* ---------- Filter bar ---------- */}
        <div className="cnd-filters">
          <label className="cnd-search">
            <Search size={18} />
            <input
              aria-label="Search candidates by name"
              placeholder="Search candidates by name..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </label>
          <label className="cnd-select"><select aria-label="Election" defaultValue="All Elections"><option>All Elections</option></select><ChevronDown size={16} /></label>
          <label className="cnd-select">
            <select aria-label="Position" value={position} onChange={e => setPosition(e.target.value)}>
              <option>All Positions</option>
              {positionsList.map(p => <option key={p}>{p}</option>)}
            </select>
            <ChevronDown size={16} />
          </label>
          <label className="cnd-select"><select aria-label="Party" defaultValue="All Parties"><option>All Parties</option></select><ChevronDown size={16} /></label>
          <label className="cnd-select"><select aria-label="Status" defaultValue="All Status"><option>All Status</option></select><ChevronDown size={16} /></label>
          <label className="cnd-select cnd-sort">
            <span>Sort by</span>
            <select aria-label="Sort by" defaultValue="Name A - Z"><option>Name A - Z</option></select>
            <ChevronDown size={16} />
          </label>
        </div>

        <div className="cnd-layout">
          {/* ---------- Left: candidate sections ---------- */}
          <div className="cnd-main">
            {sections.length === 0 && (
              <div className="cnd-card cnd-empty">No candidates match your search.</div>
            )}

            {sections.map(s => (
              <section key={s.position} className="cnd-section">
                <header className="cnd-section-head">
                  <span className="cnd-section-icon"><Users size={22} /></span>
                  <div>
                    <h2>{s.position}</h2>
                    <p>{s.position === 'President' ? 'The highest position in the Student Government.' : 'Supports the president and leads key initiatives.'}</p>
                  </div>
                  <span className="cnd-count">{s.items.length} {s.items.length === 1 ? 'candidate' : 'candidates'}</span>
                </header>

                {s.position === 'President' ? (
                  <div className="cnd-grid-3">
                    {s.items.map((c, i) => (
                      <article key={c.id} className={c.id === activeId ? 'cnd-card cnd-cand is-active' : 'cnd-card cnd-cand'}>
                        <div className="cnd-cand-photo" style={{background: c.tint}}>
                          {c.photo ? (
                            <Image src={c.photo} alt={c.name} fill sizes="(max-width: 900px) 90vw, 360px" className="cnd-cand-img" />
                          ) : (
                            <span className="cnd-cand-initials">{c.initials}</span>
                          )}
                          <span className="cnd-rank">#{i + 1}</span>
                        </div>
                        <span className={`cnd-party cnd-party-${c.partyTone}`}>
                          {c.status === 'Independent' ? <Plus size={14} /> : <Users size={14} />} {c.party}
                        </span>
                        <h3>{c.name}</h3>
                        <p className="cnd-slogan">&ldquo;{c.slogan}&rdquo;</p>
                        <p className="cnd-summary">{c.summary}</p>
                        <button type="button" className="cnd-btn-primary" onClick={() => { setActiveId(c.id); setTab('About'); }}>
                          View Profile &rarr;
                        </button>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="cnd-grid-2">
                    {s.items.map(c => (
                      <article key={c.id} className={c.id === activeId ? 'cnd-card cnd-vp is-active' : 'cnd-card cnd-vp'}>
                        <div className="cnd-vp-photo" style={{background: c.tint}}>
                          {c.photo ? (
                            <Image src={c.photo} alt={c.name} fill sizes="260px" className="cnd-cand-img" />
                          ) : (
                            <span className="cnd-cand-initials">{c.initials}</span>
                          )}
                        </div>
                        <div className="cnd-vp-body">
                          <span className={`cnd-party cnd-party-${c.partyTone}`}><Users size={14} /> {c.party}</span>
                          <h3>{c.name}</h3>
                          <p className="cnd-slogan">&ldquo;{c.slogan}&rdquo;</p>
                          <button type="button" className="cnd-btn-primary" onClick={() => { setActiveId(c.id); setTab('About'); }}>
                            View Profile &rarr;
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ))}

            {/* ---------- Bottom row ---------- */}
            <div className="cnd-bottom">
              <section className="cnd-card cnd-panel">
                <div className="cnd-panel-head">
                  <h3><Megaphone size={20} /> Latest Announcements</h3>
                  <a href="/announcements">View All &rarr;</a>
                </div>
                <ul className="cnd-ann">
                  {announcements.map(a => (
                    <li key={a.title}>
                      <span className="cnd-ann-date">{a.date}</span>
                      <span><b>{a.title}</b> <small>{a.text}</small></span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="cnd-card cnd-panel">
                <div className="cnd-panel-head">
                  <h3><CalendarDays size={20} /> Important Dates</h3>
                  <a href="/elections">View Full Schedule &rarr;</a>
                </div>
                <ul className="cnd-dates">
                  {dates.map(d => (
                    <li key={d.label}>
                      <i className={`cnd-dot cnd-dot-${d.dot}`} />
                      <span className="cnd-date">{d.date}</span>
                      <span className="cnd-date-label">{d.label}</span>
                      <span className={d.status === 'Ongoing' ? 'cnd-date-status is-ongoing' : 'cnd-date-status'}>{d.status}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="cnd-card cnd-panel">
                <div className="cnd-panel-head">
                  <h3><Headset size={20} /> School Election Organizer</h3>
                </div>
                <p className="cnd-org-sub">Need assistance? Contact the School Election Organizer.</p>
                <div className="cnd-org">
                  <span className="cnd-org-photo" aria-hidden="true"><UserRound size={34} /></span>
                  <div className="cnd-org-info">
                    <b>Mr. Ramil J. Raqueño</b>
                    <small>School Election Coordinator</small>
                    <small>Student Affairs Office</small>
                  </div>
                  <ul className="cnd-org-contact">
                    <li><Phone size={15} /> 09XX-XXX-XXXX</li>
                    <li><Mail size={15} /> elections@school.edu.ph</li>
                    <li><MapPin size={15} /> Student Affairs Office</li>
                    <li><Clock size={15} /> Mon - Fri, 8:00 AM - 5:00 PM</li>
                  </ul>
                </div>
              </section>
            </div>
          </div>

          {/* ---------- Right: profile + compare ---------- */}
          <aside className="cnd-side">
            <section className="cnd-card cnd-profile">
              <div className="cnd-profile-top">
                <div className="cnd-profile-photo" style={{background: active.tint}}>
                  {active.photo ? (
                    <Image src={active.photo} alt={active.name} fill sizes="200px" className="cnd-cand-img" />
                  ) : (
                    <span className="cnd-cand-initials">{active.initials}</span>
                  )}
                </div>
                <div className="cnd-profile-info">
                  <div className="cnd-profile-tools">
                    <button type="button" className="cnd-icon-btn" aria-label="Share" disabled><Share2 size={17} /></button>
                    <button type="button" className="cnd-icon-btn" aria-label="Close profile" disabled><X size={17} /></button>
                  </div>
                  <h2>{active.name}</h2>
                  <p className="cnd-for">for <b>{active.position}</b></p>
                  <div className="cnd-chips">
                    <span className={`cnd-party cnd-party-${active.partyTone}`}><Users size={13} /> {active.party}</span>
                    <span className="cnd-status"><CircleCheck size={13} /> {active.status}</span>
                  </div>
                  <p className="cnd-quote">&ldquo;{active.slogan}&rdquo;</p>
                  <ul className="cnd-meta">
                    <li><Users size={15} /> {active.grade}</li>
                    <li><Info size={15} /> {active.dept}</li>
                    <li><MapPin size={15} /> {active.school}</li>
                  </ul>
                </div>
              </div>

              <div className="cnd-tabs" role="tablist" aria-label="Profile sections">
                {tabs.map(t => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    className={tab === t ? 'cnd-tab is-active' : 'cnd-tab'}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="cnd-tab-body">
                {tab === 'About' && <h4>About the Candidate</h4>}
                {tab === 'Platform' && <h4>Campaign Platform</h4>}
                {tabBody(active, tab)}
              </div>

              <div className="cnd-profile-actions">
                <button
                  type="button"
                  className={compare.includes(active.id) ? 'cnd-btn-outline is-on' : 'cnd-btn-outline'}
                  onClick={() => toggleCompare(active.id)}
                >
                  <Scale size={17} /> {compare.includes(active.id) ? 'In Compare' : 'Compare'}
                </button>
                <button type="button" className="cnd-btn-primary" disabled>View Full Profile &rarr;</button>
              </div>
            </section>

            <section className="cnd-card cnd-compare">
              <h3><Scale size={20} /> Compare Candidates</h3>
              <p className="cnd-muted">Select up to 3 candidates to compare their platforms.</p>
              <div className="cnd-compare-chips">
                {compare.map(id => {
                  const c = candidates.find(x => x.id === id);
                  if (!c) return null;
                  return (
                    <span key={id} className="cnd-chip">
                      {c.name}
                      <button type="button" aria-label={`Remove ${c.name}`} onClick={() => toggleCompare(id)}><X size={13} /></button>
                    </span>
                  );
                })}
                {compare.length < 3 && (
                  <span className="cnd-chip cnd-chip-add"><Plus size={14} /> Add Candidate</span>
                )}
              </div>
              <button type="button" className="cnd-btn-primary cnd-compare-btn" disabled>
                Compare Now &rarr;
              </button>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
