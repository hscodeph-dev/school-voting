'use client';
import Loader from '@/components/shared/loader';
import {useSiteContent} from '@/lib/use-site-content';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import {
  CalendarDays, Check, ChevronRight, CircleCheck, ClipboardCheck, ChartNoAxesColumnIncreasing,
  FileText, Info, Lightbulb, Lock, ShieldCheck, UserRound, Users,
} from 'lucide-react';
import {validateBallot, type CandidateRef, type PositionRule} from '@/lib/voting/ballot-rules';
import {loadDraft, saveDraft} from '@/lib/voting/ballot-draft';
import {hasPending} from '@/lib/voting/pending-submission';
import './vote-now-page.css';
import './vote-now-ballot.css';
import HeroImage from './hero-image';
import QrScanButton from '../voting/qr-scanner';

const steps = ['Verify Identity', 'Select Candidates', 'Review Ballot', 'Submit Vote', 'Confirmation'];

const features: {icon: typeof Lock; title: string; text: string; href?: string}[] = [
  {icon: ShieldCheck, title: 'Secure & Fair', text: 'One student, one vote'},
  {icon: Lock, title: 'Anonymous', text: 'Your identity and vote are private'},
  {icon: ChartNoAxesColumnIncreasing, title: 'Real-Time Results', text: 'See live counts after voting', href: '/live-results'},
  {icon: CircleCheck, title: 'Your Voice Matters', text: 'Help build a better school'},
];

const countdownLabels = ['Days', 'Hours', 'Minutes', 'Seconds'];
const SESSION_KEY = 'sv_prefill_student_id';
const CARD_TINTS = ['#8cc4f7', '#f6a7bb', '#9fd9b3', '#f7d38c', '#c9b8f5', '#f5c2a8'];

type Position = {id: string; title: string; minSelections: number; maxSelections: number; allowAbstain: boolean};
type Candidate = {
  id: string; candidateNumber: number; name: string; party: string; slogan: string;
  photoUrl: string | null; positionIds: string[];
};
type BallotData = {
  votingEnabled: boolean;
  issued: boolean;
  profile: {fullName: string; studentCode: string; grade: string; section: string};
  open: boolean;
  election: {id: string; title: string; status: string; startsAt: string | null; endsAt: string | null};
  positions: Position[];
  candidates: Candidate[];
};
type Load =
  | {status: 'loading'}
  | {status: 'verify'}
  | {status: 'error'; message: string}
  | {status: 'ready'; data: BallotData};

const dateRange = (a: string | null, b: string | null) => {
  const o: Intl.DateTimeFormatOptions = {month: 'short', day: 'numeric', year: 'numeric'};
  const f = (s: string | null) => (s ? new Date(s).toLocaleDateString('en-US', o) : '');
  return [f(a), f(b)].filter(Boolean).join(' - ') || 'Dates not set yet';
};

