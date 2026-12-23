import 'server-only';
import { importPrivateKeyAndPublic } from './blind-ballot-token';
import { openKey } from './key-vault';
import { serviceDb } from '@/lib/student-verification';

// Per-election signing keys: created in the admin Ballot Keys page (stored encrypted), or set in the
// server environment (never committed).
// BALLOT_SIGNING_KEYS is a JSON object: {"<election-uuid>": "<base64 PKCS#8 private key>", ...}
// Create entries with: npm run ballot:key -- <election-uuid>

type ElectionKeys = Awaited<ReturnType<typeof importPrivateKeyAndPublic>>;
const cache = new Map<string, ElectionKeys>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns the signing key pair for one election, or null if it is not configured. */
export async function loadElectionKeys(electionId: string): Promise<ElectionKeys | null> {
  if (!UUID.test(electionId)) return null;
  // A key created in the admin page wins over the server environment.
  const { data, error } = await serviceDb().from('election_signing_keys').select('encrypted_key').eq('election_id', electionId).maybeSingle();
  // A missing table means the migration has not been run; any other error must not fall back to an older key.
  if (error && !['42P01', 'PGRST205'].includes(error.code)) throw new Error('Unable to read the signing key');
  const pkcs8 = data ? openKey(electionId, data.encrypted_key) : envKey(electionId);
  if (!pkcs8) return null;

  let keys = cache.get(pkcs8);
  if (!keys) {
    keys = await importPrivateKeyAndPublic(pkcs8);
    cache.set(pkcs8, keys);
  }
  return keys;
}

export function envKey(electionId: string): string | null {
  try {
    const value = (JSON.parse(process.env.BALLOT_SIGNING_KEYS || '{}') as Record<string, unknown>)[electionId];
    return typeof value === 'string' && value.length >= 100 ? value : null;
  } catch {
    return null;
  }
}

/** Public key as base64 SPKI, safe to send to a browser so it can blind tokens. */
export async function electionPublicSpkiB64(electionId: string): Promise<string | null> {
  const keys = await loadElectionKeys(electionId);
  if (!keys) return null;
  const spki = await crypto.subtle.exportKey('spki', keys.publicKey);
  return Buffer.from(spki).toString('base64');
}
