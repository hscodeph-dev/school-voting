'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useState} from 'react';
import {
  BookOpen, Check, ChevronDown, CircleCheck, CircleHelp, Database, EyeOff, Headset,
  Info, Lightbulb, Lock, Mail, Search, ShieldCheck, Users,
} from 'lucide-react';
import './how-to-vote-page.css';

const steps = [
  {title: 'Enter Your Student ID', text: 'Go to the Vote Now page and enter your school-issued Student ID.'},
  {title: 'Verify Your Identity', text: 'Complete the additional verification step (e.g. code sent to your school email).'},
  {title: 'Confirm Your Information', text: 'Your registered name and details will be displayed. Confirm that it\u2019s you.'},
  {title: 'Select Your Candidates', text: 'View the list of candidates and choose your preferred candidates for each position.'},
  {title: 'Review Your Ballot', text: 'Check your selections before submitting. You can go back and edit if needed.'},
  {title: 'Submit Your Vote', text: 'Click the submit button to finalize your ballot. Your vote will be recorded anonymously.'},
];

const reminders = [
  'Only use your own Student ID.',
  'Make sure your ID is registered in the school database.',
  'Complete the identity verification step.',
  'Review your ballot before submitting.',
  'You can only vote once per election.',
  'Your vote is anonymous and cannot be traced back to you.',
  'If your Student ID is not recognized, contact the election organizer.',
  'Always vote before the deadline.',
];

const privacy = [
  {icon: Lock, title: 'Anonymous Voting', text: 'Your vote is not linked to your identity.'},
  {icon: Database, title: 'Secure System', text: 'Your information is protected with advanced security measures.'},
  {icon: EyeOff, title: 'No Individual Tracking', text: 'Administrators cannot see who you voted for.'},
];

const faqs = [
  {q: 'Do I need to create an account to vote?', a: 'No. Students vote using their school-issued Student ID and the verification step. Contact your organizer if you are unsure.'},
  {q: 'What if my Student ID is not recognized?', a: 'Contact your authorized election organizer so they can check your registration in the school database.'},
  {q: 'Can I change my vote after submitting?', a: 'Once a vote is submitted it is final. Review your ballot carefully before you submit it.'},
  {q: 'Is my vote really anonymous?', a: 'Your vote is not linked to your identity. Administrators cannot see who you voted for.'},
  {q: 'What if I already voted but I want to vote again?', a: 'Each student can vote only once per election. Contact your organizer if you believe there is a problem with your record.'},
  {q: 'Who can I contact if I have problems?', a: 'Reach out to your authorized School Election Organizer through the Contact Us page.'},
];

function StepIllustration({index}:{index:number}) {
  if (index === 0) {
    return (
      <div className="htv-illu htv-illu-laptop" aria-hidden="true">
        <div className="htv-screen">
          <span className="htv-screen-label">Student ID</span>
          <span className="htv-screen-input">2026-00125</span>
          <span className="htv-screen-btn">Verify Student ID</span>
        </div>
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="htv-illu htv-illu-verify" aria-hidden="true">
        <div className="htv-envelope-wrap">
          <Mail size={34} className="htv-envelope" />
          <span className="htv-dot" />
        </div>
        <div className="htv-code-panel">
          <span>Enter Verification Code</span>
          <div className="htv-codes">
            {['1', '2', '3', '4', '5', '6'].map(n => <b key={n}>{n}</b>)}
          </div>
        </div>
      </div>
    );
  }
  if (index === 2) {
    return (
      <div className="htv-illu htv-illu-identity" aria-hidden="true">
        <div className="htv-id-card">
          <span className="htv-avatar"><Users size={20} /></span>
          <div>
            <strong>Juan Dela Cruz</strong>
            <small>Student ID: 2026-00125</small>
            <small>Grade: Grade 12</small>
            <small>Section: STEM-A</small>
          </div>
          <span className="htv-tick"><Check size={12} /></span>
        </div>
        <span className="htv-confirm-btn"><Check size={14} /> Yes, This Is Me</span>
      </div>
    );
  }
  if (index === 3) {
    return (
      <div className="htv-illu htv-illu-candidates" aria-hidden="true">
        {[true, false, false].map((checked, i) => (
          <div className="htv-cand-row" key={i}>
            <span className={checked ? 'htv-check on' : 'htv-check'}>{checked && <Check size={12} />}</span>
            <span className="htv-cand-avatar"><Users size={14} /></span>
            <span className="htv-cand-lines"><i /><i /></span>
          </div>
        ))}
      </div>
    );
  }
  if (index === 4) {
    return (
      <div className="htv-illu htv-illu-review" aria-hidden="true">
        <div className="htv-doc">
          {[0, 1, 2].map(i => (
            <div className="htv-doc-line" key={i}>
              <Check size={11} />
              <span />
            </div>
          ))}
        </div>
        <span className="htv-magnifier"><Search size={40} /></span>
      </div>
    );
  }
  return (
    <div className="htv-illu htv-illu-submit" aria-hidden="true">
      <div className="htv-ballot-box">
        <span className="htv-ballot-check"><Check size={20} /></span>
      </div>
      <span className="htv-submit-btn">Submit Vote</span>
    </div>
  );
}

