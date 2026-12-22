import { NextResponse } from 'next/server';
import { z } from 'zod';
import { publicLiveSnapshot } from '@/lib/public-election-data';

/** Public live-results snapshot. Contains no tallies, turnout, or voting activity. */
export async function GET(req: Request) {
  const q = z.string().uuid().safeParse(new URL(req.url).searchParams.get('election'));
  const snapshot = await publicLiveSnapshot(q.success ? q.data : null);
  if (!snapshot) return NextResponse.json({ error: 'Live results could not be loaded.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json(snapshot, { headers: { 'Cache-Control': 'no-store' } });
}
