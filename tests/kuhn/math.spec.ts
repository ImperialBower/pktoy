/**
 * The math page: the shell, the links both ways, and one group per lesson.
 *
 * Move a control, then read the number `pkcore` gives back.
 */

import { test, expect, type Page } from '@playwright/test';
import { waitForBoot } from './helpers';

async function openMath(page: Page): Promise<void> {
  await page.goto('./math.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

/** Bar values in a toy, by action name. */
function value(page: Page, lesson: string, action: string) {
  return page.locator(`${lesson} .bar-row[data-action="${action}"] .bar-value`);
}

// ── Shell ─────────────────────────────────────────────────────────────────────

test('the page loads with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));

  await openMath(page);
  await expect(page.locator('.lesson')).toHaveCount(7);
  await expect(page.locator('.toy-body:visible')).toHaveCount(7);
  expect(errors).toEqual([]);
});

test('the trainer and the math page link to each other', async ({ page }) => {
  await page.goto('./');
  await waitForBoot(page);
  await page.getByRole('link', { name: 'Learn the math' }).click();
  await expect(page).toHaveURL(/\/math\.html$/);
  await page.getByRole('link', { name: 'Back to the trainer' }).click();
  await waitForBoot(page);
});

test('the contents list goes to each lesson', async ({ page }) => {
  await openMath(page);
  for (const id of ['size', 'value', 'bluff', 'why', 'family', 'leaks', 'learn']) {
    await page.locator(`nav a[href="#${id}"]`).click();
    await expect(page.locator(`#${id} h2`)).toBeInViewport();
  }
});

test('links that leave the site are marked noopener', async ({ page }) => {
  await openMath(page);
  const links = page.locator('a[href^="http"]');
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all()) await expect(link).toHaveAttribute('rel', /noopener/);
});

test('each derivation starts closed', async ({ page }) => {
  await openMath(page);
  await expect(page.locator('.lesson details')).toHaveCount(7);
  await expect(page.locator('.lesson details[open]')).toHaveCount(0);
});

test('without WASM the text stays and each toy says it failed', async ({ page }) => {
  await page.route('**/*.wasm', route => route.abort());
  await page.goto('./math.html');
  await expect(page.locator('.toy-status:visible')).toHaveCount(7);
  for (const status of await page.locator('.toy-status').all()) {
    await expect(status).toContainText('could not load');
  }
  await expect(page.locator('#bluff .reason')).toBeVisible();
});

