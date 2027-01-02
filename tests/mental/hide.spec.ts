/** Lesson 3: masked cards that move, and a watcher who tries to follow them. */

import { expect, test, type Page } from '@playwright/test';
import { HIDE, HIDE_TEXT, MATH_TEXT } from './parts';

const BEFORE = ['(134, 291)', '(23, 236)', '(402, 204)'];
const ORDERS = ['1 2 3', '1 3 2', '2 1 3', '2 3 1', '3 1 2', '3 2 1'];

async function open(page: Page): Promise<void> {
  await page.goto('./math.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

const order = (page: Page, name: string) => page.locator(HIDE.order).filter({ hasText: name });
const again = (page: Page, name: 'Off' | 'On') => page.locator(HIDE.again).filter({ hasText: name });
const unmask = (page: Page) => page.locator(HIDE.unmask).click();

/** The watcher names this order, such as "3 1 2". */
const expectNamed = (page: Page, name: string) =>
  expect(page.locator(HIDE.watcher)).toContainText(`The new order is ${name.split(' ').join(', ')}.`);

test('D-4: the watcher follows the cards, until each is masked again', async ({ page }) => {
  await open(page);
  await order(page, '3 1 2').click();
  await expect(page.locator(HIDE.before)).toHaveText(BEFORE);
  await expect(page.locator(HIDE.after)).toHaveText(['(402, 204)', '(134, 291)', '(23, 236)']);
  await expectNamed(page, '3 1 2');

  await again(page, 'On').click();
  await expect(order(page, '3 1 2')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(HIDE.before)).toHaveText(BEFORE);
  await expect(page.locator(HIDE.after)).toHaveText(['(365, 452)', '(331, 230)', '(283, 129)']);
  await expect(page.locator(HIDE.watcher)).toContainText(HIDE_TEXT.lost);

  await unmask(page);
  await expect(page.locator(HIDE.opened)).toHaveText('The cards are K, J, Q.');
  // A screen reader says both answers when they change.
  for (const answer of [HIDE.watcher, HIDE.opened]) await expect(page.locator(answer)).toHaveAttribute('role', 'status');
});

test('on open, no card has moved', async ({ page }) => {
  await open(page);
  await expect(order(page, '1 2 3')).toHaveAttribute('aria-pressed', 'true');
  await expect(again(page, 'Off')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(HIDE.before)).toHaveText(BEFORE);
  await expect(page.locator(HIDE.after)).toHaveText(BEFORE);
  await expectNamed(page, '1 2 3');
  await expect(page.locator(HIDE.opened)).toHaveText('');
});

test('a new choice hides the opened cards', async ({ page }) => {
  await open(page);
  const opened = page.locator(HIDE.opened);
  await unmask(page);
  await expect(opened).toHaveText('The cards are J, Q, K.');
  await order(page, '3 2 1').click();
  await expect(opened).toHaveText('');

  await unmask(page);
  await expect(opened).toHaveText('The cards are K, Q, J.');
  await again(page, 'On').click();
  await expect(opened).toHaveText('');
});

test('the watcher names each of the six orders', async ({ page }) => {
  await open(page);
  await expect(page.locator(HIDE.order)).toHaveText(ORDERS);
  for (const name of ORDERS) {
    await order(page, name).click();
    await expectNamed(page, name);
  }
});

test('an error from Rust stands in place of the cards', async ({ page }) => {
  // A module in place of the real one: it refuses one order only.
  const view = {
    public: 39,
    cards: ['J', 'Q', 'K'],
    before: [[1, 2], [3, 4], [5, 6]],
    after: [[1, 2], [3, 4], [5, 6]],
    named: [1, 2, 3],
    opened: ['J', 'Q', 'K'],
  };
  await page.route('**/pkg/pktoy_mental.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default async function init() {}
      export const AppInfo = { version: () => 'stub' };
      export const MaskTable = { shuffle(order) {
        if (order === '132') throw new Error('malformed input');
        return ${JSON.stringify(JSON.stringify(view))};
      } };`,
  }));
  await open(page);
  await expect(page.locator(HIDE.cards)).toBeVisible();

  await order(page, '1 3 2').click();
  await expect(page.locator(HIDE.message)).toContainText('malformed input');
  await expect(page.locator(HIDE.cards)).toBeHidden();

  // The next good order brings the cards back, with no message.
  await order(page, '2 1 3').click();
  await expect(page.locator(HIDE.message)).toHaveText('');
  await expect(page.locator(HIDE.cards)).toBeVisible();
});

test('with no WebAssembly, the words of Lesson 3 stay', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./math.html');

  await expect(page.locator(HIDE.status)).toContainText(MATH_TEXT.notLoaded);
  await expect(page.locator(HIDE.body)).toBeHidden();
  await expect(page.locator(HIDE.reason)).toBeVisible();
  // The guess needs no WebAssembly.
  const guess = (name: string) => page.locator(HIDE.guess).filter({ hasText: name }).click();
  await guess(HIDE_TEXT.wrongGuess);
  await expect(page.locator(HIDE.guessReply)).toHaveText(MATH_TEXT.wrong);
  await guess(HIDE_TEXT.rightGuess);
  await expect(page.locator(HIDE.guessReply)).toHaveText(MATH_TEXT.right);
});

test('no sideways scroll at 320 px, and no masked card breaks', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  await order(page, '3 1 2').click();
  await again(page, 'On').click();
  await unmask(page);
  await expect(page.locator(HIDE.opened)).toContainText('K, J, Q');

  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  for (const cards of [HIDE.before, HIDE.after]) {
    // The text of a card that breaks has two boxes, one for each line.
    const lines = await page.locator(cards).evaluateAll(all => all.map(card => {
      const text = document.createRange();
      text.selectNodeContents(card);
      return text.getClientRects().length;
    }));
    expect(lines).toEqual([1, 1, 1]);
  }
});
