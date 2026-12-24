import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkOrigin } from '@/lib/auth-security';
import { studentAdmin } from '@/lib/student-admin';

const schema = z.object({ studentIds: z.array(z.string().uuid()).max(100).optional() }).strict();
const BATCH = 100; // keeps each request well inside serverless time limits
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** GET: how many active students still need a verified login identity. */
export async function GET() {
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const [{ count: active }, { count: done }] = await Promise.all([
    ctx.db.from('students').select('id', { count: 'exact', head: true }).eq('school_id', ctx.schoolId).eq('enrollment_status', 'active'),
    ctx.db.from('student_identities').select('student_id', { count: 'exact', head: true }).eq('school_id', ctx.schoolId),
  ]);
  return json({ activeStudents: active ?? 0, provisioned: done ?? 0 });
}

/** POST: create or link Supabase Auth identities. Admin only; students can never self-register. */
export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return json({ error: 'Request rejected' }, 403);
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  let raw: unknown = {};
  try { const text = await req.text(); raw = text ? JSON.parse(text) : {}; } catch { return json({ error: 'Invalid request' }, 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);

  const { data: students, error } = await ctx.db
    .from('students').select('id,school_email')
    .eq('school_id', ctx.schoolId).eq('enrollment_status', 'active').order('created_at').limit(2000);
  if (error) return json({ error: 'Unable to load students' }, 503);
  const { data: mapped } = await ctx.db.from('student_identities').select('student_id').eq('school_id', ctx.schoolId).limit(5000);
  const done = new Set((mapped ?? []).map((m: { student_id: string }) => m.student_id));
  const wanted = parsed.data.studentIds ? new Set(parsed.data.studentIds) : null;
  const pending = (students ?? [])
    .filter((s: { id: string }) => !done.has(s.id) && (!wanted || wanted.has(s.id)))
    .slice(0, BATCH) as { id: string; school_email: string }[];

  const result = { created: 0, linked: 0, conflicts: 0, failed: 0, remaining: 0 };
  for (const s of pending) {
    const email = s.school_email.trim().toLowerCase();
    try {
      let authId: string | null = null;
      const found = await ctx.db.rpc('auth_user_id_by_email', { p_email: email });
      if (found.error) { result.failed++; continue; }
      let wasCreated = false;
      if (typeof found.data === 'string') {
        authId = found.data;
      } else {
        const created = await ctx.db.auth.admin.createUser({
          email, email_confirm: true, app_metadata: { school_voting_role: 'student' },
        });
        if (created.error || !created.data.user) {
          // A concurrent provision may have created it first: look it up again before giving up.
          const again = await ctx.db.rpc('auth_user_id_by_email', { p_email: email });
          if (typeof again.data !== 'string') { result.failed++; continue; }
          authId = again.data;
        } else {
          authId = created.data.user.id;
          wasCreated = true;
        }
      }
      // Staff accounts must never become student identities (the database enforces this too).
      const [{ data: adm }, { data: org }] = await Promise.all([
        ctx.db.from('admin_users').select('id').eq('id', authId).maybeSingle(),
        ctx.db.from('organizer_users').select('id').eq('id', authId).maybeSingle(),
      ]);
      if (adm || org) { result.conflicts++; continue; }
      const link = await ctx.db.from('student_identities').insert({ student_id: s.id, school_id: ctx.schoolId, auth_user_id: authId });
      if (link.error) { result.conflicts++; continue; } // duplicate identity or trigger refusal
      if (wasCreated) result.created++; else result.linked++;
    } catch {
      result.failed++;
    }
  }
  result.remaining = Math.max(0, (students ?? []).filter((s: { id: string }) => !done.has(s.id)).length - pending.length);
  await ctx.db.from('audit_logs').insert({
    school_id: ctx.schoolId, actor_id: ctx.userId, action: 'student.identities_provisioned', target_type: 'student',
    metadata: { created: result.created, linked: result.linked, conflicts: result.conflicts, failed: result.failed },
  });
  return json({ ok: true, ...result });
}

/** DELETE: stop sending voting codes to one student (removes the link, not the student record). */
export async function DELETE(req: NextRequest) {
  if (!checkOrigin(req)) return json({ error: 'Request rejected' }, 403);
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const parsed = z.object({ studentId: z.string().uuid() }).strict().safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);
  const { studentId } = parsed.data;
  const { error } = await ctx.db.from('student_identities').delete().eq('student_id', studentId).eq('school_id', ctx.schoolId);
  if (error) return json({ error: 'Unable to turn off email codes' }, 503);
  await ctx.db.from('audit_logs').insert({ school_id: ctx.schoolId, actor_id: ctx.userId, action: 'student.email_deactivated', target_type: 'student', target_id: studentId });
  return json({ ok: true });
}
