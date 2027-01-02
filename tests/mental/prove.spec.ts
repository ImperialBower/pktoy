/** Lesson 5: a false key opens a card alone, and a proof stops it. */

import { expect, test, type Page } from '@playwright/test';
import { MATH_TEXT, PROVE, PROVE_TEXT } from './parts';

async function open(page: Page): Promise<void> {
  await page.goto('./math.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

/** Turns proofs "On" or "Off". */
const proofs = (page: Page, name: 'On' | 'Off') =>
  page.locator(PROVE.proofs).filter({ hasText: name }).click();

const ask = (page: Page, challenge: number) => page.locator(PROVE.challenge).fill(String(challenge));

/** The texts of both checks for three challenges. */
const CHECKS: Record<number, [string, string]> = {
  1: [
    'Seat 0 shows 23, then answers 176. Check: 430 and 430 are equal. The key is good.',
    'Seat 1 shows 402, then answers 163. Check: 170 and 172 are not equal. The key is refused.',
  ],
  5: [
    'Seat 0 shows 23, then answers 204. Check: 47 and 47 are equal. The key is good.',
    'Seat 1 shows 402, then answers 207. Check: 206 and 71 are not equal. The key is refused.',
  ],
  232: [
    'Seat 0 shows 23, then answers 162. Check: 276 and 276 are equal. The key is good.',
    'Seat 1 shows 402, then answers 141. Check: 121 and 49 are not equal. The key is refused.',
  ],
};

/** The page shows this challenge, and both checks for it. */
async function expectChecks(page: Page, challenge: number): Promise<void> {
  await expect(page.locator(PROVE.challengeValue)).toHaveText(String(challenge));
  for (const seat of [0, 1]) {
    await expect(page.locator(PROVE.checks[seat]), `seat ${seat}`).toHaveText(CHECKS[challenge][seat]);
  }
}

test('D-6: with proofs off seat 1 opens the King alone, and with proofs on its key fails', async ({ page }) => {
  await open(page);
  await expect(page.locator(PROVE.proofs)).toHaveText(['Off', 'On']);
  await expect(page.locator(PROVE.proofs).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(PROVE.seats[0])).toContainText(/\b7\b.*\b39\b/);
  await expect(page.locator(PROVE.seats[1])).toContainText(/\b11\b.*\b256\b/);
  await expect(page.locator(PROVE.joint)).toHaveText('177');
  await expect(page.locator(PROVE.masked)).toHaveText(['(134, 441)']);
  await expect(page.locator(PROVE.opened)).toHaveText(PROVE_TEXT.opened);
  await expect(page.locator(PROVE.on)).toBeHidden();

  await proofs(page, 'On');
  await expectChecks(page, 5);
  await expect(page.locator(PROVE.off)).toBeHidden();
  await expect(page.locator(PROVE.on)).toContainText(PROVE_TEXT.noJoint);

  await page.locator(PROVE.all).click();
  await expect(page.locator(PROVE.count)).toHaveText(PROVE_TEXT.count);
  // A screen reader says what seat 1 gets, and the count.
  for (const part of [PROVE.checks[1], PROVE.count]) {
    await expect(page.locator(part)).toHaveAttribute('role', 'status');
  }
});

test('each challenge asks again, and the count stays', async ({ page }) => {
  await open(page);
  await proofs(page, 'On');
  await page.locator(PROVE.all).click();
  for (const challenge of [1, 232]) {
    await ask(page, challenge);
    await expectChecks(page, challenge);
    await expect(page.locator(PROVE.count)).toHaveText(PROVE_TEXT.count);
  }
});

test('proofs off again brings the King back and clears the count', async ({ page }) => {
  await open(page);
  await proofs(page, 'On');
  await ask(page, 1);
  await page.locator(PROVE.all).click();
  await expect(page.locator(PROVE.count)).toHaveText(PROVE_TEXT.count);

  await proofs(page, 'Off');
  await expect(page.locator(PROVE.opened)).toBeVisible();
  await expect(page.locator(PROVE.opened)).toHaveText(PROVE_TEXT.opened);
  await expect(page.locator(PROVE.on)).toBeHidden();

  // The slider did not move, so the checks are for the same challenge.
  await proofs(page, 'On');
  await expect(page.locator(PROVE.count)).toHaveText('');
  await expectChecks(page, 1);
});

test('a second press of "On" keeps the count', async ({ page }) => {
  await open(page);
  await proofs(page, 'On');
  await page.locator(PROVE.all).click();
  await proofs(page, 'On');
  await expect(page.locator(PROVE.count)).toHaveText(PROVE_TEXT.count);
  await expectChecks(page, 5);
});

test("seat 1's check is written after it shows, so that a screen reader says it", async ({ page }) => {
  await open(page);
  const check = page.locator(PROVE.checks[1]);
  for (let round = 0; round < 2; round++) {
    await expect(check).toHaveText('');
    // Right after the click the place is there, and still empty.
    const text = await page.locator(PROVE.proofs).last().evaluate((button: HTMLElement, selector) => {
      button.click();
      return document.querySelector<HTMLElement>(selector)!.textContent;
    }, PROVE.checks[1]);
    expect(text).toBe('');
    await expect(check).toBeVisible();
    await expect(check).toHaveText(CHECKS[5][1]);
    await proofs(page, 'Off');
  }
});

test('the slider has only the challenges that Rust takes', async ({ page }) => {
  await open(page);
  const slider = page.locator(PROVE.challenge);
  await expect(slider).toHaveAttribute('min', '1');
  await expect(slider).toHaveAttribute('max', '232');
  await expect(slider).toHaveValue('5');
});

test('an error from Rust stands in place of the checks', async ({ page }) => {
  // A module in place of the real one: it refuses challenge 6 only.
  const forge = {
    honest: { secret: 7, public: 39 }, chosen: 11, false_key: 256, joint: 177, masked: [1, 2], value: 64, card: 'K',
  };
  const check = { commitment: 1, response: 2, left: 3, right: 3, accepted: true };
  await page.route('**/pkg/pktoy_mental.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `export default async function init() {}
      export const AppInfo = { version: () => 'stub' };
      export const ProofTable = {
        forge: () => ${JSON.stringify(JSON.stringify(forge))},
        ask(challenge) {
          if (challenge === 6) throw new Error('malformed input');
          return ${JSON.stringify(JSON.stringify([check, { ...check, right: 4, accepted: false }]))};
        },
        ask_all: () => '{"asked":232,"passed":[232,0]}',
      };`,
  }));
  await open(page);
  await proofs(page, 'On');
  await expect(page.locator(PROVE.answers)).toBeVisible();

  await ask(page, 6);
  await expect(page.locator(PROVE.message)).toContainText('malformed input');
  await expect(page.locator(PROVE.answers)).toBeHidden();
  await expect(page.locator(PROVE.challenge)).toBeVisible();

  // The next good challenge brings the checks back, with no message.
  await ask(page, 7);
  await expect(page.locator(PROVE.message)).toHaveText('');
  await expect(page.locator(PROVE.answers)).toBeVisible();
});

test('with no WebAssembly, the words of Lesson 5 stay', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./math.html');

  await expect(page.locator(PROVE.status)).toContainText(MATH_TEXT.notLoaded);
  await expect(page.locator(PROVE.body)).toBeHidden();
  await expect(page.locator(PROVE.reason)).toBeVisible();
  // The guess needs no WebAssembly.
  const guess = (name: string) => page.locator(PROVE.guess).filter({ hasText: name }).click();
  await guess(PROVE_TEXT.wrongGuess);
  await expect(page.locator(PROVE.guessReply)).toHaveText(MATH_TEXT.wrong);
  await guess(PROVE_TEXT.rightGuess);
  await expect(page.locator(PROVE.guessReply)).toHaveText(MATH_TEXT.right);
});

test('no sideways scroll at 320 px with proofs on and the count shown', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);

  await proofs(page, 'On');
  await page.locator(PROVE.all).click();
  await expect(page.locator(PROVE.count)).toHaveText(PROVE_TEXT.count);
  expect(await overflow()).toBeLessThanOrEqual(0);
});
