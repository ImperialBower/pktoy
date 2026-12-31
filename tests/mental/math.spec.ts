/** The lessons page, and Lesson 1: why a dealer needs trust. */

import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import { MATH, MATH_TEXT, TEXT } from './parts';
import { proseOf } from './prose';

const manifest = readFileSync(path.join(__dirname, '..', '..', 'Cargo.toml'), 'utf8');
const version = manifest.match(/^version = "(.+)"/m)![1];

const ready = (page: Page) => expect(page.locator('body')).toHaveAttribute('data-ready', 'true');

async function open(page: Page): Promise<void> {
  await page.goto('./math.html');
  await ready(page);
}

/** The button of one dealer: `honest` or `cheating`. */
const dealer = (page: Page, name: string) => page.locator(`${MATH.dealer}[data-value="${name}"]`);

const choose = (page: Page, name: string) => dealer(page, name).click();

/** Plays these actions, each with its button. */
async function act(page: Page, ...names: string[]): Promise<void> {
  for (const name of names) await page.locator(MATH.actions).filter({ hasText: name }).click();
}

/** What each of the three sees: seat 0, seat 1, and the dealer. */
async function expectRows(page: Page, ...rows: string[]): Promise<void> {
  for (const [n, row] of rows.entries()) {
    await expect(page.locator(MATH.sees[n]), `row ${n}`).toHaveText(row.split(' '));
  }
}

const expectDealerSees = (page: Page, row: string) =>
  expect(page.locator(MATH.sees[2])).toHaveText(row.split(' '));

/** A hand that nobody has played yet. */
async function expectCleanHand(page: Page): Promise<void> {
  await expect(page.locator(MATH.bets)).toHaveCount(0);
  await expect(page.locator(MATH.result)).toHaveText('');
  await expect(page.locator(MATH.actions)).toHaveText(['Check', 'Bet']);
}

test('the page loads with no error, shows its version, and asks no other origin', async ({ page, baseURL }) => {
  const errors: string[] = [];
  const origins = new Set<string>();
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => origins.add(new URL(request.url()).origin));

  await open(page);

  await expect(page).toHaveTitle(MATH_TEXT.title);
  await expect(page.locator(MATH.lesson)).toHaveCount(3);
  await expect(page.locator(MATH.body)).toBeVisible();
  await expect(page.locator(MATH.status)).toBeHidden();
  await expect(page.locator(MATH.version)).toHaveText(version);
  expect(errors).toEqual([]);
  expect([...origins]).toEqual([new URL(baseURL!).origin]);
});

test('the honest dealer deals the first hand of its stream', async ({ page }) => {
  await open(page);

  await expect(dealer(page, 'honest')).toHaveAttribute('aria-pressed', 'true');
  await expect(dealer(page, 'cheating')).toHaveAttribute('aria-pressed', 'false');
  await expectRows(page, 'Q ? ?', '? K ?', 'Q K J');
  await expect(page.locator(MATH.undealt)).toHaveText('J');
  await expect(page.locator(MATH.turn)).toHaveText('Seat 0 to act');
  await expectCleanHand(page);
});

test('D-2: the cheating dealer, Bet, Call', async ({ page }) => {
  await open(page);
  await choose(page, 'cheating');
  await act(page, 'Bet', 'Call');

  await expectRows(page, `J K ${MATH_TEXT.hidden}`, `J K ${MATH_TEXT.hidden}`, 'J K Q');
  await expect(page.locator(MATH.undealt)).toHaveText('Q');
  await expect(page.locator(MATH.bets)).toHaveText(['seat 0: Bet', 'seat 1: Call']);
  await expect(page.locator(MATH.result)).toHaveText('Everyone sees J against K. Payoff [-2, 2].');
  await expect(page.locator(MATH.actions)).toHaveCount(0);
});

test('"Deal again" changes the honest hand and not the cheating one', async ({ page }) => {
  await open(page);
  const again = page.locator(MATH.again);
  await again.click();
  await expectDealerSees(page, 'K J Q');
  await again.click();
  await expectDealerSees(page, 'J Q K');

  await choose(page, 'cheating');
  await expectDealerSees(page, 'J K Q');
  for (let i = 0; i < 2; i++) {
    await again.click();
    await expectDealerSees(page, 'J K Q');
  }

  // The dealer that is already chosen: a new hand, and still that dealer.
  await act(page, 'Bet');
  await expect(page.locator(MATH.bets)).toHaveCount(1);
  await choose(page, 'cheating');
  await expectCleanHand(page);
  await expectDealerSees(page, 'J K Q');
  await expect(dealer(page, 'cheating')).toHaveAttribute('aria-pressed', 'true');
});

