import { expect, test } from './lab';
import { act, dealAs, expectScore, rand } from './helpers';

test.describe('seat', () => {
  test('a change with no hand in play waits for Deal', async ({ lab }) => {
    await lab.open();
    await lab.part('seat-p1').click();
    await expect(lab.part('label-p1')).toHaveText('You (P1)');
    await expect(lab.part('label-p0')).toHaveText('Opponent (P0)');
    await expect(lab.part('deal')).toHaveText('Deal');
  });

  test('a change in the middle of a hand starts a new hand', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.deal('JQ'), rand.open('Check')]);
    await lab.part('seat-p1').click();
    await expect(lab.part('card-p1')).toHaveText('Q');
    await expect(lab.part('card-p0')).toHaveText('?');
    await expect(lab.part('history-1')).toHaveText(['Check']);
    await expect(lab.part('check')).toBeVisible();
  });

  test('a change while the opponent thinks cancels the old hand', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.deal('JQ'), rand.open('Bet')]);
    await act(lab, 'Check');
    await lab.part('seat-p1').click();
    await expect(lab.part('raise')).toBeVisible();
    await lab.quiet(900);
    await expect(lab.part('history-1')).toHaveText(['Bet']);
  });

  test('a change clears the score', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Fold')]);
    await act(lab, 'Bet');
    await expectScore(lab, { wins: 1, chips: '+1' });
    await lab.part('seat-p1').click();
    await expect(lab.part('wins')).toHaveText('0');
    await expect(lab.part('chips')).toHaveText('0');
  });
});

test.describe('opponent', () => {
  test('random shows equal chances after it acts', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Raise')]);
    await expect(lab.part('chances')).toBeHidden();
    await act(lab, 'Bet');
    await expect(lab.part('chances-actions')).toHaveText(['Fold', 'Call', 'Raise']);
    await expect(lab.part('chances-numbers')).toHaveText(['33.3%', '33.3%', '33.3%']);
  });

  test('beats random always does one thing', async ({ lab }) => {
    await lab.open();
    await lab.part('opponent').selectOption('beats_random');
    await lab.part('deal').click();
    await act(lab, 'Bet');
    await expect(lab.part('chances')).toBeVisible();
    const chances = await lab.part('chances-numbers').allTextContents();
    expect(chances.sort()).toEqual(['0.0%', '0.0%', '100.0%']);
  });

  test('a new choice starts at the next hand', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Fold'), rand.deal('QK')]);
    await lab.part('opponent').selectOption('beats_random');
    await expect(lab.part('opponent-note')).toContainText('Starts at the next hand.');
    await act(lab, 'Bet');
    await expect(lab.part('chances-numbers')).toHaveText(['33.3%', '33.3%', '33.3%']);
    await act(lab, 'Deal');
    await expect(lab.part('opponent-note')).not.toContainText('Starts at the next hand.');
    await act(lab, 'Bet');
    await expect(lab.part('chances-numbers').filter({ hasText: '100.0%' })).toHaveCount(1);
  });
});

test.describe('rules', () => {
  test('open on the first visit only', async ({ lab }) => {
    await lab.open();
    await expect(lab.part('rules')).toHaveAttribute('open', '');
    await lab.open();
    await expect(lab.part('rules')).not.toHaveAttribute('open');
  });

  test('take their numbers from pkcore', async ({ lab }) => {
    await lab.open();
    await expect(lab.part('rules')).toContainText('puts in 1 chip and');
    await expect(lab.part('rules')).toContainText('2 chips in round 1 and 4 chips in round 2');
    await expect(lab.part('rules')).toContainText('at most 2 bets');
  });
});

for (const width of [375, 320]) {
  test(`nothing is wider than a ${width} px phone`, async ({ page, lab }) => {
    await page.setViewportSize({ width, height: 667 });
    // Facing a bet is the widest row: three buttons.
    await dealAs(lab, 1, [rand.deal('QK'), rand.open('Bet')]);
    await expect(lab.part('actions')).toHaveCount(3);
    expect(await lab.overflow()).toBeLessThanOrEqual(0);
  });
}
