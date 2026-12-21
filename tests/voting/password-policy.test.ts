import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordProblems, passwordStrength, isTooCommon } from '../../src/lib/password-policy';

const ok = (password: string, extra: Partial<Parameters<typeof passwordProblems>[0]> = {}) =>
  passwordProblems({ password, confirm: password, username: 'msantos', email: 'maria.santos@school.edu', ...extra });

test('a strong password with a matching confirmation passes', () => {
  assert.deepEqual(ok('Tr4vel-Lamp-Orchard9'), []);
});

test('too short is refused (11 characters)', () => {
  assert.ok(ok('Abcdef12345').some((m) => m.includes('at least 12')));
});

test('the two passwords must match', () => {
  assert.ok(passwordProblems({ password: 'Tr4vel-Lamp-Orchard9', confirm: 'Tr4vel-Lamp-Orchard8' }).some((m) => m.includes('do not match')));
});

test('it may not contain the username or the email name', () => {
  assert.ok(ok('msantos-Lamp-Orchard9').some((m) => m.includes('username')));
  assert.ok(ok('Lamp-maria.santos-Orchard9').some((m) => m.includes('email')));
});

test('common passwords and decorated common passwords are refused', () => {
  for (const p of ['password1234', 'Password123456', 'Welcome2026!!', '123456789012', 'aaaaaaaaaaaa', 'qwertyuiopas', 'abcdefghijkl', 'schoolvoting1']) {
    assert.ok(isTooCommon(p), `${p} should count as common`);
    assert.ok(ok(p).length > 0, `${p} should be refused`);
  }
});

test('a long passphrase of plain words is allowed', () => {
  assert.deepEqual(ok('correct horse battery staple'), []);
});

test('12 to 15 lowercase letters only is refused, 16 or more is fine', () => {
  assert.ok(ok('kjhgfdsapoiu').some((m) => m.includes('Mix letters')));
  assert.deepEqual(ok('kjhgfdsapoiuytre'), []);
});

test('very long passwords are refused', () => {
  assert.ok(ok('Aa1!'.repeat(40)).some((m) => m.includes('128')));
});

test('strength meter: empty, common, weak, fair, good, strong', () => {
  assert.equal(passwordStrength('').label, '');
  assert.equal(passwordStrength('password1234').label, 'Too weak');
  assert.equal(passwordStrength('kjhgfdsapoiu').label, 'Weak');
  assert.equal(passwordStrength('kjhgfdsapo12').label, 'Fair');
  assert.equal(passwordStrength('Kjhgfdsapoiuyt12').label, 'Good');
  assert.equal(passwordStrength('Tr4vel-Lamp-Orchard9-Zebra').label, 'Strong');
});
