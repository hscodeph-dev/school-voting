import type { NextRequest } from 'next/server';

/**
 * CSRF defense for the voting POST routes.
 * Accept when the Origin header matches this site. Some browsers omit Origin on same-origin POST
 * requests; for those, accept only when Fetch Metadata says "same-origin". A cross-site request
 * always carries a different Origin (or Sec-Fetch-Site: cross-site), so it still fails.
 * Self-contained on purpose: no server-only imports, so it can be unit tested in plain Node.
 */
export function isSameOriginRequest(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (origin !== null) {
    try {
      return new URL(origin).origin === req.nextUrl.origin;
    } catch {
      return false;
    }
  }
  return req.headers.get('sec-fetch-site') === 'same-origin';
}
