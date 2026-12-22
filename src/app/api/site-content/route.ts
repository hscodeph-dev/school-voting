import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const content: Record<string, unknown> = {};
  if (url && key) {
    const db = createClient(url, key, { auth: { persistSession: false } });
    const { data } = await db.from('site_content').select('key,value').order('updated_at');
    for (const row of data ?? []) content[row.key] = row.value;
  }
  return NextResponse.json({ content });
}