for (const width of [360, 320]) {
  test(`no sideways scroll at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await openMath(page);
    await page.locator('#group-toggle').click();
    for (const details of await page.locator('.lesson details').all()) await details.locator('summary').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

// ── Resources ─────────────────────────────────────────────────────────────────

test('each lesson ends with something to read next', async ({ page }) => {
  await openMath(page);
  for (const lesson of await page.locator('.lesson').all()) {
    const links = lesson.locator('.read-more a');
    expect([1, 2]).toContain(await links.count());
  }
});

test('the reading list has every resource once, and every link is safe', async ({ page }) => {
  await openMath(page);
  await page.locator('nav a[href="#resources"]').click();
  await expect(page.locator('#resources h2')).toBeInViewport();

  const hrefs = (selector: string) =>
    page.locator(selector).evaluateAll(links => links.map(a => a.getAttribute('href')!));
  const listed = await hrefs('#resources a');
  expect(listed).toHaveLength(18);
  expect(new Set(listed).size).toBe(18);
  // `../` is another game of this site; tests/site checks that it opens.
  expect(listed.filter(href => !/^(https:\/\/|\.\.\/)/.test(href))).toEqual([]);
  for (const href of await hrefs('.read-more a')) expect(listed).toContain(href);
});

// ── Guesses ───────────────────────────────────────────────────────────────────

test('a guess gets an answer, and can be changed', async ({ page }) => {
  await openMath(page);
  const size = page.locator('#size .guess');
  await size.getByRole('button', { name: '12', exact: true }).click();
  await expect(size.locator('.guess-reply')).toContainText('Not quite');
  await size.getByRole('button', { name: '30', exact: true }).click();
  await expect(size.locator('.guess-reply')).toContainText('Yes');
  await expect(size.getByRole('button', { name: '30', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(size.getByRole('button', { name: '12', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

// ── Lesson 1: size ────────────────────────────────────────────────────────────

test.describe('lesson 1, the tree', () => {
  test('counts the endings', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#tree-count')).toContainText('6 deals × 5 lines = 30 endings');
  });

  test('the counting shows the same six deals as the game, as cards', async ({ page }) => {
    await openMath(page);
    await page.locator('#size summary').click();
    const deals = page.locator('#size .deals li');
    await expect(deals).toHaveCount(6);
    await expect(deals.first()).toBeVisible();

    const drawn = await deals.evaluateAll(items =>
      items.map(li => [...li.querySelectorAll('.card')].map(c => c.textContent).join(',')));
    const dealt = await page.locator('#tree-deal option').evaluateAll(options =>
      options.map(o => (o as HTMLOptionElement).value));
    expect(drawn.sort()).toEqual(dealt.sort());
  });

  test('walks a line to its payoff', async ({ page }) => {
    await openMath(page);
    await page.locator('#tree-deal').selectOption('J,K');
    const actions = page.locator('#tree-actions');
    const status = page.locator('#tree-status');

    await expect(status).toContainText('P0 holds J');
    await expect(status).toContainText('P1 could hold Q or K');
    await actions.getByRole('button', { name: 'Check' }).click();
    await expect(status).toContainText('P0 could hold J or Q');
    await actions.getByRole('button', { name: 'Bet' }).click();
    await actions.getByRole('button', { name: 'Call' }).click();
    await expect(status).toContainText('P1 wins 2 chips');

    await page.locator('#size').getByRole('button', { name: 'Start again' }).click();
    await expect(status).toContainText('P0 holds J');
  });

  test('a click on the drawing goes to that ending', async ({ page }) => {
    await openMath(page);
    await page.locator('#tree-deal').selectOption('K,Q');
    await page.locator('#tree-svg [data-history="Bet,Fold"]').click();
    await expect(page.locator('#tree-status')).toContainText('P0 wins 1 chip');
  });

  test('folds 24 spots into 12 decisions', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#group-count')).toContainText('24');
    await expect(page.locator('#group-body .tile')).toHaveCount(24);
    await page.locator('#group-toggle').click();
    await expect(page.locator('#group-count')).toContainText('12');
    await expect(page.locator('#group-body .tile')).toHaveCount(12);
  });
});

// ── Lesson 2: value ───────────────────────────────────────────────────────────

test.describe('lesson 2, the value of a spot', () => {
  test('starts at the worked example', async ({ page }) => {
    await openMath(page);
    await expect(value(page, '#value', 'Fold')).toHaveText('−1.00');
    await expect(value(page, '#value', 'Call')).toHaveText('−0.67');
    await expect(page.locator('#value-verdict')).toContainText('Call is better');
  });

  test('more bluffs make a call worth more', async ({ page }) => {
    await openMath(page);
    await page.locator('#value').getByLabel('P0 opens with J').fill('60');
    await expect(value(page, '#value', 'Call')).toHaveText('0.00');
    await page.locator('#value').getByLabel('P0 opens with J').fill('0');
    await expect(value(page, '#value', 'Call')).toHaveText('−2.00');
    await expect(page.locator('#value-verdict')).toContainText('Fold is better');
  });

  test('a spot nobody reaches has no value', async ({ page }) => {
    await openMath(page);
    await page.locator('#value').getByLabel('P0 opens with J').fill('0');
    await page.locator('#value').getByLabel('P0 opens with K').fill('0');
    await expect(page.locator('#value-verdict')).toContainText('never gets here');
    await expect(value(page, '#value', 'Call')).toHaveText('–');
  });

  test('each spot shows the choices that change its value', async ({ page }) => {
    await openMath(page);
    const sliders = page.locator('#value-sliders input');
    for (const [history, count, actions] of [
      ['', 5, ['Check', 'Bet']],
      ['Check', 4, ['Check', 'Bet']],
      ['Bet', 2, ['Fold', 'Call']],
      ['Check,Bet', 2, ['Fold', 'Call']],
    ] as const) {
      await page.locator('#value-spot').selectOption(history);
      await expect(sliders).toHaveCount(count);
      await expect(page.locator('#value .bar-name')).toHaveText([...actions]);
    }
  });

  test('a slider works from the keyboard', async ({ page }) => {
    await openMath(page);
    const jack = page.locator('#value').getByLabel('P0 opens with J');
    await jack.focus();
    await page.keyboard.press('Home');
    await expect(jack).toHaveValue('0');
    await expect(value(page, '#value', 'Call')).toHaveText('−2.00');
  });
});

// ── Lesson 3: the price of a bluff ────────────────────────────────────────────

test.describe('lesson 3, the price of a bluff', () => {
  test('one bluff in four bets makes the call even', async ({ page }) => {
    await openMath(page);
    const share = page.getByLabel('Share of bets that are bluffs');
    const verdict = page.locator('#bluff-verdict');

    await share.fill('15');
    await expect(page.locator('#bluff .slider-value')).toHaveText('1/4');
    await expect(value(page, '#bluff', 'Call')).toHaveText('−1.00');
    await expect(verdict).toContainText('worth the same');

    await share.fill('14');
    await expect(verdict).toContainText('Fold is better');
    await share.fill('16');
    await expect(verdict).toContainText('Call is better');
  });

  test('the ends of the slider are all value and all bluff', async ({ page }) => {
    await openMath(page);
    const share = page.getByLabel('Share of bets that are bluffs');
    await share.fill('0');
    await expect(value(page, '#bluff', 'Call')).toHaveText('−2.00');
    await share.fill('60');
    await expect(value(page, '#bluff', 'Call')).toHaveText('+2.00');
  });

  test('a click on the chart moves the slider', async ({ page }) => {
    await openMath(page);
    const chart = page.locator('#bluff-chart');
    await chart.scrollIntoViewIfNeeded();
    const box = (await chart.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    const share = Number(await page.getByLabel('Share of bets that are bluffs').inputValue());
    expect(share).toBeGreaterThan(20);
    expect(share).toBeLessThan(40);
  });
});

// ── Lesson 4: why 1/3 ─────────────────────────────────────────────────────────

test.describe('lesson 4, why exactly 1/3', () => {
  async function play(page: Page, bluff: number, call: number): Promise<void> {
    await page.getByLabel('Your Jack bluffs after a check').fill(String(bluff));
    await page.getByLabel('Your Queen calls a bet').fill(String(call));
  }

  test('P0 earns least when both are 1/3', async ({ page }) => {
    await openMath(page);
    await play(page, 20, 20);
    await expect(page.locator('#why-best')).toHaveText('−0.0556');
    await expect(page.locator('#why-verdict')).toContainText('P0 cannot do better');

    for (const [bluff, call, best] of [
      [0, 20, '+0.0556'],
      [20, 60, '+0.0556'],
      [20, 0, '+0.1111'],
      [19, 20, '−0.0500'],
    ] as const) {
      await play(page, bluff, call);
      await expect(page.locator('#why-best')).toHaveText(best);
    }
  });

  test('says how P0 uses each mistake', async ({ page }) => {
    await openMath(page);
    const verdict = page.locator('#why-verdict');
    await play(page, 0, 0);
    await expect(verdict).toContainText('P0 bets every Jack');
    await expect(verdict).toContainText('P0 folds every Queen');
    await play(page, 60, 60);
    await expect(verdict).toContainText('P0 never bets a Jack');
    await expect(verdict).toContainText('P0 calls with every Queen');
  });

  test('each chart moves its own slider', async ({ page }) => {
    await openMath(page);
    await play(page, 0, 0);
    const chart = page.locator('#why-call-chart');
    await chart.scrollIntoViewIfNeeded();
    const box = (await chart.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    expect(Number(await page.getByLabel('Your Queen calls a bet').inputValue())).toBeGreaterThan(20);
    await expect(page.getByLabel('Your Jack bluffs after a check')).toHaveValue('0');
  });
});

// ── Lesson 5: the alpha family ────────────────────────────────────────────────

test.describe('lesson 5, more than one right answer', () => {
  test('every alpha is worth the same', async ({ page }) => {
    await openMath(page);
    for (const alpha of ['0', '5', '12']) {
      await page.getByRole('slider', { name: 'Alpha' }).fill(alpha);
      await expect(page.locator('#family-value')).toHaveText('−0.0556');
    }
  });

  test('the King and the Queen follow the Jack', async ({ page }) => {
    await openMath(page);
    const chances = page.locator('#family-chances .bar-value');
    await page.getByRole('slider', { name: 'Alpha' }).fill('0');
    await expect(chances).toHaveText(['0', '0', '1/3']);
    await page.getByRole('slider', { name: 'Alpha' }).fill('6');
    await expect(chances).toHaveText(['1/6', '1/2', '1/2']);
    await page.getByRole('slider', { name: 'Alpha' }).fill('12');
    await expect(chances).toHaveText(['1/3', '1', '2/3']);
  });

  test('a Queen that does not keep up costs P0', async ({ page }) => {
    await openMath(page);
    await page.getByRole('checkbox', { name: 'The Queen keeps up' }).uncheck();
    await page.getByRole('slider', { name: 'Alpha' }).fill('0');
    await expect(page.locator('#family-value')).toHaveText('−0.0556');
    await page.getByRole('slider', { name: 'Alpha' }).fill('12');
    await expect(page.locator('#family-value')).toHaveText('−0.1667');
    await expect(page.locator('#family-chances .bar-value')).toHaveText(['1/3', '1', '1/3']);
    await expect(page.locator('#family-verdict')).toContainText('bluffs with every Jack');
  });
});

// ── Lesson 6: break it ────────────────────────────────────────────────────────

test.describe('lesson 6, break it', () => {
  const cell = (page: Page, player: string, column: string) =>
    page.locator(`#leaks-table tr[data-player="${player}"] [data-column="${column}"]`);

  test('starts at a perfect plan', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#leaks input[type="range"]')).toHaveCount(12);
    await expect(page.locator('#leaks-gap')).toHaveText('0.0000');
    await expect(page.locator('#leaks-verdict')).toContainText('perfect');
    await expect(page.locator('#leaks-replies li')).toHaveCount(0);
  });

  test('each preset has its price', async ({ page }) => {
    await openMath(page);
    for (const [name, now, p0, p1, gap] of [
      ['P1’s Jack never bluffs', '−0.0556', '+0.0556', '+0.0556', '0.1111'],
      ['P1’s Queen always calls', '−0.0556', '+0.0556', '+0.0556', '0.1111'],
      ['P1’s Queen never calls', '−0.0556', '+0.1111', '+0.0556', '0.1667'],
      ['P0’s Jack never bluffs', '−0.0556', '−0.0556', '+0.1111', '0.0556'],
      ['Flip a coin every time', '+0.1250', '+0.5000', '+0.4167', '0.9167'],
      ['Perfect play', '−0.0556', '−0.0556', '+0.0556', '0.0000'],
    ]) {
      const preset = page.locator('#leaks-presets').getByRole('button', { name, exact: true });
      await preset.click();
      await expect(preset).toHaveAttribute('aria-pressed', 'true');
      await expect(cell(page, 'P0', 'now')).toHaveText(now);
      await expect(cell(page, 'P0', 'best')).toHaveText(p0);
      await expect(cell(page, 'P1', 'best')).toHaveText(p1);
      await expect(page.locator('#leaks-gap')).toHaveText(gap);
    }
  });

  test('spells out the best reply', async ({ page }) => {
    await openMath(page);
    await page.getByRole('button', { name: 'P1’s Queen never calls' }).click();
    const p0 = page.locator('#leaks-replies [data-player="P0"]');
    await expect(p0).toContainText('P0 opens with J: always bet. Now: 1/3.');
    await expect(page.locator('#leaks-replies [data-player="P1"]')).toContainText('nothing to change');
  });

  test('following the advice closes that player’s side of the gap', async ({ page }) => {
    await openMath(page);
    await page.getByRole('button', { name: 'Flip a coin every time' }).click();
    for (const line of await page.locator('#leaks-replies [data-player="P0"] li').allTextContents()) {
      const [, label, word] = line.match(/^(.+): (always|never)/)!;
      await page.locator('#leaks').getByLabel(label).fill(word === 'always' ? '60' : '0');
    }
    await expect(cell(page, 'P0', 'now')).toHaveText('+0.5000');
    await expect(cell(page, 'P0', 'missing')).toHaveText('0.0000');
    await expect(page.locator('#leaks-replies [data-player="P0"]')).toContainText('nothing to change');
  });

  test('the address keeps the plan', async ({ page }) => {
    await openMath(page);
    await page.locator('#leaks').getByLabel('P1 after a check with J').fill('0');
    await page.locator('#leaks').getByLabel('P0 opens with Q').fill('15');
    await expect(page).toHaveURL(/#mix=20,15,60,0,0,60,0,20,60,0,40,60$/);

    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    await expect(page.locator('#leaks').getByLabel('P0 opens with Q')).toHaveValue('15');
    await expect(page.locator('#leaks').getByLabel('P1 after a check with J')).toHaveValue('0');
    await expect(page.locator('#leaks h2')).toBeInViewport();
  });

  for (const bad of ['1,2,3', '99,0,0,0,0,0,0,0,0,0,0,0', 'a,0,0,0,0,0,0,0,0,0,0,0', ',,,,,,,,,,,']) {
    test(`a bad address is ignored: ${bad}`, async ({ page }) => {
      await page.goto('./math.html#mix=' + bad);
      await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
      await expect(page.locator('#leaks-gap')).toHaveText('0.0000');
    });
  }
});

