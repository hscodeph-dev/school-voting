'use client';
import Loader from '@/components/shared/loader';
import {useSiteContent} from '@/lib/use-site-content';
import {useOrganizer} from '@/lib/use-organizer';
import Link from 'next/link';
import Image from 'next/image';
import {useEffect, useMemo, useState, type ComponentType} from 'react';
import {CalendarDays, ChevronDown, MapPin, Scale, Search, Share2, Users, X, Plus, Vote, Flag, ShieldCheck, Medal, CircleCheck, Megaphone, Headset, Phone, Mail, Clock} from 'lucide-react';
import './candidates-page.css';
import HeroImage from './hero-image';

type Candidate = {
  id: string; number: number; name: string; grade: string; section: string; party: string;
  slogan: string; biography: string; platform: string; achievements: string[]; photo: string | null;
};
type Directory = {
  election: {title: string; status: string; startsAt: string | null; endsAt: string | null} | null;
  schoolName: string | null;
  positions: {id: string; title: string; candidates: Candidate[]}[];
};
type Announcement = {id: string; title: string; body: string; published_at: string};
type Icon = ComponentType<{size?: number}>;
type Tab = 'About' | 'Platform' | 'Achievements' | 'Media' | 'Q&A';
const TABS: Tab[] = ['About', 'Platform', 'Achievements', 'Media', 'Q&A'];
const MAX_COMPARE = 3;

const POSITION_INFO: Record<string, {icon: Icon; text: string}> = {
  President: {icon: Medal, text: 'The highest position in the Student Government.'},
  'Vice President': {icon: ShieldCheck, text: 'Supports the president and leads key initiatives.'},
  Secretary: {icon: Flag, text: 'Keeps the records and communicates official decisions.'},
  Treasurer: {icon: Vote, text: 'Manages the student government budget and funds.'},
  Auditor: {icon: CircleCheck, text: 'Reviews finances and makes sure records are accurate.'},
};

