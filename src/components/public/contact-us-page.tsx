'use client';
import {useSiteContent} from '@/lib/use-site-content';
import Image from 'next/image';
import Link from 'next/link';
import {useRef, useState, type ComponentType, type FormEvent, type ReactNode} from 'react';
import {createElement} from 'react';
import {
  ArrowRight, ChevronRight, CircleAlert, CircleCheck, Clock, IdCard,
  Mail, MapPin, Phone, Send, User,
} from 'lucide-react';
import * as Lucide from 'lucide-react';
import {FIELDS, ICON_NAMES} from '@/lib/editable-content';
import {parseSocials, type Social} from '@/lib/social-links';
import SocialIcon from './social-icon';
import {SUPPORT_CONCERN_TYPES, supportRequestSchema} from '@/lib/support-request';
import './contact-us-page.css';
import HeroImage from './hero-image';

type Fields = {name: string; studentId: string; email: string; concernType: string; message: string};
type FieldErrors = Partial<Record<keyof Fields, string>>;
type Notice = {type: 'success' | 'error'; text: string} | null;

const EMPTY_FIELDS: Fields = {name: '', studentId: '', email: '', concernType: '', message: ''};
const MAX_MESSAGE = 500;

// Added from Admin > Website > Page Content. These show until the admin saves their own links.
const DEFAULT_SOCIALS: Social[] = [
  {platform: 'Facebook', handle: '@VoteSphere.SINHS', url: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || ''},
  {platform: 'Messenger', handle: 'm.me/VoteSphere.SINHS', url: 'https://m.me/VoteSphere.SINHS'},
];
const SOCIAL_TEXT: Record<string, [string, string]> = {
  Facebook: ['Facebook Page', 'Visit Page'], Messenger: ['Messenger', 'Send Message'], Website: ['Website', 'Visit Site'],
};

