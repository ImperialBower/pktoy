import type { Page } from '@playwright/test';

/** Makes `Math.random` give these numbers in turn, then the last one for ever. */
export async function chance(page: Page, numbers: number[]): Promise<void> {
  await page.evaluate(values => {
    let next = 0;
    Math.random = () => values[Math.min(next++, values.length - 1)];
  }, numbers);
}
