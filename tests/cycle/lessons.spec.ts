/**
 * The lessons: the shell, then one group for each lesson.
 *
 * Move a control, then read the number Rust gives back.
 */

import { expect, test, type Page } from '@playwright/test';
import { chance } from './chance';

const LESSONS = ['habit', 'prize', 'regret', 'match', 'learn'];
const CARDS = ['Rock', 'Paper', 'Scissors'];
const EMOJI: Record<string, string> = { Rock: '🪨', Paper: '📄', Scissors: '✂️' };

async function open(page: Page, hash = ''): Promise<void> {
  await page.goto('./math.html' + hash);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

/** Moves one slider of a lesson's plan, as a drag or a key does. */
async function setShare(page: Page, lesson: string, card: string, rounds: number): Promise<void> {
  await page.locator(`#${lesson}-plan input[data-card="${card}"]`).fill(String(rounds));
}

/** The plan on a lesson's sliders: rounds of rock, paper and scissors. */
async function plan(page: Page, lesson: string): Promise<number[]> {
  const values = await page.locator(`#${lesson}-plan input`).evaluateAll(
    inputs => inputs.map(input => Number((input as HTMLInputElement).value)));
  const shown = await page.locator(`#${lesson}-plan .slider-value`).allInnerTexts();
  expect(shown).toEqual(values.map(value => `${value} of 60 rounds`));
  return values;
}

/** What a lesson says each reply earns: rock, paper and scissors. */
async function expectReplies(page: Page, lesson: string, replies: string[]): Promise<void> {
  await expect(page.locator(`#${lesson}-bars .bar-value`)).toHaveText(replies);
}

/** Makes the other player's next card certain. */
async function theyWillPlay(page: Page, card: string): Promise<void> {
  await chance(page, [{ Rock: 0.2, Paper: 0.6, Scissors: 0.9 }[card]!]);
}

// ── Shell ─────────────────────────────────────────────────────────────────────

test('every toy loads, with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', error => errors.push(String(error)));

  await open(page);
  await expect(page.locator('.lesson')).toHaveCount(LESSONS.length);
  await expect(page.locator('.toy-body:visible')).toHaveCount(LESSONS.length);
  await expect(page.locator('.toy-status:visible')).toHaveCount(0);
  await expect(page.locator('.lesson details[open]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the contents list goes to each lesson', async ({ page }) => {
  await open(page);
  await expect(page.locator('nav ol a')).toHaveCount(LESSONS.length);
  for (const id of LESSONS) {
    await page.locator(`nav a[href="#${id}"]`).click();
    await expect(page.locator(`#${id} h2`)).toBeInViewport();
  }
});

test('a link to a lesson lands on it once the toys are in', async ({ page }) => {
  await open(page, '#regret');
  await expect(page.locator('#regret h2')).toBeInViewport();
});

test('links that leave the site are safe', async ({ page }) => {
  await open(page);
  const links = page.locator('a:not([href^="#"], [href^="./"], [href^="../"])');
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('href', /^https:/);
    await expect(link).toHaveAttribute('rel', /noopener/);
  }
});

test('the reading list has every link of the lessons, once', async ({ page }) => {
  await open(page);
  await page.locator('nav a[href="#resources"]').click();
  await expect(page.locator('#resources h2')).toBeInViewport();
  const hrefs = (selector: string) =>
    page.locator(selector).evaluateAll(links => links.map(link => link.getAttribute('href')!));
  const listed = await hrefs('#resources a');
  expect(new Set(listed).size).toBe(listed.length);
  const inLessons = await hrefs('.read-more a');
  expect(inLessons).toHaveLength(LESSONS.length);
  for (const href of inLessons) expect(listed).toContain(href);
});

test('without WebAssembly the text stays, and each toy says it failed', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./math.html');
  await expect(page.locator('.toy-status:visible')).toHaveCount(LESSONS.length);
  for (const status of await page.locator('.toy-status').all()) {
    await expect(status).toContainText('could not load');
  }
  await expect(page.locator('.toy-body:visible')).toHaveCount(0);
  await expect(page.locator('#version')).toHaveText('unavailable');
  await expect(page.locator('#habit .reason')).toBeVisible();

  // The guesses need no WebAssembly.
  await page.locator('#prize .guess').getByRole('button', { name: 'paper' }).click();
  await expect(page.locator('#prize .guess-reply')).toContainText('Yes');
});

