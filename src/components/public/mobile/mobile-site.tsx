'use client';
import Link from 'next/link';
import MobileResults from './mobile-results';
import {usePathname, useRouter} from 'next/navigation';
import {useEffect, useState, type FormEvent} from 'react';
import {
  ArrowRight, BookOpen, CalendarDays, ChartNoAxesColumnIncreasing, Check, ChevronRight, Ellipsis,
  FileText, GraduationCap, Headset, House, Info, Lock, Mail, Megaphone, MessageCircle, Phone, Search,
  ShieldCheck, UserRound, Users, Vote, X,
} from 'lucide-react';
import type {MobileData} from '@/lib/public-mobile-data';
import {SUPPORT_CONCERN_TYPES, supportRequestSchema} from '@/lib/support-request';
import {CONTACT, FAQS, REMINDERS, STEPS} from './mobile-content';
import {parseSocials} from '@/lib/social-links';
import SocialIcon from '../social-icon';
import {useSiteContent} from '@/lib/use-site-content';
import {useOrganizer} from '@/lib/use-organizer';
import './mobile.css';

const TITLES: Record<string, string> = {
  elections: 'Elections', candidates: 'Candidates', 'how-to-vote': 'How to vote', 'live-results': 'Live results',
  announcements: 'Announcements', about: 'About', 'contact-us': 'Contact us', 'vote-now': 'Vote now',
};
const MORE = [
  ['Live results', '/live-results', ChartNoAxesColumnIncreasing], ['How to vote', '/how-to-vote', BookOpen],
  ['Announcements', '/announcements', Megaphone], ['About', '/about', Info], ['Contact us', '/contact-us', Headset],
  ['FAQ', '/faq', FileText], ['Privacy policy', '/privacy-policy', Lock], ['Terms of use', '/terms', ShieldCheck],
] as const;
const TABS = [['Home', '/', House], ['Elections', '/elections', CalendarDays], ['Vote', '/vote-now', Vote], ['Candidates', '/candidates', Users]] as const;

type Cand = NonNullable<MobileData['candidates']>[number];

