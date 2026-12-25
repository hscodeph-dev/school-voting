import { NextResponse } from 'next/server';
import { z } from 'zod';
import { publicCandidateDirectory } from '@/lib/public-election-data';

/** Public list of approved candidates. Pending, disqualified and archived candidates are never returned. */
export async function GET(req: Request) {
  const q = z.string().uuid().safeParse(new URL(req.url).searchParams.get('election'));
  const data = await publicCandidateDirectory(q.success ? q.data : null);
  if (!data) return NextResponse.json({ error: 'Candidates could not be loaded.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
