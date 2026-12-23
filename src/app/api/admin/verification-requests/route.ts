import { NextResponse } from 'next/server';
import { studentAdmin } from '@/lib/student-admin';

const TYPES = ['Student ID Not Recognized', 'Incorrect Student Information', 'Email OTP Problem'];
const LIMIT = 200;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Verification-related contact requests for the admin's school, newest first. */
export async function GET() {
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const { data, error } = await ctx.db.from('support_requests')
    .select('id,name,email,student_id_text,concern_type,message,status,created_at')
    .eq('school_id', ctx.schoolId).in('concern_type', TYPES)
    .order('created_at', { ascending: false }).limit(LIMIT);
  if (error) return json({ error: 'Unable to load requests' }, 503);

  const ids = [...new Set((data ?? []).map((r) => r.student_id_text?.trim()).filter(Boolean))] as string[];
  const found = new Set<string>();
  if (ids.length) {
    const students = await ctx.db.from('students').select('student_id').eq('school_id', ctx.schoolId).in('student_id', ids);
    if (students.error) return json({ error: 'Unable to check student records' }, 503);
    for (const s of students.data ?? []) found.add(s.student_id);
  }
  return json({
    requests: (data ?? []).map((r) => ({ ...r, inRecords: r.student_id_text ? found.has(r.student_id_text.trim()) : null })),
    limited: (data ?? []).length === LIMIT,
  });
}
