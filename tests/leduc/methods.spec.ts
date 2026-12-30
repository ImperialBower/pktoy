/**
 * The methods page: how a computer solves Leduc, one section for each method.
 *
 * Run some steps, then read the number `pkcore` gives back.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { test, expect, type Locator, type Page } from '@playwright/test';

/** Every section, in page order. A method adds its own when it is built. */
const METHODS = ['cfr', 'cfr-plus', 'dcfr', 'fictitious-play', 'external-sampling'];

/** The parts of one section. Selectors live here only. */
const parts = (page: Page, id: string) => ({
  heading: page.locator(`#${id} h2`),
  theory: page.locator(`#${id} h2 + .theory`),
  guessAfterTheory: page.locator(`#${id} .theory + .guess`),
  guess: page.locator(`#${id} .guess`),
  steps: (count: number) => page.locator(`#${id}-steps [data-steps="${count}"]`),
  again: page.locator(`#${id}-steps`).getByRole('button', { name: 'Start again' }),
  count: page.locator(`#${id}-count`),
  gap: page.locator(`#${id}-gap`),
  states: page.locator(`#${id}-states`),
  cfrStates: page.locator(`#${id}-cfr-states`),
  seed: (seed: number) => page.locator(`#${id}-seed [data-value="${seed}"]`),
  nextGap: page.locator(`#${id}-now-gap`),
  verdict: page.locator(`#${id}-verdict`),
  legend: page.locator(`#${id}-gap-chart .start`),
  chartLines: page.locator(`#${id}-gap-chart polyline`),
  card: page.locator(`#${id}-card`),
  spot: page.locator(`#${id}-spot`),
  columns: page.locator(`#${id}-table thead th`),
  actions: page.locator(`#${id}-table tbody th`),
  setting: (name: string) => page.locator(`#${id}-settings [data-setting="${name}"] td`).first(),
  cells: (action: string) => page.locator(`#${id}-table tr[data-action="${action}"] td`),
});

/** The number in a cell: the page writes a real minus sign. */
const numberIn = async (cell: Locator) => Number((await cell.innerText()).replace('−', '-'));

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

test('the contents list goes to each method', async ({ page }) => {
  await openMethods(page);
  await expect(page.locator('nav ol a')).toHaveCount(METHODS.length);
  for (const id of METHODS) {
    await page.locator(`nav a[href="#${id}"]`).click();
    await expect(parts(page, id).heading).toBeInViewport();
  }
});

test('each method explains its idea before the quiz, with or without WASM', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./methods.html');
  for (const id of METHODS) {
    const { theory, guessAfterTheory } = parts(page, id);
    await expect(theory.getByRole('heading', { name: 'The idea' })).toBeVisible();
    await expect(theory).toContainText('equilibrium');
    await expect(guessAfterTheory).toHaveCount(1);
  }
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

for (const width of [1280, 320]) {
  test(`no chart cuts off the names of its lines at ${width} px, even in a wide font`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openMethods(page);
    // Fonts differ from one computer to the next. This makes any of them wide.
    await page.addStyleTag({ content: 'svg text { letter-spacing: 1px; }' });
    for (const id of METHODS) {
      const { legend } = parts(page, id);
      // External sampling shows only its average.
      await expect(legend).toHaveCount(id === 'external-sampling' ? 1 : 2);
      const over = await legend.evaluateAll(names => names.map(name => {
        const chart = (name as SVGTextElement).ownerSVGElement!;
        // Text may leave the chart if the chart does not cut it, but not the toy.
        const box = getComputedStyle(chart).overflow === 'visible' ? chart.closest('.toy')! : chart;
        return name.getBoundingClientRect().right - box.getBoundingClientRect().right;
      }));
      expect(Math.max(...over), id).toBeLessThanOrEqual(0);
    }
  });
}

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

// ── CFR+ ──────────────────────────────────────────────────────────────────────

