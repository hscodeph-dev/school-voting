// Mounts the REAL dashboard and Results panel components on TEMPORARY harness pages and feeds them fictional API data.
// This is NOT a real-login test: it checks rendering, wiring and the settings form only.
// Setup: copy tests/e2e/harness/dashboard.page.tsx to src/app/zz-harness/dashboard/page.tsx and panel.page.tsx to
// src/app/zz-harness/panel/page.tsx, build, run, then DELETE src/app/zz-harness (never deploy it).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const ORIGIN = process.env.LIVE_ORIGIN ?? 'http://localhost:3110';
const SHOTS = process.env.SHOTS ?? '/tmp/results-screens';
mkdirSync(SHOTS, { recursive: true });
let browser: Browser;
const E = '31000000-0000-0000-0000-000000000001';

const dash = {
  totalStudents: 1250, organizerAccounts: 4, updatedAt: new Date().toISOString(),
  elections: [
    { id: 'a', title: 'Fictional Council 2026', status: 'ongoing', starts_at: '2026-12-20T00:00:00Z', ends_at: '2026-12-30T00:00:00Z' },
    { id: 'b', title: 'Fictional Clubs', status: 'completed', starts_at: '2026-11-01T00:00:00Z', ends_at: '2026-11-05T00:00:00Z' },
    { id: 'c', title: 'Fictional Prom Vote', status: 'draft', starts_at: null, ends_at: null },
  ],
  current: { id: 'a', title: 'Fictional Council 2026', status: 'ongoing', starts_at: '2026-12-20T00:00:00Z', ends_at: '2026-12-30T00:00:00Z' },
  stats: { candidates: { total: 9, pending: 3 }, eligible_unprovisioned: 12 },
  counts: { ongoing: 1, scheduled: 0, completed: 1 },
  turnout: { eligible: 1000, voted: 250, remaining: 750, percent: 25 },
  results: { version: 2, ballots: 240, eligible: 1000, isFinal: false, publishedAt: new Date().toISOString(), positions: [
    { id: 'p', title: 'President', maxSelections: 1, answered: 230, candidates: [{ id: 'x', name: 'Ana Cruz', party: null, votes: 150 }, { id: 'y', name: 'Ben Reyes', party: null, votes: 80 }] } ] },
  audit: [{ action: 'election.updated', target_type: 'election', created_at: '2026-12-21T10:00:00Z' }],
  pending: { supportSubmitted: 2, securityAlerts: 1 },
};
const panelData = (over: object = {}) => ({
  turnout: { eligible: 1000, voted: 250, remaining: 750, percent: 25 }, results: null, updatedAt: new Date().toISOString(),
  enabled: true, reason: 'waiting_for_batch', viewer: 'admin',
  settings: { publishCandidateTotals: true, minimumCohortSize: 20, publishAfter: null }, ...over,
});

async function open(path: string, width: number, routes: Record<string, (m: string, body: string) => object>) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 1000 });
  await page.setRequestInterception(true);
  const calls: { method: string; path: string; body: string }[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    const fn = routes[u.pathname];
    if (fn) { calls.push({ method: r.method(), path: u.pathname, body: r.postData() ?? '' }); return void r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(fn(r.method(), r.postData() ?? '')) }); }
    r.continue();
  });
  await page.goto(`${ORIGIN}${path}`, { waitUntil: 'load' });
  return { page, calls };
}
const text = (p: Page) => p.evaluate(() => document.body.innerText);
before(async () => { browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true }); });
after(async () => { await browser?.close(); });