/* ---------- shared bits ---------- */
function Chips({items, value, onChange, label}: {items: readonly string[]; value: string; onChange: (v: string) => void; label: string}) {
  return <div className="pm-chips" role="tablist" aria-label={label}>{items.map(i => <button key={i} type="button" role="tab" aria-selected={value === i} className={value === i ? 'on' : ''} onClick={() => onChange(i)}>{i}</button>)}</div>;
}
function Photo({src, name, size = 48}: {src: string | null; name: string; size?: number}) {
  if (!src) {
    const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('');
    return <span className="pm-avatar ph" style={{width: size, height: size, fontSize: size * 0.38}} aria-hidden="true">{ini}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="pm-avatar" src={src} alt="" width={size} height={size} loading="lazy" style={{width: size, height: size}} />;
}
function Empty({data, none}: {data: unknown; none: string}) {
  return <p className="pm-empty">{data === null ? 'This could not be loaded right now. Please try again shortly.' : none}</p>;
}
function VerifyBox() {
  const router = useRouter();
  const [id, setId] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const v = id.trim();
    try { if (v) sessionStorage.setItem('sv_prefill_student_id', v); } catch { /* storage unavailable */ }
    router.push('/student/verify');
  }
  return (
    <form className="pm-verify" onSubmit={submit}>
      <label><span className="pm-sr">Student ID</span><UserRound size={20} aria-hidden="true" />
        <input value={id} onChange={e => setId(e.target.value)} placeholder="Student ID" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={60} /></label>
      <button type="submit">Verify <ArrowRight size={18} aria-hidden="true" /></button>
    </form>
  );
}
function Faq({items}: {items: readonly (readonly [string, string])[]}) {
  return <div className="pm-faq">{items.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>;
}
function Feed({items, big}: {items: NonNullable<MobileData['announcements']>; big?: boolean}) {
  return <ul className={big ? 'pm-feed big' : 'pm-feed'}>{items.map(a => <li key={a.title + a.date}><time>{a.date} · {a.category}</time><strong>{a.title}</strong><p>{a.body}</p></li>)}</ul>;
}
function ElectionCard({e}: {e: NonNullable<MobileData['elections']>[number]}) {
  return (
    <article className={`pm-elect ${e.status.toLowerCase()}`}>
      <span className="pm-pill">{e.status}</span>
      <h2>{e.title}</h2>
      <p className="pm-dates"><CalendarDays size={16} aria-hidden="true" /> {e.dates}</p>
      <div className="pm-btns">
        {e.status === 'Ongoing' && <Link className="pm-btn solid" href="/vote-now">Vote now</Link>}
        {e.status !== 'Completed' && <Link className="pm-btn" href="/candidates">Candidates</Link>}
        {(e.status === 'Ongoing' || e.status === 'Completed') && <Link className={e.status === 'Completed' ? 'pm-btn solid' : 'pm-btn'} href="/live-results">Results</Link>}
      </div>
    </article>
  );
}

/* ---------- Home ---------- */
function Home({data}: {data: MobileData}) {
  const {elections, candidates, announcements, turnout} = data;
  const active = (elections ?? []).filter(e => e.status !== 'Completed');
  const pct = turnout ? Math.round((turnout.voted / turnout.eligible) * 1000) / 10 : 0;
  return (
    <>
      <section className="pm-hero">
        <p className="pm-live"><i /> {(elections ?? []).some(e => e.status === 'Ongoing') ? 'Voting is open' : 'School elections'}</p>
        <h1>Your vote. Your school. Our future.</h1>
        <p>Enter your Student ID to start. No account needed.</p>
        <VerifyBox />
        <small>Only registered, eligible students can vote.</small>
      </section>

      {turnout && (
        <section className="pm-turnout" aria-label="Voter turnout">
          <div className="pm-ring" style={{['--p' as string]: `${pct}%`}}><strong>{pct}%</strong><small>turnout</small></div>
          <dl><div><dt>Voted</dt><dd>{turnout.voted.toLocaleString('en-US')}</dd></div><div><dt>Not yet</dt><dd>{(turnout.eligible - turnout.voted).toLocaleString('en-US')}</dd></div><div><dt>Eligible</dt><dd>{turnout.eligible.toLocaleString('en-US')}</dd></div></dl>
        </section>)}

      <nav className="pm-quick" aria-label="Quick links">
        {([['Elections', '/elections', CalendarDays], ['Results', '/live-results', ChartNoAxesColumnIncreasing], ['How to vote', '/how-to-vote', BookOpen], ['Get help', '/contact-us', Headset]] as const).map(([l, h, I]) => <Link key={h} href={h}><I size={22} aria-hidden="true" />{l}</Link>)}
      </nav>

      <section className="pm-sec">
        <header><h2>Current elections</h2><Link href="/elections">See all</Link></header>
        {active.length ? <div className="pm-stack">{active.slice(0, 3).map(e => <ElectionCard key={e.title + e.dates} e={e} />)}</div> : <Empty data={elections} none="No elections are open or scheduled right now." />}
      </section>

      <section className="pm-sec">
        <header><h2>Candidates</h2><Link href="/candidates">See all</Link></header>
        {candidates?.length ? (
          <div className="pm-snap">{candidates.slice(0, 8).map(c => (
            <Link key={c.name + c.position} href="/candidates" className="pm-feat">
              <Photo src={c.photo} name={c.name} size={64} />
              <div><strong>{c.name}</strong><span>{c.position}</span>{c.slogan && <p>“{c.slogan}”</p>}</div>
            </Link>))}</div>
        ) : <Empty data={candidates} none="Approved candidates will appear here." />}
      </section>

      <section className="pm-sec">
        <header><h2>Announcements</h2><Link href="/announcements">See all</Link></header>
        {announcements?.length ? <Feed items={announcements.slice(0, 3)} /> : <Empty data={announcements} none="No announcements yet." />}
      </section>
    </>
  );
}

/* ---------- Elections ---------- */
const FILTERS = [['All', 'All Elections', ''], ['Ongoing', 'Ongoing', '#17a05d'], ['Upcoming', 'Upcoming', '#1257e0'], ['Paused', 'Paused', '#f5b82e'], ['Completed', 'Completed', '#6b7280']] as const;
function Elections({data}: {data: MobileData}) {
  const all = data.elections ?? [];
  const [f, setF] = useState('All');
  const count = (k: string) => (k === 'All' ? all.length : all.filter(e => e.status === k).length);
  const list = all.filter(e => f === 'All' || e.status === f);
  return (
    <>
      <div className={count('Paused') > 0 ? 'pm-filt five' : 'pm-filt'} role="tablist" aria-label="Filter elections">
        {FILTERS.filter(([k]) => k !== 'Paused' || count(k) > 0).map(([k, label, dot]) => (
          <button key={k} type="button" role="tab" aria-selected={f === k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>
            {dot && <i style={{background: dot}} aria-hidden="true" />}
            {k === 'All' ? label : `${label} (${count(k)})`}
          </button>))}
      </div>
      {list.length ? <div className="pm-stack">{list.map(e => <ElectionCard key={e.title + e.dates} e={e} />)}</div>
        : <Empty data={all.length ? [] : data.elections} none={all.length ? `No ${f.toLowerCase()} elections.` : 'No elections have been published yet.'} />}
    </>
  );
}

/* ---------- Candidates ---------- */
function Candidates({data}: {data: MobileData}) {
  const all = data.candidates ?? [];
  const positions = ['All', ...Array.from(new Set(all.map(c => c.position)))];
  const [q, setQ] = useState('');
  const [pos, setPos] = useState('All');
  const [open, setOpen] = useState<Cand | null>(null);
  const list = all.filter(c => (pos === 'All' || c.position === pos) && c.name.toLowerCase().includes(q.toLowerCase()));
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);
  if (!all.length) return <Empty data={data.candidates} none="Approved candidates will appear here." />;
  return (
    <>
      <label className="pm-search"><Search size={18} aria-hidden="true" /><span className="pm-sr">Search candidates</span><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search candidates" /></label>
      <Chips items={positions} value={pos} onChange={setPos} label="Position" />
      <ul className="pm-people">{list.map(c => (
        <li key={c.name + c.position}><button type="button" onClick={() => setOpen(c)}>
          <Photo src={c.photo} name={c.name} size={60} />
          <span><strong>{c.name}</strong><em>{c.position}</em><small>{c.party}</small></span>
          <ChevronRight size={20} aria-hidden="true" />
        </button></li>))}
        {!list.length && <li className="pm-empty">No candidates match. Clear the search or pick another position.</li>}
      </ul>
      {open && (
        <div className="pm-sheet-wrap" onClick={() => setOpen(null)}>
          <div className="pm-sheet" role="dialog" aria-modal="true" aria-label={open.name} onClick={e => e.stopPropagation()}>
            <button type="button" className="pm-x" aria-label="Close" onClick={() => setOpen(null)}><X size={20} /></button>
            <div className="pm-prof"><Photo src={open.photo} name={open.name} size={84} /><div><h2>{open.name}</h2><span>{open.position}</span><small>{open.party}</small></div></div>
            {open.slogan && <blockquote>“{open.slogan}”</blockquote>}
          </div>
        </div>)}
    </>
  );
}

/* ---------- How to vote ---------- */
function HowToVote() {
  return (
    <>
      <p className="pm-lead">Six steps. About two minutes.</p>
      <ol className="pm-steps">{STEPS.map(([t, d]) => <li key={t}><h2>{t}</h2><p>{d}</p></li>)}</ol>
      <section className="pm-sec"><header><h2>Before you vote</h2></header><ul className="pm-check card">{REMINDERS.map(r => <li key={r}><Check size={16} aria-hidden="true" />{r}</li>)}</ul></section>
      <section className="pm-sec"><header><h2>Common questions</h2></header><Faq items={FAQS} /></section>
      <Link href="/vote-now" className="pm-btn solid wide">Start voting</Link>
    </>
  );
}

/* ---------- Vote now ---------- */
function VoteNow() {
  return (
    <>
      <p className="pm-lead">Enter your school-issued Student ID to verify your identity and open your ballot.</p>
      <section className="pm-card"><h2>Student ID</h2><VerifyBox /></section>
      <section className="pm-card"><h2>Before you start</h2><ul className="pm-check">{REMINDERS.map(r => <li key={r}><Check size={16} aria-hidden="true" />{r}</li>)}</ul></section>
      <Link href="/how-to-vote" className="pm-btn wide">See how voting works</Link>
    </>
  );
}

/* ---------- Contact ---------- */
function Contact() {
  const empty = {name: '', studentId: '', email: '', concernType: '', message: ''};
  const [f, setF] = useState(empty);
  const [err, setErr] = useState<Record<string, string>>({});
  const [note, setNote] = useState<{ok: boolean; text: string} | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: {target: {value: string}}) => setF(p => ({...p, [k]: e.target.value}));
  const cms = useSiteContent('page:contact-us');
  const org = useOrganizer();
  const socials = parseSocials(cms.socials);
  const info = {
    name: org('orgName'), role: org('orgPosition'), phone: org('orgPhone'),
    email: org('orgEmail'), room: org('orgRoom'),
    messenger: socials ? socials.find((s) => s.platform === 'Messenger')?.url : CONTACT.messenger,
  };
  const faqs = FAQS.map(([q, a], i) => [cms[`q${i}`] || q, cms[`a${i}`] || a] as (typeof FAQS)[number]);
  const dialable = /^[\d+\-\s]+$/.test(info.phone);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const r = supportRequestSchema.safeParse(f);
    if (!r.success) { const o: Record<string, string> = {}; for (const i of r.error.issues) o[String(i.path[0])] ??= i.message; setErr(o); setNote(null); return; }
    setErr({}); setBusy(true);
    try {
      const res = await fetch('/api/support-requests', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(r.data)});
      const b = await res.json().catch(() => ({}));
      if (!res.ok) setNote({ok: false, text: b.error || 'Your message could not be sent. Try again.'});
      else { setNote({ok: true, text: 'Message sent. The organizer will reply to your email.'}); setF(empty); }
    } catch { setNote({ok: false, text: 'Network error. Check your connection and try again.'}); }
    setBusy(false);
  }
  const field = (k: keyof typeof f, label: string, extra: object = {}) => <label>{label}<input value={f[k]} onChange={set(k)} {...extra} />{err[k] && <em>{err[k]}</em>}</label>;
  return (
    <>
      <div className="pm-actions3">
        {dialable ? <a href={`tel:${info.phone.replace(/[^\d+]/g, '')}`}><Phone size={22} aria-hidden="true" />Call</a> : <span><Phone size={22} aria-hidden="true" />{info.phone}</span>}
        <a href={`mailto:${info.email}`}><Mail size={22} aria-hidden="true" />Email</a>
        {info.messenger && <a href={info.messenger} target="_blank" rel="noopener noreferrer"><MessageCircle size={22} aria-hidden="true" />Messenger</a>}
      </div>
      <section className="pm-card pm-org"><span>{org('orgPhoto').startsWith('http')
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={org('orgPhoto')} alt={info.name} style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: 16}} />
        : <UserRound size={26} aria-hidden="true" />}</span><div><strong>{info.name}</strong><p>{info.role}</p><small>{info.room}</small></div></section>
      {socials && socials.length > 0 && (
        <section className="pm-sec">
          <header><h2>Follow us</h2></header>
          {socials.map((s, i) => (
            <a key={i} className="pm-card pm-org" href={s.url} target="_blank" rel="noopener noreferrer">
              <span><SocialIcon platform={s.platform} size={26} /></span><div><strong>{s.platform}</strong><p>{s.handle}</p></div>
            </a>
          ))}
        </section>
      )}
      <form className="pm-form" onSubmit={submit} noValidate>
        <h2>Send a message</h2>
        {field('name', 'Full name', {autoComplete: 'name'})}
        {field('studentId', 'Student ID (optional)', {autoComplete: 'off'})}
        {field('email', 'School email', {type: 'email', inputMode: 'email', autoComplete: 'email'})}
        <label>Concern<select value={f.concernType} onChange={set('concernType')}><option value="">Select a concern</option>{SUPPORT_CONCERN_TYPES.map(c => <option key={c}>{c}</option>)}</select>{err.concernType && <em>{err.concernType}</em>}</label>
        <label>Message <small>{f.message.length}/500</small><textarea rows={4} maxLength={500} value={f.message} onChange={set('message')} />{err.message && <em>{err.message}</em>}</label>
        <button type="submit" className="pm-btn solid wide" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
        {note && <p className={note.ok ? 'pm-note-ok' : 'pm-note-bad'} role="status">{note.text}</p>}
      </form>
      <section className="pm-sec"><header><h2>Quick answers</h2></header><Faq items={faqs} /></section>
    </>
  );
}

