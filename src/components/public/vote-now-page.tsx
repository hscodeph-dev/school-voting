'use client';
import Image from 'next/image';
import {useState} from 'react';
import {
  CalendarDays, Check, ChevronRight, CircleCheck, FileText, Info, Lightbulb, Lock,
  ChartNoAxesColumnIncreasing, ScanQrCode, ShieldCheck, Users, UserRound,
} from 'lucide-react';
import './vote-now-page.css';

const stepsList = ['Verify Identity', 'Select Candidates', 'Review Ballot', 'Submit Vote', 'Confirmation'];

const positions = [
  'President', 'Vice President', 'Secretary', 'Treasurer', 'Auditor',
  'Public Information Officer', 'Grade 12 Representative',
];

// Demonstration data only. Replace with real candidate data in a later phase.
const candidates = [
  {id: 'juan', name: 'Juan Dela Cruz', party: 'STEM Party', slogan: ['A Stronger', 'Student Community'], img: '/images/home/juan.jpg'},
  {id: 'maria', name: 'Maria Santos', party: 'Unity Party', slogan: ['Progress', 'With You'], img: '/images/home/maria.jpg'},
  {id: 'pedro', name: 'Pedro Reyes', party: 'Forward Party', slogan: ['A New Vision', 'A Brighter Tomorrow'], img: '/images/home/pedro.jpg'},
];

const shortPos: Record<string, string> = {
  'Public Information Officer': 'P.I.O.',
  'Grade 12 Representative': 'Grade 12 Rep',
};

const features = [
  {icon: ShieldCheck, title: 'Secure & Fair', text: 'One student, one vote'},
  {icon: Lock, title: 'Anonymous', text: 'Your identity and vote are private'},
  {icon: ChartNoAxesColumnIncreasing, title: 'Real-Time Results', text: 'See live counts after voting'},
  {icon: Users, title: 'Your Voice Matters', text: 'Help build a better school'},
];

const verifiedInfo = [
  ['Student ID', '2026-00125'],
  ['Grade Level', 'Grade 12'],
  ['Section', 'STEM-A'],
  ['Status', 'Eligible to Vote'],
];

