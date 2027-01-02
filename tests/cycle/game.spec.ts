/**
 * The game: you against a habit, a learner, or the best plan. Then the two
 * pages together: the links between them, and their words.
 */

import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import { chance } from './chance';

const OPPONENTS = ['habit', 'learner', 'best'];

async function open(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

const pick = (page: Page, group: string, value: string | number) =>
  page.locator(`#${group} [data-value="${value}"]`).click();

const play = (page: Page, card: string) => page.getByRole('button', { name: `Play ${card}` }).click();

/** Starts again with these numbers for chance: first the habit's card, then each card they draw. */
async function deal(page: Page, numbers: number[]): Promise<void> {
  await chance(page, numbers);
  await page.locator('#again').click();
}

// ── A round ───────────────────────────────────────────────────────────────────

test('the front page is the game, with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', error => errors.push(String(error)));
  await open(page);
  await expect(page.locator('.toy-status')).toBeHidden();
  await expect(page.locator('#result')).toHaveText('Their card is face down. Play yours.');
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#theirs')).toHaveText('?');
  await play(page, 'rock');
  await expect(page.locator('#mine')).toHaveText('🪨');
  // A screen reader says the word, not the name of the picture.
  await expect(page.locator('#mine').getByRole('img', { name: 'Rock', exact: true })).toBeVisible();
  await expect(page.locator('#theirs')).toHaveText(/^(🪨|📄|✂️)$/);
  expect(errors).toEqual([]);
});

test('each round is paid, scored and listed', async ({ page }) => {
  await open(page);
  // Their habit is rock (0), and they draw rock, scissors, paper.
  await deal(page, [0, 0.1, 0.99, 0.7, 0.1]);

  await play(page, 'scissors');
  await expect(page.locator('#result')).toHaveText('You play scissors. They play rock. You lose 2 chips.');
  await expect(page.locator('#score')).toHaveText('−2');
  await play(page, 'rock');
  await expect(page.locator('#result')).toHaveText('You play rock. They play scissors. You win 2 chips.');
  await expect(page.locator('#score')).toHaveText('0');
  await play(page, 'scissors');
  await expect(page.locator('#score')).toHaveText('+1');
  await expect(page.locator('#history li')).toHaveText(['✂️ against 📄: +1', '🪨 against ✂️: +2', '✂️ against 🪨: −2']);

  await page.locator('#again').click();
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#history li')).toHaveCount(0);
});

test('their card is chosen before yours', async ({ page }) => {
  await open(page);
  await deal(page, [0, 0.1]);
  // Chance now says scissors, but their rock is already face down.
  await chance(page, [0.99]);
  await play(page, 'paper');
  await expect(page.locator('#theirs')).toHaveText('🪨');
  await play(page, 'paper');
  await expect(page.locator('#theirs')).toHaveText('✂️');
});

test('the prize changes what rock wins, and starts a new game', async ({ page }) => {
  await open(page);
  await play(page, 'paper');
  for (const prize of [1, 2, 3]) {
    // Their habit is scissors, and they draw it.
    await chance(page, [0.99]);
    await pick(page, 'prize', prize);
    await expect(page.locator('#history li')).toHaveCount(0);
    await play(page, 'rock');
    await expect(page.locator('#score')).toHaveText(`+${prize}`);
  }
});

// ── The opponents ─────────────────────────────────────────────────────────────

test('a habit is one card in two of every three rounds, and its beater wins', async ({ page }) => {
  await open(page);
  const beaters = ['Paper', 'Scissors', 'Rock'];
  for (const [i, plan] of ['rock 40, paper 10, scissors 10', 'rock 10, paper 40, scissors 10', 'rock 10, paper 10, scissors 40'].entries()) {
    await deal(page, [i / 3 + 0.1]);
    await expect(page.locator('#plan-text')).toHaveText(`For their next card, in 60 rounds: ${plan}.`);
    // The page's advice must be right for every prize.
    const best = await page.evaluate(async favourite => {
      const shared = await import(new URL('shared.js', location.href).href);
      return [1, 2, 3].map(prize => shared.ask('replies', prize, [0, 1, 2].map(c => (c === favourite ? 4 : 1) / 6)).cards);
    }, i);
    expect(best).toEqual([[beaters[i]], [beaters[i]], [beaters[i]]]);
  }
});

test('the learner learns from your cards by regret matching', async ({ page }) => {
  await open(page);
  await pick(page, 'who', 'learner');
  await deal(page, [0.1]);
  const plan = page.locator('#plan-text');
  await expect(plan).toContainText('rock 20, paper 20, scissors 20');
  // They play rock and lose 1. Paper would tie, scissors would win 1: regrets 0, 1 and 2.
  await play(page, 'paper');
  await expect(page.locator('#result')).toContainText('They play rock. You win 1 chip.');
  await expect(plan).toContainText('rock 0, paper 20, scissors 40');
  // They play paper and tie. Rock would lose 1, scissors would win 1: totals −1, 1 and 3.
  await play(page, 'paper');
  await expect(page.locator('#result')).toContainText('They play paper. Nobody pays.');
  await expect(plan).toContainText('rock 0, paper 15, scissors 45');
});

