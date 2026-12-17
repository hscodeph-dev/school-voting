// Phase 9 unit tests for the blind ballot token module. Fictional keys and tokens only.
// Run: npm run test:voting
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  blindToken,
  generateElectionKeyPair,
  importPrivateKeyAndPublic,
  importPublicKey,
  newBallotToken,
  signBlindedToken,
  tokenSpendKey,
  unblindToken,
  verifyBallotToken,
  TOKEN_BYTES,
} from '../../src/lib/voting/blind-ballot-token';

const equal = (a: Uint8Array, b: Uint8Array) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

test('round trip: a token blinded, signed and unblinded verifies', async () => {
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  const { privateKey } = await importPrivateKeyAndPublic(keys.privatePkcs8B64);

  const token = newBallotToken();
  const { blindedMsg, inv } = await blindToken(pub, token);
  const blindSig = await signBlindedToken(privateKey, blindedMsg);
  const sig = await unblindToken(pub, token, blindSig, inv);

  assert.equal(await verifyBallotToken(pub, token, sig), true);
});

test('rejects a signature presented with a different token', async () => {
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  const { privateKey } = await importPrivateKeyAndPublic(keys.privatePkcs8B64);
  const token = newBallotToken();
  const { blindedMsg, inv } = await blindToken(pub, token);
  const sig = await unblindToken(pub, token, await signBlindedToken(privateKey, blindedMsg), inv);
  assert.equal(await verifyBallotToken(pub, newBallotToken(), sig), false);
});

test('rejects a tampered signature', async () => {
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  const { privateKey } = await importPrivateKeyAndPublic(keys.privatePkcs8B64);
  const token = newBallotToken();
  const { blindedMsg, inv } = await blindToken(pub, token);
  const sig = await unblindToken(pub, token, await signBlindedToken(privateKey, blindedMsg), inv);
  const tampered = new Uint8Array(sig);
  tampered[0] ^= 0x01;
  assert.equal(await verifyBallotToken(pub, token, tampered), false);
});

test('cross-election: a signature from one election key is rejected by another', async () => {
  const electionA = await generateElectionKeyPair();
  const electionB = await generateElectionKeyPair();
  const pubA = await importPublicKey(electionA.publicSpkiB64);
  const pubB = await importPublicKey(electionB.publicSpkiB64);
  const { privateKey: privA } = await importPrivateKeyAndPublic(electionA.privatePkcs8B64);
  const token = newBallotToken();
  const { blindedMsg, inv } = await blindToken(pubA, token);
  const sigA = await unblindToken(pubA, token, await signBlindedToken(privA, blindedMsg), inv);
  assert.equal(await verifyBallotToken(pubA, token, sigA), true);
  assert.equal(await verifyBallotToken(pubB, token, sigA), false);
});

test('the server cannot obtain a usable signature from the blinded value alone', async () => {
  // The signature the server returns is over the BLINDED value. It must not verify as a
  // signature on the real token, so the server cannot present it as one later.
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  const { privateKey } = await importPrivateKeyAndPublic(keys.privatePkcs8B64);
  const token = newBallotToken();
  const { blindedMsg } = await blindToken(pub, token);
  const serverOutput = await signBlindedToken(privateKey, blindedMsg);
  assert.equal(await verifyBallotToken(pub, token, serverOutput), false);
});

test('the blinded message does not reveal the token (no equality with token, no reuse)', async () => {
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  const token = newBallotToken();
  const { blindedMsg } = await blindToken(pub, token);
  assert.equal(equal(blindedMsg, token), false);
  assert.equal(blindedMsg.length, 256); // RSA-2048 modulus length
});

test('blinding is randomized: the same token blinded twice looks different to the server', async () => {
  // Otherwise the server could match a later spent token to an earlier issuance request.
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  const token = newBallotToken();
  const first = await blindToken(pub, token);
  const second = await blindToken(pub, token);
  assert.equal(equal(first.blindedMsg, second.blindedMsg), false);
});

test('a token cannot be unblinded with another request\'s inverse', async () => {
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  const { privateKey } = await importPrivateKeyAndPublic(keys.privatePkcs8B64);
  const token = newBallotToken();
  const a = await blindToken(pub, token);
  const b = await blindToken(pub, token);
  // The library refuses to finalize an unblinding that does not verify (fail closed). Either that
  // refusal or a verification failure counts as rejection; a usable signature must never result.
  const blindSig = await signBlindedToken(privateKey, a.blindedMsg);
  let usable = false;
  try {
    const sigWrongInv = await unblindToken(pub, token, blindSig, b.inv);
    usable = await verifyBallotToken(pub, token, sigWrongInv);
  } catch {
    usable = false;
  }
  assert.equal(usable, false);
});

test('private key import derives a public key that matches the published one', async () => {
  const keys = await generateElectionKeyPair();
  const pubPublished = await importPublicKey(keys.publicSpkiB64);
  const { privateKey, publicKey: pubDerived } = await importPrivateKeyAndPublic(keys.privatePkcs8B64);
  const token = newBallotToken();
  const { blindedMsg, inv } = await blindToken(pubPublished, token);
  const sig = await unblindToken(pubPublished, token, await signBlindedToken(privateKey, blindedMsg), inv);
  assert.equal(await verifyBallotToken(pubDerived, token, sig), true);
});

test('tokens are 32 bytes and blinding rejects other lengths', async () => {
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  assert.equal(newBallotToken().length, TOKEN_BYTES);
  await assert.rejects(blindToken(pub, new Uint8Array(31)));
  assert.equal(await verifyBallotToken(pub, new Uint8Array(31), new Uint8Array(256)), false);
});

test('spend key is a deterministic 32-byte SHA-256 of the token', async () => {
  const token = new Uint8Array(32).fill(7);
  const k1 = await tokenSpendKey(token);
  const k2 = await tokenSpendKey(token);
  assert.equal(k1.length, 32);
  assert.equal(equal(k1, k2), true);
  assert.equal(equal(k1, token), false);
  await assert.rejects(tokenSpendKey(new Uint8Array(10)));
});
