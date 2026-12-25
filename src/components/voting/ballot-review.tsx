'use client';
import Loader from '@/components/shared/loader';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {ArrowRight, Check, CircleCheck, Facebook, FileSearch, Info, Instagram, Send, ShieldCheck, Twitter, UserRound, Users, Vote, Youtube} from 'lucide-react';
import {loadDraft, clearDraft, markSubmitted} from '@/lib/voting/ballot-draft';
import {submitBallot, resumePendingSubmission, confirmCompletion, BallotError} from '@/lib/voting/ballot-client';
import {hasPending} from '@/lib/voting/pending-submission';
import {validateBallot, type CandidateRef, type PositionRule} from '@/lib/voting/ballot-rules';
import './voting-flow.css';

type Position = {id: string; title: string; minSelections: number; maxSelections: number; allowAbstain: boolean};
type Candidate = {id: string; name: string; party: string; photoUrl: string | null; positionIds: string[]};
type BallotData = {
  votingEnabled: boolean; issued: boolean; open: boolean;
  election: {id: string; title: string; startsAt: string | null; endsAt: string | null};
  positions: Position[]; candidates: Candidate[];
};

const STEPS = ['Verify ID', 'Select Candidates', 'Review Ballot', 'Submit Vote'];
// Same links as the public site header.
const SOCIALS = [
  ['Facebook', process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK, Facebook], ['X', process.env.NEXT_PUBLIC_SOCIAL_X, Twitter],
  ['Instagram', process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM, Instagram], ['YouTube', process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE, Youtube],
] as const;
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('');
const range = (a: string | null, b: string | null) => {
  const o: Intl.DateTimeFormatOptions = {month: 'short', day: 'numeric', year: 'numeric'};
  return [a, b].map(s => (s ? new Date(s).toLocaleDateString('en-US', o) : '')).filter(Boolean).join(' - ');
};

