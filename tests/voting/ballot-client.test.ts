// Phase 9 client protocol tests. A fake server uses the REAL blind-signature and spend logic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateElectionKeyPair, importPrivateKeyAndPublic, importPublicKey,
  signBlindedToken, tokenSpendKey, verifyBallotToken,
} from '../../src/lib/voting/blind-ballot-token';
import { submitBallot, BallotError } from '../../src/lib/voting/ballot-client';

const ELECTION = '30000000-0000-0000-0000-00000000e001';
const SELECTIONS = {
  electionId: ELECTION,
  selections: [{ positionId: '40000000-0000-0000-0000-000000000001', candidateIds: ['50000000-0000-0000-0000-00000000c001'] }],
};
const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));

async function makeServer(opts: {
  claimed?: boolean;
  submitFailures?: ('network' | '503' | 'network-after-success')[];
  submitStatus?: number;
  tamperSignature?: boolean;
  electionIdOverride?: string;
  rejectSubmit?: boolean;
} = {}) {
  const keys = await generateElectionKeyPair();
  const pub = await importPublicKey(keys.publicSpkiB64);
  const { privateKey } = await importPrivateKeyAndPublic(keys.privatePkcs8B64);
  const state = {
    claimed: opts.claimed ?? false,
    spent: new Set<string>(),
    submitBodies: [] as { token: string }[],
    issueCalls: 0,
    submitCalls: 0,
  };
  const failures = [...(opts.submitFailures ?? [])];

  const fetchFn = (async (url: string, init?: RequestInit) => {
    if (url === '/api/vote/token' && (!init || init.method === 'GET' || init.method === undefined)) {
      return new Response(JSON.stringify({ publicKey: keys.publicSpkiB64, electionId: opts.electionIdOverride ?? ELECTION }), { status: 200 });
    }
    if (url === '/api/vote/token' && init?.method === 'POST') {
      state.issueCalls += 1;
      if (state.claimed) return new Response(JSON.stringify({ error: 'refused' }), { status: 403 });
      state.claimed = true;
      const blinded = unb64(JSON.parse(String(init.body)).blinded);
      let sig = await signBlindedToken(privateKey, blinded);
      if (opts.tamperSignature) { sig = new Uint8Array(sig); sig[5] ^= 1; }
      return new Response(JSON.stringify({ signature: b64(sig) }), { status: 200 });
    }
    if (url === '/api/vote/submit') {
      state.submitCalls += 1;
      const body = JSON.parse(String(init?.body));
      state.submitBodies.push({ token: body.token });
      if (opts.rejectSubmit) return new Response(JSON.stringify({ error: 'refused' }), { status: 400 });
      const fail = failures.shift();
      if (fail === 'network') throw new TypeError('network down');
      if (fail === '503') return new Response(JSON.stringify({ error: 'unavailable' }), { status: 503 });
      const token = unb64(body.token);
      const signature = unb64(body.signature);
      if (!(await verifyBallotToken(pub, token, signature))) {
        return new Response(JSON.stringify({ error: 'invalid' }), { status: 400 });
      }
      const key = b64(await tokenSpendKey(token));
      if (state.spent.has(key)) return new Response(JSON.stringify({ error: 'This ballot has already been submitted.' }), { status: 409 });
      state.spent.add(key);
      if (fail === 'network-after-success') throw new TypeError('response lost');
      return new Response(JSON.stringify({ ok: true }), { status: opts.submitStatus ?? 200 });
    }
    return new Response('not found', { status: 404 });
  }) as unknown as typeof fetch;

  return { fetchFn, state };
}

test('happy path: one issuance, one spent token, resolves', async () => {
  const { fetchFn, state } = await makeServer();
  await submitBallot(SELECTIONS, fetchFn);
  assert.equal(state.issueCalls, 1);
  assert.equal(state.submitCalls, 1);
  assert.equal(state.spent.size, 1);
});

test('network failures are retried with the SAME token and succeed once', async () => {
  const { fetchFn, state } = await makeServer({ submitFailures: ['network', '503'] });
  await submitBallot(SELECTIONS, fetchFn);
  assert.equal(state.submitCalls, 3);
  assert.equal(new Set(state.submitBodies.map(b => b.token)).size, 1, 'retries must reuse one token');
  assert.equal(state.spent.size, 1);
});

test('response lost after a successful spend: retry sees token_spent and reports success', async () => {
  const { fetchFn, state } = await makeServer({ submitFailures: ['network-after-success'] });
  await submitBallot(SELECTIONS, fetchFn);
  assert.equal(state.spent.size, 1);
  assert.equal(state.submitCalls, 2);
});

test('issuance refused: throws and never calls submit', async () => {
  const { fetchFn, state } = await makeServer({ claimed: true });
  await assert.rejects(submitBallot(SELECTIONS, fetchFn), (e: unknown) => e instanceof BallotError);
  assert.equal(state.submitCalls, 0);
});

test('a tampered server signature is rejected client-side and never submitted', async () => {
  const { fetchFn, state } = await makeServer({ tamperSignature: true });
  await assert.rejects(submitBallot(SELECTIONS, fetchFn));
  assert.equal(state.submitCalls, 0);
});

test('a refused ballot (400) is not retried', async () => {
  const { fetchFn, state } = await makeServer({ rejectSubmit: true });
  await assert.rejects(submitBallot(SELECTIONS, fetchFn), (e: unknown) => e instanceof BallotError && e.retryable === false);
  assert.equal(state.submitCalls, 1);
});

test('election mismatch from the server is refused before any token is created', async () => {
  const { fetchFn, state } = await makeServer({ electionIdOverride: '30000000-0000-0000-0000-0000000000ff' });
  await assert.rejects(submitBallot(SELECTIONS, fetchFn), (e: unknown) => e instanceof BallotError);
  assert.equal(state.issueCalls, 0);
});

test('browser storage: never localStorage; session storage holds only the pending ballot until it is confirmed', async () => {
  const touchedLocal: string[] = [];
  const store = new Map<string, string>();
  const g = globalThis as unknown as Record<string, unknown>;
  g.localStorage = new Proxy({}, {
    get(_t, prop) { touchedLocal.push(`get.${String(prop)}`); return undefined; },
    set(_t, prop) { touchedLocal.push(`set.${String(prop)}`); return true; },
  });
  g.sessionStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  try {
    const { fetchFn } = await makeServer({ submitFailures: ['network'] });
    await submitBallot(SELECTIONS, fetchFn);
    assert.deepEqual(touchedLocal, [], 'localStorage must never be touched');
    assert.deepEqual([...store.keys()], ['sv_pending_submit_v1'], 'only the pending ballot is stored, and only until confirmed');
    const kept = JSON.parse(store.get('sv_pending_submit_v1')!) as Record<string, unknown>;
    assert.deepEqual(Object.keys(kept).sort(), ['electionId', 'selections', 'signature', 'token'], 'no student id, name or session data');
  } finally {
    delete g.localStorage;
    delete g.sessionStorage;
  }
});
