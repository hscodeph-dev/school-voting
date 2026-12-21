// Client-side ballot rule tests (mirror of phase9_submit_ballot). Fictional IDs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateBallot, type PositionRule, type CandidateRef } from '../../src/lib/voting/ballot-rules';

const P1 = { id: 'p1', minSelections: 1, maxSelections: 1, allowAbstain: false } as PositionRule;
const P2 = { id: 'p2', minSelections: 0, maxSelections: 2, allowAbstain: false } as PositionRule;
const P3 = { id: 'p3', minSelections: 1, maxSelections: 1, allowAbstain: true } as PositionRule;
const positions = [P1, P2, P3];
const candidates: CandidateRef[] = [
  { id: 'c1', positionIds: ['p1'], approved: true },
  { id: 'c2', positionIds: ['p1'], approved: true },
  { id: 'c3', positionIds: ['p1'], approved: false },
  { id: 'c4', positionIds: ['p2'], approved: true },
  { id: 'c5', positionIds: ['p2'], approved: true },
  { id: 'c6', positionIds: ['p2'], approved: true },
  { id: 'c7', positionIds: ['p3'], approved: true },
];
const codes = (sel: Record<string, string[]>) => validateBallot(positions, candidates, sel).map(p => `${p.positionId}:${p.code}`);

test('a complete valid ballot has no problems', () => {
  assert.deepEqual(codes({ p1: ['c1'], p2: ['c4', 'c5'], p3: ['c7'] }), []);
});

test('required position left blank is a problem', () => {
  assert.deepEqual(codes({ p2: ['c4'], p3: ['c7'] }), ['p1:required']);
});

test('abstention is allowed where permitted', () => {
  assert.deepEqual(codes({ p1: ['c1'], p3: [] }), []);
});

test('too many and duplicate selections are problems', () => {
  assert.deepEqual(codes({ p1: ['c1'], p2: ['c4', 'c5', 'c6'] }), ['p2:too_many']);
  assert.deepEqual(codes({ p1: ['c1'], p2: ['c4', 'c4'] }), ['p2:duplicate']);
});

test('disqualified, wrong-position and unknown candidates are problems', () => {
  assert.deepEqual(codes({ p1: ['c3'] }), ['p1:not_eligible']);
  assert.deepEqual(codes({ p1: ['c4'] }), ['p1:not_eligible']);
  assert.deepEqual(codes({ p1: ['unknown'] }), ['p1:not_eligible']);
});
