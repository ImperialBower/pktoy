import { expect, test } from '@playwright/test';
import { act, dealAs, expectScore, mockRandom, open, rand } from './helpers';

test.describe('hands as P0', () => {
  test('the opponent folds in round one', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Fold')]);
    await act(page, 'Bet');
    await expectScore(page, { wins: 1, chips: '+1' });
    await expect(page.locator('#card-p1')).toHaveText('K');
    await expect(page.locator('#card-public')).toHaveClass(/empty/);
  });

  test('I fold in round one', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.open('Bet')]);
    await act(page, 'Check', 'Fold');
    await expectScore(page, { losses: 1, chips: '-1' });
  });

  test('the opponent folds in round two', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Call'), rand.reveal('QK', 'J'), rand.facingBet('Fold')]);
    await act(page, 'Bet', 'Bet');
    await expectScore(page, { wins: 1, chips: '+3' });
  });

  test('a pair beats a higher card', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('JK'), rand.open('Check'), rand.reveal('JK', 'J'), rand.facingBet('Call')]);
    await act(page, 'Check', 'Bet');
    await expectScore(page, { wins: 1, chips: '+5' });
  });

  test('a high card wins', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('KQ'), rand.open('Check'), rand.reveal('KQ', 'J'), rand.open('Check')]);
    await act(page, 'Check', 'Check');
    await expectScore(page, { wins: 1, chips: '+1' });
  });

  test('equal cards split', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QQ'), rand.open('Check'), rand.reveal('QQ', 'K'), rand.open('Check')]);
    await act(page, 'Check', 'Check');
    await expectScore(page, { splits: 1, chips: '0' });
    await expect(page.locator('#status')).toHaveText(/Split pot/);
  });

  test('the biggest pot: a bet and a raise in both rounds', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('KQ'), rand.facingBet('Raise'), rand.reveal('KQ', 'K'), rand.facingBet('Raise')]);
    await act(page, 'Bet');
    // Two bets are in, so a third is not on offer.
    await expect(page.locator('#action-area button')).toHaveText(['Fold', 'Call (+2)']);
    await act(page, 'Call', 'Bet', 'Call');
    await expectScore(page, { wins: 1, chips: '+13' });
    await expect(page.locator('#pot-chips')).toHaveText('26');
  });
});

test.describe('hands as P1', () => {
  test('the opponent folds in round one', async ({ page }) => {
    // The random opponent bets, I raise, and it can then fold or call.
    await dealAs(page, 1, [rand.deal('QK'), rand.open('Bet'), 0.25]);
    await act(page, 'Raise');
    await expectScore(page, { wins: 1, chips: '+3' });
    await expect(page.locator('#card-p0')).toHaveText('Q');
  });

  test('I fold in round one', async ({ page }) => {
    await dealAs(page, 1, [rand.deal('QK'), rand.open('Bet')]);
    await act(page, 'Fold');
    await expectScore(page, { losses: 1, chips: '-1' });
  });

  test('I fold in round two', async ({ page }) => {
    await dealAs(page, 1, [rand.deal('QK'), rand.open('Bet'), rand.reveal('QK', 'J'), rand.open('Bet')]);
    await act(page, 'Call', 'Fold');
    await expectScore(page, { losses: 1, chips: '-3' });
  });

  test('a pair beats a higher card', async ({ page }) => {
    await dealAs(page, 1, [rand.deal('KJ'), rand.open('Check'), rand.reveal('KJ', 'J'), rand.open('Bet')]);
    await act(page, 'Check', 'Call');
    await expectScore(page, { wins: 1, chips: '+5' });
  });

  test('a high card wins', async ({ page }) => {
    await dealAs(page, 1, [rand.deal('QK'), rand.open('Check'), rand.reveal('QK', 'J'), rand.open('Check')]);
    await act(page, 'Check', 'Check');
    await expectScore(page, { wins: 1, chips: '+1' });
  });

  test('equal cards split', async ({ page }) => {
    await dealAs(page, 1, [rand.deal('QQ'), rand.open('Check'), rand.reveal('QQ', 'K'), rand.open('Check')]);
    await act(page, 'Check', 'Check');
    await expectScore(page, { splits: 1, chips: '0' });
  });
});

