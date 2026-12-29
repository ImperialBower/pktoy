/**
 * The methods page: how a computer solves Leduc, one section for each method.
 *
 * Run some steps, then read the number `pkcore` gives back.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { test, expect, type Page } from '@playwright/test';

/** Every section, in page order. A method adds its own when it is built. */
const METHODS = ['cfr'];

/** The parts of one section. Selectors live here only. */
const parts = (page: Page, id: string) => ({
  heading: page.locator(`#${id} h2`),
  guess: page.locator(`#${id} .guess`),
  steps: (count: number) => page.locator(`#${id}-steps [data-steps="${count}"]`),
  again: page.locator(`#${id}-steps`).getByRole('button', { name: 'Start again' }),
  count: page.locator(`#${id}-count`),
  gap: page.locator(`#${id}-gap`),
  nextGap: page.locator(`#${id}-now-gap`),
  verdict: page.locator(`#${id}-verdict`),
  chartLines: page.locator(`#${id}-gap-chart polyline`),
  card: page.locator(`#${id}-card`),
  spot: page.locator(`#${id}-spot`),
  columns: page.locator(`#${id}-table thead th`),
  actions: page.locator(`#${id}-table tbody th`),
  cells: (action: string) => page.locator(`#${id}-table tr[data-action="${action}"] td`),
});

async function openMethods(page: Page): Promise<void> {
  await page.goto('./methods.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

// ── Shell ─────────────────────────────────────────────────────────────────────

test('the page loads with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));

  await openMethods(page);
  await expect(page.locator('.lesson')).toHaveCount(METHODS.length);
  await expect(page.locator('.toy-body:visible')).toHaveCount(METHODS.length);
  await expect(page.locator('.toy-status:visible')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the lessons and the methods page link to each other', async ({ page }) => {
  await page.goto('./math.html');
  await page.getByRole('link', { name: 'How a computer solves Leduc' }).click();
  await expect(page).toHaveURL(/\/methods\.html$/);
  await expect(parts(page, 'cfr').heading).toHaveText('CFR');
  await page.getByRole('link', { name: 'Back to the lessons' }).click();
  await expect(page).toHaveURL(/\/math\.html$/);
});

test('without WASM the text stays and each toy says it failed', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./methods.html');
  await expect(page.locator('.toy-status:visible')).toHaveCount(METHODS.length);
  for (const status of await page.locator('.toy-status').all()) await expect(status).toContainText('could not load');
  await expect(page.locator('.toy-body:visible')).toHaveCount(0);
  await expect(page.locator('#cfr .reason')).toBeVisible();
});

test('no sideways scroll at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openMethods(page);
  for (const details of await page.locator('.lesson details').all()) await details.locator('summary').click();
  await expect(page.locator('.lesson details[open]')).toHaveCount(METHODS.length);
  for (const id of METHODS) await parts(page, id).spot.selectOption('Check,Bet,Raise');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('the page says what docs/leduc/page.md says', async ({ page }) => {
  const prose = readFileSync(path.join(__dirname, '..', '..', 'docs', 'leduc', 'page.md'), 'utf8');
  const lines = prose.split('\n').filter(line => line.startsWith('> ')).map(line => line.slice(2));
  expect(lines.length).toBeGreaterThan(4);
  await openMethods(page);
  const shown = (await page.locator('body').evaluate(body => body.textContent!)).replace(/\s+/g, ' ');
  for (const line of lines) expect(shown).toContain(line);
});

// ── CFR ───────────────────────────────────────────────────────────────────────

test.describe('CFR', () => {
  test('it starts knowing nothing', async ({ page }) => {
    await openMethods(page);
    const cfr = parts(page, 'cfr');
    await expect(cfr.count).toHaveText('0');
    await expect(cfr.gap).toHaveText('4.7472');
    await expect(cfr.verdict).toContainText('knows nothing yet');
    await expect(cfr.columns).toHaveText(['Action', 'Regret', 'Next plan', 'Average']);
    for (const action of ['Fold', 'Call', 'Raise']) await expect(cfr.cells(action)).toHaveText(['0.00', '0.33', '0.33']);
  });

  test('100 steps bring the gap of the average down, but not that of the next plan', async ({ page }) => {
    await openMethods(page);
    const cfr = parts(page, 'cfr');
    await cfr.steps(100).click();
    await expect(cfr.count).toHaveText('100');
    await expect(cfr.gap).toHaveText('0.3461');
    expect(Number(await cfr.nextGap.innerText())).toBeGreaterThan(2);
    await expect(cfr.verdict).toContainText('still has mistakes');
    // One line for the next plan, one for the average.
    await expect(cfr.chartLines).toHaveCount(2);
  });

  test('the guess is right: 100 steps leave a gap about 5 times smaller than 10', async ({ page }) => {
    await openMethods(page);
    const cfr = parts(page, 'cfr');
    await cfr.guess.getByRole('button', { name: 'About 5 times' }).click();
    await expect(cfr.guess.getByRole('status')).toContainText('Yes');
    await cfr.steps(10).click();
    await expect(cfr.gap).toHaveText('1.8540');
    await cfr.again.click();
    await cfr.steps(100).click();
    await expect(cfr.gap).toHaveText('0.3461');
  });

  test('the table shows the decision the reader picks', async ({ page }) => {
    await openMethods(page);
    const cfr = parts(page, 'cfr');
    await cfr.steps(1).click();
    // P1 holds a King and faces a bet: the worked example of lesson 7.
    await expect(cfr.cells('Raise')).toHaveText(['+0.25', '0.72', '0.33']);
    await cfr.card.selectOption('J');
    await cfr.spot.selectOption('');
    await expect(cfr.actions).toHaveText(['Check', 'Bet']);
  });

  test('it stops at 1,000 steps and can start again', async ({ page }) => {
    await openMethods(page);
    const cfr = parts(page, 'cfr');
    for (let i = 0; i < 10; i++) await cfr.steps(100).click();
    await expect(cfr.count).toHaveText('1,000');
    await expect(cfr.gap).toHaveText('0.0796');
    for (const steps of [1, 10, 100]) await expect(cfr.steps(steps)).toBeDisabled();
    await cfr.again.click();
    await expect(cfr.count).toHaveText('0');
    for (const steps of [1, 10, 100]) await expect(cfr.steps(steps)).toBeEnabled();
  });
});
