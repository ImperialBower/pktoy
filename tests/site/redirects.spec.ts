/** The pages that the old repositories serve: each sends a reader to the same place here. */

import { expect, test } from '@playwright/test';

/** What an old link has after its file name. All of it must come along. */
const OLD_LINKS = [
  ['index.html', ''],
  ['index.html', '?from=old'],
  ['math.html', '#leaks'],
  ['math.html', '#mix=0.2'],
  ['math.html', '?from=old#leaks'],
];

const NEW = 'https://imperialbower.github.io/pktoy/';

for (const game of ['cycle', 'kuhn', 'leduc']) {
  for (const [file, tail] of OLD_LINKS) {
    const target = `${NEW}${game}/${file === 'index.html' ? '' : file}${tail}`;
    test(`the old ${game}/${file}${tail} goes to ${target}`, async ({ page }) => {
      await page.route(NEW + '**', route => route.fulfill({ contentType: 'text/html', body: 'here' }));
      await page.goto(`/redirects/${game}/${file}${tail}`);
      await expect(page).toHaveURL(target);
      await expect(page.locator('body')).toHaveText('here');
    });
  }
}
