import { expect, test, type Page } from '@playwright/test';
import { act, dealAs, open, rand } from './helpers';

async function train(page: Page): Promise<void> {
  await page.click('#training > summary');
  await page.click('#btn-train');
}

async function trainFully(page: Page): Promise<void> {
  await train(page);
  await expect(page.locator('#btn-train')).toHaveText('Trained', { timeout: 20_000 });
}

test.describe('training', () => {
  test('gets close to perfect play, and says how close', async ({ page }) => {
    await open(page);
    await trainFully(page);
    await expect(page.locator('#train-iteration')).toHaveText('400');
    const gaps = (await page.locator('#saved td:last-child').allTextContents()).map(Number);
    expect(gaps).toHaveLength(3);
    expect(gaps[1]).toBeLessThan(0.1);
    expect(gaps[1]).toBeLessThan(gaps[0]);
    expect(gaps[2]).toBeLessThan(gaps[1]);
    const range = (await page.locator('#train-range').textContent())!;
    const [low, high] = range.match(/-?\d+\.\d+/g)!.map(Number);
    expect(low).toBeLessThanOrEqual(-0.0856);
    expect(high).toBeGreaterThanOrEqual(-0.0856);
  });

  test('the page still plays while training runs', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Fold')]);
    await train(page);
    await act(page, 'Bet');
    await expect(page.locator('#btn-deal')).toHaveText('Deal Again');
    await expect(page.locator('#btn-train')).toHaveText('Pause');
  });

  test('pause stops it and continue goes on', async ({ page }) => {
    await open(page);
    await train(page);
    await expect(page.locator('#train-iteration')).not.toHaveText('0');
    await page.click('#btn-train');
    await expect(page.locator('#btn-train')).toHaveText('Continue');
    await page.waitForTimeout(200);
    const paused = Number(await page.locator('#train-iteration').textContent());
    await page.waitForTimeout(300);
    await expect(page.locator('#train-iteration')).toHaveText(String(paused));
    expect(paused).toBeLessThan(400);
    await page.click('#btn-train');
    await expect.poll(async () => Number(await page.locator('#train-iteration').textContent())).toBeGreaterThan(paused);
  });

  test('reset throws the trained opponents away', async ({ page }) => {
    await open(page);
    await train(page);
    await expect(page.locator('#opponent option[value=trained_10]')).toBeEnabled();
    await page.selectOption('#opponent', 'trained_10');
    await page.click('#btn-reset');
    await expect(page.locator('#opponent')).toHaveValue('random');
    await expect(page.locator('#opponent option[value=trained_10]')).toBeDisabled();
    await page.waitForTimeout(200);
    await expect(page.locator('#train-iteration')).toHaveText('0');
    await expect(page.locator('#btn-train')).toHaveText('Train');
    // It can start again from nothing.
    await page.click('#btn-train');
    await expect(page.locator('#opponent option[value=trained_10]')).toBeEnabled();
  });

  test('the chart names the point under the pointer', async ({ page }) => {
    await open(page);
    await trainFully(page);
    await page.locator('#chart').hover();
    await expect(page.locator('#chart-tip')).toHaveText(/^\d+ iterations: \d\.\d{4}$/);
    await page.locator('h1').hover();
    await expect(page.locator('#chart-tip')).toBeHidden();
  });

  test('a worker that cannot load says so', async ({ page }) => {
    await page.route('**/worker.js', route => route.abort());
    await open(page);
    await train(page);
    await expect(page.locator('#train-status')).toContainText('Error');
    await expect(page.locator('#btn-train')).toHaveText('Train');
  });
});

test.describe('the trained opponent', () => {
  test('is off, and says why, until it is trained', async ({ page }) => {
    await open(page);
    for (const point of [10, 100, 400]) {
      const option = page.locator(`#opponent option[value=trained_${point}]`);
      await expect(option).toBeDisabled();
      await expect(option).toHaveText(`Trained, ${point} iterations (train it first)`);
    }
  });

  test('starts at the next hand and shows its exploitability', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Fold'), rand.deal('QK')]);
    await trainFully(page);
    await page.selectOption('#opponent', 'trained_400');
    await expect(page.locator('#opponent-note')).toContainText('Starts at the next hand.');
    await expect(page.locator('#opponent-note')).toContainText(/Exploitability: 0\.\d{4} chips a hand/);
    await act(page, 'Bet');
    await expect(page.locator('#ai-panel .prob-pct')).toHaveText(['33.3%', '33.3%', '33.3%']);
    await expect(page.locator('#ai-gap')).toBeHidden();
    await act(page, 'Deal', 'Bet');
    await expect(page.locator('#ai-gap')).toContainText(/Exploitability: 0\.\d{4}/);
  });
});

test.describe('hints', () => {
  test('there is none before training', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Fold')]);
    await act(page, 'Bet');
    await expect(page.locator('#hint-panel')).toBeHidden();
  });

  test('after I act, the most trained strategy shows its choice', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Fold'), rand.deal('QK')]);
    await trainFully(page);
    await expect(page.locator('#hint-panel')).toBeHidden();
    await act(page, 'Bet');
    await expect(page.locator('#hint-panel .prob-label')).toHaveText(['Check', 'Bet']);
    await expect(page.locator('#hint-gap')).toContainText(/Trained, 400 iterations\. Exploitability: 0\.\d{4}/);
    await act(page, 'Deal');
    await expect(page.locator('#hint-panel')).toBeHidden();
  });
});

for (const width of [375, 320]) {
  test(`every panel fits a ${width} px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 });
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Raise')]);
    await trainFully(page);
    await page.click('#strategy > summary');
    await act(page, 'Bet');
    await expect(page.locator('#hint-panel')).toBeVisible();
    const problems = await page.evaluate(() => {
      const wide = document.documentElement.scrollWidth > window.innerWidth ? ['page'] : [];
      const cells = [...document.querySelectorAll('#grid td')].filter(el => el.scrollWidth > el.clientWidth);
      return [...wide, ...cells.map(el => el.textContent)];
    });
    expect(problems).toEqual([]);
  });
}
