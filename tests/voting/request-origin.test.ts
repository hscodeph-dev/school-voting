// CSRF origin rule for the voting POST routes. Pure request-header logic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { isSameOriginRequest } from '../../src/lib/voting/request-origin';

const SITE = 'https://school.example.test';
const make = (headers: Record<string, string>) =>
  new NextRequest(`${SITE}/api/vote/token`, { method: 'POST', headers });

test('matching Origin is accepted', () => {
  assert.equal(isSameOriginRequest(make({ origin: SITE })), true);
});

test('cross-site Origin is refused', () => {
  assert.equal(isSameOriginRequest(make({ origin: 'https://evil.example.test', 'sec-fetch-site': 'cross-site' })), false);
  assert.equal(isSameOriginRequest(make({ origin: 'https://evil.example.test' })), false);
});

test('missing Origin is accepted only with Fetch Metadata same-origin', () => {
  assert.equal(isSameOriginRequest(make({ 'sec-fetch-site': 'same-origin' })), true);
  assert.equal(isSameOriginRequest(make({ 'sec-fetch-site': 'cross-site' })), false);
  assert.equal(isSameOriginRequest(make({ 'sec-fetch-site': 'same-site' })), false);
  assert.equal(isSameOriginRequest(make({})), false);
});

test('a same-origin Origin with a forged cross-site Fetch Metadata value is still accepted only when Origin matches', () => {
  assert.equal(isSameOriginRequest(make({ origin: SITE, 'sec-fetch-site': 'cross-site' })), true);
});