export default function VoteNowPage() {
  const [activePosition, setActivePosition] = useState('President');
  const [selected, setSelected] = useState<Record<string, string>>({});

  const selectedCount = Object.keys(selected).length;

  function toggle(position: string, id: string) {
    setSelected(prev => {
      const next = {...prev};
      if (next[position] === id) delete next[position];
      else next[position] = id;
      return next;
    });
  }

  return (
    <div className="vnp">
      {/* ---------- Hero ---------- */}
      <section className="vnp-hero">
        <div className="vnp-wrap vnp-hero-grid">
          <div className="vnp-hero-copy">
            <p className="vnp-kicker">Student Council Election 2026</p>
            <h1>Vote <span>Now</span></h1>
            <p className="vnp-lead">Choose today. A brighter tomorrow.</p>
            <p className="vnp-sub">Select your student leaders and help shape a stronger, more united school community.</p>
          </div>
          <div className="vnp-hero-art" aria-hidden="true">
            <Image
              src="/images/how-to-vote/hero.jpg"
              alt=""
              fill
              priority
              sizes="(max-width: 900px) 100vw, 55vw"
              className="vnp-hero-photo"
            />
            <span className="vnp-handwrite">Your Vote<br />Builds<br />a Better<br />Tomorrow</span>
            <blockquote className="vnp-quote">
              <span className="vnp-quote-mark">&ldquo;</span>
              <p>Same Students.<br />Brighter Tomorrows.</p>
            </blockquote>
          </div>
        </div>
      </section>

      {/* ---------- Progress stepper ---------- */}
      <div className="vnp-wrap">
        <ol className="vnp-stepper" aria-label="Voting progress">
          {stepsList.map((s, i) => (
            <li key={s} className={i === 0 ? 'vnp-step is-active' : 'vnp-step'}>
              <span className="vnp-step-num">{i + 1}</span>
              <span className="vnp-step-label">{s}</span>
            </li>
          ))}
        </ol>

        {/* ---------- Main three-column layout ---------- */}
        <div className="vnp-layout">
          {/* Left: student verification */}
          <aside className="vnp-card vnp-verify">
            <div className="vnp-card-head">
              <span className="vnp-icon-lg"><UserRound size={24} /></span>
              <div>
                <h2>Student Verification</h2>
                <p>Enter your Student ID to start voting.</p>
              </div>
            </div>

            <label className="vnp-label" htmlFor="vnp-student-id">Student ID</label>
            <div className="vnp-input">
              <UserRound size={18} />
              <input id="vnp-student-id" defaultValue="2026-00125" readOnly />
              <CircleCheck size={18} className="vnp-input-ok" />
            </div>
            <button type="button" className="vnp-btn-primary" disabled>Verify Student ID</button>

            <div className="vnp-or"><span>or</span></div>
            <button type="button" className="vnp-btn-outline" disabled>
              <ScanQrCode size={18} /> Scan Student ID (QR Code)
            </button>

            <div className="vnp-verified">
              <div className="vnp-verified-head">
                <span className="vnp-check-lg"><Check size={22} strokeWidth={3} /></span>
                <div>
                  <strong>Identity Verified!</strong>
                  <p>Welcome, <b>Juan Dela Cruz</b></p>
                </div>
              </div>
              <dl>
                {verifiedInfo.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="vnp-notyou">
              <Info size={18} />
              <div>
                <strong>Not you?</strong>
                <a href="#" onClick={e => e.preventDefault()}>Use a different Student ID</a>
              </div>
            </div>
          </aside>

          {/* Center: election info, positions, candidates */}
          <main className="vnp-center">
            <section className="vnp-card vnp-election">
              <div className="vnp-election-main">
                <span className="vnp-icon-lg vnp-icon-soft"><Users size={28} /></span>
                <div>
                  <div className="vnp-election-title">
                    <h2>Student Council Election 2026</h2>
                    <span className="vnp-badge-ongoing">Ongoing</span>
                  </div>
                  <p><CalendarDays size={16} /> Dec 1, 2026 - Dec 5, 2026</p>
                  <p><Users size={16} /> All Students (Grades 7 - 12)</p>
                </div>
              </div>
              <div className="vnp-countdown">
                <span>Voting Ends In</span>
                <div>
                  {[['03', 'Days'], ['12', 'Hours'], ['28', 'Minutes'], ['45', 'Seconds']].map(([n, l]) => (
                    <div key={l}><b>{n}</b><small>{l}</small></div>
                  ))}
                </div>
              </div>
            </section>

            <section className="vnp-card vnp-positions">
              <div className="vnp-card-head">
                <span className="vnp-icon-lg vnp-icon-soft"><Users size={24} /></span>
                <div>
                  <h2>Select a Position</h2>
                  <p>Choose a position to view the candidates running for it.</p>
                </div>
              </div>

              <div className="vnp-tabs" role="tablist" aria-label="Positions">
                {positions.map(p => (
                  <button
                    key={p}
                    type="button"
                    role="tab"
                    aria-selected={activePosition === p}
                    className={activePosition === p ? 'vnp-tab is-active' : 'vnp-tab'}
                    onClick={() => setActivePosition(p)}
                  >
                    {shortPos[p] ?? p}
                  </button>
                ))}
              </div>

              <div className="vnp-cands-head">
                <h3>Candidates for <span>{activePosition}</span></h3>
                <small>Select 1 candidate</small>
                <span className="vnp-required">Required</span>
              </div>

              <div className="vnp-cands">
                {candidates.map((c, i) => {
                  const isSel = selected[activePosition] === c.id;
                  return (
                    <article key={c.id} className={isSel ? 'vnp-cand is-selected' : 'vnp-cand'}>
                      <div className="vnp-cand-photo" style={{background: ['#8cc4f7', '#f6a7bb', '#9fd9b3'][i]}}>
                        <Image src={c.img} alt={c.name} fill sizes="(max-width: 900px) 60vw, 220px" className="vnp-cand-img" />
                        <span className="vnp-cand-num">#{i + 1}</span>
                        {isSel && <span className="vnp-cand-check"><Check size={16} strokeWidth={3} /></span>}
                      </div>
                      <h4>{c.name}</h4>
                      <p className="vnp-party">{c.party}</p>
                      <p className="vnp-slogan">&ldquo;{c.slogan[0]}<br />{c.slogan[1]}&rdquo;</p>
                      <button type="button" className="vnp-profile-btn" disabled>
                        <FileText size={15} /> View Profile
                      </button>
                      <button
                        type="button"
                        className={isSel ? 'vnp-select-btn is-on' : 'vnp-select-btn'}
                        onClick={() => toggle(activePosition, c.id)}
                        aria-pressed={isSel}
                      >
                        {isSel ? <><CircleCheck size={17} /> Selected</> : <><span className="vnp-radio" /> Select Candidate</>}
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          </main>

          {/* Right: ballot summary */}
          <aside className="vnp-card vnp-ballot">
            <div className="vnp-ballot-head">
              <h2><FileText size={24} /> Your Ballot</h2>
              <span className="vnp-count">{selectedCount} of {positions.length} selected</span>
            </div>
            <ul className="vnp-ballot-list">
              {positions.map(p => {
                const pick = candidates.find(c => c.id === selected[p]);
                return (
                  <li key={p}>
                    <button type="button" className="vnp-ballot-row" onClick={() => setActivePosition(p)}>
                      <span className={pick ? 'vnp-radio-sm is-on' : 'vnp-radio-sm'} />
                      <span className="vnp-ballot-text">
                        <b>{p}</b>
                        <small>{pick ? pick.name : <><CircleCheck size={13} className="vnp-dot" /> Not selected</>}</small>
                      </span>
                      <ChevronRight size={18} />
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="vnp-reminder">
              <div className="vnp-reminder-head"><Lightbulb size={18} /> <b>Reminder:</b></div>
              <ul>
                <li>Select one (1) candidate per position.</li>
                <li>You can review your selections before submitting.</li>
                <li>Your vote is anonymous and cannot be changed once submitted.</li>
              </ul>
            </div>

            <button type="button" className="vnp-review-btn" disabled>
              Review My Ballot <ChevronRight size={18} />
            </button>
          </aside>
        </div>

        {/* ---------- Feature strip ---------- */}
        <section className="vnp-features" aria-label="Voting assurances">
          {features.map(f => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="vnp-feature">
                <span className="vnp-feature-icon"><Icon size={24} /></span>
                <div>
                  <b>{f.title}</b>
                  <small>{f.text}</small>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
