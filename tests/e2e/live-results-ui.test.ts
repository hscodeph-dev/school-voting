// Browser test for /live-results with the two API calls INTERCEPTED (fictional fixtures; no database needed).
// Run: npm run build && PORT=3110 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next start -p 3110 &
//      LIVE_ORIGIN=http://localhost:3110 npx tsx --test tests/e2e/live-results-ui.test.ts
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const ORIGIN = process.env.LIVE_ORIGIN ?? 'http://localhost:3110';
const SHOTS = process.env.SHOTS ?? '/tmp/results-screens';
mkdirSync(SHOTS, { recursive: true });
let browser: Browser;

const P1 = '41000000-0000-0000-0000-000000000001', P2 = '41000000-0000-0000-0000-000000000002';
const snapshot = {
  updatedAt: new Date().toISOString(), electionId: 'e1',
  elections: [{ id: 'e1', title: 'Fictional Student Council 2026', status: 'ongoing' }, { id: 'e2', title: 'Fictional Clubs Election', status: 'completed' }],
  election: { title: 'Fictional Student Council 2026', status: 'ongoing', startsAt: '2026-12-20T00:00:00Z', endsAt: new Date(Date.now() + 86_400_000).toISOString() },
  eligibleCount: 200,
  positions: [
    { id: P1, title: 'President', candidates: [{ name: 'Ana Cruz', party: 'Blue', photo: null }, { name: 'Ben Reyes', party: '', photo: null }] },
    { id: P2, title: 'Board', candidates: [{ name: 'Cleo Tan', party: '', photo: null }] },
  ],
};
const published = (isFinal = false) => ({
  status: 'published', turnout: { voted: 50, remaining: 150, percent: 25 },
  results: { version: 3, ballots: 50, eligible: 200, isFinal, publishedAt: new Date().toISOString(), positions: [
    { id: P1, title: 'President', maxSelections: 1, answered: 48, candidates: [{ id: 'a', name: 'Ana Cruz', party: 'Blue', votes: 30 }, { id: 'b', name: 'Ben Reyes', party: null, votes: 18 }] },
    { id: P2, title: 'Board', maxSelections: 1, answered: 40, candidates: [{ id: 'c', name: 'Cleo Tan', party: null, votes: 40 }] },
  ] },
});

async function open(width: number, results: object | null, status = 200) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: width < 600 ? 900 : 1100, deviceScaleFactor: 1 });
  await page.setRequestInterception(true);
  const seen: string[] = [];
  const requested: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.pathname === '/api/live-results') {
      requested.push(u.searchParams.get('election') ?? '');
      const other = u.searchParams.get('election') === 'e2';
      const body = other ? { ...snapshot, electionId: 'e2', election: { ...snapshot.election, title: 'Fictional Clubs Election' }, positions: [{ id: 'p9', title: 'Club Head', candidates: [{ name: 'Dina Lim', party: '', photo: null }] }] } : snapshot;
      return void r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    }
    if (u.pathname === '/api/results') { seen.push(u.search); return void r.respond({ status, contentType: 'application/json', body: JSON.stringify(results ?? { status: 'unavailable', results: null }) }); }
    r.continue();
  });
  await page.goto(`${ORIGIN}/live-results`, { waitUntil: 'load' });
  // networkidle never fires: the Realtime client keeps retrying a socket that does not exist in this test.
  await page.waitForSelector('.lr-cand, .pm-lead, .pm-tiles');
  await new Promise((r) => setTimeout(r, 1200));
  return { page, seen, requested };
}
const text = (p: Page) => p.evaluate(() => document.body.innerText);
// The page hides its own overflow, so also compare each section with the width it is allowed to use (this caught a 1280px clipping bug).
const overflow = (p: Page) => p.evaluate(() => {
  const page = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  const clipped = Array.from(document.querySelectorAll<HTMLElement>('.lr, .lr-body, .lr-summary, .lr-main, .lr-bottom, .pm-only'))
    .filter((e) => e.offsetParent !== null).map((e) => e.scrollWidth - e.clientWidth);
  return Math.max(page, ...clipped);
});

before(async () => {
  browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
});
after(async () => { await browser?.close(); });

test('unpublished: no numbers are shown', async () => {
  const { page } = await open(1280, null);
  const t = await text(page);
  assert.match(t, /Not published/);
  assert.doesNotMatch(t, /\b30\b[\s\S]*\b18\b/);
  await page.screenshot({ path: `${SHOTS}/unpublished-1280.png` });
  await page.close();
});

test('published: turnout, ranking, percentages, donut total and the election id in the request', async () => {
  const { page, seen } = await open(1280, published());
  const t = await text(page);
  assert.match(t, /50/); assert.match(t, /150/); assert.match(t, /25% turnout/);
  assert.match(t, /1\. Ana Cruz/); assert.match(t, /30 \(62\.5%\)/); assert.match(t, /2\. Ben Reyes/); assert.match(t, /18 \(37\.5%\)/);
  assert.match(t, /Latest published batch/);
  assert.ok(seen.some((s) => s === '?election=e1'));
  await page.screenshot({ path: `${SHOTS}/published-1280.png`, fullPage: true });
  await page.close();
});

test('position filter switches by id and shows that position only', async () => {
  const { page } = await open(1280, published(true));
  await page.evaluate(() => (Array.from(document.querySelectorAll('button.lr-pos')).find((b) => /Board/.test(b.textContent ?? '')) as HTMLElement).click());
  const t = await text(page);
  assert.match(t, /1\. Cleo Tan/); assert.match(t, /40 \(100%\)/); assert.doesNotMatch(t, /Ana Cruz/);
  assert.match(t, /Final vote count/);
  await page.close();
});

test('election selector: switching reloads that election and clears the old numbers', async () => {
  const { page, requested, seen } = await open(1280, published());
  await page.select('.lr-pick select', 'e2');
  await page.waitForFunction(() => /Club Head/.test(document.body.innerText));
  const t = await text(page);
  assert.ok(requested.includes('e2'));
  assert.ok(seen.includes('?election=e2'));
  assert.match(t, /Dina Lim/); assert.doesNotMatch(t, /Ana Cruz/);
  await page.close();
});

test('election selector works on a phone', async () => {
  const { page, requested } = await open(390, published());
  await page.select('select[aria-label="Election"]', 'e2');
  await new Promise((r) => setTimeout(r, 800));
  assert.ok(requested.includes('e2'));
  await page.close();
});

test('API failure keeps the page usable and shows no numbers', async () => {
  const { page } = await open(1280, { error: 'x' }, 503);
  assert.match(await text(page), /Not published/);
  await page.close();
});

for (const w of [1440, 1280, 1100, 768, 390]) {
  test(`no horizontal overflow at ${w}px`, async () => {
    const { page } = await open(w, published());
    assert.match(await text(page), /Ana Cruz/);
    assert.ok((await overflow(page)) <= 0, `overflow ${await overflow(page)}px`);
    await page.screenshot({ path: `${SHOTS}/published-${w}.png`, fullPage: true });
    await page.close();
  });
}
