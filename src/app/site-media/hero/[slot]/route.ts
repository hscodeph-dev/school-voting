import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/auth-server';
import { BUCKET, HEROES, type Slot } from '@/lib/site-media';

export const dynamic = 'force-dynamic';

/** Serves the uploaded hero for a page, or redirects to the built-in picture. */
export async function GET(req: Request, { params }: { params: Promise<{ slot: string }> }) {
  const { slot } = await params;
  if (!Object.hasOwn(HEROES, slot)) return new NextResponse(null, { status: 404 });
  const headers = { 'Cache-Control': 'no-cache' };
  try {
    const { data } = await adminDb().storage.from(BUCKET).download(`hero/${slot}`);
    if (data) return new NextResponse(data, { headers: { ...headers, 'Content-Type': data.type, 'X-Content-Type-Options': 'nosniff' } });
  } catch { /* storage unavailable: use the built-in picture */ }
  const extra = new URL(req.url).searchParams.get('fallback');
  const path = extra === 'elections' ? HEROES.elections[1] : extra === 'mobile' ? '/home/hero-mobile.jpg' : HEROES[slot as Slot][1];
  return new NextResponse(null, { status: 307, headers: { ...headers, Location: path } });
}
