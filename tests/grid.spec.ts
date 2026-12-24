import { expect, test, type Page } from '@playwright/test';
import { act, dealAs, open, rand } from './helpers';

const LINES = ['Check,Check', 'Check,Bet,Call', 'Check,Bet,Raise,Call', 'Bet,Call', 'Bet,Raise,Call'];

async function openGrid(page: Page): Promise<void> {
  await page.click('#strategy > summary');
  await expect(page.locator('#grid td')).toHaveCount(18);
}

test('the grid starts closed', async ({ page }) => {
  await open(page);
  await expect(page.locator('#grid')).toBeHidden();
});

for (const opponent of ['random', 'beats_random']) {
  test(`${opponent}: 16 blocks of 18 cells, each adding up to 100%`, async ({ page }) => {
    await open(page);
    await page.selectOption('#opponent', opponent);
    await openGrid(page);
    const blocks = [['', ''], ...['J', 'Q', 'K'].flatMap(card => LINES.map(line => [card, line]))];
    expect(blocks).toHaveLength(16);
    for (const [card, line] of blocks) {
      await page.selectOption('#grid-public', card);
      if (line) await page.selectOption('#grid-line', line);
      const sums = await page.locator('#grid td').evaluateAll(cells => cells.map(cell =>
        [...cell.querySelectorAll('.grid-prob span:last-child')].reduce((sum, el) => sum + parseFloat(el.textContent!), 0)));
      expect(sums).toHaveLength(18);
      for (const sum of sums) expect(Math.abs(sum - 100)).toBeLessThan(0.2);
    }
  });
}

test('round one has no round-one betting to pick', async ({ page }) => {
  await open(page);
  await openGrid(page);
  await expect(page.locator('#grid-line')).toBeDisabled();
  await page.selectOption('#grid-public', 'Q');
  await expect(page.locator('#grid-line')).toBeEnabled();
});

test('the grid shows how far Random is from perfect play', async ({ page }) => {
  await open(page);
  await openGrid(page);
  // Half of pkcore's NashConv for random play, 4.747222.
  await expect(page.locator('#grid-name')).toHaveText(/Random\. Exploitability: 2\.3736 chips a hand/);
});

test('the grid follows the hand and marks my cell', async ({ page }) => {
  await dealAs(page, 0, [rand.deal('QK'), rand.facingBet('Call'), rand.reveal('QK', 'J')]);
  await openGrid(page);
  await expect(page.locator('#grid td.live')).toHaveCount(1);
  await expect(page.locator('#grid td.live')).toHaveAttribute('data-card', 'Q');
  await act(page, 'Bet');
  // Nothing is marked while the opponent thinks: that would show its card.
  await expect(page.locator('#grid td.live')).toHaveCount(0);
  await expect(page.locator('#grid-public')).toHaveValue('J');
  await expect(page.locator('#grid-line')).toHaveValue('Bet,Call');
  await expect(page.locator('#grid td.live')).toHaveAttribute('data-card', 'Q');
  await page.selectOption('#grid-line', 'Check,Check');
  await expect(page.locator('#grid td.live')).toHaveCount(0);
});
