"use client";
import { useEffect, useState, type ReactNode } from "react";
import { createClient } from "@supabase/supabase-js";
import { rank } from "@/lib/results/results-math";
import { dashboardView, type DashboardPayload } from "@/lib/results/dashboard-view";
import {
  Activity,
  ArrowRight,
  Bell,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Clock,
  FileText,
  Headset,
  Images,
  ImageIcon,
  Megaphone,
  Pencil,
  Plus,
  ShieldAlert,
  Upload,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  Users,
  Vote,
  type LucideIcon,
} from "lucide-react";
import SuperAdminFrame, { useSuperAdminNotice } from "@/components/admin/super-admin-frame";
import "./admin-dashboard.css";

type Tone = "blue" | "green" | "violet" | "orange" | "sky" | "gray" | "red" | "purple";

const statsRow1: { label: string; value: string; note?: string; icon: LucideIcon; tone: Tone }[] = [
  { label: "Total Students (Registered)", value: "—", icon: Users, tone: "blue" },
  { label: "Eligible Students", value: "—", icon: UserCheck, tone: "green" },
  { label: "Students Who Voted", value: "—", icon: Vote, tone: "violet" },
  { label: "Students Not Yet Voted", value: "—", icon: UserX, tone: "orange" },
  { label: "Total Elections", value: "—", icon: CalendarDays, tone: "sky" },
];

const statsRow2: { label: string; value: string; note?: string; icon: LucideIcon; tone: Tone }[] = [
  { label: "Ongoing Elections", value: "—", icon: Activity, tone: "green" },
  { label: "Upcoming Elections", value: "—", icon: Clock, tone: "blue" },
  { label: "Completed Elections", value: "—", icon: CircleCheck, tone: "gray" },
  { label: "Total Candidates", value: "—", icon: Users, tone: "red" },
  { label: "Election Organizers", value: "—", icon: UserCog, tone: "purple" },
];

const pendingTasks: { label: string; icon: LucideIcon; tone: Tone; action: boolean }[] = [
  { label: "Candidates pending approval", icon: Pencil, tone: "blue", action: true },
  { label: "Contact / support requests", icon: Headset, tone: "orange", action: true },
  { label: "Students not yet provisioned", icon: UserPlus, tone: "sky", action: true },
  { label: "Security alerts (last 7 days)", icon: ShieldAlert, tone: "red", action: false },
];

const quickActions: { label: string; icon: LucideIcon; muted?: boolean }[] = [
  { label: "Create New Election", icon: CalendarDays },
  { label: "View Live Results", icon: ChartNoAxesColumnIncreasing },
  { label: "Add Candidate", icon: UserPlus },
  { label: "Manage Announcements", icon: Megaphone },
  { label: "Import Student List", icon: Upload },
  { label: "Generate Reports", icon: FileText, muted: true },
  { label: "Add Election Organizer", icon: UserCog },
  { label: "Edit Website Hero", icon: ImageIcon, muted: true },
];

const heroes = ["Home", "Elections", "Candidates", "How to Vote", "Live Results", "Announcements", "About", "Contact Us", "Vote Now"];
const slugOf = (name: string) => name.toLowerCase().replaceAll(" ", "-");
const heroKey = (name: string) => (name === "Home" ? "hero" : `page:${slugOf(name)}`);
const heroHref = (name: string) => (name === "Home" ? "/admin/website/hero" : `/admin/website/content?page=${slugOf(name)}`);

function StatCard({
  label,
  value,
  note,
  icon: Icon,
  tone,
  onViewAll,
}: {
  label: string;
  value: string;
  note?: string;
  icon: LucideIcon;
  tone: Tone;
  onViewAll?: () => void;
}) {
  return (
    <article className={`ad-stat ad-tone-${tone}`}>
      <span className="ad-stat-icon">
        <Icon size={22} aria-hidden="true" />
      </span>
      <div className="ad-stat-body">
        <small>{label}</small>
        <strong>{value}</strong>
        {note && <span>{note}</span>}
      </div>
      {onViewAll && (
        <button type="button" className="ad-link" onClick={onViewAll}>
          View all <ArrowRight size={14} aria-hidden="true" />
        </button>
      )}
    </article>
  );
}

