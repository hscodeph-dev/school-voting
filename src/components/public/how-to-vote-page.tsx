'use client';
import {useSiteContent} from '@/lib/use-site-content';
import Image from 'next/image';
import Link from 'next/link';
import {useState, type ComponentType} from 'react';
import {
  ArrowRight, BookOpen, ChevronDown, CircleCheck, CircleHelp, Database, EyeOff, Headset,
  Info, Lightbulb, Lock, Shield, ShieldCheck, Users,
} from 'lucide-react';
import './how-to-vote-page.css';
import './how-to-vote-mobile.css';
import HeroImage from './hero-image';

type Icon = ComponentType<{size?: number}>;

const BADGES: {icon: Icon; title: string; text: string}[] = [
  {icon: ShieldCheck, title: 'Secure', text: 'Your identity is verified'},
  {icon: Users, title: 'Simple', text: 'No account needed'},
  {icon: Lock, title: 'Anonymous', text: 'Your vote is always private'},
];

const STEPS: {title: string; text: string; img: string}[] = [
  {title: 'Enter Your Student ID', text: 'Go to the Vote Now page and enter your school-issued Student ID.', img: '/how-to-vote/step1-laptop.png'},
  {title: 'Verify Your Identity', text: 'Complete the additional verification step (e.g. code sent to your school email).', img: '/how-to-vote/step2-verify.png'},
  {title: 'Confirm Your Information', text: 'Your registered name and details will be displayed. Confirm that it’s you.', img: '/how-to-vote/step3-identity.png'},
  {title: 'Select Your Candidates', text: 'View the list of candidates and choose your preferred candidates for each position.', img: '/how-to-vote/step4-candidates.png'},
  {title: 'Review Your Ballot', text: 'Check your selections before submitting. You can go back and edit if needed.', img: '/how-to-vote/step5-review.png'},
  {title: 'Submit Your Vote', text: 'Click the submit button to finalize your ballot. Your vote will be recorded anonymously.', img: '/how-to-vote/step6-submit.png'},
];

const REMINDERS = [
  'Only use your own Student ID.',
  'Make sure your ID is registered in the school database.',
  'Complete the identity verification step.',
  'Review your ballot before submitting.',
  'You can only vote once per election.',
  'Your vote is anonymous and cannot be traced back to you.',
  'If your Student ID is not recognized, contact the election organizer.',
  'Always vote before the deadline.',
];

const PRIVACY: {icon: Icon; title: string; text: string}[] = [
  {icon: Lock, title: 'Anonymous Voting', text: 'Your vote is not linked to your identity.'},
  {icon: Database, title: 'Secure System', text: 'Your information is protected with advanced security measures.'},
  {icon: EyeOff, title: 'No Individual Tracking', text: 'Administrators cannot see who you voted for.'},
];

const FAQS = [
  {q: 'Do I need to create an account to vote?', a: 'No. Students vote using their school-issued Student ID and the verification step. Contact your organizer if you are unsure.'},
  {q: 'What if my Student ID is not recognized?', a: 'Contact your authorized election organizer so they can check your registration in the school database.'},
  {q: 'Can I change my vote after submitting?', a: 'Once a vote is submitted it is final. Review your ballot carefully before you submit it.'},
  {q: 'Is my vote really anonymous?', a: 'Your vote is not linked to your identity. Administrators cannot see who you voted for.'},
  {q: 'What if I already voted but I want to vote again?', a: 'Each student may vote only once per election. If you believe there is a problem, contact the election organizer.'},
  {q: 'Who can I contact if I have problems?', a: 'Contact the School Election Organizer through the Contact Us page.'},
];