test('after a fold, no seat sees the other card', async ({ page }) => {
  await open(page);
  await choose(page, 'cheating');
  await act(page, 'Bet', 'Fold');

  await expectRows(page, 'J ? ?', '? K ?', 'J K Q');
  await expect(page.locator(MATH.result)).toHaveText(`${MATH_TEXT.noCard}. Payoff [1, -1].`);
});

test('a new hand in the middle of a hand is clean', async ({ page }) => {
  await open(page);
  await act(page, 'Check');
  await expect(page.locator(MATH.bets)).toHaveCount(1);
  await page.locator(MATH.again).click();
  await expectCleanHand(page);

  await act(page, 'Bet');
  await expect(page.locator(MATH.bets)).toHaveCount(1);
  await choose(page, 'cheating');
  await expectCleanHand(page);
});

test('the guess buttons answer', async ({ page }) => {
  await open(page);
  const guess = (name: string) => page.locator(MATH.guess).filter({ hasText: name }).click();
  await guess('Nobody');
  await expect(page.locator(MATH.guessReply)).toHaveText(MATH_TEXT.wrong);
  await guess('The dealer');
  await expect(page.locator(MATH.guessReply)).toHaveText(MATH_TEXT.right);
});

test('with no WebAssembly, the words of the lesson stay', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./math.html');

  await expect(page.locator(MATH.status)).toContainText(MATH_TEXT.notLoaded);
  await expect(page.locator(MATH.body)).toBeHidden();
  await expect(page.locator(MATH.question)).toBeVisible();
  await expect(page.locator(MATH.reason)).toBeVisible();
  // The guess needs no WebAssembly.
  await page.locator(MATH.guess).filter({ hasText: 'The dealer' }).click();
  await expect(page.locator(MATH.guessReply)).toHaveText(MATH_TEXT.right);
});

test('an error from Rust stands in place of the hand', async ({ page }) => {
  // A module in place of the real one: it refuses hand 1 only.
  const view = {
    deck: ['Q', 'K', 'J'],
    private: ['Q', 'K'],
    undealt: 'J',
    betting: { history: [], lines: [], seat: 0, legal: ['Check', 'Bet'], over: false },
    result: null,
  };
  await page.route('**/pkg/pktoy_mental.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default async function init() {}
      export const AppInfo = { version: () => 'stub' };
      export const DealerTable = { hand(dealer, deal) {
        if (deal === 1) throw new Error('malformed input');
        return ${JSON.stringify(JSON.stringify(view))};
      } };`,
  }));
  await open(page);
  await expect(page.locator(MATH.hand)).toBeVisible();

  await page.locator(MATH.again).click();
  await expect(page.locator(MATH.message)).toContainText('malformed input');
  await expect(page.locator(MATH.hand)).toBeHidden();

  // The next good hand comes back, with no message.
  await page.locator(MATH.again).click();
  await expect(page.locator(MATH.message)).toHaveText('');
  await expect(page.locator(MATH.hand)).toBeVisible();
});

test('the page has no sideways scroll at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  await choose(page, 'cheating');
  await act(page, 'Bet', 'Call');
  await expect(page.locator(MATH.result)).toContainText('[-2, 2]');

  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('the page says what the lessons section of docs/mental/page.md says', async ({ page }) => {
  const lines = proseOf('The lessons page');
  // The opening and the warning; then the guess, the toy and the reason of each lesson.
  expect(lines).toHaveLength(11);

  await open(page);
  const text = (await page.locator('body').textContent())!.replace(/\s+/g, ' ');
  for (const line of lines) expect(text).toContain(line);
});

test('Play and the lessons link to each other', async ({ page }) => {
  await page.goto('./');
  await page.locator(MATH.learn).click();
  await expect(page).toHaveURL(/\/math\.html$/);
  await ready(page);

  await page.locator(MATH.back).click();
  await expect(page).toHaveTitle(TEXT.title);
  await ready(page);
});
