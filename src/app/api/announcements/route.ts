import { NextResponse } from 'next/server';
import { serviceDb } from '@/lib/student-verification';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Public list of published announcements. Only rows whose publish time has passed are returned. */
export async function GET() {
  try {
    const db = serviceDb();
    // Same single-school assumption as the support request route: anything else returns an empty list.
    const { data: schools, error: schoolError } = await db.from('schools').select('id').limit(2);
    if (schoolError || !schools || schools.length !== 1) return json({ items: [] });

    const { data, error } = await db
      .from('announcements')
      .select('id,title,body,category,pinned,published_at')
      .eq('school_id', schools[0].id)
      .not('published_at', 'is', null)
      .lte('published_at', new Date().toISOString())
      .order('pinned', { ascending: false })
      .order('published_at', { ascending: false })
      .limit(50);
    if (error) return json({ error: 'Announcements could not be loaded.' }, 503);
    return json({ items: data ?? [] });
  } catch {
    return json({ error: 'Announcements could not be loaded.' }, 503);
  }
}
