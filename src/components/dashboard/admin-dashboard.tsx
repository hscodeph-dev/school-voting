"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  UserRoundCheck,
  ClipboardCheck,
  ChartNoAxesColumnIncreasing,
  Trophy,
  UserCog,
  Image as ImageIcon,
  FileText,
  Palette,
  Images,
  Megaphone,
  Mail,
  ScrollText,
  ShieldAlert,
  Settings,
  LockKeyhole,
  Search,
  Bell,
  Menu,
  X,
  LogOut,
  GraduationCap,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import "./admin-dashboard.css";
const groups = [
  ["DASHBOARD", "Dashboard"],
  [
    "ELECTION MANAGEMENT",
    "Elections",
    "Candidates",
    "Student Management",
    "Verification Requests",
    "Voting Eligibility",
    "Live Results",
    "Election Results",
  ],
  ["ORGANIZER MANAGEMENT", "Organizers", "Organizer Assignments"],
  [
    "WEBSITE MANAGEMENT",
    "Hero Section Management",
    "Page Content Management",
    "Website Branding",
    "Media Library",
  ],
  ["COMMUNICATION", "Announcements", "Contact Requests"],
  ["REPORTS & LOGS", "Reports", "Audit Logs"],
  ["ADMINISTRATION", "Admin Accounts", "Roles & Permissions"],
  ["SECURITY", "Security Center"],
  ["SYSTEM", "System Settings"],
];
const icons = [
  LayoutDashboard,
  CalendarDays,
  Users,
  GraduationCap,
  ClipboardCheck,
  UserRoundCheck,
  ChartNoAxesColumnIncreasing,
  Trophy,
  UserCog,
  UserCog,
  ImageIcon,
  FileText,
  Palette,
  Images,
  Megaphone,
  Mail,
  FileText,
  ScrollText,
  UserCog,
  LockKeyhole,
  ShieldAlert,
  Settings,
];
const metrics = [
  ["Total Registered Students", "2,500"],
  ["Eligible Students", "2,480"],
  ["Students Voted", "1,842"],
  ["Students Remaining", "638"],
  ["Voter Turnout", "74.3%"],
  ["Total Elections", "4"],
  ["Ongoing Elections", "1"],
  ["Upcoming Elections", "2"],
  ["Completed Elections", "1"],
  ["Total Candidates", "28"],
  ["Election Organizers", "3"],
];
const elections = [
  ["Student Council Election 2026", "Ongoing"],
  ["Class Officers Election 2026", "Upcoming"],
  ["Club Elections 2026", "Upcoming"],
  ["Sports Council Election 2025", "Completed"],
];
const tasks: [string, number][] = [
  ["Student verification requests", 5],
  ["Contact requests", 3],
  ["Candidate approvals", 2],
  ["Organizer activation", 1],
];
export default function AdminDashboard({ name }: { name: string }) {
  const router = useRouter();
  const [menu, setMenu] = useState(false),
    [notice, setNotice] = useState(""),
    [notifications, setNotifications] = useState(false),
    [search, setSearch] = useState("");
  function unavailable(item: string) {
    setNotice(
      `${item} is a preview. Functionality is scheduled for a later phase; no database operation was performed.`,
    );
  }
  async function logout() {
    try {
      const r = await fetch("/api/auth/logout", { method: "POST" });
      if (!r.ok) throw Error();
      router.push("/admin/login");
      router.refresh();
    } catch {
      setNotice("Logout failed; please try again.");
    }
  }
  let iconIndex = 0;
  return (
    <div className="sv4-root">
      <aside className={`sv4-sidebar ${menu ? "open" : ""}`}>
        <div className="sv4-brand">
          <GraduationCap />
          <span>
            <b>School Voting</b>
            <small>Super Admin</small>
          </span>
          <button
            type="button"
            onClick={() => setMenu(false)}
            className="sv4-close"
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>
        <nav>
          {groups.map((g) => (
            <section key={g[0]}>
              <h3>{g[0]}</h3>
              {g.slice(1).map((label) => {
                const Icon = icons[iconIndex++] || LayoutDashboard;
                return (
                  <button
                    type="button"
                    key={label}
                    className={label === "Dashboard" ? "active" : ""}
                    onClick={() => {
                      setMenu(false);
                      if (label !== "Dashboard") unavailable(label);
                    }}
                  >
                    <Icon size={17} />
                    {label}
                  </button>
                );
              })}
            </section>
          ))}
        </nav>
      </aside>
      <div className="sv4-work">
        <header className="sv4-header">
          <button
            className="sv4-menu"
            type="button"
            onClick={() => setMenu(true)}
            aria-label="Open menu"
          >
            <Menu />
          </button>
          <div className="sv4-search">
            <Search size={17} />
            <input
              aria-label="Search dashboard"
              placeholder="Search students, elections, candidates..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="button" onClick={() => unavailable("Search")}>
              Search
            </button>
          </div>
          <button
            type="button"
            className="sv4-bell"
            onClick={() => setNotifications(!notifications)}
            aria-label="Notifications"
          >
            <Bell size={21} />
          </button>
          <span className="sv4-user">
            {name}
            <small>Super Admin</small>
          </span>
          <button type="button" onClick={logout} aria-label="Logout">
            <LogOut size={19} />
          </button>
          {notifications && (
            <div className="sv4-notice">Sample notifications only.</div>
          )}
        </header>
        <main className="sv4-main">
          <div className="sv4-welcome">
            <p>Welcome back,</p>
            <h1>Super Admin!</h1>
            <span>Here&apos;s an overview of your school election system.</span>
          </div>
          <p className="sv4-demo">
            <b>DEMONSTRATION DATA:</b> All figures, candidates, activities, and
            results are fictional previews, not live database records.
          </p>
          <section className="sv4-metrics">
            {metrics.map(([label, value], i) => (
              <article key={label} className={`sv4-metric sv4-color-${i % 5}`}>
                <small>{label}</small>
                <strong>{value}</strong>
                <span>Sample data</span>
              </article>
            ))}
          </section>
          <section className="sv4-grid">
            <article className="sv4-card">
              <h2>Current Election Overview</h2>
              <h3>Student Council Election 2026</h3>
              <p>Sample election · illustrative turnout</p>
              <div className="sv4-chart">
                <ResponsiveContainer width="100%" height={190}>
                  <PieChart>
                    <Pie
                      data={[{ value: 1842 }, { value: 638 }]}
                      dataKey="value"
                      innerRadius={58}
                      outerRadius={78}
                      stroke="none"
                    >
                      <Cell fill="#0965f5" />
                      <Cell fill="#dce9fa" />
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div>
                  <strong>74.3%</strong>
                  <p>Voter turnout</p>
                  <p>1,842 of 2,480</p>
                </div>
              </div>
            </article>
            <article className="sv4-card">
              <h2>
                Live Vote Counts <small>(Sample)</small>
              </h2>
              {[
                ["Juan Dela Cruz", 45.9],
                ["Maria Santos", 35.1],
                ["Pedro Reyes", 18.9],
              ].map(([n, v]) => (
                <div className="sv4-result" key={n}>
                  <span>{n}</span>
                  <div>
                    <i style={{ width: `${v}%` }} />
                  </div>
                  <b>{v}%</b>
                </div>
              ))}
            </article>
            <article className="sv4-card">
              <h2>Election Status</h2>
              {elections.map(([n, s]) => (
                <div className="sv4-row" key={n}>
                  <span>{n}</span>
                  <b>{s}</b>
                </div>
              ))}
            </article>
            <article className="sv4-card">
              <h2>Recent Activity</h2>
              {[
                "Student record added",
                "Candidate approved",
                "Election updated",
                "Announcement published",
              ].map((n) => (
                <div className="sv4-row" key={n}>
                  {n}
                  <small>Sample activity</small>
                </div>
              ))}
            </article>
            <article className="sv4-card">
              <h2>Pending Tasks</h2>
              {tasks.map(([n, c]) => (
                <div className="sv4-row" key={n}>
                  <span>{n}</span>
                  <b>{c}</b>
                  <button type="button" onClick={() => unavailable(n)}>
                    Review
                  </button>
                </div>
              ))}
            </article>
            <article className="sv4-card">
              <h2>Quick Actions</h2>
              <div className="sv4-actions">
                {[
                  "Create New Election",
                  "Add Candidate",
                  "Import Student List",
                  "Add Election Organizer",
                  "View Live Results",
                  "Manage Announcements",
                  "Generate Reports",
                  "Edit Website Hero",
                ].map((n) => (
                  <button type="button" key={n} onClick={() => unavailable(n)}>
                    {n}
                  </button>
                ))}
              </div>
            </article>
          </section>
          <section className="sv4-card">
            <h2>Website Hero Management</h2>
            <p>
              Preview of editable public page hero sections. Editing is
              scheduled for Phase 12.
            </p>
            <div className="sv4-heroes">
              {[
                "Home",
                "Elections",
                "Candidates",
                "How to Vote",
                "Live Results",
                "Announcements",
                "About",
                "Contact Us",
                "Vote Now",
              ].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => unavailable(n + " hero")}
                >
                  <ImageIcon size={20} aria-hidden="true" />
                  <small>{n}</small>
                </button>
              ))}
            </div>
          </section>
          {notice && (
            <div className="sv4-toast" role="status">
              {notice}
              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Dismiss"
              >
                <X size={16} />
              </button>
            </div>
          )}
        </main>
      </div>
      {menu && (
        <button
          type="button"
          className="sv4-overlay"
          aria-label="Close sidebar"
          onClick={() => setMenu(false)}
        />
      )}
    </div>
  );
}