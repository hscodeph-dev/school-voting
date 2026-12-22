import { NextResponse } from 'next/server';
import { electionAdmin } from '@/lib/election-admin';
import { turnout } from '@/lib/results/results-math';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Admin dashboard snapshot. Admin-only: every query is scoped to the caller's school. */
export async function GET() {
  const ctx = await electionAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const db = ctx.db;
  const school = ctx.schoolId;
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [elections, students, audit, support, alerts, organizers] = await Promise.all([
    db.from('elections').select('id,title,status,starts_at,ends_at,school_year').eq('school_id', school)
      .order('starts_at', { ascending: false }).limit(50),
    db.from('students').select('id', { count: 'exact', head: true }).eq('school_id', school),
    db.from('audit_logs').select('action,target_type,metadata,created_at').eq('school_id', school)
      .order('created_at', { ascending: false }).limit(6),
    db.from('support_requests').select('id', { count: 'exact', head: true }).eq('school_id', school).eq('status', 'submitted'),
    db.from('security_events').select('id', { count: 'exact', head: true }).eq('school_id', school)
      .in('severity', ['warning', 'critical']).gte('created_at', since),
    db.from('organizer_users').select('id', { count: 'exact', head: true }).eq('school_id', school).eq('active', true),
  ]);
  if (elections.error || audit.error) return json({ error: 'Dashboard could not be loaded.' }, 503);

  const list = elections.data ?? [];
  const current = list.find((e) => e.status === 'ongoing') ?? list[0] ?? null;
  let stats: Record<string, unknown> | null = null;
  if (current) {
    const r = await db.rpc('election_stats', { p_actor: ctx.userId, p_election: current.id });
    stats = (r.data as Record<string, unknown> | null) ?? null;
  }
  // Participation comes from accepted ballots (the legacy "consumed" flag is not set by Phase 9).
  let turnoutNow = null, results = null;
  if (current) {
    const [t, r] = await Promise.all([
      db.rpc('phase10_turnout', { p_election: current.id }),
      db.rpc('phase10_read', { p_election: current.id }),
    ]);
    if (!t.error) { const n = t.data as { eligible: number; voted: number }; turnoutNow = turnout(n.eligible, n.voted); }
    if (!r.error) results = r.data;
  }
  const count = (s: string) => list.filter((e) => e.status === s).length;

  return json({
    totalStudents: students.count ?? 0,
    elections: list,
    current,
    stats,
    organizerAccounts: organizers.count ?? 0,
    turnout: turnoutNow,
    results,
    updatedAt: new Date().toISOString(),
    counts: { ongoing: count('ongoing'), scheduled: count('scheduled'), completed: count('completed') },
    audit: audit.data ?? [],
    pending: {
      supportSubmitted: support.count ?? 0,
      securityAlerts: alerts.count ?? 0,
    },
  }, 200);
}
