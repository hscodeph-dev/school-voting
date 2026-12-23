'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Images,
  ImageIcon,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  Palette,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  Trophy,
  UserCog,
  UserRoundCheck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import FitToDesign from './fit-to-design';
import './super-admin-frame.css';
import './mobile.css';
import useTableLabels from './use-table-labels';

type NavItem = { label: string; icon: LucideIcon; href?: string };
type NavGroup = { title: string; items: NavItem[] };

// Items with an href are live pages. The rest are previews and show a notice.
const NAV: NavGroup[] = [
  { title: 'Dashboard', items: [{ label: 'Dashboard', icon: LayoutDashboard, href: '/admin/dashboard' }] },
  {
    title: 'Election management',
    items: [
      { label: 'Elections', icon: CalendarDays, href: '/admin/elections' },
      { label: 'Candidates', icon: Users, href: '/admin/candidates' },
      { label: 'Student Management', icon: GraduationCap, href: '/admin/students' },
      { label: 'Verification Requests', icon: ClipboardCheck, href: '/admin/verification-requests' },
      { label: 'Voting Eligibility', icon: UserRoundCheck, href: '/admin/voting-eligibility' },
      { label: 'Live Results', icon: ChartNoAxesColumnIncreasing, href: '/admin/live-results' },
      { label: 'Election Results', icon: Trophy, href: '/admin/election-results' },
    ],
  },
  {
    title: 'Organizers',
    items: [
      { label: 'Organizers', icon: UserCog, href: '/admin/organizers' },
      { label: 'Organizer Assignments', icon: UserCog, href: '/admin/organizer-assignments' },
    ],
  },
  {
    title: 'Website',
    items: [
      { label: 'Hero Section Management', icon: ImageIcon, href: '/admin/website/hero' },
      { label: 'Page Content Management', icon: FileText, href: '/admin/website/content' },
      { label: 'Website Branding', icon: Palette, href: '/admin/website/branding' },
      { label: 'Media Library', icon: Images, href: '/admin/website/media' },
    ],
  },
  {
    title: 'Communication',
    items: [
      { label: 'Announcements', icon: Megaphone },
      { label: 'Contact Requests', icon: Mail },
    ],
  },
  {
    title: 'Reports & logs',
    items: [
      { label: 'Reports', icon: FileText },
      { label: 'Audit Logs', icon: ScrollText },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'Admin Accounts', icon: UserCog },
      { label: 'Roles & Permissions', icon: LockKeyhole },
    ],
  },
  { title: 'Security', items: [{ label: 'Security Center', icon: ShieldAlert }] },
  { title: 'System', items: [{ label: 'System Settings', icon: Settings }] },
];

const NoticeContext = createContext<(item: string) => void>(() => undefined);

/** Lets any page inside the frame show the "preview" notice for a feature that is not built yet. */
export function useSuperAdminNotice() {
  return useContext(NoticeContext);
}

