'use client';
import {useSiteContent} from '@/lib/use-site-content';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect, useState, type ReactNode} from 'react';
import {BookOpen, CalendarDays, ChartNoAxesColumnIncreasing, Ellipsis, FileText, Headset, House, Info, Lock, Megaphone, ShieldCheck, Users, Vote, X} from 'lucide-react';
import HeaderSocials from '../header-socials';
import './mobile.css';
import './mobile-overrides.css';

const MORE = [
  ['Live results', '/live-results', ChartNoAxesColumnIncreasing], ['How to vote', '/how-to-vote', BookOpen],
  ['Announcements', '/announcements', Megaphone], ['About', '/about', Info], ['Contact us', '/contact-us', Headset],
  ['FAQ', '/faq', FileText], ['Privacy policy', '/privacy-policy', Lock], ['Terms of use', '/terms', ShieldCheck],
] as const;
const TABS = [['Home', '/', House], ['Elections', '/elections', CalendarDays], ['Vote', '/vote-now', Vote], ['Candidates', '/candidates', Users]] as const;

export default function MobileNav({children}: {page: string; children: ReactNode}) {
  const brand = useSiteContent('branding');
  const path = usePathname();
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (!more) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setMore(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [more]);
  const inMore = MORE.some(([, h]) => h === path) || ['/contact-us', '/about'].includes(path);
  return (
    <>
      <div className="pm-only pm">
      <header className="pm-top">
        {/* Every page shows the same saved name and logo as the web header. */}
        <Link href="/" className="pm-brand" aria-label={brand.name || 'Home'}>
          {brand.logo && <span><img src={brand.logo} alt="" width={36} height={36} style={{width: '100%', height: '100%', objectFit: 'contain'}} /></span>}
          {brand.name && <b>{brand.name}</b>}
        </Link>
      </header>
      </div>
      {children}
      <div className="pm-only pm">
      <nav className="pm-tabs" aria-label="Main">
        {TABS.map(([l, h, I]) => (
          <Link key={h} href={h} className={`${h === '/vote-now' ? 'go ' : ''}${path === h || (h === '/vote-now' && path.startsWith('/vote/')) ? 'on' : ''}`} aria-current={path === h ? 'page' : undefined}><I size={h === '/vote-now' ? 26 : 22} aria-hidden="true" /><span>{l}</span></Link>))}
        <button type="button" className={inMore ? 'on' : ''} aria-expanded={more} onClick={() => setMore(true)}><Ellipsis size={22} aria-hidden="true" /><span>More</span></button>
      </nav>
      {more && (
        <div className="pm-sheet-wrap" onClick={() => setMore(false)}>
          <div className="pm-sheet" role="dialog" aria-modal="true" aria-label="More pages" onClick={e => e.stopPropagation()}>
            <button type="button" className="pm-x" aria-label="Close" onClick={() => setMore(false)}><X size={20} /></button>
            <h2>More</h2>
            <ul className="pm-more">{MORE.map(([l, h, I]) => <li key={h}><Link href={h} onClick={() => setMore(false)}><I size={22} aria-hidden="true" />{l}</Link></li>)}</ul>
            <HeaderSocials className="pm-socials" />
          </div>
        </div>)}
      </div>
    </>
  );
}
