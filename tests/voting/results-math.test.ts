import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percent, rank, turnout } from '../../src/lib/results/results-math';

test('zero eligible students gives 0, never NaN or Infinity', () => {
  assert.deepEqual(turnout(0, 0), { eligible: 0, voted: 0, remaining: 0, percent: 0 });
  assert.equal(percent(5, 0), 0);
});
test('turnout', () => assert.deepEqual(turnout(8, 3), { eligible: 8, voted: 3, remaining: 5, percent: 37.5 }));
test('ties share a rank; percentages use ballots that answered the position', () => {
  const c = (id: string, votes: number) => ({ id, name: id, party: null, votes });
  const r = rank({ id: 'p', title: 'Board', maxSelections: 2, answered: 10, candidates: [c('a', 4), c('b', 7), c('c', 7)] });
  assert.deepEqual(r.map((x) => [x.id, x.rank, x.percent]), [['b', 1, 70], ['c', 1, 70], ['a', 3, 40]]);
});

import { rateLimited } from '../../src/lib/results/rate-limit';
test('rate limiter blocks the 61st request in a minute and recovers', () => {
  const req = new Request('http://x/', { headers: { 'x-forwarded-for': '9.9.9.9' } });
  for (let i = 0; i < 60; i++) assert.equal(rateLimited(req, 't', 60, 60_000, 1000 + i), 0);
  assert.ok(rateLimited(req, 't', 60, 60_000, 1100) > 0);
  assert.equal(rateLimited(req, 't', 60, 60_000, 1000 + 61_000), 0);
});

import { dashboardView, type DashboardPayload } from '../../src/lib/results/dashboard-view';
test('dashboard view: loading shows dashes, never invented numbers', () => {
  const v = dashboardView(null);
  assert.equal(v.values['Total Students (Registered)'].value, '\u2014');
  assert.equal(v.values['Ongoing Elections'].value, '\u2014');
  assert.equal(v.turnoutPercent, '\u2014');
  assert.deepEqual(v.statusList, []);
});
test('dashboard view: real payload maps to every card, with safe zero handling', () => {
  const d: DashboardPayload = {
    totalStudents: 120, organizerAccounts: 3, updatedAt: '2026-12-22T01:00:00Z',
    elections: [{ id: 'a', title: 'Council', status: 'ongoing', starts_at: '2026-12-20T00:00:00Z', ends_at: null }, { id: 'b', title: 'Clubs', status: 'draft', starts_at: null, ends_at: null }],
    current: { id: 'a', title: 'Council', status: 'ongoing', starts_at: '2026-12-20T00:00:00Z', ends_at: null },
    stats: { candidates: { total: 7, pending: 2 }, eligible_unprovisioned: 4 },
    counts: { ongoing: 1, scheduled: 0, completed: 5 },
    turnout: { eligible: 0, voted: 0, remaining: 0, percent: 0 }, results: null,
    audit: [{ action: 'election.updated', target_type: 'election', created_at: '2026-12-21T10:00:00Z' }],
    pending: { supportSubmitted: 1, securityAlerts: 0 },
  };
  const v = dashboardView(d);
  assert.equal(v.values['Total Students (Registered)'].value, '120');
  assert.equal(v.values['Total Elections'].value, '2');
  assert.equal(v.values['Completed Elections'].value, '5');
  assert.equal(v.values['Total Candidates'].value, '7');
  assert.equal(v.values['Election Organizers'].value, '3');
  assert.equal(v.values['Students Not Yet Voted'].note, '0% remaining');
  assert.equal(v.pending['Candidates pending approval'], 2);
  assert.equal(v.pending['Students not yet provisioned'], 4);
  assert.equal(v.activity[0][0], 'Election.Updated');
  assert.match(v.currentDates, /Dec 20, 2026 \u2013 End not set/);
  assert.doesNotMatch(JSON.stringify(v), /NaN|Infinity/);
});
