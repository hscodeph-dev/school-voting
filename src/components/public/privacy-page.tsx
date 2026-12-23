'use client';
import Link from 'next/link';
import {CalendarDays, ClipboardCheck, Globe, ChevronDown, Eye, FileText, RefreshCw, Clock, Cookie, Database, History, Info, Mail, ShieldCheck, Headset, IdCard, KeyRound, Lock, Shield, SquareCheck, UserCheck, Users, Vote} from 'lucide-react';
import {useSiteContent} from '@/lib/use-site-content';
import {INFO, PRIVACY_EXTRA, TERMS_EXTRA} from './info-content';
import PolicySidebar from './policy-sidebar';
import './privacy-page.css';
import './privacy-mobile.css';

const ROW_ICONS = [IdCard, SquareCheck, Headset, KeyRound];
const ICONS = [Info, Database, Vote, Users, Cookie, History, UserCheck, Mail];
const PHONE_ICONS = [Info, Database, ShieldCheck, Eye, Cookie, FileText, RefreshCw, Mail];
const PHONE_TERMS_ICONS = [Users, Vote, Lock, ClipboardCheck, ShieldCheck, Globe, Lock, Mail];
const TERMS_ICONS = [Info, UserCheck, KeyRound, Vote, ShieldCheck, Clock, Lock, Mail];

/** Shared layout for the Privacy Policy and Terms of Use. */
export default function PolicyPage({page}: {page: 'privacy-policy' | 'terms'}) {
  const doc = INFO[page];
  const terms = page === 'terms';
  const HeroMark = terms ? FileText : Lock;
  const extra = page === 'terms' ? TERMS_EXTRA : PRIVACY_EXTRA;
  const cms = useSiteContent(`page:${page}`);
  const c = (key: string, original: string) => cms[key] || original;
  const x = (key: keyof typeof TERMS_EXTRA) => c(key, extra[key][1]);
  const contactPerson = page === 'privacy-policy' ? c('contactPerson', PRIVACY_EXTRA.contactPerson[1]) : '';
  const sections = doc.sections.map((s) => ({
    id: s.id,
    title: c(`${s.id}.title`, s.title),
    head: s.head,
    summary: s.summary && c(`${s.id}.summary`, s.summary),
    text: s.text?.map((t, i) => c(`${s.id}.text${i}`, t)),
    rows: s.table?.map(([a, b], i) => [c(`${s.id}.row${i}a`, a), c(`${s.id}.row${i}b`, b)]),
    after: s.after?.map((t, i) => c(`${s.id}.after${i}`, t)),
    list: s.list?.map((t, i) => c(`${s.id}.list${i}`, t)),
  }));
  // The draft note stays until every [placeholder] has been filled in.
  const unfinished = /\[[^\]]+\]/.test(JSON.stringify([sections, x('effective'), x('operator'), contactPerson]).replaceAll('[Privacy Policy]', ''));
  const linked = (t: string) => t.split('[Privacy Policy]').flatMap((part, i) => (i ? [<Link key={i} href="/privacy-policy">Privacy Policy</Link>, part] : [part]));

  const body = (s: (typeof sections)[number]) => (
    <>
                  {s.id === 'ballot-privacy' && <span className="pp-ballot" aria-hidden="true"><Vote size={60} strokeWidth={1.4} /><ShieldCheck size={30} /></span>}
                  {s.text?.map((t, i) => <p key={i}>{linked(t)}</p>)}
                  {s.list && <ul>{s.list.map((t, i) => <li key={i}>{t}</li>)}</ul>}
                  {s.rows && (
                    <table>
                      <thead><tr>{s.head?.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                      <tbody>{s.rows.map(([a, b], i) => {
                        const RowIcon = s.id === 'information' ? ROW_ICONS[i] : undefined;
                        return <tr key={i}><td>{RowIcon && <RowIcon size={17} aria-hidden="true" />}{a}</td><td>{b}</td></tr>;
                      })}</tbody>
                    </table>
                  )}
                  {s.after?.map((t, i) => <p key={i}>{t}</p>)}
    </>
  );

  return (
    <div className={'pp'}>
      <header className="pp-hero" style={cms.image ? {['--pp-photo' as string]: `url("${cms.image}")`} : undefined}>
        <div className="pp-wrap pp-hero-inner">
          <span className="pp-shield" aria-hidden="true"><Shield size={88} strokeWidth={1.5} /><Lock size={34} /></span>
          <div>
            <h1>{c('title', doc.title)}</h1>
            <p>{c('intro', doc.intro)}</p>
          </div>
        </div>
      </header>

      <div className="pp-wrap pp-body">
        <PolicySidebar active={`/${page}`} />

        <article className="pp-card pp-doc">
          <p className="pp-date"><CalendarDays size={17} aria-hidden="true" />Effective Date: {x('effective')}</p>
          <p className="pp-meta">Operated by: {x('operator')}{contactPerson && <><br />Privacy contact: {contactPerson}</>}</p>
          {unfinished && <p className="pp-draft" role="note">{doc.draft}</p>}
          {sections.map((s, n) => {
            const Icon = (page === 'terms' ? TERMS_ICONS : ICONS)[n] ?? Info;
            return (
              <section key={s.id} id={s.id}>
                <span className="pp-icon" aria-hidden="true"><Icon size={26} /></span>
                <div>
                  <h2>{n + 1}. {s.title}</h2>
                  {body(s)}
                </div>
              </section>
            );
          })}
        </article>
      </div>

      <div className="pm-pp">
          <header className="pm-pp-hero">
            <span className="pm-pp-shield" aria-hidden="true"><Shield size={60} strokeWidth={1.6} />{terms ? <FileText size={22} /> : <Lock size={22} />}</span>
            <div>
              <h1>{c('title', doc.title)}</h1>
              <p>{c('intro', doc.intro)}</p>
            </div>
            <HeroMark className="pm-pp-mark" size={96} aria-hidden="true" />
          </header>

          <p className="pm-pp-meta">
            Effective date: {x('effective')}<br />Operated by: {x('operator')}{contactPerson && <><br />Privacy contact: {contactPerson}</>}
          </p>
          {unfinished && <p className="pp-draft" role="note">{doc.draft}</p>}

          {sections.map((s, n) => {
            const Icon = (terms ? PHONE_TERMS_ICONS : PHONE_ICONS)[n] ?? Info;
            return (
              <details key={s.id} className="pm-pp-item">
                <summary>
                  <span className="pm-pp-icon" aria-hidden="true"><Icon size={24} /></span>
                  <span>
                    <h2>{n + 1}. {s.title}</h2>
                    <small>{s.summary}</small>
                  </span>
                  <ChevronDown className="pm-pp-chevron" size={20} aria-hidden="true" />
                </summary>
                <div className="pm-pp-body pp-doc">{body(s)}</div>
              </details>
            );
          })}

          <div className="pm-pp-promise">
            <span className="pm-pp-icon" aria-hidden="true"><ShieldCheck size={26} /></span>
            <div>
              <h2>{terms ? 'By using School Voting, you agree to these Terms of Use.' : 'Your privacy matters to us.'}</h2>
              <p>{terms ? 'Thank you for being part of our school community!' : 'We are committed to handling your information responsibly and keeping the voting process transparent.'}</p>
            </div>
            <Users className="pm-pp-mark" size={72} aria-hidden="true" />
          </div>
          <p className="pm-pp-links">{terms ? <Link href="/privacy-policy">Privacy Policy</Link> : <Link href="/terms">Terms of Use</Link>}<Link href="/faq">FAQ</Link><Link href="/contact-us">Contact Support</Link></p>
        </div>
    </div>
  );
}