export default function ContactUsPage() {
  const cms = useSiteContent('page:contact-us');
  const c = (key: string) => cms[key] || FIELDS['contact-us'].find((f) => f.key === key)?.original || '';
  const icon = (key: string, size: number) => {
    const name = ICON_NAMES.includes(c(key)) ? c(key) : 'Star';
    return createElement(Lucide[name as keyof typeof Lucide] as ComponentType<{size?: number}>, {size});
  };
  const socials = parseSocials(cms.socials) ?? DEFAULT_SOCIALS;
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false); // blocks duplicate submits before React re-renders
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const setField = (key: keyof Fields, value: string) => {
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
      {/* Hero: photo sits at its natural size on the right; overlays use photo coordinates so they line up with the design. */}
      <section className="cu-hero">
        <HeroImage slot="contact-us" src={cms.image} />
        {/* Phones only. Hidden when an uploaded banner exists. */}
        <div className="cu-mobile-photo" aria-hidden="true" />
        <div className="cu-wrap cu-hero-inner">
          <div className="cu-hero-copy">
            <p className="cu-kicker">{c('kicker')}</p>
            <h1>{cms.title || <>We’re Here <span className="cu-to">to</span> <span className="cu-help">Help</span></>}</h1>
            <h2 className="cu-subhead">{cms.intro || <>Have questions or need assistance?</>}</h2>
            <p className="cu-sub">{c('lead')}</p>
            <ul className="cu-highlights">
              {[0, 1, 2].map((i) => (
                <li key={i}>
                  <span className="cu-icon">{icon(`highlight${i}Icon`, 24)}</span>
                  <span><b>{c(`highlight${i}Title`)}</b><small>{c(`highlight${i}Text`)}</small></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Main two-column layout: left = form + FAQ, right = organizer + visit + other ways */}
      <div className="cu-wrap cu-main">
        <div className="cu-col">
          <form className="cu-card" onSubmit={handleSubmit} noValidate aria-busy={sending}>
            <header className="cu-card-head">
              <span className="cu-icon">{icon('formIcon', 24)}</span>
              <div>
                <h2>{c('formTitle')}</h2>
                <p>{c('formText')}</p>
              </div>
            </header>

            <div className="cu-fields">
              <Field id="cu-name" label="Full Name" required error={errors.name} icon={User}>
                <input id="cu-name" autoComplete="name" value={fields.name} placeholder="Enter your full name"
                  onChange={(e) => setField('name', e.target.value)} disabled={sending} />
              </Field>
              <Field id="cu-sid" label="Student ID (if applicable)" error={errors.studentId} icon={IdCard}>
                <input id="cu-sid" value={fields.studentId} placeholder="e.g. 2026-00125"
                  onChange={(e) => setField('studentId', e.target.value)} disabled={sending} />
              </Field>
              <Field id="cu-email" label="School Email" required error={errors.email} icon={Mail}>
                <input id="cu-email" type="email" autoComplete="email" value={fields.email} placeholder="Enter your school email"
                  onChange={(e) => setField('email', e.target.value)} disabled={sending} />
              </Field>
              <Field id="cu-concern" label="Concern Type" required error={errors.concernType}>
                <select id="cu-concern" value={fields.concernType} onChange={(e) => setField('concernType', e.target.value)} disabled={sending}>
                  <option value="" disabled>Select a concern type</option>
                  {SUPPORT_CONCERN_TYPES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field id="cu-message" label="Message" required error={errors.message} full>
                <textarea id="cu-message" rows={4} maxLength={MAX_MESSAGE} value={fields.message} placeholder="Tell us how we can help you..."
                  onChange={(e) => setField('message', e.target.value)} disabled={sending} />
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
              <span className="cu-icon">{icon('faqIcon', 24)}</span>
              <div className="cu-grow">
                <h2>{c('faqTitle')}</h2>
                <p>{c('faqText')}</p>
              </div>
              <Link href="/faq" className="cu-link">View All FAQs <ArrowRight size={16} /></Link>
            </header>
            <div className="cu-faq-list">
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const expanded = openFaq === i;
                const q = c(`q${i}`);
                return (
                  <div className="cu-faq-item" key={i}>
                    <button type="button" className="cu-faq-q" aria-expanded={expanded} aria-controls={`cu-faq-${i}`}
                      onClick={() => setOpenFaq(expanded ? null : i)}>
                      <span>{q}</span>
                      <ChevronRight size={18} className={expanded ? 'cu-chev open' : 'cu-chev'} />
                    </button>
                    {expanded && <p className="cu-faq-a" id={`cu-faq-${i}`}>{c(`a${i}`)}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="cu-col">
          <section className="cu-card">
            <header className="cu-card-head">
              <span className="cu-icon">{icon('orgIcon', 24)}</span>
              <div>
                <h2>{c('orgTitle')}</h2>
                <p>{c('orgText')}</p>
              </div>
            </header>
            <div className="cu-profile">
              <Image src={c('orgPhoto') || '/contact-us/organizer.jpg'} unoptimized alt={c('orgName')} width={116} height={108} className="cu-avatar" />
              <div>
                <strong>{c('orgName')}</strong>
                <span className="cu-role">{c('orgPosition')}</span>
                <span className="cu-office">{c('orgOffice')}</span>
                <span>{c('school')}</span>
              </div>
            </div>
            <ul className="cu-contact-grid">
              <ContactItem icon={Phone} note="Call or Text">
                <a href={`tel:${c('orgPhone').replace(/\D/g, '')}`}>{c('orgPhone')}</a>
              </ContactItem>
              <ContactItem icon={Mail} note="Send an Email">
                <a href={`mailto:${c('orgEmail')}`}>{c('orgEmail')}</a>
              </ContactItem>
              <ContactItem icon={MapPin} note={c('orgRoom')}>
                <b>{c('orgOffice')}</b>
              </ContactItem>
              <ContactItem icon={Clock} note="Office Hours" wide>
                <b>{c('orgHours')}</b>
              </ContactItem>
            </ul>
          </section>

          <section className="cu-card cu-visit-card">
            <div className="cu-visit-text">
              <header className="cu-card-head">
                <span className="cu-icon">{icon('visitIcon', 24)}</span>
                <div>
                  <h2>{c('visitTitle')}</h2>
                  <p>{c('visitText')}</p>
                </div>
              </header>
              <div className="cu-address">
                <MapPin size={20} />
                <div>
                  <b>{c('school')}</b>
                  <span>{c('address')}</span>
                </div>
              </div>
            </div>
            <iframe
              className="cu-map"
              title={`Map of ${c('school')}`}
              src={`https://www.google.com/maps?q=${encodeURIComponent(`${c('school')}, ${c('address')}`)}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </section>

          <section className="cu-card">
            <header className="cu-card-head">
              <span className="cu-icon">{icon('othersIcon', 24)}</span>
              <div>
                <h2>{c('othersTitle')}</h2>
                <p>{c('othersText')}</p>
              </div>
            </header>
            <div className="cu-others">
              {socials.map((social, i) => {
                const [heading, action] = SOCIAL_TEXT[social.platform] ?? [social.platform, 'Visit Page'];
                return (
                  <article className="cu-other" key={i}>
                    <SocialIcon platform={social.platform} size={28} className="cu-other-icon" />
                    <h3>{heading}</h3>
                    <p>{social.handle}</p>
                    {social.url ? (
                      <a className="cu-btn" href={social.url} target="_blank" rel="noopener noreferrer">{action}</a>
                    ) : (
                      <span className="cu-btn" aria-disabled="true">Link not set</span>
                    )}
                  </article>
                );
              })}
              <article className="cu-other">
                <Mail size={28} className="cu-other-icon" />
                <h3>General Inquiries</h3>
                <p>{c('generalEmail')}</p>
                <a className="cu-btn" href={`mailto:${c('generalEmail')}`}>Send Email</a>
              </article>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Field({
  id, label, required, error, icon: Icon, full, children,
}: {
  id: string; label: string; required?: boolean; error?: string;
  icon?: ComponentType<{size?: number}>; full?: boolean; children: ReactNode;
}) {
  return (
    <div className={`cu-field${full ? ' cu-full' : ''}`}>
      <label htmlFor={id}>
        {label} {required && <span className="cu-req" aria-hidden="true">*</span>}
      </label>
      {full ? (
        children
      ) : (
        <div className={`cu-control${Icon ? ' has-icon' : ''}${error ? ' is-error' : ''}`}>
          {Icon && <Icon size={18} />}
          {children}
        </div>
      )}
      {error && <p className="cu-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

function ContactItem({icon: Icon, note, wide, children}: {icon: ComponentType<{size?: number}>; note: string; wide?: boolean; children: ReactNode}) {
  return (
    <li className={wide ? 'cu-wide' : undefined}>
      <span className="cu-icon sm"><Icon size={18} /></span>
      <div>
        {children}
        <small>{note}</small>
      </div>
    </li>
  );
}
