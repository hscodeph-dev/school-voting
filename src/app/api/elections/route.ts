import { NextResponse } from 'next/server';
import { publicElectionDirectory } from '@/lib/public-election-data';

/** Public election list. Never includes turnout, voted counts, or voter activity. */
export async function GET() {
  const data = await publicElectionDirectory();
  if (!data) return NextResponse.json({ error: 'Elections could not be loaded.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