for (const width of [360, 320]) {
  test(`no sideways scroll at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page);
    for (const details of await page.locator('.lesson details').all()) await details.locator('summary').click();
    await expect(page.locator('.lesson details[open]')).toHaveCount(LESSONS.length);
    await page.locator('#regret-cards button').first().click();
    // The widest numbers.
    for (let n = 0; n < 5; n += 1) await page.getByRole('button', { name: 'Play 10 rounds' }).click();
    await page.getByRole('button', { name: '100 steps' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test('each guess has one right answer, and can be changed', async ({ page }) => {
  await open(page);
  for (const [id, right] of [['habit', '1/4'], ['prize', '📄 Paper'], ['regret', '3'],
    ['match', '3 rounds in 5'], ['learn', 'The average of all its plans']]) {
    const guess = page.locator(`#${id} .guess`);
    let yes = 0;
    for (const button of await guess.getByRole('button').all()) {
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(guess.locator('[aria-pressed="true"]')).toHaveCount(1);
      const isRight = await button.innerText() === right;
      await expect(guess.locator('.guess-reply')).toContainText(isRight ? 'Yes' : 'Not quite');
      if (isRight) yes += 1;
    }
    expect(yes).toBe(1);
  }
});

// ── Lesson 1 ──────────────────────────────────────────────────────────────────

test('lesson 1 starts at the plan in its question, and answers it', async ({ page }) => {
  await open(page);
  expect(await plan(page, 'habit')).toEqual([30, 15, 15]);
  await expectReplies(page, 'habit', ['0.00', '+0.25', '−0.25']);
  await expect(page.locator('#habit-verdict')).toHaveText(
    'Their best card is paper. They win 0.25 chips from you in an average round.');
});

test('lesson 1: only equal shares are safe', async ({ page }) => {
  await open(page);
  const verdict = page.locator('#habit-verdict');
  for (const [name, says] of [['Always rock', 'win 1.00'], ['Never scissors', 'win 0.50'], ['Equal shares', 'None of their cards']]) {
    const button = page.locator('#habit-presets').getByRole('button', { name });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(verdict).toContainText(says);
  }
  // One round in 60 is enough to be beaten.
  await setShare(page, 'habit', 'Scissors', 21);
  await expect(verdict).toContainText('They win');
  await expect(page.locator('#habit-presets [aria-pressed="true"]')).toHaveCount(0);
});

test('the shares always add up, and a slider can go there and back', async ({ page }) => {
  await open(page);
  for (const rounds of [60, 37, 1, 0, 30]) {
    await setShare(page, 'habit', 'Rock', rounds);
    const [rock, paper, scissors] = await plan(page, 'habit');
    expect(rock).toBe(rounds);
    expect(rock + paper + scissors).toBe(60);
  }
  expect(await plan(page, 'habit')).toEqual([30, 15, 15]);

  // From "always rock" there is no proportion to keep, so the others share equally.
  await page.locator('#habit-presets').getByRole('button', { name: 'Always rock' }).click();
  await setShare(page, 'habit', 'Rock', 40);
  expect(await plan(page, 'habit')).toEqual([40, 10, 10]);
});

test('a plan can be moved with the keyboard', async ({ page }) => {
  await open(page);
  const paper = page.getByRole('slider', { name: 'Play paper' }).first();
  await paper.focus();
  await page.keyboard.press('ArrowRight');
  expect((await plan(page, 'habit'))[1]).toBe(16);
  await expect(paper).toHaveAttribute('aria-valuetext', '16 of 60 rounds');
});

// ── Lesson 2 ──────────────────────────────────────────────────────────────────

test('lesson 2: equal shares lose to rock, and more paper fixes it', async ({ page }) => {
  await open(page);
  expect(await plan(page, 'prize')).toEqual([20, 20, 20]);
  await expectReplies(page, 'prize', ['+0.33', '0.00', '−0.33']);
  await expect(page.locator('#prize-verdict')).toContainText('Their best card is rock.');

  // More rock costs less than equal shares, but it is not safe.
  await setShare(page, 'prize', 'Rock', 30);
  await expect(page.locator('#prize-verdict')).toHaveText(
    'Their best cards are rock and paper. They win 0.25 chips from you in an average round.');

  await page.locator('#prize-answer').click();
  expect(await plan(page, 'prize')).toEqual([15, 30, 15]);
  await expect(page.locator('#prize-verdict')).toContainText('None of their cards');
});