/* ---------- Live results, announcements, about ---------- */
function Results() {
  return <MobileResults />;
}
function Announcements({data}: {data: MobileData}) {
  const all = data.announcements ?? [];
  const cats = ['All', ...Array.from(new Set(all.map(a => a.category)))];
  const [c, setC] = useState('All');
  if (!all.length) return <Empty data={data.announcements} none="No announcements yet." />;
  return (<><Chips items={cats} value={c} onChange={setC} label="Category" /><Feed big items={all.filter(a => c === 'All' || a.category === c)} /></>);
}
function About() {
  return (
    <>
      <p className="pm-lead">A modern, transparent school election platform.</p>
      {([['Mission', 'Make school participation accessible and secure.'], ['Vision', 'Every student voice is heard.'], ['Values', 'Integrity, transparency and inclusion.']] as const).map(([t, d]) => <section className="pm-card" key={t}><h2>{t}</h2><p>{d}</p></section>)}
    </>
  );
}

/* ---------- Shell ---------- */
export default function MobileSite({page, data}: {page: string; data: MobileData}) {
  const path = usePathname();
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (!more) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setMore(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [more]);
  const view = page === 'home' ? <Home data={data} /> : page === 'elections' ? <Elections data={data} /> : page === 'candidates' ? <Candidates data={data} /> : page === 'how-to-vote' ? <HowToVote /> : page === 'vote-now' ? <VoteNow /> : page === 'contact-us' ? <Contact /> : page === 'live-results' ? <Results /> : page === 'announcements' ? <Announcements data={data} /> : page === 'about' ? <About /> : <Home data={data} />;
  const inMore = MORE.some(([, h]) => h === path) || ['/contact-us', '/about'].includes(path);
  return (
    <div className="pm">
      <header className="pm-top">
        {page === 'home'
          ? <Link href="/" className="pm-brand"><span><GraduationCap size={22} aria-hidden="true" /></span><b>School Voting</b></Link>
          : <h1>{TITLES[page] ?? 'School Voting'}</h1>}
      </header>
      <main className="pm-main">{view}</main>
      <nav className="pm-tabs" aria-label="Main">
        {TABS.map(([l, h, I]) => (
          <Link key={h} href={h} className={`${h === '/vote-now' ? 'go ' : ''}${path === h ? 'on' : ''}`} aria-current={path === h ? 'page' : undefined}><I size={h === '/vote-now' ? 26 : 22} aria-hidden="true" /><span>{l}</span></Link>))}
        <button type="button" className={inMore ? 'on' : ''} aria-expanded={more} onClick={() => setMore(true)}><Ellipsis size={22} aria-hidden="true" /><span>More</span></button>
      </nav>
      {more && (
        <div className="pm-sheet-wrap" onClick={() => setMore(false)}>
          <div className="pm-sheet" role="dialog" aria-modal="true" aria-label="More pages" onClick={e => e.stopPropagation()}>
            <button type="button" className="pm-x" aria-label="Close" onClick={() => setMore(false)}><X size={20} /></button>
            <h2>More</h2>
            <ul className="pm-more">{MORE.map(([l, h, I]) => <li key={h}><Link href={h} onClick={() => setMore(false)}><I size={22} aria-hidden="true" />{l}</Link></li>)}</ul>
          </div>
        </div>)}
    </div>
  );
}
