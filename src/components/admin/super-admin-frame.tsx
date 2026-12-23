'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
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
  Palette,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  Trophy,
  UserCog,
  UserRoundCheck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import FitToDesign from './fit-to-design';
import './super-admin-frame.css';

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
        <aside className="sa-sidebar" aria-label="Super admin navigation">
          <div className="sa-brand">
            <span className="sa-brand-mark">
              <GraduationCap size={20} aria-hidden="true" />
            </span>
            <span>
              <b>School Voting</b>
              <small>Super Admin</small>
            </span>
          </div>
          <nav className="sa-nav">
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
            <button
              type="button"
              className="sa-icon-btn"
              onClick={() => setNotifications(!notifications)}
              aria-label="Notifications"
            >
              <Bell size={20} />
            </button>
            {name && (
              <span className="sa-user">
                {name}
                <small>Super Admin</small>
              </span>
            )}
            <button type="button" className="sa-icon-btn" onClick={logout} aria-label="Logout">
              <LogOut size={19} />
            </button>
            {notifications && <div className="sa-popover">Sample notifications only.</div>}
          </header>

          <main className="sa-content">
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
