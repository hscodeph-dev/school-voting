// Phase 9 BROWSER end-to-end test: headless Chromium driving the real screens against the live stack
// (production Next.js server, PostgREST behind the /rest/v1 proxy, svlive database).
// NOT part of `npm run test:voting`. Fictional students only. Needs the live stack running.
// Run: npx tsx --test tests/e2e/voting-browser.test.ts
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const ORIGIN = process.env.LIVE_ORIGIN ?? 'http://localhost:3103';
const API = process.env.LIVE_API ?? 'http://localhost:3001/rest/v1';
const SERVICE = readFileSync('/tmp/pgrst/service.jwt', 'utf8').trim();
const HMAC_SECRET = readFileSync('/tmp/live_hmac_secret.txt', 'utf8').trim();
const COOKIE = '__Host-sv_session'; // production cookie name (NODE_ENV=production)
const SHOTS = '/tmp/voting-screens';
mkdirSync(SHOTS, { recursive: true });

const ELECTION = '30000000-0000-0000-0000-0000000000e1';
const stu = (n: number) => `20000000-0000-0000-0000-0000000000a${n}`;

let browser: Browser;

const hmacDigest = (t: string) => createHmac('sha256', HMAC_SECRET).update(`session\u0000${t}`).digest('hex');

async function rpc(name: string, args: Record<string, unknown>) {
  const res = await fetch(`${API}/rpc/${name}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`rpc ${name}: ${res.status} ${await res.text()}`);
  return res.json();
}

/** Creates a verified session the same way Phase 7 does (issued, then identity confirmed). */
async function verifiedSession(n: number): Promise<string> {
  const first = randomBytes(32).toString('base64url');
  await rpc('issue_student_session', { p_student: stu(n), p_election: ELECTION, p_digest: hmacDigest(first), p_ttl_seconds: 900 });
  const confirmed = randomBytes(32).toString('base64url');
  const ok = await rpc('confirm_student_session', { p_old_digest: hmacDigest(first), p_new_digest: hmacDigest(confirmed), p_ttl_seconds: 900 });
  assert.equal(ok, true);
  return confirmed;
}

/** Runs SQL as the database administrator via a file, so no shell or JSON quoting can alter it. */
function psql(sql: string): string {
  const file = `/tmp/browser_sql_${randomBytes(6).toString('hex')}.sql`;
  writeFileSync(file, sql + '\n', { mode: 0o644 });
  try {
    return execFileSync('su', ['postgres', '-c', `psql -At -v ON_ERROR_STOP=1 -d svlive -f ${file}`], { encoding: 'utf8' }).trim();
  } finally {
    unlinkSync(file);
  }
}
const count = (table: string) => Number(psql(`select count(*) from public.${table}`));

/** Opens a page as a verified student: their session cookie is sent on every request. */
async function studentPage(token: string | null, width = 1280, height = 900): Promise<Page> {
  const page = await browser.newPage();
  // tsx may add a naming helper to functions passed to page.evaluate; provide it inside the page.
  await page.evaluateOnNewDocument('window.__name = (f) => f;');
  await page.setViewport({ width, height });
  if (token) {
    await page.setCookie({ name: COOKIE, value: token, url: ORIGIN, httpOnly: true, secure: true, sameSite: 'Strict' });
  }
  return page;
}

/** Clicks via the DOM in the page's main context (same handlers as a user click). */
async function clickSel(page: Page, selector: string) {
  await page.$eval(selector, (el: Element) => (el as HTMLElement).click());
}

async function clickByText(page: Page, selector: string, text: string) {
  const handles = await page.$$(selector);
  for (const h of handles) {
    const t = await h.evaluate((el: Element) => el.textContent ?? '');
    if (t.replace(/\s+/g, ' ').trim().includes(text)) {
      await h.evaluate((el: Element) => (el as HTMLElement).click());
      return;
    }
  }
  throw new Error(`no ${selector} containing "${text}"`);
}

/** Selects a candidate by clicking the "Select Candidate" button inside that candidate's card. */
async function selectCandidate(page: Page, name: string) {
  const cards = await page.$$('.vnp-cand');
  for (const card of cards) {
    const text = await card.evaluate((el: Element) => el.textContent ?? '');
    if (text.includes(name)) {
      const btn = await card.$('.vnp-select-btn');
      assert.ok(btn, `select button for ${name}`);
      await btn.evaluate((el: Element) => (el as HTMLElement).click());
      return;
    }
  }
  throw new Error(`candidate card not found: ${name}`);
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

/** Ticks the confirmation box, waits until the final submit is enabled, and opens the dialog. */
async function confirmBallotAndOpenDialog(page: Page) {
  await clickSel(page, '.vf-confirm input[type=checkbox]');
  await page.waitForFunction(() => !(document.querySelector('.vf-submit') as HTMLButtonElement).disabled);
  await clickSel(page, '.vf-submit');
  await page.waitForSelector('.vf-modal', { timeout: 10000 });
}

before(async () => {
  // Clean starting state: no ballots, no tokens spent, nobody issued, election open.
  psql(`set session_replication_role = replica;
        delete from public.ballot_selections;
        delete from public.ballots;
        delete from public.spent_ballot_tokens;
        update public.election_eligibility set ballot_token_issued = false;
        update public.elections set status = 'ongoing' where id = '${ELECTION}';`);
  browser = await puppeteer.launch({
    executablePath: await chromium.executablePath(),
    args: chromium.args,
    headless: true,
  });
});

after(async () => {
  await browser?.close();
});

test('vote-now shows only live election data for a verified student', async () => {
  const page = await studentPage(await verifiedSession(1));
  await page.goto(`${ORIGIN}/vote-now`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.vnp-tab', { timeout: 60000 });
  const text = await page.evaluate(() => document.body.innerText);

  assert.match(text, /Live Council Election/);
  assert.match(text, /Live Voter One/);
  assert.match(text, /LIVE-001/);
  assert.match(text, /Candidate Alpha/);
  assert.match(text, /Candidate Beta/);
  assert.doesNotMatch(text, /Candidate Gamma/, 'pending candidate must not be shown');
  for (const demo of ['Juan', '2026-00125', 'Unity Party', 'STEM Party', 'Pedro', 'Dec 1, 2026']) {
    assert.doesNotMatch(text, new RegExp(demo), `demo value "${demo}" must not appear`);
  }
  await shot(page, '01-vote-now-verified');
  await page.close();
});

test('a student selects candidates, reviews, confirms and submits; the page then shows the confirmation', async () => {
  const before = { ballots: count('ballots'), spent: count('spent_ballot_tokens') };
  const page = await studentPage(await verifiedSession(2));
  await page.goto(`${ORIGIN}/vote-now`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.vnp-cand', { timeout: 60000 });

  await selectCandidate(page, 'Candidate Beta'); // President
  await page.waitForFunction(() => document.querySelectorAll('.vnp-cand.is-selected').length === 1);
  await clickByText(page, '.vnp-tab', 'Grade Rep'); // switch position; selection is kept
  await page.waitForSelector('.vnp-cand');
  await selectCandidate(page, 'Candidate Delta');
  await page.waitForFunction(() => document.querySelectorAll('.vnp-cand.is-selected').length === 1);
  await shot(page, '02-vote-now-selected');

  const ballotText = await page.$eval('.vnp-ballot', (el: Element) => el.textContent ?? '');
  assert.match(ballotText, /Candidate Beta/);
  assert.match(ballotText, /Candidate Delta/);

  await page.waitForFunction(() => document.querySelector('.vnp-review-btn')?.getAttribute('aria-disabled') === 'false');
  await clickByText(page, 'button', 'Review My Ballot');
  await page.waitForFunction(() => location.pathname === '/vote/review', { timeout: 30000 });
  await page.waitForSelector('.vf-table', { timeout: 30000 });
  const reviewText = await page.evaluate(() => document.body.innerText);
  assert.match(reviewText, /Candidate Beta/);
  assert.match(reviewText, /Candidate Delta/);
  assert.match(reviewText, /No selection \(abstained\)/, 'Auditor was left blank and is shown as abstained');
  await shot(page, '03-review');

  assert.equal(await page.$eval('.vf-submit', (b: Element) => (b as HTMLButtonElement).disabled), true, 'submit disabled until confirmed');
  await confirmBallotAndOpenDialog(page);
  await shot(page, '04-confirm-dialog');
  await clickByText(page, '.vf-modal button', 'Yes, submit my vote');

  await page.waitForFunction(() => location.pathname === '/vote/confirmation', { timeout: 60000 }).catch(async e => {
    const state = await page.evaluate(() => ({
      path: location.pathname,
      msg: document.querySelector('.vf-msg')?.textContent ?? null,
      modal: !!document.querySelector('.vf-modal'),
    }));
    throw new Error(`no confirmation: ${JSON.stringify(state)} (${(e as Error).message})`);
  });
  await page.waitForSelector('.vf-done', { timeout: 30000 });
  const doneText = await page.evaluate(() => document.body.innerText);
  assert.match(doneText, /Your Vote Has Been Successfully Submitted!/);
  assert.match(doneText, /recorded anonymously/);
  assert.doesNotMatch(doneText, /Candidate (Beta|Delta)/, 'confirmation must not reveal choices');
  await shot(page, '05-confirmation');

  assert.equal(count('ballots') - before.ballots, 1);
  assert.equal(count('spent_ballot_tokens') - before.spent, 1);
  await page.close();
});

test('a double click on the final submit records exactly one ballot', async () => {
  const before = count('ballots');
  const page = await studentPage(await verifiedSession(4));
  await page.goto(`${ORIGIN}/vote-now`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.vnp-cand', { timeout: 60000 });
  await selectCandidate(page, 'Candidate Alpha');
  await page.waitForFunction(() => document.querySelectorAll('.vnp-cand.is-selected').length === 1);
  await page.waitForFunction(() => document.querySelector('.vnp-review-btn')?.getAttribute('aria-disabled') === 'false');
  await clickByText(page, 'button', 'Review My Ballot');
  await page.waitForSelector('.vf-table', { timeout: 30000 });
  await confirmBallotAndOpenDialog(page);
  // two rapid clicks on the same confirm button
  await page.evaluate(() => {
    const yes = Array.from(document.querySelectorAll('.vf-modal button')).find(b => /Yes, submit/.test(b.textContent ?? '')) as HTMLButtonElement;
    yes.click();
    yes.click();
  });
  await page.waitForFunction(() => location.pathname === '/vote/confirmation', { timeout: 60000 });
  await new Promise(r => setTimeout(r, 1500));
  assert.equal(count('ballots') - before, 1, 'exactly one ballot despite two clicks');
  await page.close();
});

test('the same student who already voted sees the already-received state and cannot select', async () => {
  // Student 1 voted in an earlier test of this run; set that state explicitly so the test does not depend on order.
  psql(`set session_replication_role = replica; update public.election_eligibility set ballot_token_issued = true where student_id = '${stu(1)}' and election_id = '${ELECTION}';`);
  const page = await studentPage(await verifiedSession(1));
  await page.goto(`${ORIGIN}/vote-now`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.vnp-cand', { timeout: 60000 });
  const text = await page.evaluate(() => document.body.innerText);
  assert.match(text, /already received your ballot/i);
  const allDisabled = await page.$$eval('.vnp-select-btn', (bs: Element[]) => bs.every(b => (b as HTMLButtonElement).disabled));
  assert.equal(allDisabled, true);
  assert.equal(await page.$eval('.vnp-review-btn', (b: Element) => b.getAttribute('aria-disabled')), 'true');
  await shot(page, '06-already-issued');
  await page.close();
});

test('selections survive moving to review and back via Edit', async () => {
  const page = await studentPage(await verifiedSession(6));
  await page.goto(`${ORIGIN}/vote-now`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.vnp-cand', { timeout: 60000 });
  await selectCandidate(page, 'Candidate Beta');
  await page.waitForFunction(() => document.querySelectorAll('.vnp-cand.is-selected').length === 1);
  await page.waitForFunction(() => document.querySelector('.vnp-review-btn')?.getAttribute('aria-disabled') === 'false');
  await clickByText(page, 'button', 'Review My Ballot');
  await page.waitForSelector('.vf-table');
  await clickByText(page, 'a', 'Edit');
  await page.waitForSelector('.vnp-cand');
  await page.waitForFunction(() => document.querySelectorAll('.vnp-cand.is-selected').length === 1, { timeout: 30000 });
  const kept = await page.$eval('.vnp-cand.is-selected h4', (el: Element) => el.textContent);
  assert.equal(kept, 'Candidate Beta');
  await page.close();
});

test('the ballot is usable on a phone-width screen without horizontal scrolling', async () => {
  const page = await studentPage(await verifiedSession(7), 390, 844);
  await page.goto(`${ORIGIN}/vote-now`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.vnp-cand', { timeout: 60000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `horizontal overflow of ${overflow}px on a 390px screen`);
  await shot(page, '07-vote-now-mobile');
  await page.close();
});

test('the browser holds no token or signature in storage at any point', async () => {
  const page = await studentPage(await verifiedSession(8));
  await page.goto(`${ORIGIN}/vote-now`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.vnp-cand', { timeout: 60000 });
  await selectCandidate(page, 'Candidate Alpha');
  await page.waitForFunction(() => document.querySelectorAll('.vnp-cand.is-selected').length === 1);
  const stored: Record<string, string> = await page.evaluate(() => {
    const dump: Record<string, string> = {};
    for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i)!; dump[k] = sessionStorage.getItem(k)!; }
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; dump['local:' + k] = localStorage.getItem(k)!; }
    return dump;
  });
  const all = JSON.stringify(stored).toLowerCase();
  for (const word of ['token', 'signature', 'live voter', 'live-008', 'eight']) {
    assert.equal(all.includes(word), false, `storage must not contain "${word}"`);
  }
  assert.ok(stored['sv_ballot_draft_v1'], 'the draft (choices only) is kept for the review step');
  await page.close();
});
