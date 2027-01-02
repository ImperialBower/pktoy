/** Lesson 6: a cheater turns the J into a K, and the rounds of a proof catch it. */

import { expect, test, type Page } from '@playwright/test';
import { FAIR, FAIR_TEXT, MATH_TEXT } from './parts';

async function open(page: Page): Promise<void> {
  await page.goto('./math.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

const choose = (page: Page, name: 'Honest' | 'Cheating') =>
  page.locator(FAIR.seat).filter({ hasText: name }).click();

const setRounds = (page: Page, rounds: number) => page.locator(FAIR.rounds).fill(String(rounds));

const once = (page: Page) => page.locator(FAIR.once).click();

const all = (page: Page) => page.locator(FAIR.all).click();

const expectVerdict = (page: Page, text: string | RegExp) => expect(page.locator(FAIR.verdict)).toHaveText(text);

const expectCount = (page: Page, text: string) => expect(page.locator(FAIR.count)).toHaveText(text);

/** No try, no verdict and no count. */
async function expectNoResults(page: Page): Promise<void> {
  await expect(page.locator(FAIR.list)).toHaveCount(0);
  await expectVerdict(page, '');
  await expectCount(page, '');
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('D-7: with 1 round the cheater passes about half of the time, and with 40 never', async ({ page }) => {
  await open(page);
  await expect(page.locator(FAIR.seat)).toHaveText(['Honest', 'Cheating']);
  await expect(page.locator(FAIR.seat).last()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(FAIR.before)).toHaveText(['(134, 305)', '(23, 13)', '(402, 430)']);
  await expect(page.locator(FAIR.after)).toHaveText(['(249, 177)', '(449, 291)', '(459, 169)']);
  await expect(page.locator(FAIR.insideBefore)).toHaveText('J Q K');
  await expect(page.locator(FAIR.insideAfter)).toHaveText('K Q K');
  await expect(page.locator(FAIR.body)).toContainText(FAIR_TEXT.secret);
  await expect(page.locator(FAIR.roundsValue)).toHaveText('1');
  await expectNoResults(page);

  await all(page);
  await expectCount(page, 'With 1 round, the seat passes 210 of 400 times.');

  await setRounds(page, 40);
  await expect(page.locator(FAIR.roundsValue)).toHaveText('40');
  await all(page);
  await expectCount(page, 'With 40 rounds, the seat passes 0 of 400 times.');
  // A screen reader says the verdict of a try, and the count.
  for (const part of [FAIR.verdict, FAIR.count]) await expect(page.locator(part)).toHaveAttribute('role', 'status');
});

test('with 1 round the cheater passes the first try and fails the second', async ({ page }) => {
  await open(page);
  await once(page);
  await expect(page.locator(FAIR.list)).toHaveText(['Round 1. Old to extra: pass']);
  await expectVerdict(page, 'Try 1: the shuffle is accepted.');

  await once(page);
  await expect(page.locator(FAIR.list)).toHaveText(['Round 1. Extra to new: fail']);
  await expectVerdict(page, 'Try 2: the shuffle is refused.');
});

test('the honest seat passes each round', async ({ page }) => {
  await open(page);
  await choose(page, 'Honest');
  await expect(page.locator(FAIR.after)).toHaveText(['(53, 362)', '(158, 185)', '(7, 356)']);
  await expect(page.locator(FAIR.insideAfter)).toHaveText('K Q J');

  await setRounds(page, 5);
  await once(page);
  await expect(page.locator(FAIR.list)).toHaveText(Array(5).fill(/: pass$/));
  await expectVerdict(page, 'Try 1: the shuffle is accepted.');
  await all(page);
  await expectCount(page, 'With 5 rounds, the seat passes 400 of 400 times.');
});

test('a new seat or a new number of rounds clears the results', async ({ page }) => {
  await open(page);
  const changes = [() => choose(page, 'Honest'), () => setRounds(page, 3), () => choose(page, 'Cheating')];
  await once(page);
  for (const change of changes) {
    // Each button leaves the result of the other one.
    await all(page);
    await once(page);
    await expectVerdict(page, /^Try 2: /);
    await expect(page.locator(FAIR.count)).toContainText('of 400 times');
    await all(page);
    await expectVerdict(page, /^Try 2: /);

    await change();
    await expectNoResults(page);
    await once(page);
    await expectVerdict(page, /^Try 1: /);
    await expectCount(page, '');
  }
});

test('a press of the seat that is already chosen changes nothing', async ({ page }) => {
  await open(page);
  await once(page);
  await all(page);
  await choose(page, 'Cheating');
  await expectVerdict(page, 'Try 1: the shuffle is accepted.');
  await expectCount(page, 'With 1 round, the seat passes 210 of 400 times.');
});

test('after the last of the 400 tries comes the first again', async ({ page }) => {
  await open(page);
  await page.locator(FAIR.once).evaluate((button: HTMLElement) => {
    for (let n = 0; n < 400; n++) button.click();
  });
  await expectVerdict(page, /^Try 400: /);
  await once(page);
  await expectVerdict(page, 'Try 1: the shuffle is accepted.');
  await expect(page.locator(FAIR.message)).toHaveText('');
});

test('the slider has only the rounds that Rust takes', async ({ page }) => {
  await open(page);
  const slider = page.locator(FAIR.rounds);
  await expect(slider).toHaveAttribute('min', '1');
  await expect(slider).toHaveAttribute('max', '40');
  await expect(slider).toHaveValue('1');
});

test('an error from Rust stands in place of the results', async ({ page }) => {
  // A module in place of the real one: it refuses 2 rounds only.
  const decks = {
    before: [[1, 2], [3, 4], [5, 6]], after: [[7, 8], [9, 1], [2, 3]],
    inside_before: ['J', 'Q', 'K'], inside_after: ['K', 'Q', 'K'],
  };
  await page.route('**/pkg/pktoy_mental.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default async function init() {}
      export const AppInfo = { version: () => 'stub' };
      export const FairTable = {
        decks: () => ${JSON.stringify(JSON.stringify(decks))},
        attempt(seat, rounds) {
          if (rounds === 2) throw new Error('malformed input');
          return '{"rounds":[{"question":"old","passed":true}],"accepted":true}';
        },
        count(seat, rounds) {
          if (rounds === 2) throw new Error('malformed input');
          return '{"tries":400,"passed":1}';
        },
      };`,
  }));
  await open(page);
  for (const press of [once, all]) {
    await setRounds(page, 2);
    await expect(page.locator(FAIR.message)).toHaveText('');
    await press(page);
    await expect(page.locator(FAIR.message)).toContainText('malformed input');
    await expectNoResults(page);
    // The places stay, so that a screen reader says the next result.
    for (const part of [FAIR.verdict, FAIR.count]) await expect(page.locator(part)).toBeAttached();
    await expect(page.locator(FAIR.verdict).locator('xpath=ancestor-or-self::*[@hidden]')).toHaveCount(0);

    // The next good answers come back, with no message.
    await setRounds(page, 3);
    await once(page);
    await all(page);
    await expect(page.locator(FAIR.message)).toHaveText('');
    await expectVerdict(page, 'Try 1: the shuffle is accepted.');
    await expectCount(page, 'With 3 rounds, the seat passes 1 of 400 times.');
  }
});

test('with no WebAssembly, the words of Lesson 6 stay', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./math.html');

  await expect(page.locator(FAIR.status)).toContainText(MATH_TEXT.notLoaded);
  await expect(page.locator(FAIR.body)).toBeHidden();
  await expect(page.locator(FAIR.reason)).toBeVisible();
  // The guess needs no WebAssembly.
  const guess = (name: string) => page.locator(FAIR.guess).filter({ hasText: name }).click();
  await guess(FAIR_TEXT.wrongGuess);
  await expect(page.locator(FAIR.guessReply)).toHaveText(MATH_TEXT.wrong);
  await guess(FAIR_TEXT.rightGuess);
  await expect(page.locator(FAIR.guessReply)).toHaveText(MATH_TEXT.right);
});

test('no sideways scroll at 320 px with 40 rounds shown', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  await setRounds(page, 40);
  await once(page);
  await all(page);
  await expect(page.locator(FAIR.list)).toHaveCount(40);
  await expectCount(page, 'With 40 rounds, the seat passes 0 of 400 times.');
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
