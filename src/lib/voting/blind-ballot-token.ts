// Phase 9: blind-signed one-time ballot tokens.
//
// Protocol (RFC 9474, RSABSSA-SHA384-PSS-Randomized):
//   1. Client creates a random 32-byte token t and blinds it with the election PUBLIC key.
//   2. Server (after verifying the Phase 7 student session and issuance eligibility) signs the
//      BLINDED value with the election PRIVATE key. The server never sees t.
//   3. Client unblinds the result into a signature s on t.
//   4. At submission the client sends (t, s). The server verifies s against t with the public key,
//      then spends t by storing SHA-256(t) in spent_ballot_tokens. The database never learns which
//      student received s, because the issuance step stored nothing that links to t.
//
// Server-only functions take PRIVATE key material. Nothing here may run in browser bundles
// with a private key. Clients import only the public key and call blindToken/unblindToken.

import { RSABSSA } from '@cloudflare/blindrsa-ts';
// Web Crypto only (no node:crypto) so this module can run in the browser and on the server.

const suite = RSABSSA.SHA384.PSS.Randomized();

export const TOKEN_BYTES = 32;
const RSA_PARAMS = { name: 'RSA-PSS', hash: 'SHA-384' } as const;

export type ElectionKeyPairB64 = { publicSpkiB64: string; privatePkcs8B64: string };

export function newBallotToken(): Uint8Array {
  const t = new Uint8Array(TOKEN_BYTES);
  crypto.getRandomValues(t);
  return t;
}

/** SHA-256 of the unblinded token. This is the only value stored at spend time. */
export async function tokenSpendKey(token: Uint8Array): Promise<Uint8Array> {
  assertToken(token);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(token)));
}

/** Generates a 2048-bit election signing key pair. Run once per election by an administrator script. */
export async function generateElectionKeyPair(): Promise<ElectionKeyPairB64> {
  const kp = await suite.generateKey({
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
  });
  const spki = await crypto.subtle.exportKey('spki', kp.publicKey);
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', kp.privateKey);
  return {
    publicSpkiB64: Buffer.from(spki).toString('base64'),
    privatePkcs8B64: Buffer.from(pkcs8).toString('base64'),
  };
}

export async function importPublicKey(spkiB64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('spki', Uint8Array.from(atob(spkiB64), c => c.charCodeAt(0)), RSA_PARAMS, true, ['verify']);
}

/**
 * Imports a private PKCS#8 key and derives its public key with Web Crypto only: the public key is
 * rebuilt from the modulus and exponent exported from the private key. Only the private key needs
 * to be stored as a server secret.
 */
export async function importPrivateKeyAndPublic(privatePkcs8B64: string): Promise<{
  privateKey: CryptoKey;
  publicKey: CryptoKey;
}> {
  const der = Uint8Array.from(Buffer.from(privatePkcs8B64, 'base64'));
  const privateKey = await crypto.subtle.importKey('pkcs8', der, RSA_PARAMS, true, ['sign']);
  const jwk = await crypto.subtle.exportKey('jwk', privateKey);
  if (!jwk.n || !jwk.e) throw new Error('invalid RSA private key');
  const publicKey = await crypto.subtle.importKey(
    'jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: jwk.alg, ext: true }, RSA_PARAMS, true, ['verify'],
  );
  return { privateKey, publicKey };
}

// ---------- client side ----------

/** Blinds a token. Returns the blinded message (send to server) and the secret inverse (keep on device). */
export async function blindToken(publicKey: CryptoKey, token: Uint8Array) {
  assertToken(token);
  return suite.blind(publicKey, token);
}

/** Unblinds the server's blind signature into a signature on the token. */
export async function unblindToken(
  publicKey: CryptoKey,
  token: Uint8Array,
  blindSignature: Uint8Array,
  inv: Uint8Array,
): Promise<Uint8Array> {
  assertToken(token);
  return suite.finalize(publicKey, token, blindSignature, inv);
}

// ---------- server side ----------

/** Signs a blinded value. Called only after eligibility has been checked and claimed. */
export async function signBlindedToken(privateKey: CryptoKey, blindedMsg: Uint8Array): Promise<Uint8Array> {
  return suite.blindSign(privateKey, blindedMsg);
}

/** Verifies that a (token, signature) pair was issued by this election's key. */
export async function verifyBallotToken(
  publicKey: CryptoKey,
  token: Uint8Array,
  signature: Uint8Array,
): Promise<boolean> {
  if (token.length !== TOKEN_BYTES) return false;
  return suite.verify(publicKey, signature, token);
}

function assertToken(token: Uint8Array) {
  if (token.length !== TOKEN_BYTES) {
    throw new Error('ballot token must be exactly 32 bytes');
  }
}