const PARTY_COLOR = ['#1d6fe6', '#dc2626', '#16a34a', '#7c3aed', '#f59e0b'];
const TINTS = ['#8cc4f7', '#f7a1b4', '#7fd1a4', '#c4b5fd', '#fcd34d'];
const dateLabel = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
};
const electionPeriod = (start: string | null, end: string | null) => {
  const a = dateLabel(start);
  const b = dateLabel(end);
  return a && b ? {value: `${a} – ${b}`, note: null as string | null} : {value: '—', note: 'Dates not set yet'};
};
const partyColor = (party: string) => PARTY_COLOR[Math.abs([...party].reduce((a, c) => a + c.charCodeAt(0), 0)) % PARTY_COLOR.length];
const tintFor = (id: string) => TINTS[Math.abs([...id].reduce((a, c) => a + c.charCodeAt(0), 0)) % TINTS.length];
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export default function CandidatesPage() {
  const cms = useSiteContent('page:candidates');
  // Organizer details are the ones edited for the Contact Us page.
  const org = useOrganizer();
  const [news, setNews] = useState<Announcement[] | null>(null);
  useEffect(() => {
    fetch('/api/announcements', {cache: 'no-store'})
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((b) => setNews(b.items ?? []))
      .catch(() => setNews(null));
  }, []);
  const [data, setData] = useState<Directory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [election, setElection] = useState('All Elections');
  const [position, setPosition] = useState('All Positions');
  const [status, setStatus] = useState('All Status');
  const [party, setParty] = useState('All Parties');
  const [sort, setSort] = useState<'name' | 'number'>('name');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Phones show the profile as a pop-up, opened by View Profile.
  const [modal, setModal] = useState(false);
  useEffect(() => {
    if (!modal || !window.matchMedia('(max-width:768px)').matches) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setModal(false); };
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', onKey); };
  }, [modal]);
  const [tab, setTab] = useState<Tab>('About');
  const [expanded, setExpanded] = useState(false);
  const [compare, setCompare] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  // Reloads every 10 seconds and when the tab is shown again, so admin edits appear without a refresh.
  useEffect(() => {
    let live = true;
    let shown = '';
    let shownAt = 0;
    const id = new URLSearchParams(window.location.search).get('election');
    const url = id ? `/api/candidates?election=${encodeURIComponent(id)}` : '/api/candidates';
    const load = async () => {
      try {
        const r = await fetch(url, {cache: 'no-store'});
        const body = await r.json();
        if (!live) return;
        if (!r.ok) throw new Error(body.error);
        // Signed photo links differ on every request: ignore the token so photos do not reload,
        // but take fresh links before the old ones expire after an hour.
        const key = JSON.stringify(body).replace(/\?token=[^"]*/g, '');
        if (key !== shown || Date.now() - shownAt > 50 * 60 * 1000) {
          shown = key;
          shownAt = Date.now();
          setData(body as Directory);
        }
        setError(null);
      } catch {
        if (live && !shown) setError('Candidates could not be loaded.');
      }
    };
    const whenVisible = () => { if (document.visibilityState === 'visible') load(); };
    load();
    const poll = setInterval(whenVisible, 10000);
    document.addEventListener('visibilitychange', whenVisible);
    return () => {
      live = false;
      clearInterval(poll);
      document.removeEventListener('visibilitychange', whenVisible);
    };
  }, []);

  const allCandidates = useMemo(() => {
    const seen = new Map<string, Candidate>();
    for (const p of data?.positions ?? []) for (const c of p.candidates) seen.set(c.id, c);
    return [...seen.values()];
  }, [data]);
  const parties = useMemo(() => [...new Set(allCandidates.map((c) => c.party).filter(Boolean))].sort(), [allCandidates]);
  const byId = useMemo(() => new Map(allCandidates.map((c) => [c.id, c])), [allCandidates]);
  const selected = selectedId ? byId.get(selectedId) ?? null : allCandidates[0] ?? null;

  const q = query.trim().toLowerCase();
  const sections = (data?.positions ?? [])
    .filter((p) => position === 'All Positions' || p.title === position)
    .filter(() => election === 'All Elections' || election === data?.election?.title)
    .filter(() => status === 'All Status' || status === 'Approved')
    .map((p) => ({
      ...p,
      candidates: p.candidates
        .filter((c) => !q || c.name.toLowerCase().includes(q))
        .filter((c) => party === 'All Parties' || c.party === party)
        .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : a.number - b.number)),
    }))
    .filter((p) => p.candidates.length > 0);

  const toggleCompare = (id: string) => {
    setCompare((list) => {
      if (list.includes(id)) return list.filter((x) => x !== id);
      if (list.length >= MAX_COMPARE) return list;
      return [...list, id];
    });
  };
  const period = electionPeriod(data?.election?.startsAt ?? null, data?.election?.endsAt ?? null);

  const compareList = compare.map((id) => byId.get(id)).filter((c): c is Candidate => !!c);

  return (
    <div className="cd">
      {/* Hero */}
      <section className="cd-hero">
        <HeroImage slot="candidates" src={cms.image} />
        <div className="cd-wrap cd-hero-inner">
          <p className="cd-script" aria-hidden="true">Students Today<br />Leaders Tomorrow</p>
          <p className="cd-kicker">{data?.election?.title ?? 'School Elections'}</p>
          <h1>{cms.title || <>Meet Your Future<br />Student Leaders</>}</h1>
          <p className="cd-lead">{cms.intro || <>Get to know the students running for office. Explore their backgrounds, leadership goals, and campaign platforms to make an informed voting decision.</>}</p>
          <ul className="cd-stats">
            <li>
              <span className="cd-stat-icon"><Users size={22} /></span>
              <div className="cd-stat-text">
                <span className="cd-stat-label">Total Candidates</span>
                <strong>{allCandidates.length}</strong>
                <small>Across {data?.positions.length ?? 0} positions</small>
              </div>
            </li>
            <li>
              <span className="cd-stat-icon"><CalendarDays size={22} /></span>
              <div className="cd-stat-text">
                <span className="cd-stat-label">Election Period</span>
                <strong>{period.value}</strong>
                <small>{period.note ?? (data?.schoolName ?? '')}</small>
              </div>
            </li>
            <li>
              <span className="cd-stat-icon"><Vote size={22} /></span>
              <div className="cd-stat-text">
                <span className="cd-stat-label">Your Vote</span>
                <strong>A Brighter Tomorrow</strong>
                <small>Starts With You.</small>
              </div>
            </li>
          </ul>
        </div>
      </section>

      {error && <p className="cd-error" role="alert">{error}</p>}

      <div className="cd-wrap cd-body">
        {/* Filters */}
        <div className="cd-filters">
          <label className="cd-search"><Search size={18} />
            <input type="search" aria-label="Search candidates by name" placeholder="Search candidates by name..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <Select label="All Elections" value={election} onChange={setElection} options={['All Elections', ...(data?.election ? [data.election.title] : [])]} allLabel="All Elections" />
          <Select label="All Positions" value={position} onChange={setPosition} options={['All Positions', ...(data?.positions.map((p) => p.title) ?? [])]} allLabel="All Positions" />
          <Select label="All Parties" value={party} onChange={setParty} options={['All Parties', ...parties]} allLabel="All Parties" />
          <Select label="All Status" value={status} onChange={setStatus} options={['All Status', 'Approved']} allLabel="All Status" />
          <label className="cd-sort"><span>Sort by</span>
            <select aria-label="Sort candidates" value={sort} onChange={(e) => setSort(e.target.value as 'name' | 'number')}>
              <option value="name">Name A - Z</option>
              <option value="number">Candidate number</option>
            </select>
          </label>
        </div>

        <div className="cd-main">
          {/* Left: candidate sections */}
          <div className="cd-list">
            {data === null && !error && <Loader label="Loading candidates…" />}
            {data !== null && allCandidates.length === 0 && <p className="cd-state">No approved candidates have been published yet.</p>}
            {data !== null && allCandidates.length > 0 && sections.length === 0 && <p className="cd-state">No candidates match your filters.</p>}
            {sections.map((sec) => {
              const info = POSITION_INFO[sec.title] ?? {icon: Users, text: 'Candidates for this position.'};
              const I = info.icon;
              const horizontal = sec.title !== 'President';
              return (
                <section className="cd-section" key={sec.id}>
                  <header className="cd-section-head">
                    <span className="cd-section-icon"><I size={22} /></span>
                    <div><h2>{sec.title}</h2><p>{info.text}</p></div>
                    <span className="cd-count">{sec.candidates.length} candidate{sec.candidates.length === 1 ? '' : 's'}</span>
                  </header>
                  <div className={horizontal ? 'cd-cards cd-cards-row' : 'cd-cards'}>
                    {sec.candidates.map((c) => (
                      <CandidateCard
                        key={`${sec.id}-${c.id}`}
                        c={c}
                        horizontal={horizontal}
                        active={selected?.id === c.id}
                        onView={() => { setModal(true); setSelectedId(c.id); setTab('About'); setExpanded(false); }}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Right: profile, compare */}
          <aside className={modal ? 'cd-side open' : 'cd-side'} onClick={(e) => { if (e.target === e.currentTarget) setModal(false); }}>
            <section className="cd-panel cd-profile">
              {selected ? (
                <>
                  <header className="cd-profile-head">
                    <div className="cd-profile-photo">
                      {selected.photo ? <Image src={selected.photo} alt={selected.name} fill sizes="260px" unoptimized className="cd-img" /> : <span style={{background: tintFor(selected.id)}}>{initials(selected.name)}</span>}
                    </div>
                    <div className="cd-profile-info">
                      <div className="cd-profile-top">
                        <div>
                          <h2>{selected.name}</h2>
                          <p>for <b>{data?.positions.find((p) => p.candidates.some((x) => x.id === selected.id))?.title ?? '—'}</b></p>
                        </div>
                        <div className="cd-profile-actions">
                          <button type="button" aria-label="Share profile" className="cd-icon-btn" onClick={() => navigator.clipboard?.writeText(window.location.href).catch(() => {})}><Share2 size={18} /></button>
                          <button type="button" aria-label="Close profile" className="cd-icon-btn" onClick={() => { setModal(false); setSelectedId(null); }}><X size={18} /></button>
                        </div>
                      </div>
                      <div className="cd-pills">
                        {selected.party && <span className="cd-pill" style={{color: partyColor(selected.party), background: `${partyColor(selected.party)}18`}}>{selected.party}</span>}
                        <span className="cd-pill ok"><CircleCheck size={14} /> Approved</span>
                      </div>
                      {selected.slogan && <p className="cd-slogan">“{selected.slogan}”</p>}
                      <ul className="cd-facts">
                        {(selected.grade || selected.section) && <li><CalendarDays size={15} /> {[selected.grade, selected.section].filter(Boolean).join(' – ')}</li>}
                        {data?.schoolName && <li><MapPin size={15} /> {data.schoolName}</li>}
                      </ul>
                    </div>
                  </header>

                  <div className="cd-tabs" role="tablist">
                    {TABS.map((t) => (
                      <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'cd-tab active' : 'cd-tab'} onClick={() => setTab(t)}>{t}</button>
                    ))}
                  </div>
                  <div className="cd-tab-body">
                    {tab === 'About' && (
                      <>
                        <h3>About the Candidate</h3>
                        <p className={expanded ? 'cd-pre' : 'cd-pre cd-clamp'}>{selected.biography || 'No biography has been provided yet.'}</p>
                        {selected.biography && selected.biography.length > 220 && (
                          <button type="button" className="cd-link" onClick={() => setExpanded((x) => !x)}>
                            {expanded ? 'Show less' : 'Read More'} <ChevronDown size={16} className={expanded ? 'cd-chev open' : 'cd-chev'} />
                          </button>
                        )}
                      </>
                    )}
                    {tab === 'Achievements' && (selected.achievements.length ? <ul className="cd-achievements">{selected.achievements.map((a, i) => <li key={i}>{a}</li>)}</ul> : <p className="cd-muted">No achievements have been provided yet.</p>)}
                    {tab === 'Platform' && (selected.platform ? <p className="cd-pre">{selected.platform}</p> : <p className="cd-muted">No platform has been provided yet.</p>)}
                    {(tab === 'Media' || tab === 'Q&A') && <p className="cd-muted">No information has been provided yet.</p>}
                  </div>

                  <div className="cd-profile-buttons">
                    <button type="button" className={compare.includes(selected.id) ? 'cd-btn ghost active' : 'cd-btn ghost'} onClick={() => toggleCompare(selected.id)} disabled={!compare.includes(selected.id) && compare.length >= MAX_COMPARE}>
                      <Scale size={18} /> {compare.includes(selected.id) ? 'Remove from Compare' : 'Compare'}
                    </button>
                    <button type="button" className="cd-btn" onClick={() => { setTab('Platform'); setExpanded(true); }}>View Full Profile →</button>
                  </div>
                </>
              ) : (
                <p className="cd-muted">Select a candidate to see their profile.</p>
              )}
            </section>

            <section className="cd-panel">
              <header className="cd-compare-head">
                <Scale size={24} />
                <div><h2>Compare Candidates</h2><p>Select up to {MAX_COMPARE} candidates to compare their platforms.</p></div>
              </header>
              <div className="cd-chips">
                {compareList.map((c) => (
                  <span className="cd-chip" key={c.id}>{c.name}
                    <button type="button" aria-label={`Remove ${c.name}`} onClick={() => toggleCompare(c.id)}><X size={14} /></button>
                  </span>
                ))}
                <button type="button" className="cd-chip-add" disabled={!selected || compare.includes(selected?.id ?? '') || compare.length >= MAX_COMPARE} onClick={() => selected && toggleCompare(selected.id)}>
                  <Plus size={16} /> Add Candidate
                </button>
              </div>
              <button type="button" className="cd-compare-now" disabled={compareList.length < 2} onClick={() => setShowCompare((s) => !s)}>
                {showCompare ? 'Hide Comparison' : 'Compare Now'} →
              </button>
              {compareList.length < 2 && <p className="cd-muted cd-hint">Add at least two candidates to compare.</p>}
              {showCompare && compareList.length >= 2 && (
                <div className="cd-compare-table" role="table">
                  <div role="row" className="cd-cmp-row head"><span role="columnheader" />{compareList.map((c) => <span role="columnheader" key={c.id}>{c.name}</span>)}</div>
                  {(['Party', 'Grade', 'Slogan', 'Platform', 'Achievements'] as const).map((label) => (
                    <div role="row" className="cd-cmp-row" key={label}>
                      <span role="rowheader">{label}</span>
                      {compareList.map((c) => (
                        <span role="cell" key={c.id}>{label === 'Party' ? c.party || '—' : label === 'Grade' ? `${c.grade || '—'}${c.section ? ` – ${c.section}` : ''}` : label === 'Slogan' ? c.slogan || '—' : label === 'Platform' ? c.platform || '—' : c.achievements.join(', ') || '—'}</span>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>

        <div className="cd-bottom">
          <section className="cd-panel">
            <header className="cd-bottom-head"><Megaphone size={22} /><h2>Latest Announcements</h2><Link href="/announcements" className="cd-link">View All →</Link></header>
            {news?.length ? (
              <ul className="cd-ann">
                {news.slice(0, 3).map((a) => (
                  <li key={a.id}><span className="cd-date">{dateLabel(a.published_at)}</span><strong>{a.title}</strong><span className="cd-ann-body">{a.body}</span></li>
                ))}
              </ul>
            ) : <p className="cd-muted">{news ? 'No announcements yet.' : 'Announcements are not available right now.'}</p>}
          </section>

          <section className="cd-panel">
            <header className="cd-bottom-head"><CalendarDays size={22} /><h2>Important Dates</h2><Link href="/elections" className="cd-link">View Full Schedule →</Link></header>
            {dateLabel(data?.election?.startsAt ?? null) || dateLabel(data?.election?.endsAt ?? null) ? (
              <ul className="cd-dates">
                {([['Start of Online Voting', data?.election?.startsAt, 'blue'], ['End of Online Voting', data?.election?.endsAt, 'red']] as const).map(([label, iso, color]) => dateLabel(iso ?? null) && (
                  <li key={label}><i className={color} /><span>{dateLabel(iso ?? null)}</span><b>{label}</b></li>
                ))}
              </ul>
            ) : <p className="cd-muted">Dates have not been set yet.</p>}
          </section>

          <section className="cd-panel cd-organizer">
            <header className="cd-bottom-head"><Headset size={22} /><div><h2>School Election Organizer</h2><p>Need assistance? Contact the School Election Organizer.</p></div></header>
            <div className="cd-org">
              <div className="cd-org-person">
                <Image src={org('orgPhoto') || '/organizer-placeholder.svg'} unoptimized alt="" width={64} height={64} className="cd-org-photo" />
                <div><strong>{org('orgName')}</strong><span>{org('orgOffice')}</span></div>
              </div>
              <ul className="cd-org-contact">
                <li><Phone size={15} /><a href={`tel:${org('orgPhone').replace(/\D/g, '')}`}>{org('orgPhone')}</a></li>
                <li><Mail size={15} /><a href={`mailto:${org('orgEmail')}`}>{org('orgEmail')}</a></li>
                <li><MapPin size={15} />{org('orgOffice')}</li>
                <li><Clock size={15} />{org('orgHours')}</li>
              </ul>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Select({label, value, onChange, options, allLabel}: {label: string; value: string; onChange: (v: string) => void; options: string[]; allLabel: string}) {
  return (
    <label className="cd-select">
      <select aria-label={allLabel} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o} value={o}>{o.startsWith('All ') ? label : o}</option>)}
      </select>
      <ChevronDown size={16} />
    </label>
  );
}

function CandidateCard({c, horizontal, active, onView}: {c: Candidate; horizontal: boolean; active: boolean; onView: () => void}) {
  const media = (
    <div className="cd-photo" style={{background: tintFor(c.id)}}>
      {c.photo ? <Image src={c.photo} alt={c.name} fill sizes="(max-width:760px) 100vw, 320px" unoptimized className="cd-img" /> : <span>{initials(c.name)}</span>}
      {!horizontal && <span className="cd-rank">#{c.number}</span>}
    </div>
  );
  const pill = c.party ? <span className="cd-party" style={{color: partyColor(c.party), background: `${partyColor(c.party)}18`}}><Users size={12} />{c.party}</span> : null;
  const summary = (c.platform || c.biography || '');
  const short = summary.length > 110 ? `${summary.slice(0, 110).trimEnd()}…` : summary;
  return (
    <article className={`cd-card${active ? ' active' : ''}${horizontal ? ' row' : ''}`}>
      {horizontal ? (
        <>
          {media}
          <div className="cd-card-body">
            {pill}
            <h3>{c.name}</h3>
            {c.slogan && <p className="cd-card-slogan">“{c.slogan}”</p>}
            <button type="button" className="cd-view" onClick={onView}>View Profile →</button>
          </div>
        </>
      ) : (
        <>
          {media}
          <div className="cd-card-body">
            {pill}
            <h3>{c.name}</h3>
            {c.slogan && <p className="cd-card-slogan">“{c.slogan}”</p>}
            {short && <p className="cd-card-text">{short}</p>}
            <button type="button" className="cd-view" onClick={onView}>View Profile →</button>
          </div>
        </>
      )}
    </article>
  );
}