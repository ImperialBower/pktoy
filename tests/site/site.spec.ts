/** The site as a whole: the front page, and what must be true of every page. */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';
import { GAMES, MOVED, PAGES } from './pages';

test('the front page lists the games in lesson order', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveTitle('pktoy');
  const links = page.locator('#games li a');
  await expect(links).toHaveText(GAMES.map(game => game.name));
  expect(await links.evaluateAll(all => all.map(a => a.getAttribute('href')))).toEqual(GAMES.map(game => game.href));
});

test('the local server makes the browser check for new files', async ({ request }) => {
  // Without this, a browser can mix old and new scripts after a build, and a toy never loads.
  for (const file of ['./', 'mental/math.js', 'shared/lesson.js']) {
    expect((await request.get(file)).headers()['cache-control'], file).toBe('no-cache');
  }
});

test('no game keeps its own copy of a shared helper', () => {
  const www = join(__dirname, '../../www');
  const read = (path: string) => readFileSync(join(www, path), 'utf8');
  const shared = [...read('shared/lesson.js').matchAll(/^export (?:const|function) ([\w$]+)/gm)].map(match => match[1]);
  expect(shared.length).toBeGreaterThan(10);
  for (const game of ['cycle', 'kuhn', 'leduc', 'mental']) {
    const files = readdirSync(join(www, game)).filter(name => name.endsWith('.js'));
    for (const file of files) {
      const own = [...read(`${game}/${file}`).matchAll(/^(?:export )?(?:const|let|function) ([\w$]+)/gm)].map(match => match[1]);
      expect(own.filter(name => shared.includes(name)), `${game}/${file}`).toEqual([]);
    }
  }
});

for (const at of PAGES) {
  const name = at || 'the front page';

  test(`${name} loads all it asks for, from here, and only its own wasm`, async ({ page, baseURL }) => {
    const asked: { url: string; status: number }[] = [];
    page.on('response', response => asked.push({ url: response.url(), status: response.status() }));
    await page.goto('./' + at);
    await page.waitForLoadState('networkidle');

    const remote = asked.filter(one => !one.url.startsWith('data:'));
    expect(remote.filter(one => one.status >= 400)).toEqual([]);
    expect([...new Set(remote.map(one => new URL(one.url).origin))]).toEqual([new URL(baseURL!).origin]);

    const game = at.split('/')[0];
    const own = game ? `/www/${game}/pkg/pktoy_${game}_bg.wasm` : null;
    const wasm = remote.map(one => new URL(one.url).pathname).filter(path => path.endsWith('.wasm'));
    expect(wasm.filter(path => path !== own)).toEqual([]);
  });

  test(`${name} has no dead local link and no old address`, async ({ page, request, baseURL }) => {
    await page.goto('./' + at);
    const hrefs = await page.locator('a[href]').evaluateAll(all => all.map(a => (a as HTMLAnchorElement).href));
    const old = new RegExp(`(imperialbower\\.github\\.io|github\\.com/ImperialBower)/pktoy-(${MOVED.join('|')})\\b`);
    expect(hrefs.filter(href => old.test(href))).toEqual([]);
    if (at) await expect(page.locator('footer a[href="https://github.com/ImperialBower/pktoy"]')).toHaveCount(1);
    for (const href of new Set(hrefs.filter(href => href.startsWith(new URL(baseURL!).origin)))) {
      expect((await request.get(href)).status(), href).toBe(200);
    }
  });
}