test('dashboard: every card comes from the API, nothing hard-coded', async () => {
  const { page } = await open('/zz-harness/dashboard', 1440, { '/api/admin/dashboard': () => dash });
  await page.waitForFunction(() => /1,250/.test(document.body.innerText), { timeout: 15000 });
  const t = await text(page);
  for (const want of [/1,250/, /Fictional Council 2026/, /Fictional Clubs/, /Fictional Prom Vote/, /25%/, /1\. Ana Cruz/, /150 \(65\.2%\)/, /Election\.Updated/]) assert.match(t, want, String(want));
  assert.doesNotMatch(t, /Test Election|School Election|Dec 17, 2:05/);
  // counts: 750 not voted, 9 candidates, 4 organizers, 3 pending candidates, 12 unprovisioned
  for (const want of [/750/, /\b9\b/, /\b4\b/, /\b12\b/]) assert.match(t, want, String(want));
  await page.screenshot({ path: `${SHOTS}/dashboard-1440.png`, fullPage: true });
  await page.close();
});

test('dashboard before data arrives shows dashes, not fake numbers', async () => {
  const { page } = await open('/zz-harness/dashboard', 1440, { '/api/admin/dashboard': () => ({ error: 'x' }) });
  await new Promise((r) => setTimeout(r, 1500));
  const t = await text(page);
  assert.doesNotMatch(t, /Test Election|1,842|2,500/);
  assert.match(t, /\u2014/);
  await page.close();
});

test('results panel: turnout, reason, and saving settings sends the right request', async () => {
  const { page, calls } = await open('/zz-harness/panel', 1280, {
    [`/api/admin/elections/${E}/results`]: (m) => (m === 'PUT' ? { saved: true, publication: 'waiting_for_batch' } : panelData()),
  });
  await page.waitForSelector('.rp-card');
  const t = await text(page);
  assert.match(t, /1,000/); assert.match(t, /25%/); assert.match(t, /Waiting for the next batch/);
  assert.match(t, /No results have been published/);
  await page.focus('.rp-form input[type=number]');
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.keyboard.type('30');
  await page.evaluate(() => (document.querySelector('.rp-form button') as HTMLButtonElement).click());
  await page.waitForFunction(() => /Saved\./.test(document.body.innerText));
  const put = calls.find((c) => c.method === 'PUT')!;
  const sent = JSON.parse(put.body);
  assert.equal(sent.minimumCohortSize, 30); assert.equal(sent.publishCandidateTotals, true); assert.equal(sent.publishAfter, null);
  await page.screenshot({ path: `${SHOTS}/results-panel-1280.png`, fullPage: true });
  await page.close();
});

test('results panel: organizer sees totals but no settings form; held final shows approval box', async () => {
  const org = await open('/zz-harness/panel', 1280, { [`/api/admin/elections/${E}/results`]: () => panelData({ viewer: 'organizer', settings: null }) });
  await org.page.waitForSelector('.rp-card');
  assert.equal(await org.page.$('.rp-form'), null);
  await org.page.close();
  const held = await open('/zz-harness/panel', 1280, { [`/api/admin/elections/${E}/results`]: () => panelData({ reason: 'needs_admin_review' }) });
  await held.page.waitForSelector('.rp-form');
  assert.match(await text(held.page), /Super Admin must approve|approve publishing the final count/);
  await held.page.close();
});

test('results panel: hidden when the API refuses (403)', async () => {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request', (r) => (new URL(r.url()).pathname.endsWith('/results') ? void r.respond({ status: 403, contentType: 'application/json', body: '{"error":"no"}' }) : void r.continue()));
  await page.goto(`${ORIGIN}/zz-harness/panel`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(await page.$('.rp-card'), null);
  await page.close();
});

for (const w of [1440, 1280, 768, 390]) {
  test(`dashboard has no clipped or sideways content at ${w}px`, async () => {
    const { page } = await open('/zz-harness/dashboard', w, { '/api/admin/dashboard': () => dash });
    await page.waitForFunction(() => /1,250/.test(document.body.innerText), { timeout: 15000 });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, `page overflows by ${over}px`);
    await page.screenshot({ path: `${SHOTS}/dashboard-${w}.png`, fullPage: true });
    await page.close();
  });
}