function isActive(pathname: string, href: string) {
  if (href === '/admin/dashboard') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function SuperAdminFrame({ name, children }: { name?: string; children: ReactNode }) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [notifications, setNotifications] = useState(false);
  const [menu, setMenu] = useState(false);
  const [newRequests, setNewRequests] = useState(0);
  const content = useRef<HTMLElement>(null);
  useTableLabels(content);

  // The red dot on the bell means there are verification requests nobody has picked up yet.
  useEffect(() => {
    let live = true;
    fetch('/api/admin/verification-requests', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { requests?: { status: string }[] } | null) => {
        if (live && d?.requests) setNewRequests(d.requests.filter((x) => x.status === 'submitted').length);
      })
      .catch(() => undefined);
    return () => { live = false; };
  }, [pathname]);

  // While the menu is open the page behind it must not scroll; only the menu does.
  useEffect(() => {
    if (!menu) return;
    const page = document.documentElement;
    const before = [page.style.overflow, document.body.style.overflow];
    page.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    // Turning the phone or widening the window past the phone layout closes the menu.
    const phone = window.matchMedia('(max-width:850px)');
    const widened = () => { if (!phone.matches) setMenu(false); };
    phone.addEventListener('change', widened);
    return () => {
      [page.style.overflow, document.body.style.overflow] = before;
      phone.removeEventListener('change', widened);
    };
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menu]);

  const bell = (className: string) => (
    <button
      type="button"
      className={className}
      onClick={() => { setMenu(false); setNotifications(!notifications); }}
      aria-label={newRequests ? `Notifications, ${newRequests} new` : 'Notifications'}
      aria-expanded={notifications}
    >
      <Bell size={className === 'sa-mbtn' ? 25 : 20} />
      {newRequests > 0 && <span className="sa-dot" aria-hidden="true" />}
    </button>
  );

  const notify = (item: string) =>
    setNotice(`${item} is a preview. Functionality is scheduled for a later phase; no database operation was performed.`);

  async function logout() {
    try {
      const r = await fetch('/api/auth/logout', { method: 'POST' });
      if (!r.ok) throw Error();
      router.push('/admin/login');
      router.refresh();
    } catch {
      setNotice('Logout failed; please try again.');
    }
  }

  return (
    <NoticeContext.Provider value={notify}>
      <div className="sa-root">
        <div className="sa-mobile">
          <span className="sa-mlogo" aria-hidden="true"><GraduationCap size={28} /></span>
          <span className="sa-mtitle">
            <b>School Voting</b>
            <small>Super Admin</small>
          </span>
          {bell('sa-mbtn')}
          <span className="sa-mdivider" aria-hidden="true" />
          <button type="button" className="sa-mbtn" onClick={() => { setNotifications(false); setMenu(!menu); }} aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="sa-menu">
            {menu ? <X size={28} /> : <Menu size={28} />}
          </button>
        </div>
        {menu && <div className="sa-backdrop" onClick={() => setMenu(false)} aria-hidden="true" />}

        <aside id="sa-menu" className={`sa-sidebar${menu ? ' open' : ''}`} aria-label="Super admin navigation">
          <div className="sa-brand">
            <span className="sa-brand-mark">
              <GraduationCap size={20} aria-hidden="true" />
            </span>
            <span>
              <b>School Voting</b>
              <small>Super Admin</small>
            </span>
          </div>
          <nav className="sa-nav" onClick={() => setMenu(false)}>
            {NAV.map((group) => (
              <section key={group.title}>
                <h3>{group.title}</h3>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = item.href ? isActive(pathname, item.href) : false;
                  const content = (
                    <>
                      <Icon size={17} aria-hidden="true" />
                      <span>{item.label}</span>
                    </>
                  );
                  return item.href ? (
                    <Link
                      key={item.label}
                      href={item.href}
                      className={`sa-item${active ? ' active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                    >
                      {content}
                    </Link>
                  ) : (
                    <button type="button" key={item.label} className="sa-item" onClick={() => notify(item.label)}>
                      {content}
                    </button>
                  );
                })}
              </section>
            ))}
          </nav>
          <div className="sa-mfoot">
            <span>{name}<small>Super Admin</small></span>
            <button type="button" onClick={logout}><LogOut size={17} aria-hidden="true" /> Logout</button>
          </div>
        </aside>

        <div className="sa-work">
          <header className="sa-header">
            <div className="sa-search">
              <Search size={17} aria-hidden="true" />
              <input
                aria-label="Search dashboard"
                placeholder="Search students, elections, candidates..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button type="button" onClick={() => notify('Search')}>
                Search
              </button>
            </div>
            {bell('sa-icon-btn sa-bell')}
            {name && (
              <span className="sa-user">
                {name}
                <small>Super Admin</small>
              </span>
            )}
            <button type="button" className="sa-icon-btn sa-logout" onClick={logout} aria-label="Logout">
              <LogOut size={19} />
            </button>
            {notifications && (
              <div className="sa-popover">
                {newRequests > 0 ? (
                  <Link href="/admin/verification-requests" onClick={() => setNotifications(false)}>
                    {newRequests} new verification {newRequests === 1 ? 'request' : 'requests'}
                  </Link>
                ) : 'No new verification requests.'}
              </div>
            )}
          </header>

          <main className="sa-content" ref={content}>
            <FitToDesign>{children}</FitToDesign>
          </main>
        </div>

        {notice && (
          <div className="sa-toast" role="status">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} aria-label="Dismiss">
              <X size={16} />
            </button>
          </div>
        )}
      </div>
    </NoticeContext.Provider>
  );
}
