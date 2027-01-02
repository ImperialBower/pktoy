/**
 * The walks page: how much of the game a computer has to play.
 *
 * Press a button or move a control, then read the number `pkcore` gives back.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { test, expect, type Locator, type Page } from '@playwright/test';

const LESSONS = ['everything', 'turn', 'deal', 'play', 'race', 'real'];
/** The lessons with a map of the deals. */
const MAPS = ['everything', 'turn', 'deal', 'play'];
const METHODS = ['cfr', 'turn_card', 'deal_hand', 'one_reply', 'play_hand'];

/** The parts of one lesson. Selectors live here only. */
const lesson = (page: Page, id: string) => ({
  heading: page.locator(`#${id} h2`),
  guess: page.locator(`#${id} .guess`),
  walk: (count: number) => page.locator(`#${id}-steps [data-steps="${count}"]`),
  again: page.locator(`#${id}-steps`).getByRole('button', { name: 'Start again' }),
  real: page.locator(`#${id}-map [data-cell]:not(.none)`),
  lit: page.locator(`#${id}-map .lit`),
  been: page.locator(`#${id}-map .been`),
  early: page.locator(`#${id}-map .early`),
  litBoards: page.locator(`#${id}-map [data-board]:has(.lit)`),
  out: (name: string) => page.locator(`#${id}-${name}`),
});

const mean = (page: Page) => ({
  card: page.locator('#deal-card'),
  walk: (count: number) => page.locator(`#deal-mean-steps [data-steps="${count}"]`),
  again: page.locator('#deal-mean-steps').getByRole('button', { name: 'Start again' }),
  count: page.locator('#deal-mean-count'),
  /** Full walk, last walk, mean. */
  cells: (action: string) => page.locator(`#deal-table tr[data-action="${action}"] td`),
});

const race = (page: Page) => ({
  start: page.locator('#race-start'),
  stop: page.locator('#race-stop'),
  progress: page.locator('#race-progress'),
  guess: (method: string) => page.locator(`#race-guess [data-value="${method}"]`),
  reply: page.locator('#race-reply'),
  unit: (unit: string) => page.locator(`#race-unit [data-value="${unit}"]`),
  look: page.locator('#race-look'),
  lookValue: page.locator('#race-look-value'),
  chart: page.locator('#race-chart'),
  line: (method: string) => page.locator(`#race-chart polyline.${method}`),
  band: (method: string) => page.locator(`#race-chart polygon.${method}`),
  lines: page.locator('#race-chart polyline'),
  /** Gap, best and worst run, place. */
  cells: (method: string) => page.locator(`#race-table tr[data-method="${method}"] td`),
  verdict: page.locator('#race-verdict'),
});

/** The number in a cell: the page writes a real minus sign. */
const numberIn = async (cell: Locator) => Number((await cell.innerText()).replace('−', '-').replaceAll(',', ''));

