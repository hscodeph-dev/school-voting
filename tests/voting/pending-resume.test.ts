// Recovery of a failed submission: the signed ballot is kept in this tab until completion is confirmed,
// can be finished with the SAME token (never a second ballot), and completion is reported separately.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateElectionKeyPair, importPrivateKeyAndPublic, importPublicKey,
  signBlindedToken, tokenSpendKey, verifyBallotToken,
} from '../../src/lib/voting/blind-ballot-token';
import { submitBallot, resumePendingSubmission, confirmCompletion, BallotError } from '../../src/lib/voting/ballot-client';
import { loadPending, savePending, hasPending, clearPending } from '../../src/lib/voting/pending-submission';

const ELECTION = '30000000-0000-0000-0000-00000000e001';
const POS = '40000000-0000-0000-0000-000000000001';
const CAND = '50000000-0000-0000-0000-00000000c001';
const SELECTIONS = { electionId: ELECTION, selections: [{ positionId: POS, candidateIds: [CAND] }] };
const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  (globalThis as unknown as Record<string, unknown>).sessionStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
});
afterEach(() => { delete (globalThis as unknown as Record<string, unknown>).sessionStorage; });

async function makeServer() {
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  const { privateKey } = await importPrivateKeyAndPublic(keys.privatePkcs8B64);
  const state = {
    spent: new Set<string>(), issueCalls: 0, submitCalls: 0, completeCalls: 0,
    tokens: [] as string[],
    submitMode: 'ok' as 'ok' | 'network' | 'refuse',
    completeMode: 'ok' as 'ok' | 'unauthorized' | 'network',
  };
  const fetchFn = (async (url: string, init?: RequestInit) => {
    if (url === '/api/vote/token' && (!init || !init.method || init.method === 'GET')) {
      return new Response(JSON.stringify({ publicKey: keys.publicSpkiB64, electionId: ELECTION }), { status: 200 });
    }
    if (url === '/api/vote/token' && init?.method === 'POST') {
      state.issueCalls += 1;
      const sig = await signBlindedToken(privateKey, unb64(JSON.parse(String(init.body)).blinded));
      return new Response(JSON.stringify({ signature: b64(sig) }), { status: 200 });
    }
    if (url === '/api/vote/submit') {
      state.submitCalls += 1;
      const body = JSON.parse(String(init?.body));
      state.tokens.push(body.token);
      if (state.submitMode === 'network') throw new TypeError('network down');
      if (state.submitMode === 'refuse') return new Response(JSON.stringify({ error: 'The election is closed.' }), { status: 400 });
      const token = unb64(body.token);
      if (!(await verifyBallotToken(pub, token, unb64(body.signature)))) return new Response('{"error":"invalid"}', { status: 400 });
      const key = b64(await tokenSpendKey(token));
      if (state.spent.has(key)) return new Response(JSON.stringify({ error: 'This ballot has already been submitted.' }), { status: 409 });
      state.spent.add(key);
      return new Response('{"ok":true}', { status: 200 });
    }
    if (url === '/api/vote/complete') {
      state.completeCalls += 1;
      if (state.completeMode === 'network') throw new TypeError('network down');
      if (state.completeMode === 'unauthorized') return new Response('{"error":"nothing"}', { status: 401 });
      return new Response('{"ok":true}', { status: 200 });
    }
    return new Response('not found', { status: 404 });
  }) as unknown as typeof fetch;
  return { fetchFn, state };
}

test('a submission that fails after issuance keeps the signed ballot, and resuming reuses the SAME token', async () => {
  const { fetchFn, state } = await makeServer();
  state.submitMode = 'network';
  await assert.rejects(submitBallot(SELECTIONS, fetchFn), (e: unknown) => e instanceof BallotError && e.retryable === true);
  assert.equal(state.issueCalls, 1);
  assert.equal(state.spent.size, 0, 'nothing was recorded yet');
  const kept = loadPending();
  assert.ok(kept, 'the signed ballot is still in this tab');
  assert.equal(kept!.electionId, ELECTION);

  state.submitMode = 'ok'; // connection is back
  assert.equal(await resumePendingSubmission(fetchFn), 'done');
  assert.equal(state.issueCalls, 1, 'resuming never asks the server for a second ballot');
  assert.equal(state.spent.size, 1, 'exactly one ballot recorded');
  assert.equal(new Set(state.tokens).size, 1, 'every attempt used the same token');
});

