import { expect, test } from '@playwright/test';
import { act, dealAs, expectScore, open, rand } from './helpers';

test.describe('seat', () => {
  test('a change with no hand in play waits for Deal', async ({ page }) => {
    await open(page);
    await page.click('#role-p1');
    await expect(page.locator('#label-p1')).toHaveText('You (P1)');
    await expect(page.locator('#label-p0')).toHaveText('Opponent (P0)');
    await expect(page.locator('#btn-deal')).toHaveText('Deal');
  });

  test('a change in the middle of a hand starts a new hand', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.deal('JQ'), rand.open('Check')]);
    await page.click('#role-p1');
    await expect(page.locator('#card-p1')).toHaveText('Q');
    await expect(page.locator('#card-p0')).toHaveText('?');
    await expect(page.locator('#history-1 .action-chip')).toHaveText(['Check']);
    await expect(page.locator('#btn-check')).toBeVisible();
  });

  test('a change while the opponent thinks cancels the old hand', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.deal('JQ'), rand.open('Bet')]);
    await act(page, 'Check');
    await page.click('#role-p1');
    await expect(page.locator('#btn-raise')).toBeVisible();
    await page.waitForTimeout(900);
    await expect(page.locator('#history-1 .action-chip')).toHaveText(['Bet']);
  });

  test('a change clears the score', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Fold')]);
    await act(page, 'Bet');
    await expectScore(page, { wins: 1, chips: '+1' });
    await page.click('#role-p1');
    await expect(page.locator('#sc-wins')).toHaveText('0');
    await expect(page.locator('#sc-chips')).toHaveText('0');
  });
});

test.describe('opponent', () => {
  test('random shows equal chances after it acts', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Raise')]);
    await expect(page.locator('#ai-panel')).toBeHidden();
    await act(page, 'Bet');
    await expect(page.locator('#ai-panel .prob-label')).toHaveText(['Fold', 'Call', 'Raise']);
    await expect(page.locator('#ai-panel .prob-pct')).toHaveText(['33.3%', '33.3%', '33.3%']);
  });

  test('beats random always does one thing', async ({ page }) => {
    await open(page);
    await page.selectOption('#opponent', 'beats_random');
    await page.click('#btn-deal');
    await act(page, 'Bet');
    await expect(page.locator('#ai-panel')).toBeVisible();
    const chances = await page.locator('#ai-panel .prob-pct').allTextContents();
    expect(chances.sort()).toEqual(['0.0%', '0.0%', '100.0%']);
  });

  test('a new choice starts at the next hand', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Fold'), rand.deal('QK')]);
    await page.selectOption('#opponent', 'beats_random');
    await expect(page.locator('#opponent-note')).toContainText('Starts at the next hand.');
    await act(page, 'Bet');
    await expect(page.locator('#ai-panel .prob-pct')).toHaveText(['33.3%', '33.3%', '33.3%']);
    await act(page, 'Deal');
    await expect(page.locator('#opponent-note')).not.toContainText('Starts at the next hand.');
    await act(page, 'Bet');
    await expect(page.locator('#ai-panel .prob-pct').filter({ hasText: '100.0%' })).toHaveCount(1);
  });
});

test.describe('rules', () => {
  test('open on the first visit only', async ({ page }) => {
    await open(page);
    await expect(page.locator('#rules')).toHaveAttribute('open', '');
    await page.reload();
    await expect(page.locator('#btn-deal')).toBeEnabled();
    await expect(page.locator('#rules')).not.toHaveAttribute('open');
  });

  test('take their numbers from pkcore', async ({ page }) => {
    await open(page);
    await expect(page.locator('#rules')).toContainText('puts in 1 chip and');
    await expect(page.locator('#rules')).toContainText('2 chips in round 1 and 4 chips in round 2');
    await expect(page.locator('#rules')).toContainText('at most 2 bets');
  });
});

for (const width of [375, 320]) {
  test(`nothing is wider than a ${width} px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 });
    // Facing a bet is the widest row: three buttons.
    await dealAs(page, 1, [rand.deal('QK'), rand.open('Bet')]);
    await expect(page.locator('#action-area button')).toHaveCount(3);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