async function openWalks(page: Page, at = ''): Promise<void> {
  await page.goto(`./walks.html${at}`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

async function setSlider(slider: Locator, value: number): Promise<void> {
  await slider.evaluate((input, to) => {
    (input as HTMLInputElement).value = String(to);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

// ── Shell ─────────────────────────────────────────────────────────────────────

test('the page loads with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await openWalks(page);
  await expect(page.locator('.lesson')).toHaveCount(LESSONS.length);
  await expect(page.locator('.toy-body:visible')).toHaveCount(LESSONS.length);
  await expect(page.locator('.toy-status:visible')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the trainer, the math page and the methods page lead here', async ({ page }) => {
  for (const from of ['./', './math.html', './methods.html']) {
    await page.goto(from);
    await page.getByRole('link', { name: 'How much must a computer play?' }).click();
    await expect(page).toHaveURL(/\/walks\.html$/);
  }
  await page.getByRole('link', { name: 'Back to the methods' }).click();
  await expect(page).toHaveURL(/\/methods\.html$/);
});

test('the contents list goes to each lesson', async ({ page }) => {
  await openWalks(page);
  await expect(page.locator('nav ol a')).toHaveCount(LESSONS.length);
  for (const id of LESSONS) {
    await page.locator(`nav a[href="#${id}"]`).click();
    await expect(lesson(page, id).heading).toBeInViewport();
  }
});

test('a link to a lesson lands on it once the toys are in', async ({ page }) => {
  await openWalks(page, '#race');
  await expect(lesson(page, 'race').heading).toBeInViewport();
});

test('links that leave the site are marked noopener', async ({ page }) => {
  await openWalks(page);
  const links = page.locator('a[href^="http"]');
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all()) await expect(link).toHaveAttribute('rel', /noopener/);
});

test('each working starts closed', async ({ page }) => {
  await openWalks(page);
  await expect(page.locator('.lesson details')).toHaveCount(LESSONS.length);
  await expect(page.locator('.lesson details[open]')).toHaveCount(0);
});

test('without WASM the text stays and each toy says it failed', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./walks.html');
  await expect(page.locator('.toy-status:visible')).toHaveCount(LESSONS.length);
  for (const status of await page.locator('.toy-status').all()) await expect(status).toContainText('could not load');
  await expect(page.locator('.toy-body:visible')).toHaveCount(0);
  await expect(page.locator('#turn .reason').first()).toBeVisible();
  // The guesses need no WASM.
  await lesson(page, 'everything').guess.getByRole('button', { name: 'All 144' }).click();
  await expect(lesson(page, 'everything').guess.getByRole('status')).toContainText('Yes');
});

for (const width of [360, 320]) {
  test(`no sideways scroll at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await openWalks(page);
    for (const details of await page.locator('.lesson details').all()) await details.locator('summary').click();
    for (const id of MAPS) await lesson(page, id).walk(1).click();
    await page.locator('#real-game [data-value="holdem"]').click();
    const { start, stop, cells } = race(page);
    await start.click();
    await expect(cells('play_hand').nth(1)).toContainText('to', { timeout: 30_000 });
    await stop.click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test('the page says what docs/leduc/walks.md says', async ({ page }) => {
  const prose = readFileSync(path.join(__dirname, '..', '..', 'docs', 'leduc', 'walks.md'), 'utf8');
  const lines = prose.split('\n').filter(line => line.startsWith('> ')).map(line => line.slice(2));
  expect(lines.length).toBeGreaterThan(LESSONS.length);
  await openWalks(page);
  const shown = (await page.locator('body').evaluate(body => body.textContent!)).replace(/\s+/g, ' ');
  for (const line of lines) expect(shown).toContain(line);
});

test('every map has 24 real cells, and starts dark', async ({ page }) => {
  await openWalks(page);
  for (const id of MAPS) {
    const { real, lit, been, out } = lesson(page, id);
    await expect(real).toHaveCount(24);
    await expect(lit).toHaveCount(0);
    await expect(been).toHaveCount(0);
    await expect(out('cells')).toHaveText('0 of 24');
  }
});

// ── Lesson 1 ──────────────────────────────────────────────────────────────────

test('one walk of plain CFR lights everything', async ({ page }) => {
  await openWalks(page);
  const { walk, again, lit, out } = lesson(page, 'everything');
  await walk(1).click();
  await expect(lit).toHaveCount(24);
  await expect(out('states')).toHaveText('9,451 of 9,451');
  await expect(out('public')).toHaveText('241 of 241');
  await expect(out('decisions')).toHaveText('144 of 144');
  await expect(out('verdict')).toContainText('the plan of P0');
  // The next walk is for the other player.
  await walk(1).click();
  await expect(out('verdict')).toContainText('the plan of P1');
  await expect(out('total')).toHaveText('18,902');
  await again.click();
  await expect(lit).toHaveCount(0);
  await expect(out('walks')).toHaveText('0');
});

// ── Lesson 2 ──────────────────────────────────────────────────────────────────

test('one public card lights the 8 cells of one board', async ({ page }) => {
  await openWalks(page);
  const { walk, lit, litBoards, out } = lesson(page, 'turn');
  const boards = new Set<string | null>();
  for (let i = 0; i < 12; i++) {
    await walk(1).click();
    await expect(lit).toHaveCount(8);
    await expect(litBoards).toHaveCount(1);
    boards.add(await litBoards.getAttribute('data-board'));
  }
  expect(boards.size).toBeGreaterThan(1);
  await expect(out('states')).toHaveText('3,451 of 9,451');
  await expect(out('public')).toHaveText('91 of 241');
  await expect(out('decisions')).toHaveText('54 of 144');
});

test('on Kuhn the two gaps are equal', async ({ page }) => {
  await openWalks(page);
  const { out } = lesson(page, 'turn');
  const seen = new Set<string>();
  for (const steps of [10, 50, 200]) {
    await out('kuhn').locator(`[data-value="${steps}"]`).click();
    const gap = await out('kuhn-cfr').innerText();
    await expect(out('kuhn-card')).toHaveText(gap);
    await expect(out('kuhn-verdict')).toContainText('equal');
    seen.add(gap);
  }
  expect(seen.size).toBe(3);
});

// ── Lesson 3 ──────────────────────────────────────────────────────────────────

test('one deal lights one cell, and the map fills', async ({ page }) => {
  await openWalks(page);
  const { walk, lit, been, out } = lesson(page, 'deal');
  await walk(1).click();
  await expect(lit).toHaveCount(1);
  await expect(out('states')).toHaveText('91 of 9,451');
  await expect(out('decisions')).toHaveText('18 of 144');
  await walk(10).click();
  await expect(lit).toHaveCount(1);
  const reached = await been.count();
  expect(reached).toBeGreaterThan(1);
  expect(reached).toBeLessThanOrEqual(11);
  await walk(100).click();
  expect(await been.count()).toBeGreaterThan(reached);
  await expect(out('walks')).toHaveText('111');
});

test('the mean of many walks nears the full walk', async ({ page }) => {
  test.slow();
  await openWalks(page);
  const { card, walk, again, count, cells } = mean(page);
  await expect(cells('Check')).toHaveText(['+0.048', '–', '–']);
  const off = async () => Math.abs(await numberIn(cells('Check').nth(2)) - await numberIn(cells('Check').nth(0)));
  await walk(1).click();
  const first = await off();
  for (let i = 0; i < 9; i++) await walk(100).click();
  await expect(count).toHaveText('901');
  await expect(walk(100)).toBeDisabled();
  const last = await off();
  expect(last).toBeLessThan(0.015);
  expect(last).toBeLessThan(first);
  await again.click();
  await expect(count).toHaveText('0');
  await card.selectOption('J');
  await expect(cells('Check').nth(0)).not.toHaveText('+0.048');
});

// ── Lesson 4 ──────────────────────────────────────────────────────────────────

test('one hand writes one betting line', async ({ page }) => {
  await openWalks(page);
  const { walk, lit, early, out } = lesson(page, 'play');
  let ended = 0;
  for (let i = 0; i < 30; i++) {
    await walk(1).click();
    await expect(out('verdict')).toContainText(/Round 1: \w+/);
    if (await lit.count()) {
      await expect(lit).toHaveCount(1);
      await expect(out('verdict')).toContainText(/public card is a \w+\. Round 2: /);
    } else {
      // A fold in round one: the deal shows on each board it could still get.
      ended += 1;
      await expect(out('verdict')).toContainText('ended before the public card');
      expect(await early.count()).toBeGreaterThanOrEqual(2);
    }
    expect(await numberIn(out('change'))).toBeGreaterThanOrEqual(0);
  }
  expect(ended).toBeGreaterThan(0);
  expect(ended).toBeLessThan(30);
  const total = await numberIn(out('total'));
  expect(total / 30).toBeGreaterThan(5);
  expect(total / 30).toBeLessThan(9);
});

test('a little exploring is worse than a lot, and none is not on offer', async ({ page }) => {
  test.slow();
  await openWalks(page);
  const { out } = lesson(page, 'play');
  const slider = out('explore');
  expect(Number(await slider.getAttribute('min'))).toBeGreaterThan(0);
  await slider.scrollIntoViewIfNeeded();
  await expect(out('gap')).toHaveText(/^\d\.\d{4}$/, { timeout: 30_000 });
  const usual = await numberIn(out('gap'));
  await setSlider(slider, 0.05);
  await expect(out('explore-value')).toHaveText('5% of the time');
  await expect(out('gap')).toHaveText(/^\d\.\d{4}$/, { timeout: 30_000 });
  expect(await numberIn(out('gap'))).toBeGreaterThan(usual);
});

test('lesson 4 names external sampling, and links to it', async ({ page }) => {
  await openWalks(page);
  await expect(page.locator('#play .reason').last()).toContainText('external sampling');
  await page.locator('#play .read-more a', { hasText: 'External sampling' }).click();
  await expect(page).toHaveURL(/methods\.html#external-sampling$/);
});

// ── Lesson 5 ──────────────────────────────────────────────────────────────────

test('the race draws five lines, and answers the guess', async ({ page }) => {
  test.slow();
  await openWalks(page);
  const { start, stop, progress, guess, reply, unit, look, lookValue, line, band, lines, cells, verdict } = race(page);
  await expect(lines).toHaveCount(0);
  await guess('one_reply').click();
  await expect(reply).toContainText('race them');
  await start.click();
  await expect(start).toBeDisabled();
  await expect(progress).toHaveText('The race is over.', { timeout: 80_000 });
  await expect(stop).toBeDisabled();

  await expect(lines).toHaveCount(METHODS.length);
  for (const method of METHODS) {
    await expect(line(method)).toHaveCount(1);
    await expect(band(method)).toHaveCount(1);
    if (method !== 'cfr') {
      const [low, high] = (await cells(method).nth(1).innerText()).split(' to ').map(Number);
      const gap = await numberIn(cells(method).nth(0));
      expect(low).toBeLessThan(gap);
      expect(gap).toBeLessThan(high);
    }
  }

  // Late, plain CFR leads, and “turn one card” is last or next to last.
  await expect(lookValue).toHaveText('10,000,000 states');
  await expect(cells('cfr').nth(2)).toHaveText('1');
  await expect(verdict).toContainText('“Plain CFR” has the smallest gap');
  await expect(reply).toHaveText('Not quite. It is “Plain CFR”.');
  await guess('cfr').click();
  await expect(reply).toContainText('Yes');
  expect(await numberIn(cells('turn_card').nth(2))).toBe(5);

  // Early, one reply leads.
  await setSlider(look, 1 / 3);
  await expect(lookValue).toHaveText('100,000 states');
  await expect(cells('one_reply').nth(2)).toHaveText('1');

  // In public states, “turn one card” is second.
  const before = await line('turn_card').getAttribute('points');
  await unit('public_states').click();
  expect(await line('turn_card').getAttribute('points')).not.toBe(before);
  await setSlider(look, 1);
  await expect(lookValue).toHaveText('250,000 public states');
  await expect(cells('cfr').nth(2)).toHaveText('1');
  await expect(cells('turn_card').nth(2)).toHaveText('2');
});

test('the page answers while the race runs, and stop stops it', async ({ page }) => {
  await openWalks(page);
  const { start, stop, progress, chart, lookValue, line } = race(page);
  await start.click();
  await expect(line('cfr')).toHaveCount(1, { timeout: 20_000 });
  await lesson(page, 'real').out('game').locator('[data-value="holdem"]').click();
  await expect(lesson(page, 'real').out('hands')).toHaveText('1,326');
  await expect(stop).toBeEnabled();
  await stop.click();
  await expect(progress).toContainText('Stopped after');
  await expect(start).toBeEnabled();
  const text = await progress.innerText();
  await page.waitForTimeout(1500);
  await expect(progress).toHaveText(text);
  // The chart follows the pointer.
  const before = await lookValue.innerText();
  await chart.click();
  await expect(lookValue).not.toHaveText(before);
});

// ── Lesson 6 ──────────────────────────────────────────────────────────────────

test('hold’em has far more pairs than hands', async ({ page }) => {
  await openWalks(page);
  const { out } = lesson(page, 'real');
  await expect(out('hands')).toHaveText('6');
  await expect(out('pairs')).toHaveText('30');
  await out('game').locator('[data-value="holdem"]').click();
  await expect(out('hands')).toHaveText('1,326');
  await expect(out('pairs')).toHaveText('1,624,350');
  await expect(out('ratio')).toHaveText('1,225');
});