test('lesson 2: each prize has its own best plan', async ({ page }) => {
  await open(page);
  const verdict = page.locator('#prize-verdict');
  for (const [prize, best] of [[1, [20, 20, 20]], [2, [15, 30, 15]], [3, [12, 36, 12]]] as const) {
    await page.locator(`#prize-choice [data-value="${prize}"]`).click();
    if (prize > 1) await expect(verdict).toContainText('They win');
    await page.locator('#prize-answer').click();
    expect(await plan(page, 'prize')).toEqual(best);
    await expectReplies(page, 'prize', ['0.00', '0.00', '0.00']);
    await expect(verdict).toContainText('None of their cards');
  }
});

// ── Lesson 3 ──────────────────────────────────────────────────────────────────

test('lesson 3: the round in its question', async ({ page }) => {
  await open(page);
  await expect(page.locator('#regret-result')).toContainText('face down');
  await expect(page.locator('#regret-rows td')).toHaveText(['–', '–', '–', '–', '–', '–']);

  await theyWillPlay(page, 'Rock');
  await page.locator('#regret-cards').getByRole('button', { name: 'Play scissors' }).click();
  await expect(page.locator('#regret-result')).toHaveText('You play scissors. They play rock. You lose 2 chips.');
  await expect(page.locator('#regret-rows td')).toHaveText(['0', '+2', '+1', '+3', '−2', '0']);
  await expect(page.locator('#regret-rows tr.mine th')).toHaveText('✂️ (yours)');
  await expect(page.locator('#regret-rows').getByRole('rowheader', { name: 'Scissors (yours)' })).toBeVisible();
  await expect(page.locator('#regret-verdict')).toContainText('Paper was the best card. It would have left you 3 chips better off');
});

test('lesson 3: the card played always has a regret of 0', async ({ page }) => {
  await open(page);
  for (const theirs of CARDS) {
    await theyWillPlay(page, theirs);
    for (const mine of CARDS) {
      await page.locator('#regret-cards').getByRole('button', { name: `Play ${mine}` }).click();
      await expect(page.locator('#regret-result')).toContainText(`You play ${mine.toLowerCase()}. They play ${theirs.toLowerCase()}.`);
      await expect(page.locator('#regret-theirs')).toHaveText(EMOJI[theirs]);
      await expect(page.locator(`#regret-rows tr[data-card="${mine}"] td`).nth(1)).toHaveText('0');
    }
  }
  // The last round was scissors against scissors.
  await expect(page.locator('#regret-result')).toContainText('Nobody pays.');
  await expect(page.locator('#regret-verdict')).toContainText('Rock was the best card. It would have left you 2 chips better off');
});

test('lesson 3: after the best card, nothing is above 0', async ({ page }) => {
  await open(page);
  await theyWillPlay(page, 'Scissors');
  await page.locator('#regret-cards').getByRole('button', { name: 'Play rock' }).click();
  await expect(page.locator('#regret-result')).toContainText('You win 2 chips.');
  await expect(page.locator('#regret-verdict')).toHaveText('Rock was the best card. No card has a regret above 0.');
});

// ── Lesson 4 ──────────────────────────────────────────────────────────────────

test('lesson 4: one round of regrets makes the next plan', async ({ page }) => {
  await open(page);
  const rows = page.locator('#match-rows td');
  await expect(rows).toHaveText(['0', '0', '20', '0', '0', '20', '0', '0', '20']);

  // I draw rock and they draw paper.
  await chance(page, [0.1, 0.3]);
  await page.getByRole('button', { name: 'Play 1 round' }).click();
  await expect(page.locator('#match-result')).toHaveText('Round 1: you play rock. They play paper. You lose 1 chip.');
  await expect(rows).toHaveText(['0', '0', '0', '+1', '1', '20', '+2', '2', '40']);
  await expect(page.locator('#match-verdict')).toHaveText(
    'After 1 round, you are 1 chip down. Regret above 0: paper and scissors. So you play only those next.');
});