test.describe('the table', () => {
  test('shows the round, the bet size, the chips and the betting', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Call'), rand.reveal('QK', 'J')]);
    await expect(page.locator('#round')).toHaveText('1');
    await expect(page.locator('#bet-size')).toHaveText('2');
    await expect(page.locator('#pot-chips')).toHaveText('2');
    await expect(page.locator('#action-area button')).toHaveText(['Check', 'Bet (+2)']);
    await act(page, 'Bet');
    await expect(page.locator('#card-public')).toHaveText('J');
    await expect(page.locator('#round')).toHaveText('2');
    await expect(page.locator('#bet-size')).toHaveText('4');
    await expect(page.locator('#pot-chips')).toHaveText('6');
    await expect(page.locator('#history-1 .action-chip')).toHaveText(['Bet', 'Call']);
    await expect(page.locator('#history-2 .action-chip')).toHaveCount(0);
    await expect(page.locator('#action-area button')).toHaveText(['Check', 'Bet (+4)']);
  });

  test('hides the other card until the hand ends', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.open('Bet')]);
    await expect(page.locator('#card-p0')).toHaveText('Q');
    await expect(page.locator('#card-p1')).toHaveText('?');
    await act(page, 'Check', 'Fold');
    await expect(page.locator('#card-p1')).toHaveText('K');
  });

  test('the score adds up over hands', async ({ page }) => {
    await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Fold'), rand.deal('QK'), rand.open('Bet')]);
    await act(page, 'Bet', 'Deal', 'Check', 'Fold');
    await expectScore(page, { wins: 1, losses: 1, chips: '0' });
  });

  test('fifty hands with real random numbers never show an error', async ({ page }) => {
    test.setTimeout(60_000);
    // Skip the pauses, or this would take minutes.
    await page.addInitScript(() => {
      const wait = window.setTimeout;
      window.setTimeout = ((step: () => void) => wait(step, 0)) as typeof window.setTimeout;
    });
    await open(page);
    const problem = await page.evaluate(async () => {
      let ended = 0;
      for (let step = 0; ended < 50; step++) {
        if (step > 5_000) return 'stuck';
        const status = document.getElementById('status')!.textContent!;
        if (status.startsWith('Error')) return status;
        const buttons = [...document.querySelectorAll<HTMLButtonElement>('#action-area button')];
        if (buttons[0]?.textContent === 'Deal Again') ended++;
        buttons[Math.floor(Math.random() * buttons.length)]?.click();
        await new Promise(done => requestAnimationFrame(done));
      }
      const total = ['wins', 'losses', 'splits'].map(id => Number(document.getElementById('sc-' + id)!.textContent));
      return total.reduce((a, b) => a + b) >= 50 ? '' : 'lost count';
    });
    expect(problem).toBe('');
  });
});

test('no console errors on load', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await mockRandom(page, [0.5]);
  await open(page);
  await expect(page.locator('#app-version')).toHaveText(/^ v\d+\.\d+\.\d+$/);
  expect(errors).toEqual([]);
});

test('the header links to both repos', async ({ page }) => {
  await open(page);
  const subtitle = page.locator('.subtitle');
  for (const [name, repo] of [
    [/^Leduc Trainer v\d+\.\d+\.\d+$/, 'pktoy-leduc'],
    [/^pkcore$/, 'pkcore'],
  ] as const) {
    const link = subtitle.getByRole('link', { name });
    await expect(link).toHaveAttribute('href', `https://github.com/ImperialBower/${repo}`);
    await expect(link).toHaveAttribute('rel', 'noopener');
  }
});
