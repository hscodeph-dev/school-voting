// Phase 9 draft store tests. sessionStorage is simulated; nothing here touches a real browser.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { saveDraft, loadDraft, clearDraft, markSubmitted, wasSubmitted, clearSubmitted } from '../../src/lib/voting/ballot-draft';

const store = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.sessionStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
};

const E = '30000000-0000-0000-0000-00000000e001';
const P = '40000000-0000-0000-0000-000000000001';
const C = '50000000-0000-0000-0000-00000000c001';

beforeEach(() => store.clear());

test('a valid draft round-trips', () => {
  saveDraft({ electionId: E, selections: { [P]: [C] } });
  assert.deepEqual(loadDraft(), { electionId: E, selections: { [P]: [C] } });
});

test('clearDraft removes the saved choices', () => {
  saveDraft({ electionId: E, selections: { [P]: [C] } });
  clearDraft();
  assert.equal(loadDraft(), null);
});

test('tampered or malformed drafts are rejected', () => {
  const bad = [
    'not json',
    JSON.stringify({ electionId: 'nope', selections: {} }),
    JSON.stringify({ electionId: E, selections: { [P]: 'c1' } }),
    JSON.stringify({ electionId: E, selections: { [P]: ['<script>'] } }),
    JSON.stringify({ electionId: E, selections: { 'bad-position': [C] } }),
    JSON.stringify(['array']),
  ];
  for (const raw of bad) {
    store.set('sv_ballot_draft_v1', raw);
    assert.equal(loadDraft(), null, raw);
  }
});

test('the draft stores only election and candidate choices: no token, signature, student or name', () => {
  saveDraft({ electionId: E, selections: { [P]: [C] } });
  const raw = store.get('sv_ballot_draft_v1')!;
  assert.deepEqual(Object.keys(JSON.parse(raw)).sort(), ['electionId', 'selections']);
  for (const word of ['token', 'signature', 'student', 'name', 'email']) {
    assert.equal(raw.toLowerCase().includes(word), false, `draft must not contain "${word}"`);
  }
});

test('the submitted flag is only set and read explicitly', () => {
  assert.equal(wasSubmitted(), false);
  markSubmitted();
  assert.equal(wasSubmitted(), true);
  clearSubmitted();
  assert.equal(wasSubmitted(), false);
});
