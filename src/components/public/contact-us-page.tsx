'use client';
import Link from 'next/link';
import {useRef, useState, type FormEvent} from 'react';
import {
  ChevronRight, CircleAlert, CircleCheck, CircleHelp, Clock, Facebook, Headset, Mail,
  MapPin, MessageCircle, Phone, Send, ShieldCheck, User, Users, IdCard,
} from 'lucide-react';
import {SUPPORT_CONCERN_TYPES, supportRequestSchema} from '@/lib/support-request';
import './contact-us-page.css';

type Fields = {name: string; studentId: string; email: string; concernType: string; message: string};
type FieldErrors = Partial<Record<keyof Fields, string>>;
type Notice = {type: 'success' | 'error'; text: string} | null;

const EMPTY_FIELDS: Fields = {name: '', studentId: '', email: '', concernType: '', message: ''};
const MAX_MESSAGE = 500;

// Organizer details supplied for this page. Replace the phone placeholder with the real number before launch.
const ORGANIZER = {
  name: 'Mr. Ramil J. Ragueño',
  position: 'School Election Coordinator',
  office: 'Student Affairs Office',
  school: 'San Isidro National High School',
  phone: '09XX-XXX-XXXX',
  email: 'elections@school.edu.ph',
  room: 'Room 102, Main Building',
  hours: 'Mon – Fri, 8:00 AM – 5:00 PM',
};
const SCHOOL_ADDRESS = '123 Education St., San Isidro, Taguig City, Metro Manila';
const GENERAL_EMAIL = 'info@school.edu.ph';
const MESSENGER_URL = 'https://m.me/VoteSphere.SINHS';
const FACEBOOK_URL = process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || '';

const FAQS = [
  {q: 'What if my Student ID is not recognized?', a: 'Send a message with this form, or contact the School Election Organizer at the Student Affairs Office.'},
  {q: 'Do I need to create an account to vote?', a: 'Accounts are not yet required. Official voting instructions will be posted on this site when voting opens.'},
  {q: 'Can I change my vote after submitting?', a: 'The School Election Organizer will confirm the final ballot rules before voting opens.'},
  {q: 'Is my vote really anonymous?', a: 'Ballot privacy depends on a design that is still under independent review.'},
  {q: 'How will I know if my vote was successful?', a: 'A confirmation will be shown after you submit, once voting is enabled.'},
  {q: 'Who can I contact if I have other concerns?', a: 'Use the form above or the General Inquiries email to reach the School Election Organizer.'},
];

