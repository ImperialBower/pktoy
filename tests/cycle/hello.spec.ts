import { expect, test } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';

const manifest = readFileSync(path.join(__dirname, '..', '..', 'Cargo.toml'), 'utf8');
const field = (name: string) => manifest.match(new RegExp(`^${name} = "(.+)"`, 'm'))![1];

test('the page shows its crate version, and asks no other origin for anything', async ({ page, baseURL }) => {
  const origins = new Set<string>();
  page.on('request', request => origins.add(new URL(request.url()).origin));

  await page.goto('./');

  await expect(page).toHaveTitle('The Three-Card Cycle');
  await expect(page.locator('#version')).toHaveText(field('version'));
  expect([...origins]).toEqual([new URL(baseURL!).origin]);
});