test.describe('CFR+', () => {
  test('100 steps bring both plans close to perfect', async ({ page }) => {
    await openMethods(page);
    const plus = parts(page, 'cfr-plus');
    await expect(plus.heading).toHaveText('CFR+');
    await plus.steps(100).click();
    await expect(plus.count).toHaveText('100');
    await expect(plus.gap).toHaveText('0.0268');
    // In plain CFR the next plan is still above 2 here.
    expect(await numberIn(plus.nextGap)).toBeLessThan(0.5);
    await expect(plus.verdict).toContainText('close to perfect');
  });

  test('no regret is below 0, at any decision', async ({ page }) => {
    await openMethods(page);
    const plus = parts(page, 'cfr-plus');
    await plus.steps(100).click();
    let below = 0;
    for (const card of ['J', 'Q', 'K']) {
      await plus.card.selectOption(card);
      for (const spot of ['', 'Check', 'Bet', 'Check,Bet', 'Bet,Raise', 'Check,Bet,Raise']) {
        await plus.spot.selectOption(spot);
        for (const action of await plus.actions.allInnerTexts()) {
          expect(await numberIn(plus.cells(action).nth(0)), `${card} ${spot} ${action}`).toBeGreaterThanOrEqual(0);
          if (await numberIn(plus.cells(action).nth(1)) < 0) below += 1;
        }
      }
    }
    // Plain CFR does keep debts, so the two columns are not the same thing.
    expect(below).toBeGreaterThan(0);
  });

  test('the table puts the regret of plain CFR beside its own, after the same steps', async ({ page }) => {
    await openMethods(page);
    const plus = parts(page, 'cfr-plus');
    await expect(plus.columns).toHaveText(['Action', 'Regret', 'In plain CFR', 'Next plan', 'Average']);
    await plus.steps(100).click();
    // −30.17 is what the CFR section shows after 100 steps.
    await expect(plus.cells('Fold').nth(0)).toHaveText('0.00');
    await expect(plus.cells('Fold').nth(1)).toHaveText('−30.17');
    await plus.again.click();
    await expect(plus.cells('Fold').nth(1)).toHaveText('0.00');
    await plus.steps(1).click();
    await expect(plus.cells('Fold').nth(1)).toHaveText('−0.34');
  });

  test('each section keeps its own run', async ({ page }) => {
    await openMethods(page);
    await parts(page, 'cfr-plus').steps(10).click();
    await expect(parts(page, 'cfr').count).toHaveText('0');
    await parts(page, 'cfr').steps(100).click();
    await expect(parts(page, 'cfr-plus').count).toHaveText('10');
    await expect(parts(page, 'cfr').gap).toHaveText('0.3461');
  });

  test('1,000 steps give the plan that the trainer gets', async ({ page }) => {
    await openMethods(page);
    const plus = parts(page, 'cfr-plus');
    for (let i = 0; i < 10; i++) await plus.steps(100).click();
    await expect(plus.gap).toHaveText('0.0005');
    await expect(plus.steps(1)).toBeDisabled();
  });

  test('the guess says yes to 1 step', async ({ page }) => {
    await openMethods(page);
    const { guess } = parts(page, 'cfr-plus');
    await guess.getByRole('button', { name: 'About 30 steps' }).click();
    await expect(guess.getByRole('status')).toContainText('Not quite');
    await guess.getByRole('button', { name: '1 step', exact: true }).click();
    await expect(guess.getByRole('status')).toContainText('Yes');
  });
});

// ── DCFR ──────────────────────────────────────────────────────────────────────

test.describe('DCFR', () => {
  test('100 steps bring both plans close to perfect', async ({ page }) => {
    await openMethods(page);
    const dcfr = parts(page, 'dcfr');
    await expect(dcfr.heading).toHaveText('DCFR');
    await dcfr.steps(100).click();
    await expect(dcfr.count).toHaveText('100');
    await expect(dcfr.gap).toHaveText('0.0155');
    expect(await numberIn(dcfr.nextGap)).toBeLessThan(0.5);
    await expect(dcfr.verdict).toContainText('close to perfect');
  });

  test('it shows the three settings that pkcore runs with', async ({ page }) => {
    await openMethods(page);
    const dcfr = parts(page, 'dcfr');
    await expect(dcfr.setting('alpha')).toHaveText('1.5');
    await expect(dcfr.setting('beta')).toHaveText('0');
    await expect(dcfr.setting('gamma')).toHaveText('2');
  });

  test('an old debt fades, but does not go to 0 as in CFR+', async ({ page }) => {
    await openMethods(page);
    const dcfr = parts(page, 'dcfr');
    await expect(dcfr.columns).toHaveText(['Action', 'Regret', 'In plain CFR', 'Next plan', 'Average']);
    await dcfr.steps(100).click();
    await expect(dcfr.cells('Fold').nth(0)).toHaveText('−0.38');
    await expect(dcfr.cells('Fold').nth(1)).toHaveText('−30.17');
  });

  test('the guess says yes to about −0.4', async ({ page }) => {
    await openMethods(page);
    const { guess } = parts(page, 'dcfr');
    await guess.getByRole('button', { name: 'About −15' }).click();
    await expect(guess.getByRole('status')).toContainText('Not quite');
    await guess.getByRole('button', { name: 'About −0.4' }).click();
    await expect(guess.getByRole('status')).toContainText('Yes');
  });

  test('1,000 steps are the limit', async ({ page }) => {
    await openMethods(page);
    const dcfr = parts(page, 'dcfr');
    for (let i = 0; i < 10; i++) await dcfr.steps(100).click();
    await expect(dcfr.gap).toHaveText('0.0003');
    await expect(dcfr.steps(1)).toBeDisabled();
  });
});

// ── Fictitious Play ───────────────────────────────────────────────────────────