test('resuming after the first attempt had actually been recorded counts as success, not an error', async () => {
  const { fetchFn, state } = await makeServer();
  await submitBallot(SELECTIONS, fetchFn);          // recorded, but completion never confirmed (tab closed)
  assert.equal(state.spent.size, 1);
  assert.ok(hasPending());
  assert.equal(await resumePendingSubmission(fetchFn), 'done');   // 409 on the first try is success when resuming
  assert.equal(state.spent.size, 1, 'still exactly one ballot');
});

test('resuming with nothing pending does nothing', async () => {
  const { fetchFn, state } = await makeServer();
  assert.equal(await resumePendingSubmission(fetchFn), 'none');
  assert.equal(state.submitCalls, 0);
  assert.equal(state.issueCalls, 0);
});

test('a refusal that can never succeed discards the pending ballot instead of trapping the student', async () => {
  const { fetchFn, state } = await makeServer();
  state.submitMode = 'network';
  await assert.rejects(submitBallot(SELECTIONS, fetchFn));
  state.submitMode = 'refuse';
  await assert.rejects(resumePendingSubmission(fetchFn), (e: unknown) => e instanceof BallotError && e.retryable === false);
  assert.equal(hasPending(), false);
});

test('a still-retryable failure keeps the pending ballot for another try', async () => {
  const { fetchFn, state } = await makeServer();
  state.submitMode = 'network';
  await assert.rejects(submitBallot(SELECTIONS, fetchFn));
  await assert.rejects(resumePendingSubmission(fetchFn), (e: unknown) => e instanceof BallotError && e.retryable === true);
  assert.equal(hasPending(), true);
});

test('confirmCompletion reports success and removes the pending ballot', async () => {
  const { fetchFn, state } = await makeServer();
  await submitBallot(SELECTIONS, fetchFn);
  assert.equal(await confirmCompletion(fetchFn), true);
  assert.equal(state.completeCalls, 1);
  assert.equal(hasPending(), false);
  assert.equal(store.size, 0, 'nothing is left in storage after a confirmed vote');
});

test('confirmCompletion with an expired confirmation cookie gives up cleanly and clears the pending ballot', async () => {
  const { fetchFn, state } = await makeServer();
  await submitBallot(SELECTIONS, fetchFn);
  state.completeMode = 'unauthorized';
  assert.equal(await confirmCompletion(fetchFn), false);
  assert.equal(state.completeCalls, 1, 'a 401 is final and is not retried');
  assert.equal(hasPending(), false);
});

test('confirmCompletion keeps the pending ballot when the network is down, so the next load can finish', async () => {
  const { fetchFn, state } = await makeServer();
  await submitBallot(SELECTIONS, fetchFn);
  state.completeMode = 'network';
  assert.equal(await confirmCompletion(fetchFn), false);
  assert.equal(state.completeCalls, 3, 'retried three times');
  assert.equal(hasPending(), true);
});

test('the stored pending ballot is validated: malformed or foreign data is ignored', () => {
  store.set('sv_pending_submit_v1', '{"electionId":"nope"}');
  assert.equal(loadPending(), null);
  store.set('sv_pending_submit_v1', 'not json');
  assert.equal(loadPending(), null);
  store.set('sv_pending_submit_v1', JSON.stringify({ electionId: ELECTION, token: '<script>', signature: 'AAAA', selections: [] }));
  assert.equal(loadPending(), null);
  savePending({ electionId: ELECTION, token: 'AAAA', signature: 'BBBB', selections: [{ positionId: POS, candidateIds: [CAND] }] });
  assert.ok(loadPending());
  clearPending();
  assert.equal(loadPending(), null);
});