function CardHead({ icon: Icon, title, action, badge }: { icon?: LucideIcon; title: string; action?: ReactNode; badge?: ReactNode }) {
  return (
    <div className="ad-card-head">
      <h2>
        {Icon && <Icon size={18} aria-hidden="true" />}
        {title}
        {badge}
      </h2>
      {action}
    </div>
  );
}

function DashboardContent() {
  const [live, setLive] = useState<DashboardPayload | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => fetch("/api/admin/dashboard", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (on && d && Array.isArray(d.elections) && d.counts) setLive(d); })
      .catch(() => {});
    load();
    // Participation is read every 30 s. Realtime is used only for the "new results published" signal:
    // streaming ballot inserts would reveal when each vote happened, so they are never subscribed to.
    const timer = setInterval(load, 30000);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
    client?.channel("dashboard-results").on("postgres_changes", { event: "*", schema: "public", table: "result_notices" }, load).subscribe();
    return () => { on = false; clearInterval(timer); client?.removeAllChannels(); };
  }, []);
  const view = dashboardView(live);
  const t = live?.turnout ?? null;
  const show = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString());
  const pct = t ? Math.min(100, Math.max(0, t.percent)) : 0;
  const R = 80, C = 2 * Math.PI * R;

  const notify = useSuperAdminNotice();
  const now = new Date();
  const dateText = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const timeText = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  const [banners, setBanners] = useState<Record<string, { image?: string }>>({});
  useEffect(() => {
    fetch("/api/admin/site-content", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setBanners(d.content ?? {}))
      .catch(() => {});
  }, []);
  return (
    <div className="ad-scroll">
      <div className="ad-page">
        {/* Welcome banner */}
        <section className="ad-banner">
          <div className="ad-banner-text">
            <p>Good day,</p>
            <h1>
              Welcome back, <span>Super Admin!</span>
            </h1>
            <p className="ad-banner-sub">Here&apos;s an overview of your school election system.</p>
          </div>
          <span className="ad-banner-motto" aria-hidden="true">
            Empowering Students
            <br />
            Building a Brighter Tomorrow
          </span>
          <div className="ad-date" suppressHydrationWarning>
            <strong>{dateText}</strong>
            <span>{timeText}</span>
          </div>
        </section>

        {/* Stat rows */}
        <section className="ad-stats">
          {statsRow1.map((s) => (
            <StatCard key={s.label} {...s} {...view.values[s.label]} />
          ))}
        </section>
        <section className="ad-stats">
          {statsRow2.map((s) => (
            <StatCard key={s.label} {...s} {...view.values[s.label]} onViewAll={() => notify(s.label)} />
          ))}
        </section>

        {/* Overview row */}
        <section className="ad-row-3">
          <article className="ad-card">
            <CardHead
              icon={CalendarDays}
              title="Current Election Overview"
              badge={view.currentStatus ? <span className={`ad-badge ${view.currentStatus}`}>{view.currentStatus}</span> : undefined}
            />
            <h3 className="ad-election-name">{view.currentTitle}</h3>
            <p className="ad-muted">
              <CalendarDays size={14} aria-hidden="true" /> {view.currentDates || "—"}
            </p>
            <div className="ad-overview">
              <div className="ad-donut-wrap">
                <svg viewBox="0 0 200 200" className="ad-donut" aria-hidden="true">
                  <circle cx="100" cy="100" r="80" fill="none" stroke="#d9e5f5" strokeWidth="24" />
                  <circle cx="100" cy="100" r="80" fill="none" stroke="#0866f5" strokeWidth="24" strokeLinecap="round" strokeDasharray={`${(pct / 100) * C} ${C}`} transform="rotate(-90 100 100)" />
                </svg>
                <div className="ad-donut-center">
                  <strong>{view.turnoutPercent}</strong>
                  <span>Voter Turnout</span>
                </div>
              </div>
              <ul className="ad-legend">
                <li>
                  <i style={{ background: "#9dc0f5" }} />
                  <div>
                    <strong>{show(t?.eligible)}</strong>
                    <span>Eligible Students</span>
                  </div>
                </li>
                <li>
                  <i style={{ background: "#0866f5" }} />
                  <div>
                    <strong>{show(t?.voted)}</strong>
                    <span>Students Voted</span>
                  </div>
                </li>
                <li>
                  <i style={{ background: "#7b8794" }} />
                  <div>
                    <strong>{show(t?.remaining)}</strong>
                    <span>Not Yet Voted</span>
                  </div>
                </li>
              </ul>
            </div>
          </article>

          <article className="ad-card">
            <CardHead
              icon={Vote}
              title="Live Vote Counts"
              action={
                <button type="button" className="ad-link" onClick={() => notify("View Full Results")}>
                  View Full Results <ArrowRight size={14} aria-hidden="true" />
                </button>
              }
            />
            {!live?.results && (
              <p className="ad-dashed">
                Vote totals per candidate are not shown until results are published under the privacy rules.
              </p>
            )}
            {live?.results?.positions.map((p) => (
              <div key={p.id}>
                <h3 className="ad-election-name">{p.title}</h3>
                {rank(p).map((c) => (
                  <div className="ad-status-row" key={c.id}>
                    <strong>{c.rank}. {c.name}</strong>
                    <span className="ad-muted">{c.votes.toLocaleString()} ({c.percent}%)</span>
                  </div>
                ))}
              </div>
            ))}
          </article>

          <article className="ad-card">
            <CardHead
              icon={ChartNoAxesColumnIncreasing}
              title="Election Status"
              action={
                <button type="button" className="ad-link" onClick={() => notify("Election Status")}>
                  View All <ArrowRight size={14} aria-hidden="true" />
                </button>
              }
            />
            {view.statusList.length === 0 && <p className="ad-muted">No elections yet.</p>}
            {view.statusList.map((e) => (
              <div className="ad-status-row" key={e.id}>
                <div>
                  <strong>{e.title}</strong>
                  <span className="ad-muted">{e.dates}</span>
                </div>
                <span className={`ad-badge ${e.status}`}>{e.status}</span>
              </div>
            ))}
          </article>
        </section>

        {/* Activity / tasks / actions row */}
        <section className="ad-row-bottom">
          <article className="ad-card">
            <CardHead
              icon={Activity}
              title="Recent Activity"
              action={
                <button type="button" className="ad-link" onClick={() => notify("Recent Activity")}>
                  View All <ArrowRight size={14} aria-hidden="true" />
                </button>
              }
            />
            <table className="ad-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Date &amp; Time</th>
                </tr>
              </thead>
              <tbody>
                {view.activity.length === 0 && (<tr><td colSpan={3}>No recent activity.</td></tr>)}
                {view.activity.map(([action, target, time], i) => (
                  <tr key={i}>
                    <td>{action}</td>
                    <td>{target}</td>
                    <td>{time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>

          <article className="ad-card">
            <CardHead icon={Bell} title="Pending Tasks" />
            <div className="ad-tasks">
              {pendingTasks.map(({ label, icon: Icon, tone, action }) => (
                <button
                  type="button"
                  key={label}
                  className="ad-task"
                  onClick={() => notify(label)}
                  disabled={!action}
                >
                  <span className={`ad-task-icon ad-tone-${tone}`}>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="ad-task-label">{label}</span>
                  <strong>{view.pending[label] ?? 0}</strong>
                  {action && <ArrowRight size={16} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </article>

          <article className="ad-card">
            <CardHead icon={Plus} title="Quick Actions" />
            <div className="ad-actions">
              {quickActions.map(({ label, icon: Icon, muted }) => (
                <button
                  type="button"
                  key={label}
                  className={`ad-action${muted ? " muted" : ""}`}
                  onClick={() => notify(label)}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </article>
        </section>

        {/* Website hero strip */}
        <section className="ad-card">
          <div className="ad-hero-head">
            <ImageIcon size={20} aria-hidden="true" />
            <div>
              <h2>Website Hero Management</h2>
              <p>Select a page to edit its banner. Live Results keeps its original design and opens for viewing.</p>
            </div>
          </div>
          <div className="ad-heroes">
            {heroes.map((name) => (
              <button type="button" key={name} className="ad-hero" onClick={() => window.location.assign(name === "Live Results" ? "/live-results" : heroHref(name))}>
                <span className="ad-hero-thumb">
                  {banners[heroKey(name)]?.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={banners[heroKey(name)].image} alt="" style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8}} />
                    : <Images size={18} aria-hidden="true" />}
                </span>
                <small>{name}</small>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}


export default function AdminDashboard({ name }: { name: string }) {
  return (
    <SuperAdminFrame name={name}>
      <DashboardContent />
    </SuperAdminFrame>
  );
}
