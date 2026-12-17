'use client';
import Image from 'next/image';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {
  CalendarDays, CircleCheck, ClipboardCheck, ChartNoAxesColumnIncreasing, ChevronRight,
  FileText, Info, Lightbulb, Lock, ScanQrCode, ShieldCheck, UserRound, Users,
} from 'lucide-react';
import './vote-now-page.css';

const steps = ['Verify Identity', 'Select Candidates', 'Review Ballot', 'Submit Vote', 'Confirmation'];

const features = [
  {icon: ShieldCheck, title: 'Secure & Fair', text: 'One student, one vote'},
  {icon: Lock, title: 'Anonymous', text: 'Your identity and vote are private'},
  {icon: ChartNoAxesColumnIncreasing, title: 'Real-Time Results', text: 'See live counts after voting'},
  {icon: CircleCheck, title: 'Your Voice Matters', text: 'Help build a better school'},
];

const countdownLabels = ['Days', 'Hours', 'Minutes', 'Seconds'];
const SESSION_KEY = 'sv_prefill_student_id';

export default function VoteNowPage() {
  const router = useRouter();
  const [studentId, setStudentId] = useState('');
  const [hint, setHint] = useState('');

  // Positions and approved candidates come from published election data.
  // None are published yet, so the page shows its empty state.
  const positions: string[] = [];
  const approvedCandidates = 0;
  const ballotCount = `0 of ${positions.length} selected`;

  function verify() {
    const id = studentId.trim();
    if (id.length < 3) {
      setHint('Enter your Student ID to continue.');
      return;
    }
    try {
      sessionStorage.setItem(SESSION_KEY, id.slice(0, 60));
    } catch {
      /* storage unavailable: the verify page asks for the ID again */
    }
    router.push('/student/verify');
  }

  return (
    <div className="vnp">
      {/* ---------- Hero ---------- */}
      <section className="vnp-hero">
        <div className="vnp-wrap vnp-hero-grid">
          <div className="vnp-hero-copy">
            <p className="vnp-kicker">Test Election</p>
            <h1>Vote <span>Now</span></h1>
            <p className="vnp-lead">Choose today. A brighter tomorrow.</p>
            <p className="vnp-sub">Select your student leaders and help shape a stronger, more united school community.</p>
          </div>
          <div className="vnp-hero-art" aria-hidden="true">
            <Image
              src="/images/vote-now/hero-building.jpg"
              alt=""
              fill
              priority
              sizes="(max-width: 900px) 100vw, 60vw"
              className="vnp-hero-photo"
            />
            <span className="vnp-handwrite">Your Vote Builds<br />a Better<br />Tomorrow</span>
          </div>
        </div>
      </section>

      <div className="vnp-wrap">
        {/* ---------- Progress stepper ---------- */}
        <ol className="vnp-stepper" aria-label="Voting progress">
          {steps.map((s, i) => (
            <li key={s} className={i === 0 ? 'vnp-step is-active' : 'vnp-step'}>
              <span className="vnp-step-num">{i + 1}</span>
              <span className="vnp-step-label">{s}</span>
            </li>
          ))}
        </ol>

        <div className="vnp-layout">
          {/* Left: student verification */}
          <aside className="vnp-card vnp-verify">
            <div className="vnp-card-head">
              <span className="vnp-icon-lg"><UserRound size={22} /></span>
              <div>
                <h2>Student Verification</h2>
                <p>Enter your Student ID to start voting.</p>
              </div>
            </div>

            <label className="vnp-label" htmlFor="vnp-student-id">Student ID</label>
            <div className="vnp-input">
              <UserRound size={18} />
              <input
                id="vnp-student-id"
                value={studentId}
                placeholder="e.g. 2026-00125"
                autoComplete="off"
                spellCheck={false}
                onChange={e => { setStudentId(e.target.value); setHint(''); }}
                onKeyDown={e => { if (e.key === 'Enter') verify(); }}
              />
            </div>
            {hint && <p className="vnp-hint" role="alert">{hint}</p>}
            <button type="button" className="vnp-btn-primary" onClick={verify}>Verify Student ID</button>

            <div className="vnp-or"><span>or</span></div>
            <button type="button" className="vnp-btn-outline" disabled>
              <ScanQrCode size={18} /> Scan Student ID (QR Code)
            </button>

            <div className="vnp-unverified">
              <Info size={16} />
              <div>
                <strong>Not verified yet</strong>
                <p>You will be asked to confirm your identity with a one-time code sent to your school email.</p>
              </div>
            </div>
          </aside>

          {/* Center: election header and positions */}
          <main className="vnp-center">
            <section className="vnp-card vnp-election">
              <div className="vnp-election-main">
                <span className="vnp-icon-soft"><Users size={24} /></span>
                <div>
                  <div className="vnp-election-title">
                    <h2>Test Election</h2>
                    <span className="vnp-badge-ongoing">Ongoing</span>
                  </div>
                  <p><CalendarDays size={15} /> Dates not set yet</p>
                  <p><ClipboardCheck size={15} /> {approvedCandidates} approved candidates</p>
                </div>
              </div>
              <div className="vnp-countdown">
                <span>Voting Ends In</span>
                <div>
                  {countdownLabels.map(label => (
                    <div key={label}><b>--</b><small>{label}</small></div>
                  ))}
                </div>
              </div>
            </section>

            <section className="vnp-card vnp-positions">
              <div className="vnp-card-head">
                <span className="vnp-icon-lg"><Users size={22} /></span>
                <div>
                  <h2>Select a Position</h2>
                  <p>Choose a position to view the candidates running for it.</p>
                </div>
              </div>
              {positions.length === 0 && (
                <p className="vnp-empty">No positions have been published yet.</p>
              )}
            </section>
          </main>

          {/* Right: ballot summary */}
          <aside className="vnp-card vnp-ballot">
            <div className="vnp-ballot-head">
              <div className="vnp-ballot-title">
                <span className="vnp-icon-lg"><FileText size={22} /></span>
                <h2>Your Ballot</h2>
              </div>
              <span className="vnp-count">{ballotCount}</span>
            </div>

            <div className="vnp-reminder">
              <div className="vnp-reminder-head"><Lightbulb size={16} /> <b>Reminder:</b></div>
              <ul>
                <li>Select one (1) candidate per position, unless the rules say otherwise.</li>
                <li>You can review your selections before submitting.</li>
                <li>Your vote is anonymous and cannot be changed once submitted.</li>
              </ul>
            </div>

            <button type="button" className="vnp-review-btn" disabled>
              Review My Ballot <ChevronRight size={18} />
            </button>
            <p className="vnp-review-note">
              Ballot review and submission are not available yet. Your selections are only kept on this page.
            </p>
          </aside>

          {/* Feature strip: spans the verification and election columns, as in the design */}
          <section className="vnp-features" aria-label="Voting assurances">
            {features.map(f => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="vnp-feature">
                  <span className="vnp-feature-icon"><Icon size={22} /></span>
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
    </div>
  );
}