export default function ContactUsPage() {
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false); // blocks duplicate submits before React re-renders
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const setField = (key: keyof Fields) => (value: string) => {
    setFields((f) => ({...f, [key]: value}));
    setErrors((e) => ({...e, [key]: undefined}));
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) return;

    const parsed = supportRequestSchema.safeParse(fields);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Fields;
        next[key] ??= issue.message;
      }
      setErrors(next);
      setNotice({type: 'error', text: 'Please fix the highlighted fields and try again.'});
      return;
    }

    setErrors({});
    setNotice(null);
    sendingRef.current = true;
    setSending(true);
    try {
      const res = await fetch('/api/support-requests', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(parsed.data),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({type: 'error', text: body.error || 'Your message could not be sent. Please try again.'});
        return;
      }
      setFields(EMPTY_FIELDS);
      setNotice({type: 'success', text: 'Thank you. Your message has been sent to the School Election Organizer.'});
    } catch {
      setNotice({type: 'error', text: 'Network error. Check your connection and try again.'});
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <div className="cu">
      {/* A. Hero */}
      <section className="cu-hero">
        <div className="cu-wrap cu-hero-grid">
          <div className="cu-hero-copy">
            <p className="cu-kicker">Contact Us</p>
            <h1>We’re Here to Help</h1>
            <h2 className="cu-lead">Have questions or need assistance?</h2>
            <p className="cu-sub">
              The School Election Organizer is ready to assist with student ID verification, voting,
              and other election-related inquiries.
            </p>
            <ul className="cu-highlights">
              <li>
                <span className="cu-icon"><Headset size={22} /></span>
                <span><b>Get Support</b><small>Fast and reliable assistance</small></span>
              </li>
              <li>
                <span className="cu-icon"><Users size={22} /></span>
                <span><b>For All Students</b><small>Your concerns matter</small></span>
              </li>
              <li>
                <span className="cu-icon"><ShieldCheck size={22} /></span>
                <span><b>A Fairer Election</b><small>Together for a better school</small></span>
              </li>
            </ul>
          </div>
          <div className="cu-hero-art" aria-hidden="true">
            {/* Drop the school building photo into public/ and set it as this element's background. */}
            <p className="cu-script">Your questions,<br />our support.<br />A better school.</p>
            <blockquote className="cu-quote">
              <span className="cu-quote-mark">“</span>
              <p>Be informed.<br />Be involved.<br />Make a difference.</p>
            </blockquote>
          </div>
        </div>
      </section>

      {/* B + C. Main two-column layout */}
      <div className="cu-wrap cu-main">
        <div className="cu-col">
          <form className="cu-card" onSubmit={handleSubmit} noValidate aria-busy={sending}>
            <header className="cu-card-head">
              <span className="cu-icon"><Mail size={22} /></span>
              <div>
                <h2>Send Us a Message</h2>
                <p>Fill out the form below and we’ll get back to you as soon as possible.</p>
              </div>
            </header>

            <div className="cu-fields">
              <Field label="Full Name" required error={errors.name} id="cu-name" icon={User}>
                <input id="cu-name" autoComplete="name" value={fields.name} placeholder="Enter your full name"
                  onChange={(e) => setField('name')(e.target.value)} disabled={sending} />
              </Field>
              <Field label="Student ID (if applicable)" error={errors.studentId} id="cu-sid" icon={IdCard}>
                <input id="cu-sid" value={fields.studentId} placeholder="e.g. 2026-00125"
                  onChange={(e) => setField('studentId')(e.target.value)} disabled={sending} />
              </Field>
              <Field label="School Email" required error={errors.email} id="cu-email" icon={Mail}>
                <input id="cu-email" type="email" autoComplete="email" value={fields.email}
                  placeholder="Enter your school email" onChange={(e) => setField('email')(e.target.value)} disabled={sending} />
              </Field>
              <Field label="Concern Type" required error={errors.concernType} id="cu-concern" icon={CircleHelp}>
                <select id="cu-concern" value={fields.concernType} onChange={(e) => setField('concernType')(e.target.value)} disabled={sending}>
                  <option value="" disabled>Select a concern type</option>
                  {SUPPORT_CONCERN_TYPES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Message" required error={errors.message} id="cu-message" full>
                <textarea id="cu-message" rows={6} maxLength={MAX_MESSAGE} value={fields.message}
                  placeholder="Tell us how we can help you…" onChange={(e) => setField('message')(e.target.value)} disabled={sending} />
                <small className="cu-count" aria-live="polite">{fields.message.length}/{MAX_MESSAGE}</small>
              </Field>
            </div>

            {notice && (
              <p className={`cu-notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
                {notice.type === 'error' ? <CircleAlert size={18} /> : <CircleCheck size={18} />}
                {notice.text}
              </p>
            )}

            <button type="submit" className="cu-submit" disabled={sending}>
              <Send size={18} /> {sending ? 'Sending…' : 'Send Message'}
            </button>
          </form>

          <section className="cu-card">
            <header className="cu-card-head">
              <span className="cu-icon"><CircleHelp size={22} /></span>
              <div className="cu-card-head-text">
                <h2>Frequently Asked Questions</h2>
                <p>Find quick answers to common questions.</p>
              </div>
              <Link href="/faq" className="cu-link">View All FAQs</Link>
            </header>
            <div className="cu-faq-list">
              {FAQS.map((faq, i) => {
                const expanded = openFaq === i;
                return (
                  <div className="cu-faq-item" key={faq.q}>
                    <button type="button" className="cu-faq-q" aria-expanded={expanded}
                      aria-controls={`cu-faq-${i}`} onClick={() => setOpenFaq(expanded ? null : i)}>
                      <span>{faq.q}</span>
                      <ChevronRight size={18} className={expanded ? 'cu-chev open' : 'cu-chev'} />
                    </button>
                    {expanded && <p className="cu-faq-a" id={`cu-faq-${i}`}>{faq.a}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="cu-col">
          {/* D. School Election Organizer */}
          <section className="cu-card">
            <header className="cu-card-head">
              <span className="cu-icon"><Users size={22} /></span>
              <div>
                <h2>School Election Organizer</h2>
                <p>For direct assistance, contact the election organizer through the following channels.</p>
              </div>
            </header>
            <div className="cu-profile">
              {/* Replace with the organizer's photo file in public/ when provided. */}
              <span className="cu-avatar" aria-hidden="true"><User size={40} /></span>
              <div>
                <strong>{ORGANIZER.name}</strong>
                <span>{ORGANIZER.position}</span>
                <span>{ORGANIZER.office}</span>
                <span>{ORGANIZER.school}</span>
              </div>
            </div>
            <ul className="cu-contact-grid">
              <li>
                <span className="cu-icon sm"><Phone size={18} /></span>
                <div><a href={`tel:${ORGANIZER.phone.replace(/\D/g, '')}`}>{ORGANIZER.phone}</a><small>Call or text</small></div>
              </li>
              <li>
                <span className="cu-icon sm"><Mail size={18} /></span>
                <div><a href={`mailto:${ORGANIZER.email}`}>{ORGANIZER.email}</a><small>Send an email</small></div>
              </li>
              <li>
                <span className="cu-icon sm"><MapPin size={18} /></span>
                <div><b>{ORGANIZER.office}</b><small>{ORGANIZER.room}</small></div>
              </li>
              <li>
                <span className="cu-icon sm"><Clock size={18} /></span>
                <div><b>{ORGANIZER.hours}</b><small>Office hours</small></div>
              </li>
            </ul>
          </section>

          {/* E. Visit Us */}
          <section className="cu-card">
            <header className="cu-card-head">
              <span className="cu-icon"><MapPin size={22} /></span>
              <div>
                <h2>Visit Us</h2>
                <p>Visit the Student Affairs Office for in-person assistance.</p>
              </div>
            </header>
            <div className="cu-visit">
              <div className="cu-address">
                <MapPin size={20} />
                <div>
                  <b>{ORGANIZER.school}</b>
                  <span>{SCHOOL_ADDRESS}</span>
                </div>
              </div>
              <iframe
                className="cu-map"
                title={`Map of ${ORGANIZER.school}`}
                src={`https://www.google.com/maps?q=${encodeURIComponent(`${ORGANIZER.school}, ${SCHOOL_ADDRESS}`)}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </section>
        </div>
      </div>

      {/* F. Other Ways to Reach Us */}
      <div className="cu-wrap cu-others-wrap">
        <section className="cu-card">
          <header className="cu-card-head cu-card-head-center">
            <span className="cu-icon"><Headset size={22} /></span>
            <div>
              <h2>Other Ways to Reach Us</h2>
              <p>Stay connected through our official channels.</p>
            </div>
          </header>
          <div className="cu-others">
            <article className="cu-other">
              <span className="cu-icon"><Facebook size={22} /></span>
              <h3>Facebook Page</h3>
              <p>@VoteSphere.SINHS</p>
              {FACEBOOK_URL ? (
                <a className="cu-btn" href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer">Visit Page</a>
              ) : (
                <span className="cu-btn" aria-disabled="true">Link not set</span>
              )}
            </article>
            <article className="cu-other">
              <span className="cu-icon"><MessageCircle size={22} /></span>
              <h3>Messenger</h3>
              <p>m.me/VoteSphere.SINHS</p>
              <a className="cu-btn" href={MESSENGER_URL} target="_blank" rel="noopener noreferrer">Send Message</a>
            </article>
            <article className="cu-other">
              <span className="cu-icon"><Mail size={22} /></span>
              <h3>General Inquiries</h3>
              <p>{GENERAL_EMAIL}</p>
              <a className="cu-btn" href={`mailto:${GENERAL_EMAIL}`}>Send Email</a>
            </article>
          </div>
        </section>
      </div>
    </div>
  );
}

function Field({
  label, required, error, id, icon: Icon, full, children,
}: {
  label: string; required?: boolean; error?: string; id: string;
  icon?: React.ComponentType<{size?: number}>; full?: boolean; children: React.ReactNode;
}) {
  return (
    <div className={`cu-field${full ? ' cu-full' : ''}`}>
      <label htmlFor={id}>
        {label} {required && <span className="cu-req" aria-hidden="true">*</span>}
      </label>
      <div className={`cu-control${Icon ? ' has-icon' : ''}${error ? ' is-error' : ''}`}>
        {Icon && <Icon size={18} />}
        {children}
      </div>
      {error && <p className="cu-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}