function countdown(endsAt: string | null, now: number) {
  if (!endsAt) return null;
  const s = Math.floor(Math.max(0, new Date(endsAt).getTime() - now) / 1000);
  return [
    String(Math.floor(s / 86400)).padStart(2, '0'),
    String(Math.floor((s % 86400) / 3600)).padStart(2, '0'),
    String(Math.floor((s % 3600) / 60)).padStart(2, '0'),
    String(s % 60).padStart(2, '0'),
  ];
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('');

export default function VoteNowPage() {
  const cms = useSiteContent('page:vote-now');
  const router = useRouter();
  const [load, setLoad] = useState<Load>({status: 'loading'});
  const [studentId, setStudentId] = useState('');
  const [hint, setHint] = useState('');
  const [pickHint, setPickHint] = useState('');
  const [reviewHint, setReviewHint] = useState('');
  const [activePosition, setActivePosition] = useState('');
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [now, setNow] = useState<number>(() => Date.now());

  // The ballot is only served to a verified student session (Phase 7); otherwise we show the verify form.
  useEffect(() => {
    // A ballot was issued but never confirmed: finish it on the review page instead of asking to verify again.
    if (hasPending()) { router.replace('/vote/review'); return; }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/vote/ballot', {cache: 'no-store', credentials: 'same-origin'});
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) { setLoad({status: 'verify'}); return; }
        if (!res.ok) { setLoad({status: 'error', message: 'The ballot could not be loaded. Please try again later.'}); return; }
        const data = (await res.json()) as BallotData;
        const draft = loadDraft();
        if (draft && draft.electionId === data.election.id) {
          const valid = new Set(data.positions.map(p => p.id));
          const kept: Record<string, string[]> = {};
          for (const [pos, ids] of Object.entries(draft.selections)) if (valid.has(pos)) kept[pos] = ids;
          setSelected(kept);
        }
        setActivePosition(data.positions[0]?.id ?? '');
        setLoad({status: 'ready', data});
      } catch {
        if (!cancelled) setLoad({status: 'error', message: 'The ballot could not be loaded. Please check your connection.'});
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const data = load.status === 'ready' ? load.data : null;

  const rules: PositionRule[] = useMemo(() => (data?.positions ?? []).map(p => ({
    id: p.id, minSelections: p.minSelections, maxSelections: p.maxSelections, allowAbstain: p.allowAbstain,
  })), [data]);
  const refs: CandidateRef[] = useMemo(() => (data?.candidates ?? []).map(c => ({
    id: c.id, positionIds: c.positionIds, approved: true,
  })), [data]);
  const problems = useMemo(() => (data ? validateBallot(rules, refs, selected) : []), [data, rules, refs, selected]);

  // Selections are kept in this browser tab only (session storage) so the review page can read them.
  useEffect(() => {
    if (data) saveDraft({electionId: data.election.id, selections: selected});
  }, [data, selected]);

  function verify() {
    const id = studentId.trim();
    if (id.length < 3) { setHint('Enter your Student ID to continue.'); return; }
    try { sessionStorage.setItem(SESSION_KEY, id.slice(0, 60)); } catch { /* the verify page asks again */ }
    router.push('/student/verify');
  }

  if (load.status === 'loading') {
    return <Loader label="Loading your ballot…" />;
  }
  if (load.status === 'error') {
    return <div className="vnp"><div className="vnp-wrap vnp-status"><p role="alert">{load.message}</p></div></div>;
  }

  const positions = data?.positions ?? [];
  const candidates = data?.candidates ?? [];
  const active = positions.find(p => p.id === activePosition) ?? positions[0];
  const activeCandidates = active ? candidates.filter(c => c.positionIds.includes(active.id)) : [];
  const selectedCount = positions.filter(p => (selected[p.id]?.length ?? 0) > 0).length;
  const clock = data ? countdown(data.election.endsAt, now) : null;
  const locked = !data || !data.open || data.issued || !data.votingEnabled;
  const activeStep = data ? 1 : 0;

  // The review button stays visible after verification; pressing it explains anything still missing.
  const missing = positions.filter(p => problems.some(x => x.positionId === p.id)).map(p => p.title);
  const blockedReason = !data ? ''
    : !data.open ? 'Voting is not open for this election right now.'
    : data.issued ? 'You have already received your ballot for this election.'
    : !data.votingEnabled ? 'Online voting is not open yet, so ballot review is turned off.'
    : missing.length ? `Check your selection for: ${missing.join(', ')}.` : '';

  function toggle(p: Position, candidateId: string) {
    setReviewHint('');
    const cur = selected[p.id] ?? [];
    let next: string[];
    if (cur.includes(candidateId)) next = cur.filter(x => x !== candidateId);
    else if (p.maxSelections === 1) next = [candidateId];
    else if (cur.length < p.maxSelections) next = [...cur, candidateId];
    else { setPickHint(`You can select up to ${p.maxSelections} candidates for ${p.title}. Deselect one first.`); return; }
    setPickHint('');
    setSelected(prev => ({...prev, [p.id]: next}));
  }

  function review() {
    if (!data) return;
    if (blockedReason) { setReviewHint(blockedReason); return; }
    router.push('/vote/review');
  }

  return (
    <div className={data ? 'vnp vnp-selecting' : 'vnp'}>
      {/* ---------- Hero ---------- */}
      <section className="vnp-hero">
        <HeroImage slot="vote-now" src={cms.image} />
        {data && <span className="vnp-ballot-box" aria-hidden="true"><i><Check size={26} strokeWidth={4} /></i><b>VOTE</b></span>}
        <div className="vnp-wrap vnp-hero-grid">
          <div className="vnp-hero-copy">
            <p className="vnp-kicker">{data ? data.election.title : 'Your School Election'}</p>
            <h1>{cms.title || <>Vote <span>Now</span></>}</h1>
            <p className="vnp-lead">{cms.intro || <>Choose today. A brighter tomorrow.</>}</p>
            <p className="vnp-sub">Select your student leaders and help shape a stronger, more united school community.</p>
          </div>
        </div>
      </section>

      <div className="vnp-wrap">
        {/* ---------- Progress stepper ---------- */}
        <ol className="vnp-stepper" aria-label="Voting progress">
          {steps.map((s, i) => (
            <li key={s} className={i === activeStep ? 'vnp-step is-active' : 'vnp-step'}>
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
                <p>{data ? 'Your identity has been verified.' : 'Enter your Student ID to start voting.'}</p>
              </div>
            </div>

            <label className="vnp-label" htmlFor="vnp-student-id">Student ID</label>
            <div className="vnp-input">
              <UserRound size={18} />
              <input
                id="vnp-student-id"
                value={data ? data.profile.studentCode : studentId}
                placeholder="e.g. 2026-00125"
                autoComplete="off"
                spellCheck={false}
                readOnly={!!data}
                onChange={e => { setStudentId(e.target.value); setHint(''); }}
                onKeyDown={e => { if (!data && e.key === 'Enter') verify(); }}
              />
              {data && <CircleCheck size={18} className="vnp-input-ok" />}
            </div>
            {hint && <p className="vnp-hint" role="alert">{hint}</p>}
            {data
              ? <button type="button" className="vnp-btn-primary" disabled>Verified</button>
              : <button type="button" className="vnp-btn-primary" onClick={verify}>Verify Student ID</button>}

            <div className="vnp-or"><span>or</span></div>
            <QrScanButton className="vnp-btn-outline" onScan={id => {
              try { sessionStorage.setItem(SESSION_KEY, id); } catch { /* the verify page asks again */ }
              router.push('/student/verify');
            }} />

            {data ? (
              <div className="vnp-verified">
                <div className="vnp-verified-head">
                  <span className="vnp-check-lg"><Check size={22} strokeWidth={3} /></span>
                  <div>
                    <strong>Identity Verified!</strong>
                    <p>Welcome, <b>{data.profile.fullName}</b></p>
                  </div>
                </div>
                <dl>
                  <div><dt>Student ID</dt><dd>{data.profile.studentCode}</dd></div>
                  <div><dt>Grade Level</dt><dd>{data.profile.grade || '—'}</dd></div>
                  <div><dt>Section</dt><dd>{data.profile.section || '—'}</dd></div>
                  <div><dt>Status</dt><dd>{data.issued ? 'Ballot already received' : 'Eligible to Vote'}</dd></div>
                </dl>
              </div>
            ) : (
              <div className="vnp-unverified">
                <Info size={16} />
                <div>
                  <strong>Not verified yet</strong>
                  <p>You will be asked to confirm your identity with a one-time code sent to your school email.</p>
                </div>
              </div>
            )}

            {data && (
              <div className="vnp-notyou">
                <Info size={18} />
                <div>
                  <strong>Not you?</strong>
                  <Link href="/student/verify">Use a different Student ID</Link>
                </div>
              </div>
            )}
          </aside>

          {/* Center: election header, positions, candidates */}
          <main className="vnp-center">
            <section className="vnp-card vnp-election">
              <div className="vnp-election-main">
                <span className="vnp-icon-soft"><Users size={24} /></span>
                <div>
                  <div className="vnp-election-title">
                    <h2>{data ? data.election.title : 'Election'}</h2>
                    {data && (
                      <span className={data.open ? 'vnp-badge-ongoing' : 'vnp-badge-closed'}>
                        {data.open ? 'Ongoing' : 'Closed'}
                      </span>
                    )}
                  </div>
                  <p><CalendarDays size={15} /> {data ? dateRange(data.election.startsAt, data.election.endsAt) : 'Verify to see the election dates'}</p>
                  <p><ClipboardCheck size={15} /> {data ? `${candidates.length} approved candidates` : 'Eligible students only'}</p>
                </div>
              </div>
              <div className="vnp-countdown">
                <span>Voting Ends In</span>
                <div>
                  {countdownLabels.map((label, i) => (
                    <div key={label}><b>{clock ? clock[i] : '--'}</b><small>{label}</small></div>
                  ))}
                </div>
              </div>
            </section>

            <section className="vnp-card vnp-positions">
              <div className="vnp-block">
              <div className="vnp-card-head">
                <span className="vnp-icon-lg"><Users size={22} /></span>
                <div>
                  <h2>Select a Position</h2>
                  <p>Choose a position to view the candidates running for it.</p>
                </div>
              </div>

              {!data && <p className="vnp-empty">Verify your Student ID to see your ballot.</p>}
              {data && positions.length === 0 && <p className="vnp-empty">No positions have been published yet.</p>}

              {positions.length > 0 && (
                <div className="vnp-tabs" role="tablist" aria-label="Positions">
                  {positions.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      role="tab"
                      aria-selected={active?.id === p.id}
                      className={active?.id === p.id ? 'vnp-tab is-active' : 'vnp-tab'}
                      onClick={() => setActivePosition(p.id)}
                    >
                      {p.title}
                    </button>
                  ))}
                </div>
              )}

              </div>
              <div className="vnp-block">
              {active && (
                <div className="vnp-cands-head">
                  <h3>Candidates for <span>{active.title}</span></h3>
                  <small>{active.maxSelections === 1 ? 'Select 1 candidate' : `Select up to ${active.maxSelections}`}</small>
                  {active.minSelections > 0 && <span className="vnp-required">Required</span>}
                </div>
              )}
              {pickHint && <p className="vnp-hint" role="status">{pickHint}</p>}
              {active && activeCandidates.length === 0 && (
                <p className="vnp-empty">No approved candidates are listed for this position yet.</p>
              )}

              <div className="vnp-cands">
                {active && activeCandidates.map((c, i) => {
                  const isSel = (selected[active.id] ?? []).includes(c.id);
                  return (
                    <article key={c.id} className={isSel ? 'vnp-cand is-selected' : 'vnp-cand'}>
                      <div className="vnp-cand-photo" style={{background: CARD_TINTS[i % CARD_TINTS.length]}}>
                        {c.photoUrl
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={c.photoUrl} alt={c.name} className="vnp-cand-img" loading="lazy" />
                          : <span className="vnp-cand-initials" aria-hidden="true">{initials(c.name)}</span>}
                        <span className="vnp-cand-num">#{c.candidateNumber}</span>
                        {isSel && <span className="vnp-cand-check"><Check size={16} strokeWidth={3} /></span>}
                      </div>
                      <h4>{c.name}</h4>
                      <p className="vnp-party">{c.party || '\u00a0'}</p>
                      {c.slogan && <p className="vnp-slogan">&ldquo;{c.slogan}&rdquo;</p>}
                      <button
                        type="button"
                        className={isSel ? 'vnp-select-btn is-on' : 'vnp-select-btn'}
                        onClick={() => toggle(active, c.id)}
                        aria-pressed={isSel}
                        disabled={locked}
                      >
                        {isSel ? <><CircleCheck size={17} /> Selected</> : <><span className="vnp-radio" /> Select Candidate</>}
                      </button>
                    </article>
                  );
                })}
              </div>

              {data && !data.open && <p className="vnp-notice">Voting is not open for this election right now.</p>}
              {data && data.issued && <p className="vnp-notice">You have already received your ballot for this election. Thank you for voting.</p>}
              {data && !data.votingEnabled && <p className="vnp-notice">Online voting is not open yet. Your selections are saved only on this device.</p>}
              </div>
            </section>
          </main>

          {/* Right: ballot summary */}
          <aside className="vnp-card vnp-ballot">
            <div className="vnp-ballot-head">
              <div className="vnp-ballot-title">
                <span className="vnp-icon-lg"><FileText size={22} /></span>
                <h2>Your Ballot</h2>
              </div>
              <span className="vnp-count">{selectedCount} of {positions.length} selected</span>
            </div>

            {positions.length > 0 && (
              <ul className="vnp-ballot-list">
                {positions.map(p => {
                  const picks = (selected[p.id] ?? []).map(id => candidates.find(c => c.id === id)).filter(Boolean) as Candidate[];
                  return (
                    <li key={p.id}>
                      <button type="button" className="vnp-ballot-row" onClick={() => setActivePosition(p.id)}>
                        <span className={picks.length ? 'vnp-radio-sm is-on' : 'vnp-radio-sm'} />
                        <span className="vnp-ballot-text">
                          <b>{p.title}</b>
                          <small>
                            {picks.length
                              ? picks.map(c => c.name).join(', ')
                              : <><CircleCheck size={13} className="vnp-dot" /> {p.minSelections > 0 && !p.allowAbstain ? 'Required' : 'Not selected'}</>}
                          </small>
                        </span>
                        <ChevronRight size={18} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="vnp-reminder">
              <div className="vnp-reminder-head"><Lightbulb size={16} /> <b>Reminder:</b></div>
              <ul>
                <li>Select one (1) candidate per position, unless the rules say otherwise.</li>
                <li>You can review your selections before submitting.</li>
                <li>Your vote is anonymous and cannot be changed once submitted.</li>
              </ul>
            </div>

            <button type="button" className="vnp-review-btn" onClick={review} disabled={!data} aria-disabled={!data || !!blockedReason}>
              {data && <FileText size={20} className="vnp-mobile-only" />} Review My Ballot <ChevronRight size={18} />
            </button>
            {reviewHint && <p className="vnp-review-note" role="alert">{reviewHint}</p>}
          </aside>

          {/* Feature strip */}
          <section className="vnp-features" aria-label="Voting assurances">
            {data && <h2 className="vnp-mobile-only">Quick Links</h2>}
            {features.map(f => {
              const Icon = f.icon;
              const body = (
                <>
                  <span className="vnp-feature-icon"><Icon size={22} /></span>
                  <div>
                    <b>{f.title}</b>
                    <small>{f.text}</small>
                  </div>
                </>
              );
              return f.href && data
                ? <Link key={f.title} href={f.href} className="vnp-feature">{body}</Link>
                : <div key={f.title} className="vnp-feature">{body}</div>;
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
