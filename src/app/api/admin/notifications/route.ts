import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { electionAdmin, originAllowed } from '@/lib/election-admin';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const input = z.union([z.object({ id: z.string().uuid() }).strict(), z.object({ all: z.literal(true) }).strict()]);
type Ctx = NonNullable<Awaited<ReturnType<typeof electionAdmin>>>;

/** Support requests of this school that this admin has not marked as read. */
const unread = (ctx: Ctx, columns: string) => ctx.db.from('support_requests')
  .select(`${columns},admin_notification_reads(admin_id)`, { count: 'exact' })
  .eq('school_id', ctx.schoolId).is('archived_at', null)
  .eq('admin_notification_reads.admin_id', ctx.userId).is('admin_notification_reads', null)
  .order('created_at', { ascending: false });

export async function GET() {
  const ctx = await electionAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const { data, count, error } = await unread(ctx, 'id,name,concern_type,message,created_at').limit(20);
  return error ? json({ error: 'Unable to load notifications.' }, 503) : json({ items: data, count: count ?? 0 });
}

export async function POST(req: NextRequest) {
  if (!originAllowed(req)) return json({ error: 'Request rejected' }, 403);
  const ctx = await electionAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);
  let ids: string[] = [];
  if ('id' in parsed.data) {
    const { data } = await ctx.db.from('support_requests').select('id').eq('id', parsed.data.id).eq('school_id', ctx.schoolId).maybeSingle();
    if (!data) return json({ error: 'Not found' }, 404);
    ids = [data.id];
  } else {
    const { data, error } = await unread(ctx, 'id').limit(1000);
    if (error) return json({ error: 'Unable to mark as read.' }, 503);
    ids = (data as unknown as { id: string }[]).map((r) => r.id);
  }
  if (!ids.length) return json({ ok: true });
  const { error } = await ctx.db.from('admin_notification_reads')
    .upsert(ids.map((request_id) => ({ admin_id: ctx.userId, request_id })), { onConflict: 'request_id,admin_id', ignoreDuplicates: true });
  return error ? json({ error: 'Unable to mark as read.' }, 503) : json({ ok: true });
}
