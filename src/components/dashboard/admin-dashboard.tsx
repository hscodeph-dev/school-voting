"use client";
import { useEffect, useRef, type ReactNode } from "react";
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

// The dashboard is designed at one fixed width and scaled to fill the window,
// so the layout stays identical at every window size.
const DESIGN_WIDTH = 1600;

type Tone = "blue" | "green" | "violet" | "orange" | "sky" | "gray" | "red" | "purple";

const statsRow1: { label: string; value: string; note?: string; icon: LucideIcon; tone: Tone }[] = [
  { label: "Total Students (Registered)", value: "2", icon: Users, tone: "blue" },
  { label: "Eligible Students", value: "2", note: "For Test Election", icon: UserCheck, tone: "green" },
  { label: "Students Who Voted", value: "0", note: "0.0% turnout", icon: Vote, tone: "violet" },
  { label: "Students Not Yet Voted", value: "2", note: "100.0% remaining", icon: UserX, tone: "orange" },
  { label: "Total Elections", value: "2", icon: CalendarDays, tone: "sky" },
];

const statsRow2: { label: string; value: string; note: string; icon: LucideIcon; tone: Tone }[] = [
  { label: "Ongoing Elections", value: "1", note: "Active now", icon: Activity, tone: "green" },
  { label: "Upcoming Elections", value: "0", note: "Scheduled", icon: Clock, tone: "blue" },
  { label: "Completed Elections", value: "0", note: "Finished", icon: CircleCheck, tone: "gray" },
  { label: "Total Candidates", value: "0", note: "Current election", icon: Users, tone: "red" },
  { label: "Election Organizers", value: "0", note: "Active accounts", icon: UserCog, tone: "purple" },
];

const activity = [
  ["Election.Updated", "Election", "Dec 17, 2:06 AM"],
  ["Election.Updated", "Election", "Dec 17, 2:06 AM"],
  ["Election.Updated", "Election", "Dec 17, 2:06 AM"],
  ["Election.Updated", "Election", "Dec 17, 2:06 AM"],
  ["Organizer.Edit Permission Changed", "School", "Dec 17, 2:05 AM"],
  ["Election.Updated", "Election", "Dec 17, 2:05 AM"],
];

const pendingTasks: { label: string; count: number; icon: LucideIcon; tone: Tone; action: boolean }[] = [
  { label: "Candidates pending approval", count: 0, icon: Pencil, tone: "blue", action: true },
  { label: "Contact / support requests", count: 0, icon: Headset, tone: "orange", action: true },
  { label: "Students not yet provisioned", count: 0, icon: UserPlus, tone: "sky", action: true },
  { label: "Security alerts (last 7 days)", count: 0, icon: ShieldAlert, tone: "red", action: false },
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
  const notify = useSuperAdminNotice();
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroll = scrollRef.current;
    const page = pageRef.current;
    if (!scroll || !page) return;
    const fit = () => {
      page.style.zoom = String(scroll.clientWidth / DESIGN_WIDTH);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(scroll);
    return () => observer.disconnect();
  }, []);

  const now = new Date();
  const dateText = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const timeText = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  return (
    <div className="ad-scroll" ref={scrollRef}>
      <div className="ad-page" ref={pageRef}>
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
            <StatCard key={s.label} {...s} />
          ))}
        </section>
        <section className="ad-stats">
          {statsRow2.map((s) => (
            <StatCard key={s.label} {...s} onViewAll={() => notify(s.label)} />
          ))}
        </section>

        {/* Overview row */}
        <section className="ad-row-3">
          <article className="ad-card">
            <CardHead
              icon={CalendarDays}
              title="Current Election Overview"
              badge={<span className="ad-badge ongoing">Ongoing</span>}
            />
            <h3 className="ad-election-name">Test Election</h3>
            <p className="ad-muted">
              <CalendarDays size={14} aria-hidden="true" /> Start not set – End not set
            </p>
            <div className="ad-overview">
              <div className="ad-donut-wrap">
                <svg viewBox="0 0 200 200" className="ad-donut" aria-hidden="true">
                  <circle cx="100" cy="100" r="80" fill="none" stroke="#d9e5f5" strokeWidth="24" />
                  <circle cx="100" cy="20" r="10" fill="#0866f5" />
                </svg>
                <div className="ad-donut-center">
                  <strong>—</strong>
                  <span>Voter Turnout</span>
                </div>
              </div>
              <ul className="ad-legend">
                <li>
                  <i style={{ background: "#9dc0f5" }} />
                  <div>
                    <strong>2</strong>
                    <span>Eligible Students</span>
                  </div>
                </li>
                <li>
                  <i style={{ background: "#0866f5" }} />
                  <div>
                    <strong>0</strong>
                    <span>Students Voted</span>
                  </div>
                </li>
                <li>
                  <i style={{ background: "#7b8794" }} />
                  <div>
                    <strong>2</strong>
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
            <p className="ad-dashed">
              Vote totals per candidate are not shown in this dashboard. Results appear on the Live Results page once they are published.
            </p>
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
            <div className="ad-status-row">
              <div>
                <strong>Test Election</strong>
                <span className="ad-muted">—</span>
              </div>
              <span className="ad-badge ongoing">Ongoing</span>
            </div>
            <div className="ad-status-row">
              <div>
                <strong>School Election</strong>
                <span className="ad-muted">Dec 21, 2026 – Dec 25, 2026</span>
              </div>
              <span className="ad-badge draft">draft</span>
            </div>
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
                {activity.map(([action, target, time], i) => (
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
              {pendingTasks.map(({ label, count, icon: Icon, tone, action }) => (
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
                  <strong>{count}</strong>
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
              <p>Hero banners for each public page. Editing is not available from this dashboard yet.</p>
            </div>
          </div>
          <div className="ad-heroes">
            {heroes.map((name) => (
              <button type="button" key={name} className="ad-hero" onClick={() => notify(`${name} hero`)}>
                <span className="ad-hero-thumb">
                  <Images size={18} aria-hidden="true" />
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