// Phase 9 LIVE end-to-end test. Runs against a real running server and a disposable database.
// NOT part of `npm run test:voting` (it needs running services). Fictional students only.
//
// Requires: Next.js server on LIVE_ORIGIN (production build, PHASE9_VOTING_ENABLED=true),
// PostgREST behind a /rest/v1 proxy on LIVE_API, and the svlive fixtures loaded.
// Run: npx tsx --test tests/e2e/voting-live.test.ts
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  blindToken, importPublicKey, newBallotToken, unblindToken,
} from '../../src/lib/voting/blind-ballot-token';
import { submitBallot, BallotError } from '../../src/lib/voting/ballot-client';

const ORIGIN = process.env.LIVE_ORIGIN ?? 'http://localhost:3103';
const API = process.env.LIVE_API ?? 'http://localhost:3001/rest/v1';
const SERVICE = readFileSync('/tmp/pgrst/service.jwt', 'utf8').trim();
const HMAC_SECRET = readFileSync('/tmp/live_hmac_secret.txt', 'utf8').trim();
const COOKIE = '__Host-sv_session'; // production cookie name (NODE_ENV=production)

const ELECTION = '30000000-0000-0000-0000-0000000000e1';
const POS_PRES = '40000000-0000-0000-0000-0000000000a1';
const POS_REP = '40000000-0000-0000-0000-0000000000a2';
const POS_AUD = '40000000-0000-0000-0000-0000000000a3';
const CAND_ALPHA = '50000000-0000-0000-0000-0000000000a1';
const CAND_BETA = '50000000-0000-0000-0000-0000000000a2';
const CAND_DELTA = '50000000-0000-0000-0000-0000000000a4';
const CAND_GAMMA_PENDING = '50000000-0000-0000-0000-0000000000a3';
const STU = (n: number) => `20000000-0000-0000-0000-0000000000a${n}`;

const hmacDigest = (token: string) =>
  createHmac('sha256', HMAC_SECRET).update(`session\u0000${token}`).digest('hex');
const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));