export default function BallotReview() {
  const router = useRouter();
  const [data, setData] = useState<BallotData | null>(null);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [loadError, setLoadError] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmHint, setConfirmHint] = useState(false); // phones: tapped Submit before ticking the box
  const inFlight = useRef(false); // blocks double clicks and duplicate submissions in this tab

  // A ballot that was issued but never confirmed (dropped connection, refresh) is finished here, with the SAME token.
  // Read from session storage without a state update in an effect; the server render sees "nothing pending".
  const pendingFlag = useSyncExternalStore(() => () => {}, () => hasPending(), () => false);
  const [resumeErr, setResumeErr] = useState('');
  // Returns an error message, or '' once the submission is finished and the student was sent to the confirmation page.
  const finishPending = useCallback(async (): Promise<string> => {
    try {
      await resumePendingSubmission();
      await confirmCompletion();
      clearDraft();
      markSubmitted();
      router.replace('/vote/confirmation');
      return '';
    } catch (err) {
      return err instanceof BallotError ? err.message : 'Your submission could not be finished. Please try again.';
    }
  }, [router]);
  useEffect(() => {
    if (!pendingFlag) return;
    void finishPending().then(msg => { if (msg) setResumeErr(msg); });
  }, [pendingFlag, finishPending]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (hasPending()) return; // the session is already used up; finishPending handles this case
      const draft = loadDraft();
      if (!draft) { router.replace('/vote-now'); return; }
      try {
        const res = await fetch('/api/vote/ballot', {cache: 'no-store', credentials: 'same-origin'});
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) { router.replace('/student/verify'); return; }
        if (!res.ok) { setLoadError('Your ballot could not be loaded. Please try again.'); return; }
        const json = (await res.json()) as BallotData;
        if (json.election.id !== draft.electionId) { router.replace('/vote-now'); return; }
        setSelected(draft.selections);
        setData(json);
      } catch {
        if (!cancelled) setLoadError('Your ballot could not be loaded. Please check your connection.');
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  const rules: PositionRule[] = useMemo(() => (data?.positions ?? []).map(p => ({
    id: p.id, minSelections: p.minSelections, maxSelections: p.maxSelections, allowAbstain: p.allowAbstain,
  })), [data]);
  const refs: CandidateRef[] = useMemo(() => (data?.candidates ?? []).map(c => ({
    id: c.id, positionIds: c.positionIds, approved: true,
  })), [data]);
  const problems = useMemo(() => (data ? validateBallot(rules, refs, selected) : []), [data, rules, refs, selected]);

  const blocked = !data || !data.open || data.issued || !data.votingEnabled;
  const canSubmit = !blocked && problems.length === 0 && agreed && !submitting;
  const waitingForTick = !blocked && problems.length === 0 && !agreed;

  async function doSubmit() {
    if (!data || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      await submitBallot({
        electionId: data.election.id,
        selections: data.positions.map(p => ({positionId: p.id, candidateIds: selected[p.id] ?? []})),
      });
      // Only reached after the server confirmed the spend. Tell the server this student finished (best effort,
      // so staff see "complete"), then clear the saved choices.
      await confirmCompletion();
      clearDraft();
      markSubmitted();
      router.replace('/vote/confirmation');
    } catch (err) {
      setSubmitError(err instanceof BallotError ? err.message : 'Your vote could not be submitted. Please try again.');
      setConfirming(false);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  if (pendingFlag) {
    return (
      <div className="vf"><div className="vf-wrap">
        {resumeErr ? (
          <>
            <p className="vf-msg" role="alert">{resumeErr}</p>
            <button type="button" className="vf-btn-solid" onClick={() => { setResumeErr(''); void finishPending().then(msg => { if (msg) setResumeErr(msg); }); }}>Try again</button>
          </>
        ) : (
          <Loader label="Finishing your submission. Please keep this page open." />
        )}
      </div></div>
    );
  }
  if (loadError) return <div className="vf"><div className="vf-wrap"><p className="vf-msg" role="alert">{loadError}</p></div></div>;
  if (!data) return <Loader label="Loading your ballot…" />;

  const candidateById = new Map(data.candidates.map(c => [c.id, c]));
  const chosenCount = data.positions.filter(p => (selected[p.id] ?? []).some(id => candidateById.has(id))).length;

  return (
    <div className="vf vf-review">
      <div className="vf-social vf-m">
        {SOCIALS.map(([label, href, Icon]) => (
          <a key={label} href={href || '#'} aria-label={label} {...(href ? {target: '_blank', rel: 'noopener noreferrer'} : {})}><Icon size={19} /></a>
        ))}
      </div>
      <header className="vf-top">
        <div className="vf-brand"><span className="vf-brand-mark"><ShieldCheck size={18} /></span> School Voting</div>
        <Link className="vf-back" href="/vote-now">&larr; Back to Selection</Link>
      </header>

      <div className="vf-wrap">
        <ol className="vf-stepper" aria-label="Voting progress">
          {STEPS.map((s, i) => (
            <li key={s} className={i < 2 ? 'vf-step is-done' : i === 2 ? 'vf-step is-active' : 'vf-step'}>
              <span className="vf-step-num">{i < 2 ? <><CircleCheck size={16} className="vf-d" /><Check size={18} strokeWidth={3.5} className="vf-m" /></> : i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>

        <div className="vf-banner vf-m">
          <FileSearch size={46} strokeWidth={1.6} />
          <div>
            <h1>Review Your Ballot</h1>
            <p>Please review your selections before submitting your vote.</p>
          </div>
        </div>

        <div className="vf-head vf-d">
          <h1>Review Your Ballot</h1>
          <p>Check each choice carefully. You can change any of them until you submit.</p>
        </div>

        <div className="vf-layout">
          <section className="vf-card">
            <div className="vf-card-head vf-d">
              <h2>Your selections</h2>
              <span>{chosenCount} of {data.positions.length} positions selected</span>
            </div>
            <h2 className="vf-card-title vf-m"><Vote size={24} /> Your Selection</h2>
            <div className="vf-election">
              <div>
                <strong>{data.election.title}</strong>
                <div className="vf-sub">{range(data.election.startsAt, data.election.endsAt)}</div>
              </div>
              <span className="vf-badge">{data.open ? 'Ongoing' : 'Closed'}</span>
            </div>

            <table className="vf-table">
              <thead><tr><th>Position</th><th><span className="vf-d">Your Selection</span><span className="vf-m">Your Choice</span></th><th><span className="sr-only">Edit</span></th></tr></thead>
              <tbody>
                {data.positions.map((p, index) => {
                  const picks = (selected[p.id] ?? []).map(id => candidateById.get(id)).filter(Boolean) as Candidate[];
                  return (
                    <tr key={p.id}>
                      <td>{index === 0 ? <UserRound size={24} className="vf-pos-icon vf-m" /> : <Users size={24} className="vf-pos-icon vf-m" />}<span>{p.title}</span></td>
                      <td>
                        {picks.length === 0 && <span className="vf-sub">No selection (abstained)</span>}
                        {picks.map(c => (
                          <div key={c.id} className="vf-who">
                            <span className="vf-avatar">
                              {c.photoUrl ? <img src={c.photoUrl} alt="" /> : initials(c.name)}
                            </span>
                            <span><strong>{c.name}</strong><div className="vf-party">{c.party}</div></span>
                          </div>
                        ))}
                      </td>
                      <td><Link className="vf-edit" href="/vote-now">Edit</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {problems.length > 0 && (
              <p className="vf-msg" role="alert">Some positions need attention. Go back and complete them to continue.</p>
            )}
            {data.issued && <p className="vf-info">You have already received your ballot for this election.</p>}
            {!data.open && <p className="vf-info">Voting is not open for this election right now.</p>}
            {!data.votingEnabled && <p className="vf-info">Online voting is not open yet. Your ballot has not been submitted.</p>}
          </section>

          <aside className="vf-card">
            <h3><span className="vf-alert vf-m" aria-hidden="true">!</span>Important Reminders</h3>
            <ul className="vf-reminders" style={{marginTop: 12}}>
              <li>Review all your selections carefully.</li>
              <li>You can still go back and edit your choices.</li>
              <li>Once submitted, your ballot cannot be changed.</li>
              <li>Your vote will be recorded anonymously.</li>
              <li>Make sure you are ready to confirm your vote.</li>
            </ul>

            <label className="vf-confirm">
              <input type="checkbox" checked={agreed} onChange={e => { setAgreed(e.target.checked); setConfirmHint(false); }} disabled={blocked} />
              <span>I confirm that I have reviewed my ballot and I am ready to submit my vote.</span>
            </label>

            {submitError && <p className="vf-msg" role="alert">{submitError}</p>}

            {confirmHint && <p className="vf-hint vf-m" role="alert">Tick the box above to confirm before submitting.</p>}
            <div onClick={() => { if (waitingForTick) setConfirmHint(true); }}>
              <button
                type="button"
                className={waitingForTick ? 'vf-submit is-waiting' : 'vf-submit'}
                disabled={!canSubmit}
                onClick={() => setConfirming(true)}
              >
                <Send size={20} className="vf-m" /> Submit My Vote <ArrowRight size={20} className="vf-m" />
              </button>
            </div>
            <p className="vf-sub vf-note" style={{marginTop: 10, display: 'flex', gap: 6, alignItems: 'center'}}>
              <Info size={14} /> Your vote is recorded without your name or student ID.
            </p>
          </aside>
        </div>
      </div>

      {confirming && (
        <div className="vf-modal-bg" role="dialog" aria-modal="true" aria-labelledby="vf-confirm-title">
          <div className="vf-modal">
            <h3 id="vf-confirm-title">Submit your vote now?</h3>
            <p className="vf-sub" style={{marginTop: 8}}>
              This cannot be undone. Your ballot will be recorded anonymously and you will not be able to change it.
            </p>
            <div className="vf-modal-actions">
              <button type="button" className="vf-btn-outline" onClick={() => setConfirming(false)} disabled={submitting}>
                Go back
              </button>
              <button type="button" className="vf-btn-solid" onClick={doSubmit} disabled={submitting}>
                {submitting ? 'Submitting...' : 'Yes, submit my vote'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
