import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { studentAdmin } from '@/lib/student-admin';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const kinds = z.enum(['election', 'candidate', 'student', 'request']);
const MESSAGES: Record<string, string> = {
  election_not_archived: 'Only archived elections can be deleted. Archive it first.',
  candidate_locked: 'Candidates can only be deleted while their election is a draft or scheduled.',
  student_has_voted: 'This student has received a ballot. Set them to inactive instead.',
  not_found: 'That record no longer exists.',
};
type Row = { id: string; name: string; detail: string };

export async function GET(req: NextRequest) {
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const kind = kinds.safeParse(req.nextUrl.searchParams.get('kind'));
  if (!kind.success) return json({ error: 'Invalid request' }, 400);
  const q = (req.nextUrl.searchParams.get('q') || '').replace(/[^a-zA-Z0-9 -]/g, '').slice(0, 60);
  const { db, schoolId } = ctx;
  let rows: Row[];
  let failed;
  if (kind.data === 'election') {
    let query = db.from('elections').select('id,title,status').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(100);
    if (q) query = query.ilike('title', `%${q}%`);
    const { data, error } = await query;
    failed = error; rows = (data ?? []).map((e) => ({ id: e.id, name: e.title, detail: e.status }));
  } else if (kind.data === 'candidate') {
    let query = db.from('candidates').select('id,full_name,elections!inner(title,status,school_id)').eq('elections.school_id', schoolId).limit(100);
    if (q) query = query.ilike('full_name', `%${q}%`);
    const { data, error } = await query;
    failed = error;
    rows = ((data ?? []) as unknown as { id: string; full_name: string; elections: { title: string; status: string } }[])
      .map((c) => ({ id: c.id, name: c.full_name, detail: `${c.elections.title} (${c.elections.status})` }));
  } else if (kind.data === 'student') {
    let query = db.from('students').select('id,student_id,full_name').eq('school_id', schoolId).order('student_id').limit(100);
    if (q) query = query.or(`student_id.ilike.%${q}%,full_name.ilike.%${q}%`);
    const { data, error } = await query;
    failed = error; rows = (data ?? []).map((s) => ({ id: s.id, name: s.full_name, detail: s.student_id }));
  } else {
    let query = db.from('support_requests').select('id,name,concern_type,status').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(100);
    if (q) query = query.ilike('name', `%${q}%`);
    const { data, error } = await query;
    failed = error; rows = (data ?? []).map((r) => ({ id: r.id, name: r.name, detail: `${r.concern_type} (${r.status})` }));
  }
  return failed ? json({ error: 'Unable to load records' }, 503) : json({ rows });
}

export async function DELETE(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return json({ error: 'Request rejected' }, 403);
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const body = z.object({ kind: kinds, id: z.string().uuid() }).strict().safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: 'Invalid request' }, 400);
  const { error } = await ctx.db.rpc('admin_delete_record', { p_actor: ctx.userId, p_kind: body.data.kind, p_id: body.data.id });
  if (error) {
    const code = error.message.replace('ERR:', '');
    return json({ error: MESSAGES[code] ?? 'Unable to delete. Check that the delete-records migration has been run.' }, 409);
  }
  return json({ ok: true });
}