async function rpc(name: string, args: Record<string, unknown>) {
  const res = await fetch(`${API}/rpc/${name}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`rpc ${name} failed: ${res.status} ${await res.text()}`);
  return res.json();
}
async function table(path: string) {
  const res = await fetch(`${API}/${path}`, { headers: { Authorization: `Bearer ${SERVICE}` } });
  return (await res.json()) as Record<string, unknown>[];
}
/** Administrator view of the database (what someone with DB access could read). */
function adminRows(sql: string): Record<string, unknown>[] {
  const out = execFileSync('su', ['postgres', '-c', `psql -At -d svlive -c ${JSON.stringify(`select row_to_json(t) from (${sql}) t`)}`], { encoding: 'utf8' });
  return out.split('\n').filter(Boolean).map(line => JSON.parse(line) as Record<string, unknown>);
}
function psql(sql: string) {
  // Statements go through a file so no shell or JSON quoting can alter them.
  const file = `/tmp/live_sql_${randomBytes(6).toString('hex')}.sql`;
  writeFileSync(file, sql + '\n', { mode: 0o644 });
  try {
    execFileSync('su', ['postgres', '-c', `psql -q -v ON_ERROR_STOP=1 -d svlive -f ${file}`], { stdio: 'pipe' });
  } finally {
    unlinkSync(file);
  }
}

/** Creates a session the same way Phase 7 does: issued, then identity confirmed (rotated cookie). */
async function verifiedSession(studentNum: number): Promise<string> {
  const first = randomBytes(32).toString('base64url');
  await rpc('issue_student_session', {
    p_student: STU(studentNum), p_election: ELECTION, p_digest: hmacDigest(first), p_ttl_seconds: 900,
  });
  const confirmed = randomBytes(32).toString('base64url');
  const ok = await rpc('confirm_student_session', {
    p_old_digest: hmacDigest(first), p_new_digest: hmacDigest(confirmed), p_ttl_seconds: 900,
  });
  assert.equal(ok, true, 'session confirmation');
  return confirmed;
}

/** fetch bound to one student's cookie, with the Origin the server's checkOrigin expects. */
function asStudent(cookieToken: string | null): typeof fetch {
  return ((url: string, init: RequestInit = {}) => {
    const headers: Record<string, string> = { Origin: ORIGIN, ...(init.headers as Record<string, string> ?? {}) };
    if (cookieToken) headers.Cookie = `${COOKIE}=${cookieToken}`;
    return fetch(url.startsWith('http') ? url : `${ORIGIN}${url}`, { ...init, headers });
  }) as typeof fetch;
}

/** Runs the full token issuance by hand so the test can keep (token, signature) for later steps. */
async function issueRaw(cookieToken: string) {
  const f = asStudent(cookieToken);
  const keyRes = await f('/api/vote/token', { method: 'GET' });
  assert.equal(keyRes.status, 200, 'key fetch');
  const { publicKey } = (await keyRes.json()) as { publicKey: string };
  const pub = await importPublicKey(publicKey);
  const token = newBallotToken();
  const { blindedMsg, inv } = await blindToken(pub, token);
  const res = await f('/api/vote/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ blinded: b64(blindedMsg) }),
  });
  return { res, token, inv, pub };
}

async function submitRaw(token: Uint8Array, signature: Uint8Array, selections: unknown[]) {
  return asStudent(null)('/api/vote/submit', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      electionId: ELECTION, token: b64(token), signature: b64(signature), selections,
    }),
  });
}

before(async () => {
  // Clean starting point for every run: no ballots, no spent tokens, nobody issued, election open.
  // Test-only reset on the disposable svlive database.
  psql(`set session_replication_role = replica;
        delete from public.ballot_selections;
        delete from public.ballots;
        delete from public.spent_ballot_tokens;
        update public.election_eligibility set ballot_token_issued = false;
        update public.elections set status = 'ongoing' where id = '${ELECTION}';`);
  const health = await fetch(`${ORIGIN}/vote-now`);
  assert.equal(health.status, 200, 'server must be running');
  const api = await fetch(`${API}/elections?select=id`, { headers: { Authorization: `Bearer ${SERVICE}` } });
  assert.equal(api.status, 200, 'API must be reachable');
});

test('no session: ballot and token endpoints refuse', async () => {
  const b = await asStudent(null)('/api/vote/ballot');
  assert.equal(b.status, 401);
  const blinded = Buffer.alloc(256).toString('base64'); // well-formed 2048-bit length, no session
  const t = await asStudent(null)('/api/vote/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ blinded }),
  });
  assert.equal(t.status, 401);
});

test('verified student sees only approved candidates of this election and their own profile', async () => {
  const tok = await verifiedSession(1);
  const res = await asStudent(tok)('/api/vote/ballot');
  assert.equal(res.status, 200);
  const data = (await res.json()) as {
    votingEnabled: boolean; issued: boolean; open: boolean;
    profile: { fullName: string; studentCode: string };
    positions: { id: string }[]; candidates: { id: string; name: string }[];
  };
  assert.equal(data.votingEnabled, true);
  assert.equal(data.issued, false);
  assert.equal(data.open, true);
  assert.equal(data.profile.fullName, 'Live Voter One');
  assert.equal(data.profile.studentCode, 'LIVE-001');
  assert.equal(data.positions.length, 3);
  const ids = data.candidates.map(c => c.id).sort();
  assert.deepEqual(ids, [CAND_ALPHA, CAND_BETA, CAND_DELTA].sort(), 'pending candidate must not appear');
  assert.equal(ids.includes(CAND_GAMMA_PENDING), false);
});

test('ineligible student is refused at ballot and at issuance', async () => {
  const tok = await verifiedSession(3);
  const ballot = await asStudent(tok)('/api/vote/ballot');
  assert.equal(ballot.status, 403);
  const issued = await issueRaw(tok);
  assert.equal(issued.res.status, 403);
});

test('a student completes the full client flow end to end (select, issue, submit)', async () => {
  const tok = await verifiedSession(1);
  await submitBallot({
    electionId: ELECTION,
    selections: [
      { positionId: POS_PRES, candidateIds: [CAND_ALPHA] },
      { positionId: POS_REP, candidateIds: [CAND_DELTA] },
      { positionId: POS_AUD, candidateIds: [] }, // abstention permitted here
    ],
  }, asStudent(tok));
  // the session was used up by issuance, so the same cookie no longer works
  const again = await asStudent(tok)('/api/vote/ballot');
  assert.equal(again.status, 401);
});

test('the same student cannot get a second ballot', async () => {
  const tok = await verifiedSession(1);
  await assert.rejects(
    submitBallot({ electionId: ELECTION, selections: [{ positionId: POS_PRES, candidateIds: [CAND_BETA] }] }, asStudent(tok)),
    (e: unknown) => e instanceof BallotError,
  );
  const ballot = await asStudent(tok)('/api/vote/ballot');
  assert.equal(ballot.status, 200);
  assert.equal(((await ballot.json()) as { issued: boolean }).issued, true, 'ballot shows the student is already issued');
});

test('fifty concurrent submissions with one token: exactly one accepted, the rest refused', async () => {
  const tok = await verifiedSession(2);
  const { res, token, inv, pub } = await issueRaw(tok);
  assert.equal(res.status, 200);
  const { signature } = (await res.json()) as { signature: string };
  const sig = await unblindToken(pub, token, unb64(signature), inv);
  const selections = [{ positionId: POS_PRES, candidateIds: [CAND_BETA] }, { positionId: POS_REP, candidateIds: [] }, { positionId: POS_AUD, candidateIds: [] }];

  const results = await Promise.all(Array.from({ length: 50 }, () => submitRaw(token, sig, selections)));
  const statuses = results.map(r => r.status);
  assert.equal(statuses.filter(s => s === 200).length, 1, `statuses: ${statuses.join(',')}`);
  assert.equal(statuses.filter(s => s === 409).length, 49);
  const bodies = await Promise.all(results.map(r => r.text()));
  const ok = bodies.find((_, i) => statuses[i] === 200)!;
  assert.deepEqual(JSON.parse(ok), { ok: true }, 'success response carries nothing but ok');
});

test('a refused ballot does not spend its token: the corrected ballot still succeeds', async () => {
  const tok = await verifiedSession(4);
  const { res, token, inv, pub } = await issueRaw(tok);
  assert.equal(res.status, 200);
  const sig = await unblindToken(pub, token, unb64(((await res.json()) as { signature: string }).signature), inv);

  const invalid = await submitRaw(token, sig, [{ positionId: POS_PRES, candidateIds: [] }]); // required president left blank
  assert.equal(invalid.status, 400);
  const valid = await submitRaw(token, sig, [{ positionId: POS_PRES, candidateIds: [CAND_ALPHA] }]);
  assert.equal(valid.status, 200);
});

test('a tampered signature is refused and does not spend the token', async () => {
  const tok = await verifiedSession(5);
  const { res, token, inv, pub } = await issueRaw(tok);
  assert.equal(res.status, 200);
  const sig = await unblindToken(pub, token, unb64(((await res.json()) as { signature: string }).signature), inv);
  const bad = new Uint8Array(sig);
  bad[7] ^= 0x10;
  const refused = await submitRaw(token, bad, [{ positionId: POS_PRES, candidateIds: [CAND_ALPHA] }]);
  assert.equal(refused.status, 400);
  const good = await submitRaw(token, sig, [{ positionId: POS_PRES, candidateIds: [CAND_ALPHA] }]);
  assert.equal(good.status, 200);
});

test('concurrent issuance for one student: exactly one signature is returned', async () => {
  const tok = await verifiedSession(6);
  const attempts = await Promise.all(Array.from({ length: 50 }, async () => {
    const token = newBallotToken();
    const keyRes = await asStudent(tok)('/api/vote/token', { method: 'GET' });
    if (keyRes.status !== 200) return { status: keyRes.status };
    const pub = await importPublicKey(((await keyRes.json()) as { publicKey: string }).publicKey);
    const { blindedMsg } = await blindToken(pub, token);
    const res = await asStudent(tok)('/api/vote/token', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ blinded: b64(blindedMsg) }),
    });
    return { status: res.status };
  }));
  const granted = attempts.filter(a => a.status === 200).length;
  assert.equal(granted, 1, `statuses: ${attempts.map(a => a.status).join(',')}`);
});

test('closing the election refuses a valid token; reopening lets the same token succeed', async () => {
  const tok = await verifiedSession(7);
  const { res, token, inv, pub } = await issueRaw(tok);
  assert.equal(res.status, 200, 'student 7 is issued a token while the election is open');
  const sig = await unblindToken(pub, token, unb64(((await res.json()) as { signature: string }).signature), inv);
  const selections = [{ positionId: POS_PRES, candidateIds: [CAND_ALPHA] }];

  psql(`set session_replication_role = replica; update public.elections set status = 'paused' where id = '${ELECTION}'`);
  try {
    const closed = await submitRaw(token, sig, selections);
    assert.equal(closed.status, 409);
    assert.match(((await closed.json()) as { error: string }).error, /closed/i);
  } finally {
    psql(`set session_replication_role = replica; update public.elections set status = 'ongoing' where id = '${ELECTION}'`);
  }
  const reopened = await submitRaw(token, sig, selections);
  assert.equal(reopened.status, 200, 'token was not spent by the refused attempt');
});

test('ballot storage holds no student, session or timing identifiers', () => {
  const ballots = adminRows('select * from public.ballots');
  assert.ok(ballots.length >= 3, 'ballots from earlier tests exist');
  for (const row of ballots) assert.deepEqual(Object.keys(row).sort(), ['election_id', 'id']);
  const sel = adminRows('select * from public.ballot_selections');
  for (const row of sel) {
    for (const key of Object.keys(row)) {
      assert.equal(/student|user|session|ip|created|_at|token/.test(key), false, `column ${key}`);
    }
  }
  const spent = adminRows('select * from public.spent_ballot_tokens');
  for (const row of spent) assert.deepEqual(Object.keys(row).sort(), ['election_id', 'token_key']);
});

test('no student identifier is linked to any ballot row in the database', () => {
  const studentIds = [STU(1), STU(2), STU(4), STU(5), STU(6), STU(7)];
  const flags = adminRows('select student_id, ballot_token_issued from public.election_eligibility');
  const issued = flags.filter(f => f.ballot_token_issued === true).map(f => String(f.student_id));
  assert.ok(issued.length >= 3, 'issuance flags were set for voters');
  const allBallotRows = JSON.stringify(adminRows('select * from public.ballots'))
    + JSON.stringify(adminRows('select * from public.ballot_selections'))
    + JSON.stringify(adminRows('select * from public.spent_ballot_tokens'));
  for (const id of [...studentIds, ...issued]) assert.equal(allBallotRows.includes(id), false, `student ${id} appears in ballot data`);
});

test('server logs contain no token, signature, selection or candidate identifiers', () => {
  const log = readFileSync('/tmp/next_live.log', 'utf8');
  for (const forbidden of [CAND_ALPHA, CAND_BETA, CAND_DELTA, 'Live Voter', 'LIVE-00']) {
    assert.equal(log.includes(forbidden), false, `log must not contain ${forbidden}`);
  }
  assert.equal(/"token"|"signature"|blinded/.test(log), false, 'log must not contain request bodies');
});
