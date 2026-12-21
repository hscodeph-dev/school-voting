import { NextResponse } from 'next/server';
import { publicCandidateDirectory } from '@/lib/public-election-data';

/** Public list of approved candidates. Pending, disqualified and archived candidates are never returned. */
export async function GET() {
  const data = await publicCandidateDirectory();
  if (!data) return NextResponse.json({ error: 'Candidates could not be loaded.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
