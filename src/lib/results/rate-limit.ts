/**
 * Best-effort per-IP limiter for public endpoints. State lives in one server instance's memory, so on
 * serverless hosting it slows abuse but does not replace a platform firewall rule (see the guide).
 */
const hits = new Map<string, number[]>();

export function rateLimited(req: Request, key: string, max = 60, windowMs = 60_000, now = Date.now()): number {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const id = `${key}:${ip}`;
  const recent = (hits.get(id) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(id, recent);
    return Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
  }
  recent.push(now);
  hits.set(id, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return 0;
}