test.describe('Fictitious Play', () => {
  test('100 steps bring the gap of the average down, but not that of the best answer', async ({ page }) => {
    await openMethods(page);
    const play = parts(page, 'fictitious-play');
    await expect(play.heading).toHaveText('Fictitious Play');
    await expect(play.gap).toHaveText('4.7472');
    await play.steps(100).click();
    await expect(play.count).toHaveText('100');
    await expect(play.gap).toHaveText('0.5850');
    expect(await numberIn(play.nextGap)).toBeGreaterThan(2);
    await expect(play.verdict).toContainText('still has mistakes');
    await expect(play.legend).toHaveText(['Answer', 'Average']);
  });

  test('the table has the best answer beside the average, and no regret', async ({ page }) => {
    await openMethods(page);
    const play = parts(page, 'fictitious-play');
    await expect(play.columns).toHaveText(['Action', 'Best answer', 'Average']);
    await play.steps(100).click();
    // The answer is one action. The average mixes.
    await expect(play.cells('Fold')).toHaveText(['0.00', '0.01']);
    await expect(play.cells('Call')).toHaveText(['1.00', '0.20']);
    await expect(play.cells('Raise')).toHaveText(['0.00', '0.79']);
  });

  test('a step adds the best answer on show to the average', async ({ page }) => {
    await openMethods(page);
    const play = parts(page, 'fictitious-play');
    await expect(play.cells('Call')).toHaveText(['1.00', '0.33']);
    await play.steps(1).click();
    // The worked example in "Show the rule": call, then fold.
    await expect(play.cells('Call').nth(1)).toHaveText('1.00');
    await expect(play.cells('Fold').nth(0)).toHaveText('1.00');
    await play.steps(1).click();
    await expect(play.cells('Fold').nth(1)).toHaveText('0.50');
    await expect(play.cells('Call').nth(1)).toHaveText('0.50');
  });

  test('1,000 steps are the limit, and it can start again', async ({ page }) => {
    await openMethods(page);
    const play = parts(page, 'fictitious-play');
    for (let i = 0; i < 10; i++) await play.steps(100).click();
    await expect(play.gap).toHaveText('0.1236');
    await expect(play.steps(1)).toBeDisabled();
    await play.again.click();
    await expect(play.gap).toHaveText('4.7472');
  });

  test('the guess says yes to one action', async ({ page }) => {
    await openMethods(page);
    const { guess } = parts(page, 'fictitious-play');
    await guess.getByRole('button', { name: 'All three' }).click();
    await expect(guess.getByRole('status')).toContainText('Not quite');
    await guess.getByRole('button', { name: 'Only one' }).click();
    await expect(guess.getByRole('status')).toContainText('Yes');
  });
});

// ── External sampling ─────────────────────────────────────────────────────────

// These numbers are the browser's. pkcore draws other random numbers on a
// 64-bit computer, so `cargo test` cannot check them.
test.describe('External sampling', () => {
  test('10,000 steps with seed 7 visit few states and bring the gap down', async ({ page }) => {
    await openMethods(page);
    const sampling = parts(page, 'external-sampling');
    await expect(sampling.heading).toHaveText('External-sampling MCCFR');
    await expect(sampling.seed(7)).toHaveAttribute('aria-pressed', 'true');
    await sampling.steps(10_000).click();
    await expect(sampling.count).toHaveText('10,000');
    await expect(sampling.gap).toHaveText('0.2540');
    await expect(sampling.states).toHaveText('429,067');
    await expect(sampling.cfrStates).toHaveText('9,451');
    await expect(sampling.chartLines).toHaveCount(1);
  });

  test('the guess is right: one step visits about 40 states', async ({ page }) => {
    await openMethods(page);
    const sampling = parts(page, 'external-sampling');
    await expect(sampling.states).toHaveText('0');
    await sampling.guess.getByRole('button', { name: 'About 40', exact: true }).click();
    await expect(sampling.guess.getByRole('status')).toContainText('Yes');
    await sampling.steps(1).click();
    await expect(sampling.states).toHaveText('42');
  });

  test('another seed gives another run, and the same seed gives the same one', async ({ page }) => {
    await openMethods(page);
    const sampling = parts(page, 'external-sampling');
    for (const [seed, gap] of [[8, '0.2926'], [9, '0.3077'], [7, '0.2540']] as const) {
      await sampling.seed(seed).click();
      await expect(sampling.count).toHaveText('0');
      await expect(sampling.gap).toHaveText('4.7472');
      await sampling.steps(10_000).click();
      await expect(sampling.gap).toHaveText(gap);
    }
  });

  test('the table shows only the average', async ({ page }) => {
    await openMethods(page);
    const sampling = parts(page, 'external-sampling');
    await expect(sampling.columns).toHaveText(['Action', 'Average']);
    await sampling.steps(10_000).click();
    await expect(sampling.cells('Call')).toHaveText(['0.27']);
    await expect(sampling.cells('Raise')).toHaveText(['0.73']);
  });

  test('100,000 steps are the limit', async ({ page }) => {
    await openMethods(page);
    const sampling = parts(page, 'external-sampling');
    for (let i = 0; i < 10; i++) await sampling.steps(10_000).click();
    await expect(sampling.count).toHaveText('100,000');
    await expect(sampling.gap).toHaveText('0.0686');
    await expect(sampling.steps(1)).toBeDisabled();
    await sampling.again.click();
    await expect(sampling.states).toHaveText('0');
  });
});
