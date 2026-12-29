/** The pages that the old repositories serve: each sends a reader to the same place here. */

import { expect, test } from '@playwright/test';

const NEW = 'https://imperialbower.github.io/pktoy/';

for (const game of ['cycle', 'kuhn', 'leduc']) {
  for (const [file, hash] of [['index.html', ''], ['math.html', '#leaks'], ['math.html', '#mix=0.2']]) {
    const target = `${NEW}${game}/${file === 'index.html' ? '' : file}${hash}`;
    test(`the old ${game}/${file}${hash} goes to ${target}`, async ({ page }) => {
      await page.route(NEW + '**', route => route.fulfill({ contentType: 'text/html', body: 'here' }));
      await page.goto(`/redirects/${game}/${file}${hash}`);
      await expect(page).toHaveURL(target);
      await expect(page.locator('body')).toHaveText('here');
    });
  }
}
