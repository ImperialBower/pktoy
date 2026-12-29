import { expect, test } from './lab';
import { act, dealAs, expectScore, rand } from './helpers';

test.describe('hands as P0', () => {
  test('the opponent folds in round one', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Fold')]);
    await act(lab, 'Bet');
    await expectScore(lab, { wins: 1, chips: '+1' });
    await expect(lab.part('card-p1')).toHaveText('K');
    await expect(lab.part('card-public')).toHaveClass(/empty/);
  });

  test('I fold in round one', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.open('Bet')]);
    await act(lab, 'Check', 'Fold');
    await expectScore(lab, { losses: 1, chips: '-1' });
  });

  test('the opponent folds in round two', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Call'), rand.reveal('QK', 'J'), rand.facingBet('Fold')]);
    await act(lab, 'Bet', 'Bet');
    await expectScore(lab, { wins: 1, chips: '+3' });
  });

  test('a pair beats a higher card', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('JK'), rand.open('Check'), rand.reveal('JK', 'J'), rand.facingBet('Call')]);
    await act(lab, 'Check', 'Bet');
    await expectScore(lab, { wins: 1, chips: '+5' });
  });

  test('a high card wins', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('KQ'), rand.open('Check'), rand.reveal('KQ', 'J'), rand.open('Check')]);
    await act(lab, 'Check', 'Check');
    await expectScore(lab, { wins: 1, chips: '+1' });
  });

  test('equal cards split', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QQ'), rand.open('Check'), rand.reveal('QQ', 'K'), rand.open('Check')]);
    await act(lab, 'Check', 'Check');
    await expectScore(lab, { splits: 1, chips: '0' });
    await expect(lab.part('status')).toHaveText(/Split pot/);
  });

  test('the biggest pot: a bet and a raise in both rounds', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('KQ'), rand.facingBet('Raise'), rand.reveal('KQ', 'K'), rand.facingBet('Raise')]);
    await act(lab, 'Bet');
    // Two bets are in, so a third is not on offer.
    await expect(lab.part('actions')).toHaveText(['Fold', 'Call (+2)']);
    await act(lab, 'Call', 'Bet', 'Call');
    await expectScore(lab, { wins: 1, chips: '+13' });
    await expect(lab.part('pot')).toHaveText('26');
  });
});

test.describe('hands as P1', () => {
  test('the opponent folds in round one', async ({ lab }) => {
    // The random opponent bets, I raise, and it can then fold or call.
    await dealAs(lab, 1, [rand.deal('QK'), rand.open('Bet'), 0.25]);
    await act(lab, 'Raise');
    await expectScore(lab, { wins: 1, chips: '+3' });
    await expect(lab.part('card-p0')).toHaveText('Q');
  });

  test('I fold in round one', async ({ lab }) => {
    await dealAs(lab, 1, [rand.deal('QK'), rand.open('Bet')]);
    await act(lab, 'Fold');
    await expectScore(lab, { losses: 1, chips: '-1' });
  });

  test('I fold in round two', async ({ lab }) => {
    await dealAs(lab, 1, [rand.deal('QK'), rand.open('Bet'), rand.reveal('QK', 'J'), rand.open('Bet')]);
    await act(lab, 'Call', 'Fold');
    await expectScore(lab, { losses: 1, chips: '-3' });
  });

  test('a pair beats a higher card', async ({ lab }) => {
    await dealAs(lab, 1, [rand.deal('KJ'), rand.open('Check'), rand.reveal('KJ', 'J'), rand.open('Bet')]);
    await act(lab, 'Check', 'Call');
    await expectScore(lab, { wins: 1, chips: '+5' });
  });

  test('a high card wins', async ({ lab }) => {
    await dealAs(lab, 1, [rand.deal('QK'), rand.open('Check'), rand.reveal('QK', 'J'), rand.open('Check')]);
    await act(lab, 'Check', 'Check');
    await expectScore(lab, { wins: 1, chips: '+1' });
  });

  test('equal cards split', async ({ lab }) => {
    await dealAs(lab, 1, [rand.deal('QQ'), rand.open('Check'), rand.reveal('QQ', 'K'), rand.open('Check')]);
    await act(lab, 'Check', 'Check');
    await expectScore(lab, { splits: 1, chips: '0' });
  });
});

