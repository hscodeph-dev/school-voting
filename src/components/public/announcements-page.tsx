'use client';
import {useSiteContent} from '@/lib/use-site-content';
import Image from 'next/image';
import Link from 'next/link';
import {useEffect, useMemo, useState, type ComponentType} from 'react';
import {
  BarChart3, BookOpen, CalendarDays, ChevronDown, ChevronRight, Clock, Headset, Link as LinkIcon,
  Mail, MapPin, Megaphone, Phone, Pin, Search, Send, Users, Vote,
} from 'lucide-react';
import './announcements-page.css';

type Item = {id: string; title: string; body: string; category: string; pinned: boolean; published_at: string};
type Icon = ComponentType<{size?: number}>;

const FILTERS = ['All', 'Election Updates', 'Reminders', 'Schedule', 'Guidelines', 'Results', 'General'];
const TAG_COLOR: Record<string, string> = {
  'Election Updates': '#d7344f', General: '#0866e8', Reminders: '#16a34a',
  Guidelines: '#7c3aed', Schedule: '#f59e0b', Results: '#0891b2',
};
const BANNER: Record<string, string> = {
  'Election Updates': '/announcements/banner-voting.jpg',
  General: '/announcements/banner-candidates.jpg',
  Reminders: '/announcements/banner-reminder.jpg',
  Guidelines: '/announcements/banner-guidelines.jpg',
  Schedule: '/announcements/banner-dates.jpg',
};
const QUICK_LINKS: {icon: Icon; label: string; href: string}[] = [
  {icon: Vote, label: 'View Elections', href: '/elections'},
  {icon: Users, label: 'View Candidates', href: '/candidates'},
  {icon: BookOpen, label: 'How to Vote', href: '/how-to-vote'},
  {icon: BarChart3, label: 'Live Results', href: '/live-results'},
];
const EXCERPT = 170;

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});

