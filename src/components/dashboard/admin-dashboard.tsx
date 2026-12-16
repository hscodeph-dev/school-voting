'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useEffect, useState, type ComponentType} from 'react';
import {
  Activity, ArrowRight, Bell, CalendarDays, CircleCheck, Clock, Download, FileText, GraduationCap,
  Headset, Image as ImageIcon, LayoutList, Megaphone, Pencil, Plus, ShieldAlert, Trophy, UserPlus, Users, Vote, BarChart3,
} from 'lucide-react';
import SuperAdminFrame from '@/components/admin/super-admin-frame';
import './admin-dashboard.css';

type Icon = ComponentType<{size?: number}>;
type Election = {id: string; title: string; status: string; starts_at: string | null; ends_at: string | null; school_year: string | null};
type Stats = {
  positions: number;
  candidates: {total: number; pending: number; approved: number};
  eligible: number; voted: number; eligible_unprovisioned: number; organizers: number;
};
type Audit = {action: string; target_type: string | null; metadata: Record<string, unknown>; created_at: string};
type Snapshot = {
  totalStudents: number; elections: Election[]; current: Election | null; stats: Stats | null;
  counts: {ongoing: number; scheduled: number; completed: number};
  audit: Audit[]; pending: {supportSubmitted: number; securityAlerts: number};
};

const HERO_PAGES: {label: string; src: string}[] = [
  {label: 'Home', src: '/home/hero-students.jpg'},
  {label: 'Elections', src: '/elections/hero-campus-v2.jpg'},
  {label: 'Candidates', src: '/candidates/hero-students.jpg'},
  {label: 'How to Vote', src: '/how-to-vote/hero-students.jpg'},
  {label: 'Live Results', src: '/live-results/hero-campus.jpg'},
  {label: 'Announcements', src: '/announcements/hero-campus.jpg'},
  {label: 'About', src: '/about/hero-campus.jpg'},
  {label: 'Contact Us', src: '/contact-us/hero-building-v2.jpg'},
  {label: 'Vote Now', src: '/vote-now/hero-campus.jpg'},
];

const QUICK: {label: string; href?: string; icon: Icon}[] = [
  {label: 'Create New Election', href: '/admin/elections', icon: CalendarDays},
  {label: 'View Live Results', href: '/live-results', icon: BarChart3},
  {label: 'Add Candidate', href: '/admin/candidates', icon: UserPlus},
  {label: 'Manage Announcements', href: '/announcements', icon: Megaphone},
  {label: 'Import Student List', href: '/admin/students', icon: Download},
  {label: 'Generate Reports', icon: FileText},
  {label: 'Add Election Organizer', href: '/admin/elections', icon: Users},
  {label: 'Edit Website Hero', icon: ImageIcon},
];

const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : '—');
const dateLabel = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
};
const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
};
const STATUS_LABEL: Record<string, {label: string; cls: string}> = {
  ongoing: {label: 'Ongoing', cls: 'ongoing'},
  scheduled: {label: 'Upcoming', cls: 'upcoming'},
  completed: {label: 'Completed', cls: 'completed'},
  paused: {label: 'Paused', cls: 'paused'},
};

