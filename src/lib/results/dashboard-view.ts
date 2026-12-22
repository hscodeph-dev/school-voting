import { percent, type Publication } from './results-math';

export type DashboardPayload = {
  totalStudents: number;
  elections: { id: string; title: string; status: string; starts_at: string | null; ends_at: string | null }[];
  current: { id: string; title: string; status: string; starts_at: string | null; ends_at: string | null } | null;
  stats: { candidates?: { total?: number; approved?: number; pending?: number }; eligible_unprovisioned?: number } | null;
  counts: { ongoing: number; scheduled: number; completed: number };
  organizerAccounts: number;
  turnout: { eligible: number; voted: number; remaining: number; percent: number } | null;
  results: Publication | null;
  audit: { action: string; target_type: string | null; created_at: string }[];
  pending: { supportSubmitted: number; securityAlerts: number };
  updatedAt: string;
};

const n = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('en-US') : '\u2014');
const date = (v: string | null) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
export const dateRange = (a: string | null, b: string | null) => `${date(a) ?? 'Start not set'} \u2013 ${date(b) ?? 'End not set'}`;
export const when = (v: string) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};
const pretty = (s: string) => s.split('.').map((p) => p.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())).join('.');

/** Everything the Super Admin dashboard shows, derived from the API payload. Nothing here is a made-up figure. */
export function dashboardView(d: DashboardPayload | null) {
  const t = d?.turnout ?? null;
  const cur = d?.current ?? null;
  return {
    values: {
      'Total Students (Registered)': { value: n(d?.totalStudents) },
      'Eligible Students': { value: n(t?.eligible), note: cur ? `For ${cur.title}` : 'No current election' },
      'Students Who Voted': { value: n(t?.voted), note: t ? `${t.percent}% turnout` : undefined },
      'Students Not Yet Voted': { value: n(t?.remaining), note: t ? `${percent(t.remaining, t.eligible)}% remaining` : undefined },
      'Total Elections': { value: n(d?.elections.length) },
      'Ongoing Elections': { value: n(d?.counts.ongoing), note: 'Active now' },
      'Upcoming Elections': { value: n(d?.counts.scheduled), note: 'Scheduled' },
      'Completed Elections': { value: n(d?.counts.completed), note: 'Finished' },
      'Total Candidates': { value: n(d?.stats?.candidates?.total), note: 'Current election' },
      'Election Organizers': { value: n(d?.organizerAccounts), note: 'Active accounts' },
    } as Record<string, { value: string; note?: string }>,
    pending: {
      'Candidates pending approval': d?.stats?.candidates?.pending ?? 0,
      'Contact / support requests': d?.pending.supportSubmitted ?? 0,
      'Students not yet provisioned': d?.stats?.eligible_unprovisioned ?? 0,
      'Security alerts (last 7 days)': d?.pending.securityAlerts ?? 0,
    } as Record<string, number>,
    currentTitle: cur?.title ?? 'No current election',
    currentStatus: cur?.status ?? null,
    currentDates: cur ? dateRange(cur.starts_at, cur.ends_at) : '',
    turnoutPercent: t ? `${t.percent}%` : '\u2014',
    statusList: (d?.elections ?? []).slice(0, 5).map((e) => ({ id: e.id, title: e.title, status: e.status, dates: dateRange(e.starts_at, e.ends_at) })),
    activity: (d?.audit ?? []).map((a) => [pretty(a.action), a.target_type ? pretty(a.target_type) : '\u2014', when(a.created_at)] as const),
    lastUpdated: d ? new Date(d.updatedAt).toLocaleTimeString('en-US') : '',
  };
}