export default function HowToVotePage() {
  const cms = useSiteContent('page:how-to-vote');
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  return (
    <div className="htv">
      {/* Hero: photo at its natural size on the right; handwriting is positioned in photo coordinates. */}
      <section className="htv-hero">
        <HeroImage slot="how-to-vote" src={cms.image} />
        <div className="htv-wrap htv-hero-grid">
          <BallotArt />
          <div className="htv-hero-copy">
            <p className="htv-kicker">How to Vote</p>
            <h1>{cms.title || <>Your Voice <span>Matters.</span></>}</h1>
            <p className="htv-sub">{cms.intro || <>A simple, secure, and fair way to vote.</>}</p>
            <p className="htv-lead">Follow these easy steps to cast your vote and help shape a brighter future for our school.</p>
            <ul className="htv-badges">
              {BADGES.map(({icon: I, title, text}) => (
                <li key={title}>
                  <span className="htv-badge-icon"><I size={22} /></span>
                  <div><b>{title}</b><small>{text}</small></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="htv-wrap htv-body">
        {/* Step-by-step guide */}
        <section className="htv-guide">
          <header className="htv-guide-head">
            <span className="htv-guide-icon"><BookOpen size={24} /></span>
            <div>
              <h2>Step-by-Step Guide</h2>
              <p>Follow these steps to successfully cast your vote.</p>
            </div>
            <div className="htv-trouble">
              <span>Have trouble voting?</span>
              <Link href="/contact-us" className="htv-organizer-btn"><Headset size={18} /> Contact Election Organizer</Link>
            </div>
          </header>
          <ol className="htv-steps">
            {STEPS.map((s, i) => (
              <li className="htv-step" key={s.title}>
                <div className="htv-step-head">
                  <span className="htv-step-num">{i + 1}</span>
                  <h3>{s.title}</h3>
                </div>
                <p>{s.text}</p>
                <div className="htv-step-img">
                  <Image src={s.img} alt="" width={200} height={130} className="htv-step-art" />
                </div>
                {i < STEPS.length - 1 && <span className="htv-arrow" aria-hidden="true"><ArrowRight size={18} /></span>}
              </li>
            ))}
          </ol>
        </section>

        {/* Reminders / privacy / FAQ */}
        <section className="htv-bottom">
          <div className="htv-panel htv-reminders">
            <h2><Lightbulb size={22} /> Important Reminders</h2>
            <ul className="htv-check-list">
              {REMINDERS.map((r) => <li key={r}><CircleCheck size={17} /><span>{r}</span></li>)}
            </ul>
            <p className="htv-note"><Info size={18} /> Let’s keep the election fair and honest for everyone!</p>
          </div>

          <div className="htv-panel htv-privacy">
            <h2><Shield size={22} /> Your Privacy is Protected</h2>
            <p className="htv-privacy-sub">We are committed to a safe and fair election.</p>
            <ul className="htv-privacy-list">
              {PRIVACY.map(({icon: I, title, text}) => (
                <li key={title}>
                  <span className="htv-privacy-icon"><I size={22} /></span>
                  <div><b>{title}</b><small>{text}</small></div>
                </li>
              ))}
            </ul>
            <p className="htv-note htv-note-green"><CircleCheck size={18} /> Vote with confidence. Your privacy matters!</p>
          </div>

          <div className="htv-panel htv-faq">
            <header className="htv-faq-head">
              <h2><CircleHelp size={22} /> Frequently Asked Questions</h2>
              <Link href="/faq" className="htv-view-all">View All FAQs <ArrowRight size={15} /></Link>
            </header>
            <ul className="htv-faq-list">
              {FAQS.map((f, i) => {
                const open = openFaq === i;
                return (
                  <li key={f.q} className="htv-faq-item">
                    <button type="button" className="htv-faq-q" aria-expanded={open} aria-controls={`htv-faq-${i}`} onClick={() => setOpenFaq(open ? null : i)}>
                      <span>{f.q}</span>
                      <ChevronDown size={18} className={open ? 'htv-chev open' : 'htv-chev'} />
                    </button>
                    {open && <p className="htv-faq-a" id={`htv-faq-${i}`}>{f.a}</p>}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

/** Ballot box drawing, shown on phones only. */
function BallotArt() {
  return (
    <svg className="htv-ballot" viewBox="0 0 160 170" aria-hidden="true" focusable="false">
      <path d="M22 62l-12-9M30 50l-7-14M16 76l-14-3" stroke="#0866f5" strokeWidth="5" strokeLinecap="round" />
      <path d="M48 36l48 6-7 58-48-6z" fill="#fff" stroke="#cfe0fa" strokeWidth="2" />
      <path d="M58 64l10 10 16-20" fill="none" stroke="#0866f5" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M84 40c8-12 24-18 40-14l10 24c-12 2-22 6-30 4l-14-6c-6-2-9-5-6-8z" fill="#f4bd94" />
      <path d="M120 18l40-12v46l-30 8z" fill="#123a8c" />
      <path d="M14 98l12-14h108l12 14z" fill="#3b8bf5" />
      <path d="M44 92h68" stroke="#0a2a6b" strokeWidth="5" strokeLinecap="round" />
      <rect x="14" y="98" width="132" height="14" fill="#1f6fe8" />
      <path d="M22 112h116v52a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5z" fill="#0b58cf" />
      <text x="80" y="148" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="800">VOTE</text>
    </svg>
  );
}
