// The change-password rules with fake services: validation, rate limit, and the ORDER of side effects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changePassword, type ChangeDeps } from '../../src/lib/password-change';

const GOOD = 'Tr4vel-Lamp-Orchard9';
function deps(over: Partial<ChangeDeps> = {}) {
  const calls: string[] = [];
  const d: ChangeDeps = {
    getUser: async () => ({ id: 'u1', email: 'maria.santos@school.edu' }),
    getProfile: async () => ({ username: 'msantos', schoolId: 's1' }),
    allowAttempt: async () => { calls.push('rate'); return true; },
    isSameAsCurrent: async () => { calls.push('same'); return false; },
    updatePassword: async () => { calls.push('update'); return true; },
    clearMustChange: async () => { calls.push('clear'); return true; },
    audit: async () => { calls.push('audit'); },
    ...over,
  };
  return { d, calls };
}

test('success: password is updated, then the lock is lifted, then it is audited', async () => {
  const { d, calls } = deps();
  const r = await changePassword(d, { password: GOOD, confirm: GOOD });
  assert.deepEqual(r, { ok: true });
  assert.deepEqual(calls, ['rate', 'same', 'update', 'clear', 'audit']);
});

test('the lock is never lifted when the password update fails', async () => {
  const { d, calls } = deps({ updatePassword: async () => false });
  const r = await changePassword(d, { password: GOOD, confirm: GOOD });
  assert.equal(r.ok, false);
  assert.ok(!calls.includes('clear'), 'must not unlock when the new password was not saved');
});

test('not signed in: 401 and nothing is touched', async () => {
  const { d, calls } = deps({ getUser: async () => null });
  const r = await changePassword(d, { password: GOOD, confirm: GOOD });
  assert.deepEqual(r, { ok: false, status: 401, error: 'Your session has expired. Please sign in again.' });
  assert.deepEqual(calls, []);
});

test('an account with no staff profile cannot use this route', async () => {
  const { d } = deps({ getProfile: async () => null });
  const r = await changePassword(d, { password: GOOD, confirm: GOOD });
  assert.equal(r.ok === false && r.status, 403);
});

test('rate limited: 429, no password check against the real account, no update', async () => {
  const { d, calls } = deps({ allowAttempt: async () => false });
  const r = await changePassword(d, { password: GOOD, confirm: GOOD });
  assert.equal(r.ok === false && r.status, 429);
  assert.ok(!calls.includes('same') && !calls.includes('update'));
});

test('policy failures return 400 before the current password is ever tested', async () => {
  for (const [password, confirm] of [['short1', 'short1'], [GOOD, GOOD + 'x'], ['msantos-Lamp-Orchard9', 'msantos-Lamp-Orchard9'], ['password1234', 'password1234']]) {
    const { d, calls } = deps();
    const r = await changePassword(d, { password, confirm });
    assert.equal(r.ok === false && r.status, 400, password);
    assert.ok(!calls.includes('same') && !calls.includes('update') && !calls.includes('clear'));
  }
});

test('reusing the temporary (current) password is refused', async () => {
  const { d, calls } = deps({ isSameAsCurrent: async () => true });
  const r = await changePassword(d, { password: GOOD, confirm: GOOD });
  assert.equal(r.ok === false && r.status, 400);
  assert.ok(!calls.includes('update'));
});

test('missing or non-string fields are refused', async () => {
  const { d } = deps();
  for (const input of [{ password: undefined, confirm: undefined }, { password: 123, confirm: 123 }, { password: GOOD, confirm: null }]) {
    const r = await changePassword(d, input as never);
    assert.equal(r.ok === false && r.status, 400);
  }
});

test('if unlocking fails after the password changed, the user is told how to recover and nothing is audited as success', async () => {
  const { d, calls } = deps({ clearMustChange: async () => false });
  const r = await changePassword(d, { password: GOOD, confirm: GOOD });
  assert.equal(r.ok === false && r.status, 503);
  assert.ok(r.ok === false && r.error.includes('Choose another new password'));
  assert.ok(!calls.includes('audit'));
});

test('an audit failure does not undo a successful change', async () => {
  const { d } = deps({ audit: async () => { throw new Error('db down'); } });
  const r = await changePassword(d, { password: GOOD, confirm: GOOD });
  assert.deepEqual(r, { ok: true });
});
