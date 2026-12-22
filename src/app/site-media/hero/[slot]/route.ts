import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/auth-server';
import { BUCKET, HEROES } from '@/lib/site-media';

export const dynamic = 'force-dynamic';

/** Serves the uploaded hero for a page, or 404 when none is set. */
export async function GET(_req: Request, { params }: { params: Promise<{ slot: string }> }) {
  const { slot } = await params;
  if (!Object.hasOwn(HEROES, slot)) return new NextResponse(null, { status: 404 });
  const headers = { 'Cache-Control': 'no-cache' };
  try {
    const { data } = await adminDb().storage.from(BUCKET).download(`hero/${slot}`);
    if (data) return new NextResponse(data, { headers: { ...headers, 'Content-Type': data.type, 'X-Content-Type-Options': 'nosniff' } });
  } catch { /* storage unavailable: treat as no picture */ }
  return new NextResponse(null, { status: 404, headers });
}
