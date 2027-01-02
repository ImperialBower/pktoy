/** Lesson 4: a joint key, and the token of each seat that opens a card. */

import { expect, test, type Page } from '@playwright/test';
import { MATH_TEXT, TOKENS, TOKENS_TEXT } from './parts';

async function open(page: Page): Promise<void> {
  await page.goto('./math.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

/** The button for one seat's token for one slot. */
const token = (page: Page, slot: number, seat: number) => page.locator(TOKENS.give[slot]).nth(seat);

const expectAnswer = (page: Page, slot: number, text: string) =>
  expect(page.locator(TOKENS.answer[slot]), `slot ${slot}`).toHaveText(text);

test('D-5: one token gives no card, and two give the card', async ({ page }) => {
  await open(page);
  await token(page, 0, 0).click();
  await expectAnswer(page, 0, 'One token gives 441. That is no card.');
  await expect(token(page, 0, 0)).toHaveAttribute('aria-pressed', 'true');
  await expect(token(page, 0, 0)).toContainText('423');
  await expect(token(page, 0, 1)).toHaveAttribute('aria-pressed', 'false');

  await token(page, 0, 1).click();
  await expectAnswer(page, 0, 'Two tokens give 64. That is the K.');
  await expect(token(page, 0, 1)).toContainText('452');
  await expectAnswer(page, 2, TOKENS_TEXT.neverGiven);
  // A screen reader says each answer when it changes.
  for (const slot of [0, 1]) await expect(page.locator(TOKENS.answer[slot])).toHaveAttribute('role', 'status');
});

test('on open, each card is shut', async ({ page }) => {
  await open(page);
  await expect(page.locator(TOKENS.seats[0])).toContainText(/\b7\b.*\b39\b/);
  await expect(page.locator(TOKENS.seats[1])).toContainText(/\b11\b.*\b177\b/);
  await expect(page.locator(TOKENS.joint)).toHaveText('365');
  await expect(page.locator(TOKENS.masked)).toHaveText(['(134, 210)', '(68, 241)', '(220, 331)']);
  for (const slot of [0, 1]) {
    for (const seat of [0, 1]) await expect(token(page, slot, seat)).toHaveAttribute('aria-pressed', 'false');
    await expectAnswer(page, slot, TOKENS_TEXT.noToken);
  }
});

test("seat 1's token alone opens nothing, and one slot leaves the other shut", async ({ page }) => {
  await open(page);
  await token(page, 1, 1).click();
  await expectAnswer(page, 1, 'One token gives 239. That is no card.');
  await expectAnswer(page, 0, TOKENS_TEXT.noToken);
  await expect(token(page, 0, 1)).toHaveAttribute('aria-pressed', 'false');

  // Slot 0 has only its own token now, not the one that slot 1 got.
  await token(page, 0, 0).click();
  await expectAnswer(page, 0, 'One token gives 441. That is no card.');
});

test('a token that is taken back shuts the card', async ({ page }) => {
  await open(page);
  await token(page, 1, 0).click();
  await token(page, 1, 1).click();
  await expectAnswer(page, 1, 'Two tokens give 4. That is the J.');

  await token(page, 1, 0).click();
  await expectAnswer(page, 1, 'One token gives 239. That is no card.');
  await expect(token(page, 1, 0)).toHaveAttribute('aria-pressed', 'false');
  await expect(token(page, 1, 0)).not.toContainText('410');

  await token(page, 1, 1).click();
  await expectAnswer(page, 1, TOKENS_TEXT.noToken);
});

test('slot 2 has no token to give', async ({ page }) => {
  await open(page);
  await expectAnswer(page, 2, TOKENS_TEXT.neverGiven);
  await expect(page.locator(TOKENS.slot2Buttons)).toHaveCount(0);
});

test('an error from Rust stands in place of the answer', async ({ page }) => {
  // A module in place of the real one: it refuses both tokens at once.
  const deal = {
    seats: [{ secret: 7, public: 39 }, { secret: 11, public: 177 }],
    joint: 365,
    slots: [[1, 2], [3, 4], [5, 6]],
  };
  await page.route('**/pkg/pktoy_mental.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default async function init() {}
      export const AppInfo = { version: () => 'stub' };
      export const TokenTable = {
        deal: () => ${JSON.stringify(JSON.stringify(deal))},
        open(slot, seat0, seat1) {
          if (seat0 && seat1) throw new Error('malformed input');
          const some = seat0 || seat1;
          return JSON.stringify({ tokens: [seat0 ? 8 : null, seat1 ? 9 : null], value: some ? 5 : null, card: null });
        },
      };`,
  }));
  await open(page);
  await token(page, 0, 0).click();
  await expectAnswer(page, 0, 'One token gives 5. That is no card.');

  await token(page, 0, 1).click();
  await expect(page.locator(TOKENS.answer[0])).toContainText('malformed input');
  await expect(token(page, 0, 0)).toBeVisible();

  // The next good answer takes the place of the error.
  await token(page, 0, 1).click();
  await expectAnswer(page, 0, 'One token gives 5. That is no card.');
});

test('with no WebAssembly, the words of Lesson 4 stay', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./math.html');

  await expect(page.locator(TOKENS.status)).toContainText(MATH_TEXT.notLoaded);
  await expect(page.locator(TOKENS.body)).toBeHidden();
  await expect(page.locator(TOKENS.reason)).toBeVisible();
  // The guess needs no WebAssembly.
  const guess = (name: string) => page.locator(TOKENS.guess).filter({ hasText: name }).click();
  await guess(TOKENS_TEXT.wrongGuess);
  await expect(page.locator(TOKENS.guessReply)).toHaveText(MATH_TEXT.wrong);
  await guess(TOKENS_TEXT.rightGuess);
  await expect(page.locator(TOKENS.guessReply)).toHaveText(MATH_TEXT.right);
});

test('no sideways scroll at 320 px with each token on', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  for (const slot of [0, 1]) for (const seat of [0, 1]) await token(page, slot, seat).click();
  await expectAnswer(page, 1, 'Two tokens give 4. That is the J.');

  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
