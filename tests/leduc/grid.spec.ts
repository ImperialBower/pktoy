import { expect, test, type Lab } from './lab';
import { act, dealAs, rand } from './helpers';

const LINES = ['Check,Check', 'Check,Bet,Call', 'Check,Bet,Raise,Call', 'Bet,Call', 'Bet,Raise,Call'];

async function openGrid(lab: Lab): Promise<void> {
  await lab.part('strategy-toggle').click();
  await expect(lab.part('grid-cells')).toHaveCount(18);
}

test('the grid starts closed', async ({ lab }) => {
  await lab.open();
  await expect(lab.part('grid')).toBeHidden();
});

for (const opponent of ['random', 'beats_random']) {
  test(`${opponent}: 16 blocks of 18 cells, each adding up to 100%`, async ({ lab }) => {
    await lab.open();
    await lab.part('opponent').selectOption(opponent);
    await openGrid(lab);
    const blocks = [['', ''], ...['J', 'Q', 'K'].flatMap(card => LINES.map(line => [card, line]))];
    expect(blocks).toHaveLength(16);
    for (const [card, line] of blocks) {
      await lab.part('grid-public').selectOption(card);
      if (line) await lab.part('grid-line').selectOption(line);
      const sums = await lab.part('grid-numbers').evaluateAll(numbers => {
        const byCell = new Map<Element | null, number>();
        for (const el of numbers) {
          const cell = el.closest('td');
          byCell.set(cell, (byCell.get(cell) ?? 0) + parseFloat(el.textContent!));
        }
        return [...byCell.values()];
      });
      expect(sums).toHaveLength(18);
      for (const sum of sums) expect(Math.abs(sum - 100)).toBeLessThan(0.2);
    }
  });
}

test('round one has no round-one betting to pick', async ({ lab }) => {
  await lab.open();
  await openGrid(lab);
  await expect(lab.part('grid-line')).toBeDisabled();
  await lab.part('grid-public').selectOption('Q');
  await expect(lab.part('grid-line')).toBeEnabled();
});

test('the grid shows how far Random is from perfect play', async ({ lab }) => {
  await lab.open();
  await openGrid(lab);
  // Half of pkcore's NashConv for random play, 4.747222.
  await expect(lab.part('grid-name')).toHaveText(/Random\. Exploitability: 2\.3736 chips a hand/);
});

test('the grid follows the hand and marks my cell', async ({ lab }) => {
  await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Call'), rand.reveal('QK', 'J')]);
  await openGrid(lab);
  await expect(lab.part('grid-live')).toHaveCount(1);
  await expect(lab.part('grid-live')).toHaveAttribute('data-card', 'Q');
  await act(lab, 'Bet');
  // Nothing is marked while the opponent thinks: that would show its card.
  await expect(lab.part('grid-live')).toHaveCount(0);
  await expect(lab.part('grid-public')).toHaveValue('J');
  await expect(lab.part('grid-line')).toHaveValue('Bet,Call');
  await expect(lab.part('grid-live')).toHaveAttribute('data-card', 'Q');
  await lab.part('grid-line').selectOption('Check,Check');
  await expect(lab.part('grid-live')).toHaveCount(0);
});
