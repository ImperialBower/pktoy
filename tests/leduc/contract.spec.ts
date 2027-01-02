import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { PARTS } from './parts';

const read = (...file: string[]) => readFileSync(path.join(__dirname, ...file), 'utf8');

test('LAB.md and parts.ts name the same parts', () => {
  const listed = read('LAB.md').split('## The parts')[1].split('\n## ')[0];
  const named = [...listed.matchAll(/^\| `([\w-]+)` \|/gm)].map(match => match[1]);
  expect(named.sort()).toEqual(Object.keys(PARTS).sort());
});

test('the lab specs know nothing about the page', () => {
  const others = ['math.spec.ts', 'methods.spec.ts', 'walks.spec.ts', 'contract.spec.ts'];
  const specs = readdirSync(__dirname).filter(file => file.endsWith('.spec.ts') && !others.includes(file));
  expect(specs.length).toBeGreaterThan(0);
  for (const file of [...specs, 'helpers.ts']) {
    const found = read(file).match(/\.goto\(|\.locator\(|waitForTimeout|@playwright\/test|['"`][#.][a-z][^'"`]*/g) ?? [];
    expect(found, file).toEqual([]);
  }
});
