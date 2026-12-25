import { NextResponse } from 'next/server';
import { z } from 'zod';
import { SUPPORT_CONCERN_TYPES } from '@/lib/support-request';
import { originAllowed } from '@/lib/election-admin';
import { studentAdmin } from '@/lib/student-admin';

const input = z.object({ status: z.enum(['submitted', 'pending', 'in_progress', 'resolved', 'closed']) }).strict();
const TYPES = [...SUPPORT_CONCERN_TYPES];
const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!originAllowed(req)) return json({ error: 'Request rejected' }, 403);
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const { id } = await params;
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!z.string().uuid().safeParse(id).success || !parsed.success) return json({ error: 'Invalid request' }, 400);

  const { data, error } = await ctx.db.from('support_requests').update({ status: parsed.data.status })
    .eq('id', id).eq('school_id', ctx.schoolId).in('concern_type', TYPES).select('id').maybeSingle();
  if (error) return json({ error: 'Unable to update the request' }, 503);
  if (!data) return json({ error: 'Request not found' }, 404);
  await ctx.db.from('audit_logs').insert({
    school_id: ctx.schoolId, actor_id: ctx.userId, action: 'support_request.status_changed',
    target_type: 'support_request', target_id: id, metadata: { status: parsed.data.status },
  });
  return json({ ok: true });
}