test('lesson 4: regrets add up, and below 0 counts as 0', async ({ page }) => {
  await open(page);
  const rows = page.locator('#match-rows td');
  // They always draw scissors. I draw scissors once, and then the plan is all rock.
  await chance(page, [0.9]);
  await page.getByRole('button', { name: 'Play 1 round' }).click();
  await expect(rows).toHaveText(['+2', '2', '60', '−1', '0', '0', '0', '0', '0']);
  await page.getByRole('button', { name: 'Play 10 rounds' }).click();
  await expect(rows).toHaveText(['+2', '2', '60', '−31', '0', '0', '−20', '0', '0']);
  await expect(page.locator('#match-verdict')).toHaveText(
    'After 11 rounds, you are 20 chips up. Regret above 0: rock. So you play only rock next.');

  await page.locator('#match').getByRole('button', { name: 'Start again' }).click();
  await expect(rows).toHaveText(['0', '0', '20', '0', '0', '20', '0', '0', '20']);
  await expect(page.locator('#match-result')).toContainText('No rounds yet');
});

// ── Lesson 5 ──────────────────────────────────────────────────────────────────

test('lesson 5: the first two steps are the ones in the working', async ({ page }) => {
  await open(page);
  const rows = page.locator('#learn-rows td');
  const verdict = page.locator('#learn-verdict');
  const step = page.getByRole('button', { name: '1 step', exact: true });
  await expect(verdict).toContainText('wins 0.33 chips');

  await step.click();
  await expect(rows).toHaveText(['+0.33', '60', '20', '15', '0.00', '0', '20', '30', '−0.33', '0', '20', '15']);
  await expect(verdict).toHaveText(
    'After 1 step, the best reply wins 1.00 chips a round from the next plan, and 0.33 from the average.');

  // The average gets worse here, as the text says.
  await step.click();
  await expect(rows).toHaveText(['+0.33', '15', '40', '15', '+1.00', '45', '10', '30', '−2.33', '0', '10', '15']);
  await expect(verdict).toContainText('0.50 from the average');
});

test('lesson 5: the average settles, and the next plan does not', async ({ page }) => {
  await open(page);
  const hundred = page.getByRole('button', { name: '100 steps' });
  for (let n = 0; n < 10; n += 1) await hundred.click();
  await expect(page.locator('#learn-verdict')).toContainText('After 1000 steps');
  await expect(page.locator('#learn-verdict')).toContainText('0.02 from the average');
  const average = await page.locator('#learn-rows td:nth-of-type(3)').allInnerTexts();
  [15, 30, 15].forEach((best, i) => expect(Math.abs(Number(average[i]) - best)).toBeLessThan(1));

  // The last 300 points of each line: how far apart are the highest and the lowest?
  const swing = (line: string) => page.locator(`#learn-chart .series.${line}`).evaluate(node => {
    const heights = node.getAttribute('points')!.split(' ').slice(-300).map(point => Number(point.split(',')[1]));
    return Math.max(...heights) - Math.min(...heights);
  });
  expect(await swing('next')).toBeGreaterThan(100);
  expect(await swing('average')).toBeLessThan(10);

  // That is as far as it goes, until it starts again.
  await expect(hundred).toBeDisabled();
  await page.locator('#learn').getByRole('button', { name: 'Start again' }).click();
  await expect(hundred).toBeEnabled();
  await expect(page.locator('#learn-verdict')).toContainText('No steps yet');
});

test('lesson 5: with equal wins there is nothing to learn', async ({ page }) => {
  await open(page);
  await page.locator('#learn-prize [data-value="1"]').click();
  await page.getByRole('button', { name: '10 steps' }).click();
  await expect(page.locator('#learn-verdict')).toContainText('nothing to learn');
  await expect(page.locator('#learn-rows td:first-of-type')).toHaveText(['0.00', '0.00', '0.00']);

  await page.locator('#learn-prize [data-value="3"]').click();
  await expect(page.locator('#learn-verdict')).toContainText('wins 0.67 chips');
  await expect(page.locator('#learn-rows td:nth-of-type(4)')).toHaveText(['12', '36', '12']);
});
