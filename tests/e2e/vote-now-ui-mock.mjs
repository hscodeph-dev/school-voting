// Vote Now page browser check with MOCKED ballot data (no database needed).
// Start the production server first:  npm run build && npx next start -p 3103
// Run: node tests/e2e/vote-now-ui-mock.mjs   (headless Chromium via @sparticuz/chromium; screenshots go to $SHOTS or /tmp/ui-shots)
// It intercepts /api/vote/ballot, so it checks layout, selection rules, the review button and the
// flag-off / already-issued / unverified states. It does NOT test the real API or database.
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const ORIGIN = 'http://localhost:3103';
const mk = (over = {}) => ({
  votingEnabled: true, issued: false, open: true,
  profile: { fullName: 'Test Student One', studentCode: 'TEST-0001', grade: '12', section: 'AT' },
  election: { id: '30000000-0000-0000-0000-0000000000e1', title: 'School Election', status: 'ongoing', startsAt: '2026-12-20T00:00:00Z', endsAt: '2026-12-25T09:00:00Z' },
  positions: [
    { id: 'p1', title: 'President', minSelections: 1, maxSelections: 1, allowAbstain: false },
    { id: 'p2', title: 'Vice President', minSelections: 1, maxSelections: 1, allowAbstain: false },
  ],
  candidates: [
    { id: 'c1', candidateNumber: 1, name: 'Test 1', party: 'Unity', slogan: 'Forward', photoUrl: null, positionIds: ['p1'] },
    { id: 'c2', candidateNumber: 2, name: 'test', party: '', slogan: '', photoUrl: null, positionIds: ['p2'] },
  ], ...over });

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: 'shell' });
const results = [];
const ok = (name, cond) => { results.push([cond ? 'PASS' : 'FAIL', name]); };

async function scenario(name, status, body, width, fn) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 1000 });
  await page.setRequestInterception(true);
  page.on('request', r => {
    if (r.url().includes('/api/vote/ballot')) r.respond({ status, contentType: 'application/json', body: JSON.stringify(body) });
    else r.continue();
  });
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`${ORIGIN}/vote-now`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.vnp-layout', { timeout: 20000 });
  await new Promise(r => setTimeout(r, 600));
  await fn(page, errors);
  await page.screenshot({ path: `${process.env.SHOTS ?? '/tmp/ui-shots'}/${name}.png`, fullPage: true });
  await page.close();
}
const text = (page, sel) => page.$eval(sel, e => e.textContent).catch(() => null);
const disabled = (page, sel) => page.$eval(sel, e => e.disabled).catch(() => null);

// 1. Unverified student (401): verify form, no ballot
await scenario('1-unverified-desktop', 401, { error: 'verify' }, 1440, async (page, errors) => {
  ok('unverified: Verify Student ID button shown', (await text(page, '.vnp-btn-primary'))?.includes('Verify Student ID'));
  ok('unverified: prompts to verify to see ballot', (await text(page, '.vnp-positions'))?.includes('Verify your Student ID'));
  ok('unverified: no page errors', errors.length === 0);
});

// 2. Verified, voting ON: select both positions, review button enables and navigates
await scenario('2-voting-on-desktop', 200, mk(), 1440, async (page, errors) => {
  ok('verified: welcome shows student name', (await text(page, '.vnp-verified'))?.includes('Test Student One'));
  ok('verified: election title shown', (await text(page, '.vnp-election'))?.includes('School Election'));
  ok('verified: Review button disabled before any pick', await page.$eval('.vnp-review-btn', e => e.getAttribute('aria-disabled')) === 'true');
  await page.click('.vnp-select-btn');                       // President -> Test 1
  await page.click('.vnp-ballot-list li:nth-child(2) button'); // jump to Vice President tab
  await page.click('.vnp-select-btn');                       // VP -> test
  ok('verified: ballot count shows 2 of 2', (await text(page, '.vnp-count'))?.includes('2 of 2'));
  ok('verified: Review button enabled when ballot valid', await page.$eval('.vnp-review-btn', e => e.getAttribute('aria-disabled')) === 'false');
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.click('.vnp-review-btn')]);
  ok('review: navigates to /vote/review', page.url().endsWith('/vote/review'));
  ok('verified: no page errors', errors.length === 0);
});

// 3. Voting OFF: candidates visible, select + review locked, notice shown
await scenario('3-voting-off-desktop', 200, mk({ votingEnabled: false }), 1440, async (page) => {
  ok('flag off: select buttons disabled', await disabled(page, '.vnp-select-btn') === true);
  ok('flag off: Review button disabled', await page.$eval('.vnp-review-btn', e => e.getAttribute('aria-disabled')) === 'true');
  ok('flag off: "not open yet" notice shown', (await text(page, '.vnp-positions'))?.includes('Online voting is not open yet'));
});

// 4. Already issued: locked with thank-you notice
await scenario('4-already-issued', 200, mk({ issued: true }), 1440, async (page) => {
  ok('issued: select disabled', await disabled(page, '.vnp-select-btn') === true);
  ok('issued: already-received notice', (await text(page, '.vnp-positions'))?.includes('already received your ballot'));
});

// 5. Mobile layout, no horizontal overflow
await scenario('5-mobile-390', 200, mk(), 390, async (page) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok('mobile 390px: no horizontal scroll', over === false);
});
await browser.close();
for (const r of results) console.log(r.join('  '));
console.log(`---- ${results.filter(r => r[0] === 'PASS').length} passed, ${results.filter(r => r[0] === 'FAIL').length} failed`);
