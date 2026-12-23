import { NextResponse } from 'next/server';
import { studentAdmin } from '@/lib/student-admin';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Archived elections and candidates. Archived requests come from the verification-requests API. */
export async function GET() {
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const [elections, candidates] = await Promise.all([
    ctx.db.from('elections').select('id,title').eq('school_id', ctx.schoolId).eq('status', 'archived').order('created_at', { ascending: false }).limit(200),
    ctx.db.from('candidates').select('id,full_name,election_id,elections!inner(title,school_id)').eq('elections.school_id', ctx.schoolId).eq('approval_status', 'archived').limit(200),
  ]);
  if (elections.error || candidates.error) return json({ error: 'Unable to load the archive' }, 503);
  return json({ elections: elections.data, candidates: candidates.data });
}
