/** The Play page: one hand of Kuhn poker with no dealer, with each number shown. */

import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import { PARTS, TEXT } from './parts';

const manifest = readFileSync(path.join(__dirname, '..', '..', 'Cargo.toml'), 'utf8');
const version = manifest.match(/^version = "(.+)"/m)![1];

async function open(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

/** Puts a seed in the box and deals. */
async function deal(page: Page, seed: string = '2026'): Promise<void> {
  await page.locator(PARTS.seed).fill(seed);
  await page.locator(PARTS.deal).click();
}

/** Plays these actions, each with its button. */
async function act(page: Page, ...names: string[]): Promise<void> {
  for (const name of names) await page.locator(PARTS.actions).filter({ hasText: name }).click();
}

test('the page shows its crate version, and asks no other origin for anything', async ({ page, baseURL }) => {
  const origins = new Set<string>();
  page.on('request', request => origins.add(new URL(request.url()).origin));

  await open(page);

  await expect(page).toHaveTitle(TEXT.title);
  await expect(page.locator(PARTS.version)).toHaveText(version);
  expect([...origins]).toEqual([new URL(baseURL!).origin]);
});

test("seed 2026 shows the keys, the two shuffles and each seat's card", async ({ page }) => {
  await open(page);
  await deal(page);

  await expect(page.locator(PARTS.keys[0])).toContainText('secret 160');
  await expect(page.locator(PARTS.keys[0])).toContainText('public 134');
  await expect(page.locator(PARTS.keys[1])).toContainText('secret 152');
  await expect(page.locator(PARTS.keys[1])).toContainText('public 402');
  await expect(page.locator(PARTS.joint)).toHaveText('163');
  await expect(page.locator(PARTS.deckOpen)).toHaveText('(1, 4) (1, 16) (1, 64)');
  for (const card of ['(149, 459)', '(129, 388)', '(249, 264)', TEXT.proofOk]) {
    await expect(page.locator(PARTS.deckAfter[0])).toContainText(card);
  }
  for (const card of ['(406, 91)', '(286, 381)', '(448, 433)', TEXT.proofOk]) {
    await expect(page.locator(PARTS.deckAfter[1])).toContainText(card);
  }
  await expect(page.locator(PARTS.cards[0])).toHaveText('K');
  await expect(page.locator(PARTS.cards[1])).toHaveText('Q');
  await expect(page.locator(PARTS.slot2)).toHaveText(TEXT.neverOpened);
  await expect(page.locator(PARTS.result)).toHaveText('');
});

test('Check, Bet, Call ends in a showdown', async ({ page }) => {
  await open(page);
  await deal(page);
  await act(page, 'Check', 'Bet', 'Call');

  await expect(page.locator(PARTS.result)).toContainText('K against Q');
  await expect(page.locator(PARTS.result)).toContainText('[2, -2]');
  await expect(page.locator(PARTS.bets)).toHaveText(['seat 0: Check', 'seat 1: Bet', 'seat 0: Call']);
});

test('Bet, Fold shows no card', async ({ page }) => {
  await open(page);
  await deal(page);
  await act(page, 'Bet', 'Fold');

  await expect(page.locator(PARTS.result)).toContainText(TEXT.noCard);
  await expect(page.locator(PARTS.result)).toContainText('[1, -1]');
  await expect(page.locator(PARTS.result)).not.toContainText('against');
});

test('the buttons are the legal actions, and go away at the end', async ({ page }) => {
  await open(page);
  await expect(page.locator(PARTS.actions)).toHaveCount(0);
  await deal(page);
  await expect(page.locator(PARTS.actions)).toHaveText(['Check', 'Bet']);
  await act(page, 'Bet');
  await expect(page.locator(PARTS.actions)).toHaveText(['Fold', 'Call']);
  await act(page, 'Call');
  await expect(page.locator(PARTS.actions)).toHaveCount(0);
});

test('the warning is on the page before and after a deal', async ({ page }) => {
  await open(page);
  await expect(page.locator(PARTS.warning)).toBeVisible();
  await expect(page.locator(PARTS.warning)).toHaveText(TEXT.warning);
  await deal(page);
  await act(page, 'Check', 'Check');
  await expect(page.locator(PARTS.warning)).toBeVisible();
});

test('the log lists what everyone saw', async ({ page }) => {
  await open(page);
  await deal(page);
  await expect(page.locator(PARTS.log)).toHaveCount(6);
  await expect(page.locator(PARTS.log).first()).toHaveText('seat 0: key + Schnorr proof');
  await act(page, 'Check', 'Bet', 'Call');
  await expect(page.locator(PARTS.log)).toHaveCount(11);
  await expect(page.locator(PARTS.log).last()).toHaveText('seat 1: shows own card (token + proof)');
});

test('Deal in the middle of a hand starts a new hand', async ({ page }) => {
  await open(page);
  await deal(page);
  await act(page, 'Check');
  await expect(page.locator(PARTS.bets)).toHaveCount(1);

  await deal(page, '7');

  await expect(page.locator(PARTS.bets)).toHaveCount(0);
  await expect(page.locator(PARTS.result)).toHaveText('');
  await expect(page.locator(PARTS.actions)).toHaveText(['Check', 'Bet']);
  await expect(page.locator(PARTS.log)).toHaveCount(6);
  await expect(page.locator(PARTS.joint)).not.toHaveText('163');
});

test('a seed that is not a whole number gives a message and keeps the hand', async ({ page }) => {
  await open(page);
  await deal(page);
  await act(page, 'Check');
  await expect(page.locator(PARTS.message)).toHaveText('');

  for (const seed of ['-1', '1.5', '4294967296', '']) {
    await deal(page, seed);
    await expect(page.locator(PARTS.message), `seed "${seed}"`).toHaveText(TEXT.badSeed);
    await expect(page.locator(PARTS.joint)).toHaveText('163');
    await expect(page.locator(PARTS.bets)).toHaveCount(1);
  }

  // The last seed there is, and then the message goes away.
  await deal(page, '4294967295');
  await expect(page.locator(PARTS.message)).toHaveText('');
  await expect(page.locator(PARTS.bets)).toHaveCount(0);
  await expect(page.locator(PARTS.log)).toHaveCount(6);
});

test('without WebAssembly the page says it could not load', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./');

  await expect(page.locator(PARTS.status)).toContainText(TEXT.notLoaded);
  await expect(page.locator(PARTS.body)).toBeHidden();
  await expect(page.locator(PARTS.warning)).toBeVisible();
  await expect(page.locator(PARTS.rules)).toBeVisible();
});