test('the learner beats a player who always plays paper', async ({ page }) => {
  await open(page);
  await pick(page, 'who', 'learner');
  for (let n = 0; n < 40; n += 1) await play(page, 'paper');
  const score = Number((await page.locator('#score').innerText()).replace('−', '-'));
  expect(score).toBeLessThan(-15);
  await expect(page.locator('#history li')).toHaveCount(12);
});

test('the best plan is the one from lesson 2', async ({ page }) => {
  await open(page);
  await pick(page, 'who', 'best');
  for (const [prize, plan] of [[1, 'rock 20, paper 20, scissors 20'], [2, 'rock 15, paper 30, scissors 15'], [3, 'rock 12, paper 36, scissors 12']]) {
    await pick(page, 'prize', prize);
    await expect(page.locator('#plan-text')).toContainText(plan as string);
    await play(page, 'rock');
    await expect(page.locator('#plan-text')).toContainText(plan as string);
  }
});

test('their plan stays hidden until you ask, and hides again', async ({ page }) => {
  await open(page);
  await expect(page.locator('#plan-text')).toBeHidden();
  await page.getByText('Show their plan').click();
  await expect(page.locator('#plan-text')).toBeVisible();
  await play(page, 'rock');
  await expect(page.locator('#plan-text')).toBeVisible();
  await page.locator('#again').click();
  await expect(page.locator('#plan-text')).toBeHidden();
});

// ── How you play ──────────────────────────────────────────────────────────────

test('after ten rounds the page says how easy you are to read', async ({ page }) => {
  await open(page);
  // They play rock every time.
  await deal(page, [0]);
  const report = page.locator('#report');
  for (let n = 0; n < 9; n += 1) await play(page, 'scissors');
  await expect(report).toHaveText('Play 1 more round to see how easy you are to read.');
  await expect(page.locator('#report-table')).toBeHidden();
  await play(page, 'scissors');
  await expect(report).toHaveText(
    'A player who knew how often you play each card would play rock, and win 2.00 chips a round from you.'
    + ' Against the cards they played, paper every time would have left you 30 chips better off.');
  await expect(page.locator('#report-rows td')).toHaveText(['0 times', '+20', '0 times', '+30', '10 times', '0']);
});

test('a player nobody can read is told so', async ({ page }) => {
  await open(page);
  await pick(page, 'prize', 1);
  await deal(page, [0]);
  for (let n = 0; n < 4; n += 1) for (const card of ['rock', 'paper', 'scissors']) await play(page, card);
  await expect(page.locator('#report')).toContainText('impossible to read');
});

// ── The two pages ─────────────────────────────────────────────────────────────

test('the game and the lessons link to each other', async ({ page }) => {
  await open(page);
  await page.getByRole('link', { name: 'Learn the math' }).click();
  await expect(page).toHaveURL(/\/math\.html$/);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.getByRole('link', { name: 'Back to the game' }).click();
  await expect(page.locator('#hand button')).toHaveCount(3);
});

test('the site says what docs/page.md says', async ({ page }) => {
  const prose = readFileSync(path.join(__dirname, '..', '..', 'docs', 'cycle', 'page.md'), 'utf8');
  const lines = prose.split('\n').filter(line => line.startsWith('> ')).map(line => line.slice(2));
  // The game: its opening and each opponent. The lessons: the opening, five rules, five lessons.
  expect(lines).toHaveLength(1 + OPPONENTS.length + 1 + 5 + 5 * 2);

  let text = '';
  const read = async () => { text += ' ' + (await page.locator('body').textContent())!.replace(/\s+/g, ' '); };
  await open(page);
  for (const who of OPPONENTS) { await pick(page, 'who', who); await read(); }
  await page.goto('./math.html');
  await read();
  for (const line of lines) expect(text).toContain(line);
});

test('without WebAssembly the game says it failed', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./');
  await expect(page.locator('.toy-status')).toContainText('could not load');
  await expect(page.locator('.toy-body')).toBeHidden();
  await expect(page.locator('.rules')).toBeVisible();
});

test('the game has no sideways scroll at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  await page.getByText('Show their plan').click();
  // The cards must not move under a finger when the result gets longer.
  const place = async () => (await page.locator('#hand').boundingBox())!.y;
  const before = await place();
  await deal(page, [0]);
  for (let n = 0; n < 12; n += 1) await play(page, 'scissors');
  await expect(page.locator('#result')).toHaveText('You play scissors. They play rock. You lose 2 chips.');
  expect(await place()).toBe(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
