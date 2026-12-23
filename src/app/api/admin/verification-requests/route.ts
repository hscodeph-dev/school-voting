import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { studentAdmin } from '@/lib/student-admin';

const TYPES = ['Student ID Not Recognized', 'Incorrect Student Information', 'Email OTP Problem', 'Unable to Vote'];
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const update = z.object({ id: z.string().uuid(), status: z.enum(['submitted', 'pending', 'in_progress', 'resolved', 'closed']) }).strict();

export async function GET() {
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const { data, error } = await ctx.db.from('support_requests')
    .select('id,name,email,student_id_text,concern_type,message,status,created_at')
    .eq('school_id', ctx.schoolId).in('concern_type', TYPES)
    .order('created_at', { ascending: false }).limit(200);
  return error ? json({ error: 'Unable to load requests' }, 503) : json({ requests: data });
}

export async function PATCH(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return json({ error: 'Request rejected' }, 403);
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const parsed = update.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);
  const { id, status } = parsed.data;
  const { data, error } = await ctx.db.from('support_requests').update({ status })
    .eq('id', id).eq('school_id', ctx.schoolId).in('concern_type', TYPES).select('id').maybeSingle();
  if (error || !data) return json({ error: 'Unable to update the request' }, 404);
  await ctx.db.from('audit_logs').insert({ school_id: ctx.schoolId, actor_id: ctx.userId, action: 'support_request.status_changed', target_type: 'support_request', target_id: id, metadata: { status } });
  return json({ ok: true });
}