test('an error from Rust shows in place of the hand', async ({ page }) => {
  // A module in place of the real one: it deals seed 2026 as the real one does not, and refuses seed 7.
  const view = {
    seats: [{ secret: 1, public: 2 }, { secret: 3, public: 4 }],
    joint: 8,
    deck: { open: [[1, 4]], after: [[[5, 6]], [[7, 8]]] },
    private: ['K', 'Q'],
    betting: { history: [], lines: [], seat: 0, legal: ['Check', 'Bet'], over: false },
    result: null,
    log: ['seat 0: key + Schnorr proof'],
  };
  await page.route('**/pkg/pktoy_mental.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default async function init() {}
      export const AppInfo = { version: () => 'stub' };
      export const MentalTable = { hand(seed) {
        if (seed === 7) throw new Error('shuffle proof failed');
        return ${JSON.stringify(JSON.stringify(view))};
      } };`,
  }));
  await open(page);
  await deal(page, '2026');
  await expect(page.locator(PARTS.hand)).toBeVisible();
  await expect(page.locator(PARTS.deckAfter[0])).toContainText(TEXT.proofOk);

  await deal(page, '7');

  await expect(page.locator(PARTS.message)).toContainText('shuffle proof failed');
  await expect(page.locator(PARTS.hand)).toBeHidden();
  await expect(page.locator(PARTS.seen)).toBeHidden();

  // The next good deal brings the hand back, with no message.
  await deal(page, '2026');
  await expect(page.locator(PARTS.message)).toHaveText('');
  await expect(page.locator(PARTS.hand)).toBeVisible();
  await expect(page.locator(PARTS.joint)).toHaveText('8');
});

test('the page has no sideways scroll at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  await deal(page);
  await act(page, 'Check', 'Bet', 'Call');
  await expect(page.locator(PARTS.result)).toContainText('[2, -2]');

  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('the page says what docs/mental/page.md says', async ({ page }) => {
  const prose = readFileSync(path.join(__dirname, '..', '..', 'docs', 'mental', 'page.md'), 'utf8');
  const lines = prose.split('\n').filter(line => line.startsWith('> ')).map(line => line.slice(2));
  // The opening, the warning, and one line for each of the five steps.
  expect(lines).toHaveLength(7);

  await open(page);
  await deal(page);
  await act(page, 'Check', 'Bet', 'Call');
  const text = (await page.locator('body').textContent())!.replace(/\s+/g, ' ');
  for (const line of lines) expect(text).toContain(line);
});

test('the home page leads here, and the hand of D-1 plays', async ({ page }) => {
  await page.goto('../');
  await page.locator(PARTS.homeLink).click();
  await expect(page).toHaveTitle(TEXT.title);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');

  await deal(page, '2026');
  await act(page, 'Check', 'Bet', 'Call');
  await expect(page.locator(PARTS.joint)).toHaveText('163');
  await expect(page.locator(PARTS.cards[0])).toHaveText('K');
  await expect(page.locator(PARTS.cards[1])).toHaveText('Q');
  await expect(page.locator(PARTS.slot2)).toHaveText(TEXT.neverOpened);
  await expect(page.locator(PARTS.result)).toContainText('[2, -2]');
  await expect(page.locator(PARTS.warning)).toBeVisible();

  await deal(page, '2026');
  await act(page, 'Bet', 'Fold');
  await expect(page.locator(PARTS.result)).toContainText(TEXT.noCard);
  await expect(page.locator(PARTS.result)).not.toContainText('against');
});
