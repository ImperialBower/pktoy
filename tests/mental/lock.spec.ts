/** Lesson 2: a public key, and the search that finds its secret. */

import { expect, test, type Page } from '@playwright/test';
import { LOCK, LOCK_TEXT, MATH, MATH_TEXT, TEXT } from './parts';

async function open(page: Page): Promise<void> {
  await page.goto('./math.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

const choose = (page: Page, secret: number) => page.locator(LOCK.secret).fill(String(secret));
const search = (page: Page) => page.locator(LOCK.search).click();

/** Chooses a secret and searches for it. */
async function searchFor(page: Page, secret: number): Promise<void> {
  await choose(page, secret);
  await search(page);
}

/** No search shows. */
async function expectNoSearch(page: Page): Promise<void> {
  await expect(page.locator(LOCK.steps)).toHaveCount(0);
  await expect(page.locator(LOCK.result)).toHaveText('');
}

/** Puts a module in place of the real one, with these exports after `AppInfo`. */
const stub = (page: Page, exports: string) =>
  page.route('**/pkg/pktoy_mental.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default async function init() {}
      export const AppInfo = { version: () => 'stub' };
      ${exports}`,
  }));

/** The start of a hand, for a stub: Lesson 1 needs one. */
const DEALER_TABLE = `export const DealerTable = { hand: () => JSON.stringify({
  deck: ['Q', 'K', 'J'],
  private: ['Q', 'K'],
  undealt: 'J',
  betting: { history: [], lines: [], seat: 0, legal: ['Check', 'Bet'], over: false },
  result: null,
}) };`;

test('D-3: secret 7 gives public key 39, and the search gives 7 back', async ({ page }) => {
  await open(page);
  await expect(page.locator(LOCK.secret)).toHaveValue('11');
  await expect(page.locator(LOCK.secretValue)).toHaveText('11');

  await choose(page, 7);
  await expect(page.locator(LOCK.secretValue)).toHaveText('7');
  await expect(page.locator(LOCK.public)).toHaveText('39');
  await expect(page.locator(LOCK.how)).toHaveText('Multiply 7 fours together, divide by 467, and keep the remainder.');
  await expectNoSearch(page);

  await search(page);
  await expect(page.locator(LOCK.steps)).toHaveText([
    '4^1 = 4', '4^2 = 16', '4^3 = 64', '4^4 = 256', '4^5 = 90', '4^6 = 360', '4^7 = 39 found',
  ]);
  await expect(page.locator(LOCK.result)).toHaveText(LOCK_TEXT.found);
});

test('the arrow keys move the secret by 1', async ({ page }) => {
  await open(page);
  await page.locator(LOCK.secret).press('ArrowLeft');
  await expect(page.locator(LOCK.secretValue)).toHaveText('10');
  await expect(page.locator(LOCK.public)).toHaveText('161');
  await page.locator(LOCK.secret).press('ArrowRight');
  await expect(page.locator(LOCK.secretValue)).toHaveText('11');
});

test('a long search shows its two ends', async ({ page }) => {
  await open(page);
  await searchFor(page, 232);

  const steps = page.locator(LOCK.steps);
  await expect(steps).toHaveCount(13);
  await expect(steps.nth(5)).toHaveText('4^6 = 360');
  await expect(steps.nth(6)).toHaveText('… 220 more steps …');
  await expect(steps.nth(7)).toContainText('4^227 = ');
  await expect(steps.last()).toHaveText('4^232 = 117 found');
  await expect(page.locator(LOCK.result)).toHaveText('The search found the secret: 232. It took 232 steps.');
});

test('a new secret clears the search', async ({ page }) => {
  await open(page);
  await searchFor(page, 7);
  await expect(page.locator(LOCK.steps)).toHaveCount(7);

  await choose(page, 8);
  await expect(page.locator(LOCK.public)).toHaveText('156');
  await expectNoSearch(page);
});

test('one step, and one step too many', async ({ page }) => {
  await open(page);
  await searchFor(page, 1);
  await expect(page.locator(LOCK.how)).toContainText('1 four,');
  await expect(page.locator(LOCK.steps)).toHaveText(['4^1 = 4 found']);
  await expect(page.locator(LOCK.result)).toContainText('It took 1 step.');

  await searchFor(page, 12);
  await expect(page.locator(LOCK.steps)).toHaveCount(12);
  await expect(page.locator(LOCK.steps).filter({ hasText: '…' })).toHaveCount(0);

  await searchFor(page, 13);
  await expect(page.locator(LOCK.steps)).toHaveCount(13);
  await expect(page.locator(LOCK.steps).nth(6)).toHaveText('… 1 more step …');
});

test('the search gets only the public key', async ({ page }) => {
  await stub(page, `${DEALER_TABLE}
    window.asked = [];
    export const KeyTable = {
      key: secret => JSON.stringify({ secret, public: secret === 7 ? 39 : 4 }),
      search(...args) {
        window.asked.push(args);
        return JSON.stringify({ public: 39, found: 7, steps: [[7, 39]] });
      },
    };`);
  await open(page);
  await searchFor(page, 7);
  await expect(page.locator(LOCK.result)).toContainText('7');

  expect(await page.evaluate(() => (window as unknown as { asked: number[][] }).asked)).toEqual([[39]]);
});

test('an error from Rust stands in place of the key', async ({ page }) => {
  await stub(page, `${DEALER_TABLE}
    export const KeyTable = {
      key: secret => JSON.stringify({ secret, public: 39 }),
      search() { throw new Error('malformed input'); },
    };`);
  await open(page);
  await expect(page.locator(LOCK.key)).toBeVisible();

  await search(page);
  await expect(page.locator(LOCK.message)).toContainText('malformed input');
  await expect(page.locator(LOCK.key)).toBeHidden();

  // The next secret brings the key back, with no message.
  await choose(page, 8);
  await expect(page.locator(LOCK.message)).toHaveText('');
  await expect(page.locator(LOCK.key)).toBeVisible();
});

test('one toy that fails does not stop the other', async ({ page }) => {
  await stub(page, DEALER_TABLE);
  await open(page);

  await expect(page.locator(MATH.hand)).toBeVisible();
  await expect(page.locator(MATH.status)).toBeHidden();
  await expect(page.locator(LOCK.status)).toContainText(MATH_TEXT.notLoaded);
  await expect(page.locator(LOCK.body)).toBeHidden();

  // The other way round.
  await page.unrouteAll();
  await stub(page, `export const KeyTable = { key: secret => JSON.stringify({ secret, public: 39 }) };`);
  await open(page);
  await expect(page.locator(LOCK.public)).toHaveText('39');
  await expect(page.locator(LOCK.status)).toBeHidden();
  await expect(page.locator(MATH.status)).toContainText(MATH_TEXT.notLoaded);
  await expect(page.locator(MATH.body)).toBeHidden();
});

test('with no WebAssembly, the words of Lesson 2 stay', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./math.html');

  await expect(page.locator(LOCK.status)).toContainText(MATH_TEXT.notLoaded);
  await expect(page.locator(LOCK.body)).toBeHidden();
  await expect(page.locator(LOCK.reason)).toBeVisible();
  // The guess needs no WebAssembly.
  const guess = (name: string) => page.locator(LOCK.guess).filter({ hasText: name }).click();
  await guess(LOCK_TEXT.wrongGuess);
  await expect(page.locator(LOCK.guessReply)).toHaveText(MATH_TEXT.wrong);
  await guess(LOCK_TEXT.rightGuess);
  await expect(page.locator(LOCK.guessReply)).toHaveText(MATH_TEXT.right);
});

test('the warning shows, and each lesson link leads to a lesson', async ({ page }) => {
  await open(page);
  await expect(page.locator(MATH.warning)).toBeVisible();
  await expect(page.locator(MATH.warning)).toHaveText(TEXT.warning);

  const lessons = await page.locator(MATH.lesson).evaluateAll(all => all.map(lesson => `#${lesson.id}`));
  const links = await page.locator(MATH.lessonLinks).evaluateAll(all => all.map(link => link.getAttribute('href')));
  expect(lessons).toHaveLength(6);
  expect(links.filter(href => href !== '#resources')).toEqual(lessons);
});

test('no sideways scroll at 320 px after a search for 232', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  await searchFor(page, 232);
  await expect(page.locator(LOCK.steps)).toHaveCount(13);

  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
