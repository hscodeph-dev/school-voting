import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

// The database only ever holds encrypted keys. The encryption secret stays in the server environment.
function secret() {
  const s = process.env.BALLOT_KEY_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) throw new Error('No server secret to protect ballot keys');
  return createHash('sha256').update(`ballot-key-v1:${s}`).digest();
}

export function sealKey(electionId: string, value: string) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', secret(), iv);
  c.setAAD(Buffer.from(electionId));
  const data = Buffer.concat([c.update(value, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}

export function openKey(electionId: string, sealed: string) {
  const [iv, tag, data] = sealed.split('.').map((p) => Buffer.from(p, 'base64'));
  const d = createDecipheriv('aes-256-gcm', secret(), iv, { authTagLength: 16 });
  d.setAAD(Buffer.from(electionId));
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString('utf8');
}
