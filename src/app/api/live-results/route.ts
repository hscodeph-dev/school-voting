import { NextResponse } from 'next/server';
import { publicLiveSnapshot } from '@/lib/public-election-data';

/** Public live-results snapshot. Contains no tallies, turnout, or voting activity. */
export async function GET() {
  const snapshot = await publicLiveSnapshot();
  if (!snapshot) return NextResponse.json({ error: 'Live results could not be loaded.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json(snapshot, { headers: { 'Cache-Control': 'no-store' } });
}
