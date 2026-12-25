'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Archive,
  Bell,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Images,
  ImageIcon,
  KeyRound,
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
  Trash2,
  Trophy,
  UserCog,
  UserRound,
  UserRoundCheck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import FitToDesign from './fit-to-design';
import './super-admin-frame.css';
import './mobile.css';
import useTableLabels from './use-table-labels';
import { NotificationPanel, useNotifications } from './notifications';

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
      { label: 'Verification Requests', icon: ClipboardCheck, href: '/admin/verification' },
      { label: 'Voting Eligibility', icon: UserRoundCheck, href: '/admin/eligibility' },
      { label: 'Live Results', icon: ChartNoAxesColumnIncreasing, href: '/admin/live-results' },
      { label: 'Election Results', icon: Trophy, href: '/admin/results' },
      { label: 'Ballot Keys', icon: KeyRound, href: '/admin/ballot-keys' },
      { label: 'Archive', icon: Archive, href: '/admin/archive' },
      { label: 'Delete Records', icon: Trash2, href: '/admin/records' },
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

let sidebarScroll = 0; // survives page changes, because each page renders its own frame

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
  const alerts = useNotifications();
  const bellLabel = alerts.count ? `Notifications, ${alerts.count} unread` : 'Notifications';

  const [menu, setMenu] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const logoutDialog = useRef<HTMLDialogElement>(null);
  // Phone layout: slide-in menu and tables shown as cards.
  const [drawer, setDrawer] = useState(false);
  const content = useRef<HTMLElement>(null);
  useTableLabels(content);
  useEffect(() => {
    if (!drawer) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const phone = window.matchMedia('(max-width:850px)');
    const widened = () => { if (!phone.matches) setDrawer(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    phone.addEventListener('change', widened);
    window.addEventListener('keydown', escape);
    return () => {
      document.body.style.overflow = overflow;
      phone.removeEventListener('change', widened);
      window.removeEventListener('keydown', escape);
    };
  }, [drawer]);

  const notify = (item: string) =>
    setNotice(`${item} is a preview. Functionality is scheduled for a later phase; no database operation was performed.`);

  async function logout() {
    setLeaving(true);
    try {
      const r = await fetch('/api/auth/logout', { method: 'POST' });
      if (!r.ok) throw Error();
      router.push('/admin/login');
      router.refresh();
    } catch {
      logoutDialog.current?.close();
      setLeaving(false);
      setNotice('Logout failed; please try again.');
    }
  }

  return (
    <NoticeContext.Provider value={notify}>
      <div className="sa-root">
        <div className="sa-mobile">
          <span className="sa-mlogo" aria-hidden="true"><GraduationCap size={28} /></span>
          <span className="sa-mtitle"><b>School Voting</b><small>Super Admin</small></span>
          <button type="button" className="sa-mbtn" onClick={() => { setDrawer(false); setNotifications(!notifications); }} aria-label={bellLabel} aria-expanded={notifications}>
            <Bell size={25} />
            {alerts.count > 0 && <i aria-hidden="true" />}
          </button>
          <span className="sa-mdivider" aria-hidden="true" />
          <button type="button" className="sa-mbtn" onClick={() => { setNotifications(false); setDrawer(!drawer); }} aria-label={drawer ? 'Close menu' : 'Open menu'} aria-expanded={drawer} aria-controls="sa-drawer">
            {drawer ? <X size={28} /> : <Menu size={28} />}
          </button>
        </div>
        {drawer && <div className="sa-backdrop" onClick={() => setDrawer(false)} aria-hidden="true" />}

        <aside id="sa-drawer" ref={(el) => { if (el) el.scrollTop = sidebarScroll; }} onScroll={(e) => { sidebarScroll = e.currentTarget.scrollTop; }} className={`sa-sidebar${drawer ? ' open' : ''}`} aria-label="Super admin navigation">
          <div className="sa-brand">
            <span className="sa-brand-mark">
              <GraduationCap size={20} aria-hidden="true" />
            </span>
            <span>
              <b>School Voting</b>
              <small>Super Admin</small>
            </span>
          </div>
          <nav className="sa-nav" onClick={() => setDrawer(false)}>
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
            <span>{name || 'Admin'}<small>Super Admin</small></span>
            <button type="button" onClick={() => { setDrawer(false); logoutDialog.current?.showModal(); }}><LogOut size={17} aria-hidden="true" />Logout</button>
          </div>
        </aside>

        <div className="sa-work">
          <header className="sa-header">
            <form className="sa-search" role="search" onSubmit={(e) => { e.preventDefault(); notify('Search'); }}>
              <Search size={16} aria-hidden="true" />
              <input aria-label="Search dashboard" placeholder="Search students, elections, candidates..." value={search} onChange={(e) => setSearch(e.target.value)} />
              <button type="submit"><Search size={14} aria-hidden="true" />Search</button>
            </form>
            <div className="sa-actions">
              <button type="button" className="sa-bell" onClick={() => { setNotifications(!notifications); setMenu(false); }} aria-label={bellLabel} aria-expanded={notifications}>
                <Bell size={17} />
                {alerts.count > 0 && <i aria-hidden="true" />}
              </button>
              <button type="button" className="sa-profile" onClick={() => { setMenu(!menu); setNotifications(false); }} aria-label="Account menu" aria-expanded={menu}>
                <span className="sa-avatar"><UserRound size={16} aria-hidden="true" /></span>
                <span className="sa-user">{name || 'Admin'}<small>Super Admin</small></span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
            </div>
            {notifications && <NotificationPanel {...alerts} onClose={() => setNotifications(false)} />}
            {menu && (
              <div className="sa-popover sa-menu">
                <button type="button" onClick={() => { setMenu(false); logoutDialog.current?.showModal(); }}>
                  <LogOut size={15} aria-hidden="true" />Logout
                </button>
              </div>
            )}
          </header>

          <main className="sa-content" ref={content}>
            <FitToDesign>{children}</FitToDesign>
          </main>
        </div>

        <dialog ref={logoutDialog} className="sa-modal" aria-labelledby="sa-logout-title">
          <span><LogOut size={22} aria-hidden="true" /></span>
          <h2 id="sa-logout-title">Log out?</h2>
          <p>You will need to sign in again to use the admin page.</p>
          <div>
            <button type="button" autoFocus onClick={() => logoutDialog.current?.close()}>Cancel</button>
            <button type="button" className="yes" disabled={leaving} onClick={logout}>{leaving ? 'Logging out...' : 'Yes, log out'}</button>
          </div>
        </dialog>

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