test.describe('the table', () => {
  test('shows the round, the bet size, the chips and the betting', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Call'), rand.reveal('QK', 'J')]);
    await expect(lab.part('round')).toHaveText('1');
    await expect(lab.part('bet-size')).toHaveText('2');
    await expect(lab.part('pot')).toHaveText('2');
    await expect(lab.part('actions')).toHaveText(['Check', 'Bet (+2)']);
    await act(lab, 'Bet');
    await expect(lab.part('card-public')).toHaveText('J');
    await expect(lab.part('round')).toHaveText('2');
    await expect(lab.part('bet-size')).toHaveText('4');
    await expect(lab.part('pot')).toHaveText('6');
    await expect(lab.part('history-1')).toHaveText(['Bet', 'Call']);
    await expect(lab.part('history-2')).toHaveCount(0);
    await expect(lab.part('actions')).toHaveText(['Check', 'Bet (+4)']);
  });

  test('hides the other card until the hand ends', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.open('Bet')]);
    await expect(lab.part('card-p0')).toHaveText('Q');
    await expect(lab.part('card-p1')).toHaveText('?');
    await act(lab, 'Check', 'Fold');
    await expect(lab.part('card-p1')).toHaveText('K');
  });

  test('the score adds up over hands', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Fold'), rand.deal('QK'), rand.open('Bet')]);
    await act(lab, 'Bet', 'Deal', 'Check', 'Fold');
    await expectScore(lab, { wins: 1, losses: 1, chips: '0' });
  });

  test('fifty hands with real random numbers never show an error', async ({ lab }) => {
    test.setTimeout(60_000);
    // Skip the pauses, or this would take minutes.
    await lab.noPauses();
    await lab.open();
    const problem = await lab.part('status').evaluate(async (status, { actions, scores }) => {
      const root = status.getRootNode() as Document | ShadowRoot;
      let ended = 0;
      for (let step = 0; ended < 50; step++) {
        if (step > 5_000) return 'stuck';
        if (status.textContent!.startsWith('Error')) return status.textContent;
        const buttons = [...root.querySelectorAll<HTMLButtonElement>(actions)];
        if (buttons[0]?.textContent === 'Deal Again') ended++;
        buttons[Math.floor(Math.random() * buttons.length)]?.click();
        await new Promise(done => requestAnimationFrame(done));
      }
      const total = scores.map(score => Number(root.querySelector(score)!.textContent));
      return total.reduce((a, b) => a + b) >= 50 ? '' : 'lost count';
    }, {
      actions: lab.selector('actions'),
      scores: [lab.selector('wins'), lab.selector('losses'), lab.selector('splits')],
    });
    expect(problem).toBe('');
  });
});

test('no console errors on load', async ({ page, lab }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await lab.random([0.5]);
  await lab.open();
  await expect(lab.part('version')).toHaveText(/^ v\d+\.\d+\.\d+$/);
  expect(errors).toEqual([]);
});

test('the header links to both repos', async ({ lab }) => {
  await lab.open();
  const subtitle = lab.part('subtitle');
  for (const [name, repo] of [
    [/^Leduc Trainer v\d+\.\d+\.\d+$/, 'pktoy-leduc'],
    [/^pkcore$/, 'pkcore'],
  ] as const) {
    const link = subtitle.getByRole('link', { name });
    await expect(link).toHaveAttribute('href', `https://github.com/ImperialBower/${repo}`);
    await expect(link).toHaveAttribute('rel', 'noopener');
  }
});
