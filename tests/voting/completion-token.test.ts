import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { signCompletion, verifyCompletion, COMPLETE_TTL_SECONDS } from '../../src/lib/voting/completion-token';

const mac = (p: string) => createHmac('sha256', 'unit-test-secret-unit-test-secret').update(`vote-complete\u0000${p}`).digest('hex');
const otherMac = (p: string) => createHmac('sha256', 'a-different-secret-a-different-secret').update(`vote-complete\u0000${p}`).digest('hex');
const S = '20000000-0000-0000-0000-0000000000a1';
const E = '30000000-0000-0000-0000-0000000000e1';
const NOW = 1_800_000_000_000;

test('a freshly signed value verifies and returns the student and election', () => {
  const v = signCompletion(mac, S, E, NOW);
  assert.deepEqual(verifyCompletion(mac, v, NOW + 1000), { studentId: S, electionId: E });
});

test('it expires after the configured lifetime', () => {
  const v = signCompletion(mac, S, E, NOW);
  assert.ok(verifyCompletion(mac, v, NOW + (COMPLETE_TTL_SECONDS - 5) * 1000));
  assert.equal(verifyCompletion(mac, v, NOW + (COMPLETE_TTL_SECONDS + 5) * 1000), null);
});

test('changing the student, the election, or the expiry invalidates it', () => {
  const [s, e, x, t] = signCompletion(mac, S, E, NOW).split('.');
  const other = '20000000-0000-0000-0000-0000000000a2';
  assert.equal(verifyCompletion(mac, [other, e, x, t].join('.'), NOW), null);
  assert.equal(verifyCompletion(mac, [s, '30000000-0000-0000-0000-0000000000e2', x, t].join('.'), NOW), null);
  assert.equal(verifyCompletion(mac, [s, e, String(Number(x) + 99999), t].join('.'), NOW), null);
});

test('a value signed with a different secret is rejected', () => {
  assert.equal(verifyCompletion(mac, signCompletion(otherMac, S, E, NOW), NOW), null);
});

test('malformed input is rejected without throwing', () => {
  for (const bad of [undefined, null, '', 'abc', 'a.b.c.d', `${S}.${E}.notanumber.tag`, 'x'.repeat(400), `${S}.${E}.1`]) {
    assert.equal(verifyCompletion(mac, bad as string | null | undefined, NOW), null);
  }
});
