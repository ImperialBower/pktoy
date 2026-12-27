/**
 * The math page: the shell, the links both ways, and one group per lesson.
 *
 * Move a control, then read the number `pkcore` gives back.
 */

import { test, expect, type Page } from '@playwright/test';
import { waitForBoot } from './helpers';

async function openMath(page: Page): Promise<void> {
  await page.goto('/math.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

/** Bar values in a toy, by action name. */
function value(page: Page, lesson: string, action: string) {
  return page.locator(`${lesson} .bar-row[data-action="${action}"] .bar-value`);
}

// ── Shell ─────────────────────────────────────────────────────────────────────

test('the page loads with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));

  await openMath(page);
  await expect(page.locator('.lesson')).toHaveCount(3);
  await expect(page.locator('.toy-body:visible')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('the trainer and the math page link to each other', async ({ page }) => {
  await page.goto('/');
  await waitForBoot(page);
  await page.getByRole('link', { name: 'Learn the math' }).click();
  await expect(page).toHaveURL(/\/math\.html$/);
  await page.getByRole('link', { name: 'Back to the trainer' }).click();
  await waitForBoot(page);
});

test('the contents list goes to each lesson', async ({ page }) => {
  await openMath(page);
  for (const id of ['size', 'value', 'bluff']) {
    await page.locator(`nav a[href="#${id}"]`).click();
    await expect(page.locator(`#${id} h2`)).toBeInViewport();
  }
});

test('links that leave the site are marked noopener', async ({ page }) => {
  await openMath(page);
  const links = page.locator('a[href^="http"]');
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all()) await expect(link).toHaveAttribute('rel', /noopener/);
});

test('each derivation starts closed', async ({ page }) => {
  await openMath(page);
  await expect(page.locator('.lesson details')).toHaveCount(3);
  await expect(page.locator('.lesson details[open]')).toHaveCount(0);
});

test('without WASM the text stays and each toy says it failed', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('/math.html');
  await expect(page.locator('.toy-status:visible')).toHaveCount(3);
  for (const status of await page.locator('.toy-status').all()) {
    await expect(status).toContainText('could not load');
  }
  await expect(page.locator('#bluff .reason')).toBeVisible();
});

for (const width of [360, 320]) {
  test(`no sideways scroll at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await openMath(page);
    await page.locator('#group-toggle').click();
    for (const details of await page.locator('.lesson details').all()) await details.locator('summary').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

// ── Guesses ───────────────────────────────────────────────────────────────────

test('a guess gets an answer, and can be changed', async ({ page }) => {
  await openMath(page);
  const size = page.locator('#size .guess');
  await size.getByRole('button', { name: '12', exact: true }).click();
  await expect(size.locator('.guess-reply')).toContainText('Not quite');
  await size.getByRole('button', { name: '30', exact: true }).click();
  await expect(size.locator('.guess-reply')).toContainText('Yes');
  await expect(size.getByRole('button', { name: '30', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(size.getByRole('button', { name: '12', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

// ── Lesson 1: size ────────────────────────────────────────────────────────────

test.describe('lesson 1, the tree', () => {
  test('counts the endings', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#tree-count')).toContainText('6 deals × 5 lines = 30 endings');
  });

  test('the counting shows the same six deals as the game, as cards', async ({ page }) => {
    await openMath(page);
    await page.locator('#size summary').click();
    const deals = page.locator('#size .deals li');
    await expect(deals).toHaveCount(6);
    await expect(deals.first()).toBeVisible();

    const drawn = await deals.evaluateAll(items =>
      items.map(li => [...li.querySelectorAll('.card')].map(c => c.textContent).join(',')));
    const dealt = await page.locator('#tree-deal option').evaluateAll(options =>
      options.map(o => (o as HTMLOptionElement).value));
    expect(drawn.sort()).toEqual(dealt.sort());
  });

  test('walks a line to its payoff', async ({ page }) => {
    await openMath(page);
    await page.locator('#tree-deal').selectOption('J,K');
    const actions = page.locator('#tree-actions');
    const status = page.locator('#tree-status');

    await expect(status).toContainText('P0 holds J');
    await expect(status).toContainText('P1 could hold Q or K');
    await actions.getByRole('button', { name: 'Check' }).click();
    await expect(status).toContainText('P0 could hold J or Q');
    await actions.getByRole('button', { name: 'Bet' }).click();
    await actions.getByRole('button', { name: 'Call' }).click();
    await expect(status).toContainText('P1 wins 2 chips');

    await page.getByRole('button', { name: 'Start again' }).click();
    await expect(status).toContainText('P0 holds J');
  });

  test('a click on the drawing goes to that ending', async ({ page }) => {
    await openMath(page);
    await page.locator('#tree-deal').selectOption('K,Q');
    await page.locator('#tree-svg [data-history="Bet,Fold"]').click();
    await expect(page.locator('#tree-status')).toContainText('P0 wins 1 chip');
  });

  test('folds 24 spots into 12 decisions', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#group-count')).toContainText('24');
    await expect(page.locator('#group-body .tile')).toHaveCount(24);
    await page.locator('#group-toggle').click();
    await expect(page.locator('#group-count')).toContainText('12');
    await expect(page.locator('#group-body .tile')).toHaveCount(12);
  });
});

// ── Lesson 2: value ───────────────────────────────────────────────────────────

test.describe('lesson 2, the value of a spot', () => {
  test('starts at the worked example', async ({ page }) => {
    await openMath(page);
    await expect(value(page, '#value', 'Fold')).toHaveText('−1.00');
    await expect(value(page, '#value', 'Call')).toHaveText('−0.67');
    await expect(page.locator('#value-verdict')).toContainText('Call is better');
  });

  test('more bluffs make a call worth more', async ({ page }) => {
    await openMath(page);
    await page.getByLabel('P0 opens with J').fill('60');
    await expect(value(page, '#value', 'Call')).toHaveText('0.00');
    await page.getByLabel('P0 opens with J').fill('0');
    await expect(value(page, '#value', 'Call')).toHaveText('−2.00');
    await expect(page.locator('#value-verdict')).toContainText('Fold is better');
  });

  test('a spot nobody reaches has no value', async ({ page }) => {
    await openMath(page);
    await page.getByLabel('P0 opens with J').fill('0');
    await page.getByLabel('P0 opens with K').fill('0');
    await expect(page.locator('#value-verdict')).toContainText('never gets here');
    await expect(value(page, '#value', 'Call')).toHaveText('–');
  });

  test('each spot shows the choices that change its value', async ({ page }) => {
    await openMath(page);
    const sliders = page.locator('#value-sliders input');
    for (const [history, count, actions] of [
      ['', 5, ['Check', 'Bet']],
      ['Check', 4, ['Check', 'Bet']],
      ['Bet', 2, ['Fold', 'Call']],
      ['Check,Bet', 2, ['Fold', 'Call']],
    ] as const) {
      await page.locator('#value-spot').selectOption(history);
      await expect(sliders).toHaveCount(count);
      await expect(page.locator('#value .bar-name')).toHaveText([...actions]);
    }
  });

  test('a slider works from the keyboard', async ({ page }) => {
    await openMath(page);
    const jack = page.getByLabel('P0 opens with J');
    await jack.focus();
    await page.keyboard.press('Home');
    await expect(jack).toHaveValue('0');
    await expect(value(page, '#value', 'Call')).toHaveText('−2.00');
  });
});

// ── Lesson 3: the price of a bluff ────────────────────────────────────────────

test.describe('lesson 3, the price of a bluff', () => {
  test('one bluff in four bets makes the call even', async ({ page }) => {
    await openMath(page);
    const share = page.getByLabel('Share of bets that are bluffs');
    const verdict = page.locator('#bluff-verdict');

    await share.fill('15');
    await expect(page.locator('#bluff .slider-value')).toHaveText('1/4');
    await expect(value(page, '#bluff', 'Call')).toHaveText('−1.00');
    await expect(verdict).toContainText('worth the same');

    await share.fill('14');
    await expect(verdict).toContainText('Fold is better');
    await share.fill('16');
    await expect(verdict).toContainText('Call is better');
  });

  test('the ends of the slider are all value and all bluff', async ({ page }) => {
    await openMath(page);
    const share = page.getByLabel('Share of bets that are bluffs');
    await share.fill('0');
    await expect(value(page, '#bluff', 'Call')).toHaveText('−2.00');
    await share.fill('60');
    await expect(value(page, '#bluff', 'Call')).toHaveText('+2.00');
  });

  test('a click on the chart moves the slider', async ({ page }) => {
    await openMath(page);
    const chart = page.locator('#bluff-chart');
    await chart.scrollIntoViewIfNeeded();
    const box = (await chart.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    const share = Number(await page.getByLabel('Share of bets that are bluffs').inputValue());
    expect(share).toBeGreaterThan(20);
    expect(share).toBeLessThan(40);
  });
});
