import { expect, type Page } from '@playwright/test';

/** The deck, in the order pkcore lists it. */
const DECK = [...'JJQQKK'];

/**
 * Numbers for `Math.random`, in the order the page asks for them: the deal,
 * then each opponent action and the public card as they come up.
 */
export const rand = {
  /** Deals `private`, such as 'QK': player 0's card, then player 1's. */
  deal(cards: string): number {
    const first = DECK.indexOf(cards[0]);
    const second = DECK.findIndex((card, index) => card === cards[1] && index !== first);
    const deal = first * 5 + (second < first ? second : second - 1);
    return (deal + 0.5) / 30;
  },
  /** Turns up `rank` after the deal `cards`. */
  reveal(cards: string, rank: string): number {
    const left = [...DECK];
    for (const card of cards) left.splice(left.indexOf(card), 1);
    return (left.indexOf(rank) + 0.5) / 4;
  },
  /** Makes the random opponent, who must check or bet, do that. */
  open(action: 'Check' | 'Bet'): number {
    return action === 'Check' ? 0.25 : 0.75;
  },
  /** Makes the random opponent, who faces a first bet, do that. */
  facingBet(action: 'Fold' | 'Call' | 'Raise'): number {
    return (['Fold', 'Call', 'Raise'].indexOf(action) + 0.5) / 3;
  },
};

/** Replaces `Math.random` with these numbers. The last one repeats. */
export async function mockRandom(page: Page, values: number[]): Promise<void> {
  await page.addInitScript((vals: number[]) => {
    let index = 0;
    Math.random = () => vals[Math.min(index++, vals.length - 1)];
  }, values);
}

export async function open(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('#btn-deal')).toBeEnabled({ timeout: 10_000 });
}

/** Opens the page in a seat with these random numbers, and deals. */
export async function dealAs(page: Page, seat: 0 | 1, values: number[]): Promise<void> {
  await mockRandom(page, values);
  await open(page);
  if (seat === 1) await page.click('#role-p1');
  await page.click('#btn-deal');
}

/** Clicks each action when it is my turn. */
export async function act(page: Page, ...actions: string[]): Promise<void> {
  for (const action of actions) await page.click('#btn-' + action.toLowerCase());
}

export async function expectScore(
  page: Page,
  score: { wins?: number; losses?: number; splits?: number; chips: string },
): Promise<void> {
  await expect(page.locator('#btn-deal')).toHaveText('Deal Again');
  await expect(page.locator('#sc-wins')).toHaveText(String(score.wins ?? 0));
  await expect(page.locator('#sc-losses')).toHaveText(String(score.losses ?? 0));
  await expect(page.locator('#sc-splits')).toHaveText(String(score.splits ?? 0));
  await expect(page.locator('#sc-chips')).toHaveText(score.chips);
}