export default function HowToVotePage() {
  const [openFaq, setOpenFaq] = useState(-1);

  return (
    <div className="htv">
      {/* ---------- Hero ---------- */}
      <section className="htv-hero">
        <div className="htv-wrap htv-hero-grid">
          <div className="htv-hero-copy">
            <p className="htv-kicker">How to Vote</p>
            <h1>Your Voice Matters.</h1>
            <p className="htv-lead">A simple, secure, and fair way to vote.</p>
            <p className="htv-sub">Follow these easy steps to cast your vote and help shape a brighter future for our school.</p>
            <ul className="htv-badges">
              <li>
                <span className="htv-badge-icon"><ShieldCheck size={22} /></span>
                <span><b>Secure</b><small>Your identity is verified</small></span>
              </li>
              <li>
                <span className="htv-badge-icon"><Users size={22} /></span>
                <span><b>Simple</b><small>No account needed</small></span>
              </li>
              <li>
                <span className="htv-badge-icon"><Lock size={22} /></span>
                <span><b>Anonymous</b><small>Your vote is always private</small></span>
              </li>
            </ul>
          </div>

          <div className="htv-hero-art" aria-hidden="true">
            <Image
              src="/images/how-to-vote/hero.jpg"
              alt=""
              fill
              priority
              sizes="(max-width: 900px) 100vw, 55vw"
              className="htv-hero-photo"
            />
            <span className="htv-handwrite">Informed<br />Students<br />Stronger<br />Tomorrows</span>
            <blockquote className="htv-quote">
              <span className="htv-quote-mark">&ldquo;</span>
              <p>Be the change<br />in your school.<br />Vote with purpose.</p>
            </blockquote>
          </div>
        </div>
      </section>

      <div className="htv-wrap">
        {/* ---------- Step-by-step guide ---------- */}
        <section className="htv-guide">
          <div className="htv-guide-head">
            <div className="htv-guide-title">
              <span className="htv-guide-icon"><BookOpen size={26} /></span>
              <div>
                <h2>Step-by-Step Guide</h2>
                <p>Follow these steps to successfully cast your vote.</p>
              </div>
            </div>
            <div className="htv-trouble">
              <span>Have trouble voting?</span>
              <Link href="/contact-us" className="htv-btn-ghost">
                <Headset size={18} /> Contact Election Organizer
              </Link>
            </div>
          </div>

          <ol className="htv-steps">
            {steps.map((s, i) => (
              <li className="htv-step" key={s.title}>
                <div className="htv-step-head">
                  <span className="htv-step-num">{i + 1}</span>
                  <h3>{s.title}</h3>
                </div>
                <p>{s.text}</p>
                <StepIllustration index={i} />
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- Reminders / Privacy / FAQ ---------- */}
        <section className="htv-bottom">
          <div className="htv-panel htv-reminders">
            <h2><Lightbulb size={22} /> Important Reminders</h2>
            <ul>
              {reminders.map(r => (
                <li key={r}><CircleCheck size={16} /> <span>{r}</span></li>
              ))}
            </ul>
            <p className="htv-note"><Info size={18} /> Let&rsquo;s keep the election fair and honest for everyone!</p>
          </div>

          <div className="htv-panel htv-privacy">
            <h2><ShieldCheck size={22} /> Your Privacy is Protected</h2>
            <p className="htv-privacy-sub">We are committed to a safe and fair election.</p>
            <ul>
              {privacy.map(p => {
                const Icon = p.icon;
                return (
                  <li key={p.title}>
                    <span className="htv-privacy-icon"><Icon size={22} /></span>
                    <span><b>{p.title}</b><small>{p.text}</small></span>
                  </li>
                );
              })}
            </ul>
            <p className="htv-note htv-note-green"><CircleCheck size={18} /> Vote with confidence. Your privacy matters!</p>
          </div>

          <div className="htv-panel htv-faq">
            <div className="htv-faq-head">
              <h2><CircleHelp size={22} /> Frequently Asked Questions</h2>
              <Link href="/faq" className="htv-view-all">View All FAQs &rarr;</Link>
            </div>
            <div className="htv-faq-list">
              {faqs.map((f, i) => {
                const open = openFaq === i;
                return (
                  <div className="htv-faq-item" key={f.q}>
                    <button
                      type="button"
                      className="htv-faq-q"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? -1 : i)}
                    >
                      <span>{f.q}</span>
                      <ChevronDown size={18} className={open ? 'htv-chev open' : 'htv-chev'} />
                    </button>
                    {open && <p className="htv-faq-a">{f.a}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
