/**
 * Every page looks the same as before. `make look-baseline` takes the pictures
 * and `make look-check` compares. Pictures differ from one computer to the
 * next, so they are not kept in git, and CI does not run this.
 */

import { expect, test } from '@playwright/test';
import { PAGES } from './pages';

for (const at of PAGES) {
  for (const width of [1280, 320]) {
    test(`${at || 'the front page'} at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('./' + at);
      await page.waitForLoadState('networkidle');
      // A new version number is not a new look.
      await page.locator('#version, #app-version').evaluateAll(all => {
        for (const node of all) node.textContent = node.textContent!.replace(/\d+\.\d+\.\d+/, '0.0.0');
      });
      await expect(page).toHaveScreenshot({ fullPage: true, maxDiffPixels: 0, threshold: 0 });
    });
  }
}
