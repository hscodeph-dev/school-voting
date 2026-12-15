"use client";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { Image as ImageIcon } from "lucide-react";
import SuperAdminFrame, { useSuperAdminNotice } from "@/components/admin/super-admin-frame";
import "./admin-dashboard.css";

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
function DashboardContent() {
  const notify = useSuperAdminNotice();
  return (
      <div className="sv4-main">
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
                  <button type="button" onClick={() => notify(n)}>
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
                  <button type="button" key={n} onClick={() => notify(n)}>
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
                  onClick={() => notify(n + " hero")}
                >
                  <ImageIcon size={20} aria-hidden="true" />
                  <small>{n}</small>
                </button>
              ))}
            </div>
          </section>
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
