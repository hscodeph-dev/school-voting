import 'server-only';
import { importPrivateKeyAndPublic } from './blind-ballot-token';

// Per-election signing keys live ONLY in the server environment (Vercel / .env.local, never committed).
// BALLOT_SIGNING_KEYS is a JSON object: {"<election-uuid>": "<base64 PKCS#8 private key>", ...}
// Create entries with: npm run ballot:key -- <election-uuid>

type ElectionKeys = Awaited<ReturnType<typeof importPrivateKeyAndPublic>>;
const cache = new Map<string, ElectionKeys>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns the signing key pair for one election, or null if it is not configured. */
export async function loadElectionKeys(electionId: string): Promise<ElectionKeys | null> {
  if (!UUID.test(electionId)) return null;
  const cached = cache.get(electionId);
  if (cached) return cached;

  const raw = process.env.BALLOT_SIGNING_KEYS;
  if (!raw) return null;
  let map: unknown;
  try {
    map = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!map || typeof map !== 'object') return null;
  const pkcs8 = (map as Record<string, unknown>)[electionId];
  if (typeof pkcs8 !== 'string' || pkcs8.length < 100) return null;

  const keys = await importPrivateKeyAndPublic(pkcs8);
  cache.set(electionId, keys);
  return keys;
}

/** Public key as base64 SPKI, safe to send to a browser so it can blind tokens. */
export async function electionPublicSpkiB64(electionId: string): Promise<string | null> {
  const keys = await loadElectionKeys(electionId);
  if (!keys) return null;
  const spki = await crypto.subtle.exportKey('spki', keys.publicKey);
  return Buffer.from(spki).toString('base64');
}