// ── Lesson 7: learn it ────────────────────────────────────────────────────────

test.describe('lesson 7, how a computer learns it', () => {
  const run = (page: Page, name: string) => page.locator('#learn-steps').getByRole('button', { name, exact: true }).click();
  const row = (page: Page, moment: string, card: string) =>
    page.locator(`#learn-table tr[data-history="${moment}"][data-card="${card}"] td`);

  test('starts with coin flips', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#learn-count')).toHaveText('0');
    await expect(page.locator('#learn-gap')).toHaveText('0.9167');
    await expect(page.locator('#learn-verdict')).toContainText('flips a coin');
    await expect(page.locator('#learn-table tr[data-card]')).toHaveCount(12);
    await expect(row(page, '', 'J')).toHaveText(['0.00', '0.00', '0.50', '0.50']);
  });

  test('one step fills in the regrets', async ({ page }) => {
    await openMath(page);
    await run(page, '1 step');
    await expect(page.locator('#learn-count')).toHaveText('1');
    // Regret to fold, regret to call, the next play, the average so far.
    await expect(row(page, 'Bet', 'K')).toHaveText(['−0.25', '+0.25', '1.00', '0.50']);
  });

  test('the average gets close to perfect and the play in use does not', async ({ page }) => {
    await openMath(page);
    await run(page, '1,000 steps');
    await expect(page.locator('#learn-count')).toHaveText('1,000');
    expect(Number(await page.locator('#learn-gap').textContent())).toBeLessThan(0.02);
    expect(Number(await page.locator('#learn-now-gap').textContent())).toBeGreaterThan(0.1);
    await expect(page.locator('#learn-verdict')).toContainText('close to perfect');
    // P1 has one perfect plan: the Jack bluffs 1/3 of the time.
    expect(Number(await row(page, 'Check', 'J').nth(3).textContent())).toBeCloseTo(1 / 3, 1);
  });

  test('small steps add up to one big step', async ({ page }) => {
    await openMath(page);
    for (let i = 0; i < 10; i++) await run(page, '10 steps');
    const slow = await page.locator('#learn-table').innerText();
    await page.locator('#learn-steps').getByRole('button', { name: 'Start again' }).click();
    await expect(page.locator('#learn-count')).toHaveText('0');
    await run(page, '100 steps');
    expect(await page.locator('#learn-table').innerText()).toBe(slow);
  });

  test('the charts follow the chosen decision', async ({ page }) => {
    await openMath(page);
    await run(page, '100 steps');
    const line = page.locator('#learn-mix-chart .series.passive');
    const before = await line.getAttribute('points');
    await page.locator('#learn-decision').selectOption({ label: 'P0 opens with K' });
    expect(await line.getAttribute('points')).not.toBe(before);
    await expect(page.locator('#learn-gap-chart .series')).toHaveCount(2);
  });

  test('pointing at a chart reads out that step', async ({ page }) => {
    await openMath(page);
    await run(page, '100 steps');
    const chart = page.locator('#learn-gap-chart');
    await chart.scrollIntoViewIfNeeded();
    const box = (await chart.boundingBox())!;
    await page.mouse.move(box.x + box.width * (38 / 360), box.y + box.height / 2);
    await expect(page.locator('#learn-readout')).toContainText('Step 0:');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 40);
    await expect(page.locator('#learn-readout')).toContainText('Step 100:');
  });

  test('stops at 10,000 steps, and gets there fast', async ({ page }) => {
    await openMath(page);
    const thousand = page.locator('#learn-steps').getByRole('button', { name: '1,000 steps' });
    const slowest = await thousand.evaluate((button: HTMLButtonElement) => {
      let worst = 0;
      for (let i = 0; i < 10; i++) {
        const start = performance.now();
        button.click();
        worst = Math.max(worst, performance.now() - start);
      }
      return worst;
    });
    await expect(page.locator('#learn-count')).toHaveText('10,000');
    await expect(thousand).toBeDisabled();
    await expect(page.locator('#learn-verdict')).toContainText('close to perfect');
    // The goal is 100 ms. The slack is for a busy test machine.
    expect(slowest).toBeLessThan(500);
    console.log(`slowest 1,000 steps: ${slowest.toFixed(1)} ms`);
  });
});