export default function AdminDashboard({name}: {name: string}) {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let live = true;
    fetch('/api/admin/dashboard', {cache: 'no-store'})
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!live) return;
        if (!r.ok) setError(body.error || 'Dashboard could not be loaded.');
        else setData(body as Snapshot);
      })
      .catch(() => live && setError('Dashboard could not be loaded.'));
    const tick = setInterval(() => setNow(new Date()), 30000);
    return () => {
      live = false;
      clearInterval(tick);
    };
  }, []);

  const s = data?.stats ?? null;
  const eligible = s?.eligible ?? 0;
  const voted = s?.voted ?? 0;
  const notVoted = Math.max(eligible - voted, 0);
  const turnoutPct = eligible > 0 ? (voted / eligible) * 100 : 0;

  return (
    <SuperAdminFrame name={name}>
      <div className="ad">
        {error && <p className="ad-error" role="alert">{error}</p>}

        {/* Welcome */}
        <section className="ad-welcome">
          <Image src="/about/hero-campus.jpg" alt="" fill sizes="1268px" className="ad-welcome-photo" />
          <div className="ad-welcome-inner">
            <p className="ad-greet">Good day,</p>
            <h1>Welcome back, <span>Super Admin!</span></h1>
            <p className="ad-sub">Here’s an overview of your school election system.</p>
          </div>
          <div className="ad-clock">
            <strong>{now.toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'})}</strong>
            <span>{now.toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'})}</span>
          </div>
          <p className="ad-script">Empowering Students<br />Building a Brighter Tomorrow</p>
        </section>

        {/* Stat cards */}
        <section className="ad-stats">
          <Stat tone="blue" icon={Users} label="Total Students (Registered)" value={data ? data.totalStudents.toLocaleString() : '—'} sub={data?.current?.school_year ?? ''} />
          <Stat tone="green" icon={CircleCheck} label="Eligible Students" value={data ? eligible.toLocaleString() : '—'} sub={data?.current ? `For ${data.current.title}` : 'No current election'} />
          <Stat tone="purple" icon={Vote} label="Students Who Voted" value={data ? voted.toLocaleString() : '—'} sub={data ? `${pct(voted, eligible)} turnout` : ''} />
          <Stat tone="orange" icon={Users} label="Students Not Yet Voted" value={data ? notVoted.toLocaleString() : '—'} sub={data ? `${pct(notVoted, eligible)} remaining` : ''} />
          <Stat tone="blue" icon={CalendarDays} label="Total Elections" value={data ? String(data.elections.length) : '—'} sub={data?.current?.school_year ?? ''} />
          <Stat tone="green" icon={Activity} label="Ongoing Elections" value={data ? String(data.counts.ongoing) : '—'} sub="Active now" link="/elections" />
          <Stat tone="blue" icon={Clock} label="Upcoming Elections" value={data ? String(data.counts.scheduled) : '—'} sub="Scheduled" link="/elections" />
          <Stat tone="grey" icon={CircleCheck} label="Completed Elections" value={data ? String(data.counts.completed) : '—'} sub="Finished" link="/elections" />
          <Stat tone="red" icon={Users} label="Total Candidates" value={s ? String(s.candidates.total) : '—'} sub="Current election" link="/admin/candidates" />
          <Stat tone="purple" icon={GraduationCap} label="Election Organizers" value={s ? String(s.organizers) : '—'} sub="Active accounts" link="/admin/elections" />
        </section>

        {/* Overview / live counts / status */}
        <section className="ad-row3">
          <div className="ad-panel">
            <header className="ad-head">
              <h2><CalendarDays size={20} /> Current Election Overview</h2>
              {data?.current && <span className={`ad-pill ${STATUS_LABEL[data.current.status]?.cls ?? ''}`}>{STATUS_LABEL[data.current.status]?.label ?? data.current.status}</span>}
            </header>
            {data?.current ? (
              <>
                <p className="ad-election-title">{data.current.title}</p>
                <p className="ad-dates"><CalendarDays size={15} /> {dateLabel(data.current.starts_at) ?? 'Start not set'} – {dateLabel(data.current.ends_at) ?? 'End not set'}</p>
                <div className="ad-overview">
                  <Donut pct={turnoutPct} />
                  <ul className="ad-legend">
                    <li><i className="lg-blue" /><div><strong>{eligible.toLocaleString()}</strong><span>Eligible Students</span></div></li>
                    <li><i className="lg-navy" /><div><strong>{voted.toLocaleString()}</strong><span>Students Voted</span></div></li>
                    <li><i className="lg-grey" /><div><strong>{notVoted.toLocaleString()}</strong><span>Not Yet Voted</span></div></li>
                  </ul>
                </div>
              </>
            ) : <p className="ad-muted">No election has been created yet.</p>}
          </div>

          <div className="ad-panel">
            <header className="ad-head">
              <h2><Trophy size={20} /> Live Vote Counts</h2>
              <Link href="/live-results" className="ad-link">View Full Results <ArrowRight size={15} /></Link>
            </header>
            <p className="ad-muted ad-empty-box">Vote totals per candidate are not shown in this dashboard. Results appear on the Live Results page once they are published.</p>
          </div>

          <div className="ad-panel">
            <header className="ad-head">
              <h2><LayoutList size={20} /> Election Status</h2>
              <Link href="/admin/elections" className="ad-link">View All <ArrowRight size={15} /></Link>
            </header>
            {data && data.elections.length === 0 && <p className="ad-muted">No elections yet.</p>}
            <ul className="ad-status-list">
              {(data?.elections ?? []).slice(0, 5).map((e) => {
                const st = STATUS_LABEL[e.status] ?? {label: e.status, cls: ''};
                return (
                  <li key={e.id}>
                    <div><strong>{e.title}</strong><span>{dateLabel(e.starts_at) ?? '—'}{e.ends_at ? ` – ${dateLabel(e.ends_at)}` : ''}</span></div>
                    <span className={`ad-pill ${st.cls}`}>{st.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Activity / pending / quick actions */}
        <section className="ad-row4">
          <div className="ad-panel">
            <header className="ad-head">
              <h2><Activity size={20} /> Recent Activity</h2>
              <Link href="/admin/elections" className="ad-link">View All <ArrowRight size={15} /></Link>
            </header>
            {data && data.audit.length === 0 && <p className="ad-muted">No activity recorded yet.</p>}
            {data && data.audit.length > 0 && (
              <table className="ad-table">
                <thead><tr><th>Action</th><th>Target</th><th>Date &amp; Time</th></tr></thead>
                <tbody>
                  {data.audit.map((a, i) => (
                    <tr key={`${a.created_at}-${i}`}>
                      <td>{a.action.replace(/_/g, ' ')}</td>
                      <td>{a.target_type ?? '—'}</td>
                      <td>{when(a.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="ad-panel">
            <header className="ad-head">
              <h2><Bell size={20} /> Pending Tasks</h2>
            </header>
            <ul className="ad-tasks">
              <Task icon={Pencil} tone="blue" label="Candidates pending approval" count={s?.candidates.pending ?? 0} href="/admin/candidates" />
              <Task icon={Headset} tone="orange" label="Contact / support requests" count={data?.pending.supportSubmitted ?? 0} href="/contact-us" />
              <Task icon={UserPlus} tone="blue" label="Students not yet provisioned" count={s?.eligible_unprovisioned ?? 0} href="/admin/students/provision" />
              <Task icon={ShieldAlert} tone="red" label="Security alerts (last 7 days)" count={data?.pending.securityAlerts ?? 0} href={undefined} />
            </ul>
          </div>

          <div className="ad-panel">
            <header className="ad-head">
              <h2><Plus size={20} /> Quick Actions</h2>
            </header>
            <div className="ad-quick">
              {QUICK.map(({label, href, icon: I}) =>
                href ? (
                  <Link key={label} href={href} className="ad-quick-btn"><I size={20} /> {label}</Link>
                ) : (
                  <span key={label} className="ad-quick-btn disabled" aria-disabled="true"><I size={20} /> {label}</span>
                ),
              )}
            </div>
          </div>
        </section>

        {/* Hero management */}
        <section className="ad-heroes">
          <div className="ad-hero-head">
            <ImageIcon size={26} />
            <div>
              <h2>Website Hero Management</h2>
              <p>Hero banners for each public page. Editing is not available from this dashboard yet.</p>
            </div>
          </div>
          <ul className="ad-hero-thumbs">
            {HERO_PAGES.map((p) => (
              <li key={p.label}>
                <div className="ad-thumb"><Image src={p.src} alt="" fill sizes="120px" className="ad-thumb-img" /></div>
                <span>{p.label}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </SuperAdminFrame>
  );
}

function Stat({icon: I, label, value, sub, tone, link}: {icon: Icon; label: string; value: string; sub: string; tone: string; link?: string}) {
  const body = (
    <>
      <span className={`ad-stat-icon ${tone}`}><I size={26} /></span>
      <div className="ad-stat-text">
        <span className="ad-stat-label">{label}</span>
        <strong>{value}</strong>
        <small>{sub}</small>
        {link && <span className="ad-stat-link">View all <ArrowRight size={14} /></span>}
      </div>
    </>
  );
  return <div className={`ad-stat ${tone}`}>{link ? <Link href={link} className="ad-stat-inner">{body}</Link> : <div className="ad-stat-inner">{body}</div>}</div>;
}

function Donut({pct}: {pct: number}) {
  const r = 70, c = 2 * Math.PI * r, dash = (Math.min(Math.max(pct, 0), 100) / 100) * c;
  return (
    <div className="ad-donut">
      <svg viewBox="0 0 180 180" width="180" height="180" aria-hidden="true">
        <circle cx="90" cy="90" r={r} fill="none" stroke="#dbe6f5" strokeWidth="18" />
        <circle cx="90" cy="90" r={r} fill="none" stroke="#1d6fe6" strokeWidth="18" strokeLinecap="round" strokeDasharray={`${dash} ${c}`} transform="rotate(-90 90 90)" />
      </svg>
      <div className="ad-donut-label"><strong>{pct > 0 ? `${pct.toFixed(1)}%` : '—'}</strong><span>Voter Turnout</span></div>
    </div>
  );
}

function Task({icon: I, tone, label, count, href}: {icon: Icon; tone: string; label: string; count: number; href?: string}) {
  const inner = (
    <>
      <span className={`ad-task-icon ${tone}`}><I size={18} /></span>
      <span className="ad-task-label">{label}</span>
      <span className="ad-task-count">{count}</span>
      {href ? <ArrowRight size={15} /> : <span className="ad-task-none" />}
    </>
  );
  return <li>{href ? <Link href={href} className="ad-task-row">{inner}</Link> : <div className="ad-task-row">{inner}</div>}</li>;
}