export default function AnnouncementsPage() {
  const cms = useSiteContent('page:announcements');
  const [items, setItems] = useState<Item[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let live = true;
    fetch('/api/announcements', {cache: 'no-store'})
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!live) return;
        if (!res.ok) {
          setLoadError(body.error || 'Announcements could not be loaded.');
          setItems([]);
          return;
        }
        setItems(body.items as Item[]);
      })
      .catch(() => {
        if (live) {
          setLoadError('Announcements could not be loaded.');
          setItems([]);
        }
      });
    return () => {
      live = false;
    };
  }, []);

  const all = useMemo(() => items ?? [], [items]);
  const featured = useMemo(() => all.find((a) => a.pinned) ?? all[0] ?? null, [all]);
  const visible = useMemo(
    () =>
      all
        .filter((a) => a.id !== featured?.id)
        .filter((a) => filter === 'All' || a.category === filter)
        .filter((a) => `${a.title} ${a.body}`.toLowerCase().includes(query.trim().toLowerCase())),
    [all, featured, filter, query],
  );

  return (
    <div className="an">
      {/* Hero: photo at its natural size on the right; handwriting and quote are positioned in photo coordinates. */}
      <section className="an-hero">
        <div className="an-hero-art" aria-hidden="true">
          <Image src="/announcements/hero-campus.jpg" alt="" fill sizes="(max-width:980px) 100vw, 896px" priority className="an-hero-photo" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cms.image && <img src={cms.image} alt="" style={{display: 'block', position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} />}
          <p className="an-script">Same<br />Students<br />Brighter<br />Tomorrows</p>
        </div>
        <div className="an-wrap an-hero-inner">
          <p className="an-kicker"><span className="an-kicker-icon"><Megaphone size={18} /></span> Announcements</p>
          <h1>{cms.title || <><span>Stay</span> <span className="an-accent">Informed</span></>}</h1>
          <p className="an-sub">{cms.intro || <>Get the latest updates about the school elections.</>}</p>
          <p className="an-lead">Important announcements, reminders, schedules, and other information to help you participate in a fair and successful election.</p>
        </div>
      </section>

      <div className="an-wrap">
        {/* Filters and search */}
        <div className="an-toolbar">
          <div className="an-filters" role="tablist" aria-label="Filter announcements">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                className={filter === f ? 'an-pill active' : 'an-pill'}
                onClick={() => setFilter(f)}
              >
                {f === 'All' ? 'All Announcements' : f}
              </button>
            ))}
          </div>
          <label className="an-search">
            <Search size={18} />
            <input
              type="search"
              aria-label="Search announcements"
              placeholder="Search announcements..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>

        <div className="an-main">
          {/* Left: announcement list */}
          <div className="an-list">
            {items === null && <p className="an-state">Loading announcements…</p>}
            {items !== null && loadError && <p className="an-state an-state-error">{loadError}</p>}
            {items !== null && !loadError && all.length === 0 && (
              <p className="an-state">No announcements have been published yet.</p>
            )}
            {items !== null && !loadError && all.length > 0 && visible.length === 0 && (
              <p className="an-state">No announcements match your search.</p>
            )}
            {visible.map((a) => (
              <AnnouncementCard
                key={a.id}
                item={a}
                expanded={!!open[a.id]}
                onToggle={() => setOpen((o) => ({...o, [a.id]: !o[a.id]}))}
              />
            ))}
          </div>

          {/* Right: pinned, quick links, help */}
          <div className="an-side">
            <section className="an-card">
              <header className="an-card-head">
                <Pin size={22} />
                <h2>Pinned Announcement</h2>
              </header>
              {featured ? (
                <article className="an-pinned">
                  <Banner category={featured.category} />
                  <h3>{featured.title}</h3>
                  <p>{featured.body.length > EXCERPT ? `${featured.body.slice(0, EXCERPT).trimEnd()}…` : featured.body}</p>
                  <p className="an-meta"><CalendarDays size={15} /> {dateLabel(featured.published_at)}</p>
                </article>
              ) : (
                <p className="an-state">No pinned announcement yet.</p>
              )}
            </section>

            <section className="an-card">
              <header className="an-card-head">
                <LinkIcon size={22} />
                <h2>Quick Links</h2>
              </header>
              <div className="an-quick">
                {QUICK_LINKS.map(({icon: I, label, href}) => (
                  <Link key={label} href={href} className="an-quick-btn">
                    <I size={19} />
                    <span>{label}</span>
                    <ChevronRight size={15} className="an-quick-chev" />
                  </Link>
                ))}
              </div>
            </section>

            <section className="an-card">
              <header className="an-card-head">
                <Headset size={26} />
                <div>
                  <h2>Need Help?</h2>
                  <p>Contact the School Election Organizer.</p>
                </div>
              </header>
              <div className="an-help">
                <div className="an-help-person">
                  <Image src="/about/organizer.jpg" alt="Mr. HS code" width={64} height={64} className="an-help-photo" />
                  <div>
                    <strong>Mr. HS code</strong>
                    <span>School Election Coordinator</span>
                    <span>Student Affairs Office</span>
                  </div>
                </div>
                <ul className="an-help-contact">
                  <HelpLine icon={Phone}><a href="tel:09XXXXXXXXX">09XX-XXX-XXXX</a></HelpLine>
                  <HelpLine icon={Mail}><a href="mailto:elections@school.edu.ph">elections@school.edu.ph</a></HelpLine>
                  <HelpLine icon={MapPin}><span>Student Affairs Office</span></HelpLine>
                  <HelpLine icon={Clock}><span>Mon - Fri, 8:00 AM - 5:00 PM</span></HelpLine>
                </ul>
              </div>
              <Link href="/contact-us" className="an-help-btn"><Send size={16} /> Contact Us</Link>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

function Banner({category}: {category: string}) {
  const src = BANNER[category];
  if (src) return <Image src={src} alt="" width={260} height={116} className="an-banner" />;
  return (
    <div className="an-banner an-banner-fallback" aria-hidden="true">
      <span>{category}</span>
    </div>
  );
}

function AnnouncementCard({item, expanded, onToggle}: {item: Item; expanded: boolean; onToggle: () => void}) {
  const excerpt = item.body.length > EXCERPT ? `${item.body.slice(0, EXCERPT).trimEnd()}…` : item.body;
  return (
    <article className="an-item">
      <Banner category={item.category} />
      <button type="button" className="an-item-body" aria-expanded={expanded} onClick={onToggle}>
        <span className="an-tag" style={{background: TAG_COLOR[item.category] ?? '#0866e8'}}>{item.category}</span>
        <h3>{item.title}</h3>
        <p>{expanded ? item.body : excerpt}</p>
        <span className="an-meta"><CalendarDays size={15} /> {dateLabel(item.published_at)}</span>
        <ChevronDown size={20} className={expanded ? 'an-chev open' : 'an-chev'} aria-hidden="true" />
      </button>
    </article>
  );
}

function HelpLine({icon: I, children}: {icon: Icon; children: React.ReactNode}) {
  return (
    <li>
      <I size={16} />
      {children}
    </li>
  );
}
