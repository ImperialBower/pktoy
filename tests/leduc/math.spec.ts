/**
 * The math page: the shell, the links both ways, and one group per lesson.
 *
 * Move a control, then read the number `pkcore` gives back.
 */

import { test, expect, type Locator, type Page } from '@playwright/test';

const LESSONS = ['size', 'card', 'odds', 'mix', 'worth', 'leaks', 'learn'];
const CARDS = ['J', 'Q', 'K'];
const SPOTS = ['', 'Check', 'Bet', 'Check,Bet', 'Bet,Raise', 'Check,Bet,Raise'];
/** Lanctot et al. 2017, for P0. */
const PUBLISHED_VALUE = -0.085606;

async function openMath(page: Page): Promise<void> {
  await page.goto('./math.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

/** A bar value in a toy, by the name of its row. */
function bar(page: Page, lesson: string, name: string) {
  return page.locator(`${lesson} .bar-row[data-name="${name}"] .bar-value`);
}

/** A pressed-or-not button in a group, by the value it stands for. */
function choice(page: Page, group: string, value: string) {
  return page.locator(`${group} [data-value="${value}"]`);
}

/** The number in a readout: the page writes a real minus sign. */
async function numberIn(locator: Locator): Promise<number> {
  return Number((await locator.innerText()).replace('−', '-').replace('+', '').replaceAll(',', ''));
}

/** Clicks a chart at a share of its width and height. */
async function clickChart(page: Page, chart: string, across: number, down = 0.5): Promise<void> {
  const box = (await page.locator(chart).boundingBox())!;
  await page.mouse.click(box.x + box.width * across, box.y + box.height * down);
}

// ── Shell ─────────────────────────────────────────────────────────────────────

test('the page loads with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));

  await openMath(page);
  await expect(page.locator('.lesson')).toHaveCount(7);
  await expect(page.locator('.toy-body:visible')).toHaveCount(7);
  await expect(page.locator('.toy-status:visible')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the trainer and the math page link to each other', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Learn the math' }).click();
  await expect(page).toHaveURL(/\/math\.html$/);
  await page.getByRole('link', { name: 'Back to the trainer' }).click();
  await expect(page.locator('#btn-deal')).toBeEnabled({ timeout: 10_000 });
});

test('the contents list goes to each lesson', async ({ page }) => {
  await openMath(page);
  await expect(page.locator('nav ol a')).toHaveCount(LESSONS.length);
  for (const id of LESSONS) {
    await page.locator(`nav a[href="#${id}"]`).click();
    await expect(page.locator(`#${id} h2`)).toBeInViewport();
  }
});

test('a link to a lesson lands on it once the toys are in', async ({ page }) => {
  await page.goto('./math.html#leaks');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#leaks h2')).toBeInViewport();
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
  await expect(page.locator('.toy-body:visible')).toHaveCount(0);
  await expect(page.locator('#odds .reason')).toBeVisible();
  await expect(page.locator('.rules')).toContainText('a pair wins');

  // The guesses need no WASM.
  await page.locator('#size .guess').getByRole('button', { name: '5,520' }).click();
  await expect(page.locator('#size .guess-reply')).toContainText('Yes');
});

for (const width of [360, 320]) {
  test(`no sideways scroll at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await openMath(page);
    for (const details of await page.locator('.lesson details').all()) await details.locator('summary').click();
    await expect(page.locator('.lesson details[open]')).toHaveCount(7);
    // The widest states of the toys: three actions, and a hand in round two.
    await page.locator('#mix-spot').selectOption('Check,Bet,Raise');
    await page.locator('#learn-spot').selectOption('Check,Bet,Raise');
    await page.locator('#odds-line').selectOption('Bet,Raise,Call');
    for (const action of ['Bet (+2)', 'Raise (+4)', 'Call (+2)', 'Public card: J', 'Bet (+4)']) {
      await page.locator('#size-actions').getByRole('button', { name: action, exact: true }).click();
    }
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
  expect(listed).toHaveLength(20);
  expect(new Set(listed).size).toBe(20);
  // `../` is another game of this site; tests/site checks that it opens.
  expect(listed.filter(href => !/^(https:\/\/|\.\.\/)/.test(href))).toEqual([]);
  for (const href of await hrefs('.read-more a')) expect(listed).toContain(href);
});

// ── Guesses ───────────────────────────────────────────────────────────────────

test('a guess gets an answer, and can be changed', async ({ page }) => {
  await openMath(page);
  const size = page.locator('#size .guess');
  await size.getByRole('button', { name: '288', exact: true }).click();
  await expect(size.locator('.guess-reply')).toContainText('Not quite');
  await size.getByRole('button', { name: '5,520', exact: true }).click();
  await expect(size.locator('.guess-reply')).toContainText('Yes');
  await expect(size.getByRole('button', { name: '5,520', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(size.getByRole('button', { name: '288', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('every guess has one right answer among its buttons', async ({ page }) => {
  await openMath(page);
  const guesses = page.locator('.guess');
  await expect(guesses).toHaveCount(7);
  for (const guess of await guesses.all()) {
    const right = (await guess.getAttribute('data-right'))!;
    await expect(guess.getByRole('button', { name: right, exact: true })).toHaveCount(1);
  }
});

// ── Lesson 1: size ────────────────────────────────────────────────────────────

test.describe('lesson 1, the size of the game', () => {
  const actions = (page: Page) => page.locator('#size-actions');
  const press = async (page: Page, ...names: string[]) => {
    for (const name of names) await actions(page).getByRole('button', { name, exact: true }).click();
  };

  test('counts the endings', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#size-count')).toHaveText('30 deals × 184 ways to finish each = 5,520 endings');
  });

  test('folds 3,780 spots into 288 decisions', async ({ page }) => {
    await openMath(page);
    const rows = page.locator('#size-table tbody tr');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0).locator('td')).toHaveText(['180', '18']);
    await expect(rows.nth(1).locator('td')).toHaveText(['3,600', '270']);
    await expect(rows.nth(2).locator('td')).toHaveText(['3,780', '288']);
  });

  test('walks a hand through both rounds to its payoff', async ({ page }) => {
    await openMath(page);
    const status = page.locator('#size-status');
    await expect(status).toContainText('P0 holds Q and acts now');
    await expect(page.locator('#size-pot')).toContainText('2 chips: 1 from P0 and 1 from P1');

    await press(page, 'Check');
    await expect(status).toContainText('P1 holds K and acts now');
    await press(page, 'Bet (+2)', 'Call (+2)');
    await expect(status).toContainText('Turn up the public card');
    await expect(page.locator('#size-pot')).toContainText('6 chips: 3 from P0 and 3 from P1');
    // A Queen and a King are dealt, so a Jack, a Queen or a King can come.
    await expect(actions(page).locator('button')).toHaveText(['Public card: J', 'Public card: Q', 'Public card: K']);

    await press(page, 'Public card: Q');
    await expect(page.locator('#size-path')).toHaveText(
      'Round one: Check, Bet, Call. Public card: Q. Round two: no bets yet.');
    await expect(status).toContainText('P0 holds Q and acts now');
    // A bet costs 4 in round two.
    await expect(actions(page).locator('button')).toHaveText(['Check', 'Bet (+4)']);
    await press(page, 'Check', 'Check');
    // The Queen made a pair, and a pair beats the King.
    await expect(status).toContainText('P0 wins 3 chips');
    await expect(actions(page).locator('button')).toHaveCount(0);

    await page.locator('#size-reset').click();
    await expect(status).toContainText('P0 holds Q and acts now');
    await expect(page.locator('#size-path')).toHaveText('Round one: no bets yet.');
  });

  test('a round has only one raise', async ({ page }) => {
    await openMath(page);
    await press(page, 'Bet (+2)');
    await expect(actions(page).locator('button')).toHaveText(['Fold', 'Call (+2)', 'Raise (+4)']);
    await press(page, 'Raise (+4)');
    await expect(actions(page).locator('button')).toHaveText(['Fold', 'Call (+2)']);
    await press(page, 'Fold');
    // P0 put in the first chip and a bet of 2.
    await expect(page.locator('#size-status')).toContainText('P1 wins 3 chips');
  });

  test('a fold to the first bet loses the first chip', async ({ page }) => {
    await openMath(page);
    await press(page, 'Bet (+2)', 'Fold');
    await expect(page.locator('#size-status')).toContainText('P0 wins 1 chip.');
  });

  test('equal cards split the pot, and their rank cannot come again', async ({ page }) => {
    await openMath(page);
    await page.locator('#size-p0').selectOption('K');
    await press(page, 'Check', 'Check');
    await expect(actions(page).locator('button')).toHaveText(['Public card: J', 'Public card: Q']);
    await press(page, 'Public card: J', 'Bet (+4)', 'Raise (+8)', 'Call (+4)');
    await expect(page.locator('#size-status')).toContainText('the pot is split');
    await expect(page.locator('#size-pot')).toContainText('18 chips: 9 from P0 and 9 from P1');
  });

  test('a new card starts the hand again', async ({ page }) => {
    await openMath(page);
    await press(page, 'Bet (+2)');
    await page.locator('#size-p1').selectOption('J');
    await expect(page.locator('#size-status')).toContainText('P0 holds Q and acts now');
    await press(page, 'Check');
    await expect(page.locator('#size-status')).toContainText('P1 holds J and acts now');
  });

  test('the walk works from the keyboard', async ({ page }) => {
    await openMath(page);
    await actions(page).getByRole('button', { name: 'Check' }).focus();
    // Each press removes the button that had the focus. The next one gets it.
    for (let i = 0; i < 2; i++) await page.keyboard.press('Enter');
    await expect(page.locator('#size-status')).toContainText('Turn up the public card');
    await page.keyboard.press('Enter');
    await expect(page.locator('#size-path')).toContainText('Public card: J');
  });
});

// ── Lesson 2: one card ────────────────────────────────────────────────────────

test.describe('lesson 2, what one card can change', () => {
  const results = (page: Page) =>
    page.locator('#card-tiles .tile').evaluateAll(tiles => tiles.map(tile => (tile as HTMLElement).dataset.result));

  test('a Jack beats a King with one public card in four', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#card-tiles .tile')).toHaveCount(4);
    await expect(page.locator('#card-tiles .card')).toHaveText(['J', 'Q', 'Q', 'K']);
    expect(await results(page)).toEqual(['win', 'lose', 'lose', 'lose']);
    await expect(page.locator('#card-count')).toHaveText(
      'You win with 1 of the 4 cards that can come, and you lose with 3.');
  });

  test('a King loses to a Jack with one public card in four', async ({ page }) => {
    await openMath(page);
    await page.locator('#card-mine').selectOption('K');
    await page.locator('#card-theirs').selectOption('J');
    expect(await results(page)).toEqual(['lose', 'win', 'win', 'win']);
  });

  test('equal cards always split', async ({ page }) => {
    await openMath(page);
    await page.locator('#card-mine').selectOption('Q');
    await page.locator('#card-theirs').selectOption('Q');
    await expect(page.locator('#card-tiles .card')).toHaveText(['J', 'J', 'K', 'K']);
    expect(await results(page)).toEqual(['split', 'split', 'split', 'split']);
    await expect(page.locator('#card-count')).toContainText('All 4 public cards split the pot');
  });

  test('a card is worth 2/5 of a chip more than the next one down', async ({ page }) => {
    await openMath(page);
    await expect(bar(page, '#card', 'Jack')).toHaveText('−0.40');
    await expect(bar(page, '#card', 'Queen')).toHaveText('0.00');
    await expect(bar(page, '#card', 'King')).toHaveText('+0.40');
    await expect(page.locator('#card-verdict')).toContainText('a Jack is worth −0.40 chips');

    await page.locator('#card-mine').selectOption('K');
    await expect(page.locator('#card-verdict')).toContainText('a King is worth +0.40 chips');
    await expect(page.locator('#card .bar-row.active .bar-name')).toHaveText('King');
  });
});

// ── Lesson 3: pot odds ────────────────────────────────────────────────────────

test.describe('lesson 3, the price of a call', () => {
  const share = (page: Page) => page.locator('#odds').getByRole('slider', { name: 'Share of bets that are bluffs' });
  const shown = (page: Page) => page.locator('#odds .slider-value');

  test('with a pot of 2, a call breaks even when 2 bets in 5 are bluffs', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#odds-pot')).toHaveText(
      'The pot holds 2 chips before the bet. The bet is 4. A call costs 4.');
    await expect(shown(page)).toHaveText('1/2');
    await expect(bar(page, '#odds', 'Fold')).toHaveText('−1.00');
    await expect(bar(page, '#odds', 'Call')).toHaveText('0.00');
    await expect(page.locator('#odds-verdict')).toHaveText('Call is better, by 1.00 chips a hand.');

    await share(page).fill('8');
    await expect(shown(page)).toHaveText('2/5');
    await expect(bar(page, '#odds', 'Call')).toHaveText('−1.00');
    await expect(page.locator('#odds-verdict')).toContainText('worth the same');

    await share(page).fill('7');
    await expect(page.locator('#odds-verdict')).toContainText('Fold is better');
    await share(page).fill('9');
    await expect(page.locator('#odds-verdict')).toContainText('Call is better');
  });

  for (const [line, pot, even, fold, lose, win] of [
    ['Bet,Call', 6, '2/7', '−3.00', '−7.00', '+7.00'],
    ['Bet,Raise,Call', 10, '2/9', '−5.00', '−9.00', '+9.00'],
  ] as const) {
    test(`with a pot of ${pot}, ${even} is enough`, async ({ page }) => {
      await openMath(page);
      await page.locator('#odds-line').selectOption(line);
      await expect(page.locator('#odds-pot')).toContainText(`The pot holds ${pot} chips before the bet`);

      await share(page).fill('8');
      await expect(shown(page)).toHaveText(even);
      await expect(bar(page, '#odds', 'Fold')).toHaveText(fold);
      await expect(bar(page, '#odds', 'Call')).toHaveText(fold);
      await expect(page.locator('#odds-verdict')).toContainText('worth the same');

      // The ends of the slider: every bet is a pair, then every bet is a bluff.
      await share(page).fill('0');
      await expect(shown(page)).toHaveText('0');
      await expect(bar(page, '#odds', 'Call')).toHaveText(lose);
      await share(page).fill(await share(page).getAttribute('max') ?? '');
      await expect(shown(page)).toHaveText('1');
      await expect(bar(page, '#odds', 'Call')).toHaveText(win);
      await expect(bar(page, '#odds', 'Fold')).toHaveText(fold);
    });
  }

  test('the value of a call is a straight line in the share of bluffs', async ({ page }) => {
    await openMath(page);
    // With a pot of 2: call = (2s − 1) × 5.
    for (const [step, call] of [[0, '−5.00'], [5, '−2.50'], [10, '0.00'], [14, '+2.00'], [15, '+2.50'], [20, '+5.00']] as const) {
      await share(page).fill(String(step));
      await expect(bar(page, '#odds', 'Call')).toHaveText(call);
    }
  });

  test('a new pot puts the slider back in the middle', async ({ page }) => {
    await openMath(page);
    await share(page).fill('3');
    await page.locator('#odds-line').selectOption('Bet,Call');
    await expect(shown(page)).toHaveText('1/2');
    await expect(bar(page, '#odds', 'Call')).toHaveText('0.00');
  });

  test('a click on the chart moves the slider', async ({ page }) => {
    await openMath(page);
    await page.locator('#odds-chart').scrollIntoViewIfNeeded();
    await clickChart(page, '#odds-chart', 0.2);
    const low = Number(await share(page).inputValue());
    await clickChart(page, '#odds-chart', 0.7);
    const high = Number(await share(page).inputValue());
    expect(low).toBeLessThan(10);
    expect(high).toBeGreaterThan(10);
    await expect(page.locator('#odds-verdict')).toContainText('Call is better');
  });

  test('the slider works from the keyboard', async ({ page }) => {
    await openMath(page);
    await share(page).focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(shown(page)).toHaveText('2/5');
    await expect(share(page)).toHaveAttribute('aria-valuetext', '2/5');
  });
});

// ── Lesson 4: mixing ──────────────────────────────────────────────────────────

test.describe('lesson 4, why a good plan mixes', () => {
  const row = (page: Page, action: string) => page.locator(`#mix-rows .mix-row[data-action="${action}"]`);
  const pick = async (page: Page, card: string, spot: string) => {
    await page.locator('#mix-card').selectOption(card);
    await page.locator('#mix-spot').selectOption(spot);
  };

  test('the trained plan slow-plays a King, and both actions earn the same', async ({ page }) => {
    await openMath(page);
    await expect(choice(page, '#mix-trained', '1000')).toHaveAttribute('aria-pressed', 'true');
    await expect(row(page, 'Check').locator('.mix-chance')).toHaveText('25%');
    await expect(row(page, 'Bet').locator('.mix-chance')).toHaveText('75%');
    await expect(row(page, 'Check').locator('.mix-worth')).toHaveText('+1.04');
    await expect(row(page, 'Bet').locator('.mix-worth')).toHaveText('+1.04');
    await expect(page.locator('#mix-verdict')).toHaveText(
      'The plan uses Check and Bet. They are worth the same: less than 0.01 chips apart.');
  });

  test('the trained plan bluffs a Jack now and then, for the same value as a check', async ({ page }) => {
    await openMath(page);
    await pick(page, 'J', '');
    await expect(row(page, 'Bet').locator('.mix-chance')).toHaveText('7%');
    await expect(row(page, 'Check').locator('.mix-worth')).toHaveText('−0.84');
    await expect(row(page, 'Bet').locator('.mix-worth')).toHaveText('−0.84');
    await expect(page.locator('#mix-verdict')).toContainText('worth the same');
  });

  test('where the trained plan does one thing, that thing is worth more', async ({ page }) => {
    await openMath(page);
    await pick(page, 'K', 'Check');
    await expect(row(page, 'Bet').locator('.mix-chance')).toHaveText('100%');
    await expect(page.locator('#mix-verdict')).toHaveText(
      'The plan always does one thing here: Bet. It is worth 0.14 chips more than Check.');

    await pick(page, 'K', 'Bet');
    await expect(page.locator('#mix-rows .mix-row[data-action]')).toHaveCount(3);
    await expect(row(page, 'Fold').locator('.mix-worth')).toHaveText('−1.00');
    await expect(page.locator('#mix-verdict')).toContainText('The plan uses Call and Raise. They are worth the same');
  });

  test('after 1,000 steps no spot of round one mixes unequal actions', async ({ page }) => {
    await openMath(page);
    for (const card of CARDS) {
      for (const spot of SPOTS) {
        await pick(page, card, spot);
        await expect(page.locator('#mix-verdict')).toContainText('The plan');
        await expect(page.locator('#mix-verdict')).not.toContainText('not finished');
      }
    }
  });

  test('a young plan mixes where one action is clearly better', async ({ page }) => {
    await openMath(page);
    await choice(page, '#mix-trained', '10').click();
    await expect(choice(page, '#mix-trained', '10')).toHaveAttribute('aria-pressed', 'true');
    await expect(choice(page, '#mix-trained', '1000')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#mix-verdict')).toHaveText(
      'The plan uses Check and Bet. But Bet is worth 0.12 chips more than Check. The plan is not finished, and someone can use this.');

    await pick(page, 'J', '');
    await expect(row(page, 'Bet').locator('.mix-chance')).toHaveText('26%');
    await expect(page.locator('#mix-verdict')).toContainText('Check is worth 1.03 chips more than Bet');

    await choice(page, '#mix-trained', '100').click();
    await expect(page.locator('#mix-verdict')).toContainText('Check is worth 0.04 chips more than Bet');
    await choice(page, '#mix-trained', '1000').click();
    await expect(page.locator('#mix-verdict')).toContainText('worth the same');
  });

  test('the chances at each spot add up to 100%', async ({ page }) => {
    await openMath(page);
    for (const spot of SPOTS) {
      await pick(page, 'Q', spot);
      const chances = await page.locator('#mix-rows .mix-chance').allInnerTexts();
      const total = chances.reduce((sum, text) => sum + parseInt(text, 10), 0);
      // Each chance is rounded to a whole percent.
      expect(Math.abs(total - 100)).toBeLessThanOrEqual(1);
    }
  });
});

// ── Lesson 5: the value of the game ───────────────────────────────────────────

test.describe('lesson 5, what the game is worth', () => {
  const steps = (page: Page) => page.locator('#worth').getByRole('slider', { name: 'Steps of training' });
  const shown = (page: Page) => page.locator('#worth .slider-value');

  test('after 10 steps the two numbers are far apart', async ({ page }) => {
    await openMath(page);
    await expect(shown(page)).toHaveText('10 steps');
    await expect(page.locator('#worth-low')).toHaveText('−0.8780');
    await expect(page.locator('#worth-high')).toHaveText('+0.3429');
    await expect(page.locator('#worth-gap')).toHaveText('1.2209');
    await expect(page.locator('#worth-verdict')).toContainText('somewhere between the two numbers');
  });

  test('after 1,000 steps they meet at the published value', async ({ page }) => {
    await openMath(page);
    await steps(page).fill(await steps(page).getAttribute('max') ?? '');
    await expect(shown(page)).toHaveText('1,000 steps');
    await expect(page.locator('#worth-low')).toHaveText('−0.0860');
    await expect(page.locator('#worth-high')).toHaveText('−0.0855');
    await expect(page.locator('#worth-gap')).toHaveText('0.0005');
    await expect(page.locator('#worth-verdict')).toContainText('about −0.086 chips a hand to P0');
  });

  test('at every stage the published value lies between the two numbers', async ({ page }) => {
    await openMath(page);
    const last = Number(await steps(page).getAttribute('max'));
    expect(last).toBe(17);
    let before = Infinity;
    for (let i = 0; i <= last; i++) {
      await steps(page).fill(String(i));
      const low = await numberIn(page.locator('#worth-low'));
      const high = await numberIn(page.locator('#worth-high'));
      const gap = await numberIn(page.locator('#worth-gap'));
      // The page shows four places, so allow for the rounding.
      expect(low).toBeLessThanOrEqual(PUBLISHED_VALUE + 0.00005);
      expect(high).toBeGreaterThanOrEqual(PUBLISHED_VALUE - 0.00005);
      expect(gap).toBeCloseTo(high - low, 3);
      // CFR+ on this game gets better at every checkpoint.
      expect(gap).toBeLessThan(before);
      before = gap;
    }
    await steps(page).fill('0');
    await expect(shown(page)).toHaveText('1 step');
  });

  test('a click on the chart moves the slider', async ({ page }) => {
    await openMath(page);
    await page.locator('#worth-chart').scrollIntoViewIfNeeded();
    await clickChart(page, '#worth-chart', 0.78);
    await expect(shown(page)).toHaveText('1,000 steps');
    await clickChart(page, '#worth-chart', 0.12);
    await expect(shown(page)).toHaveText('1 step');
  });
});

// ── Lesson 6: leaks ───────────────────────────────────────────────────────────

test.describe('lesson 6, break it', () => {
  const cell = (page: Page, player: string, column: string) =>
    page.locator(`#leaks-table tr[data-player="${player}"] td[data-column="${column}"]`);
  const row = (page: Page, player: string) => page.locator(`#leaks-table tr[data-player="${player}"] td`);

  test('the trained plan has almost nothing to find', async ({ page }) => {
    await openMath(page);
    await expect(choice(page, '#leaks-seat', '0')).toHaveAttribute('aria-pressed', 'true');
    await expect(choice(page, '#leaks-presets', '')).toHaveAttribute('aria-pressed', 'true');
    await expect(row(page, 'P0')).toHaveText(['−0.0856', '−0.0855', '0.0001']);
    await expect(row(page, 'P1')).toHaveText(['+0.0856', '+0.0860', '0.0004']);
    await expect(page.locator('#leaks-gap')).toHaveText('0.0005');
    await expect(page.locator('#leaks-verdict')).toContainText('close to perfect');
  });

  test('a Jack that never bluffs costs nothing until the other player sees it', async ({ page }) => {
    await openMath(page);
    await choice(page, '#leaks-presets', 'jack_never_bluffs').click();
    await expect(row(page, 'P0')).toHaveText(['−0.0856', '−0.0855', '0.0001']);
    await expect(row(page, 'P1')).toHaveText(['+0.0856', '+0.2336', '0.1480']);
    await expect(page.locator('#leaks-gap')).toHaveText('0.1482');
    await expect(page.locator('#leaks-verdict')).toHaveText(
      'This habit costs P0 nothing today, because P1 plays as before. But P1 could win 0.15 chips a hand more with a new plan.');
  });

  for (const [seat, habit, p0, p1, gap] of [
    ['0', 'king_always_bets', ['−0.0856', '−0.0855', '0.0001'], ['+0.0856', '+0.3186', '0.2330'], '0.2331'],
    ['0', 'never_raises', ['−0.0898', '−0.0855', '0.0044'], ['+0.0898', '+0.3108', '0.2209'], '0.2253'],
    ['0', 'never_folds', ['−0.5595', '−0.0855', '0.4740'], ['+0.5595', '+1.8730', '1.3135'], '1.7876'],
    ['0', 'folds_without_a_pair', ['−0.1393', '−0.0855', '0.0538'], ['+0.1393', '+1.8292', '1.6899'], '1.7437'],
    ['0', 'flips_a_coin', ['−0.8229', '−0.0855', '0.7374'], ['+0.8229', '+2.6597', '1.8368'], '2.5743'],
    ['1', 'jack_never_bluffs', ['−0.0856', '+0.1032', '0.1888'], ['+0.0856', '+0.0860', '0.0004'], '0.1892'],
    ['1', 'king_always_bets', ['−0.0856', '+0.1716', '0.2572'], ['+0.0856', '+0.0860', '0.0004'], '0.2576'],
    ['1', 'never_raises', ['−0.0609', '+0.2945', '0.3554'], ['+0.0609', '+0.0860', '0.0250'], '0.3805'],
    ['1', 'never_folds', ['+0.2367', '+1.4738', '1.2371'], ['−0.2367', '+0.0860', '0.3227'], '1.5598'],
    ['1', 'folds_without_a_pair', ['−0.0853', '+1.9164', '2.0017'], ['+0.0853', '+0.0860', '0.0007'], '2.0024'],
    ['1', 'flips_a_coin', ['+0.5918', '+2.0875', '1.4957'], ['−0.5918', '+0.0860', '0.6778'], '2.1735'],
  ] as const) {
    test(`P${seat} with the habit ${habit} has its price`, async ({ page }) => {
      await openMath(page);
      await choice(page, '#leaks-seat', seat).click();
      await choice(page, '#leaks-presets', habit).click();
      await expect(row(page, 'P0')).toHaveText([...p0]);
      await expect(row(page, 'P1')).toHaveText([...p1]);
      await expect(page.locator('#leaks-gap')).toHaveText(gap);
    });
  }

  test('the gap is both missing numbers added', async ({ page }) => {
    await openMath(page);
    for (const habit of ['never_folds', 'never_raises', 'flips_a_coin']) {
      await choice(page, '#leaks-presets', habit).click();
      const missing = await numberIn(cell(page, 'P0', 'missing')) + await numberIn(cell(page, 'P1', 'missing'));
      expect(await numberIn(page.locator('#leaks-gap'))).toBeCloseTo(missing, 3);
      // A player who has the best answer already misses nothing, and never less.
      expect(await numberIn(cell(page, 'P0', 'best'))).toBeGreaterThanOrEqual(await numberIn(cell(page, 'P0', 'now')));
      expect(await numberIn(cell(page, 'P1', 'best'))).toBeGreaterThanOrEqual(await numberIn(cell(page, 'P1', 'now')));
    }
  });

  test('some habits cost chips at once, and the page says how many', async ({ page }) => {
    await openMath(page);
    await choice(page, '#leaks-presets', 'never_folds').click();
    await expect(page.locator('#leaks-verdict')).toHaveText(
      'This habit costs P0 0.47 chips a hand today. But P1 could win 1.31 chips a hand more with a new plan.');
    await choice(page, '#leaks-presets', 'never_raises').click();
    await expect(page.locator('#leaks-verdict')).toContainText('costs P0 almost nothing today');
  });

  test('the habit moves with the seat, and can be taken away', async ({ page }) => {
    await openMath(page);
    await choice(page, '#leaks-presets', 'flips_a_coin').click();
    await expect(cell(page, 'P1', 'best')).toHaveText('+2.6597');
    await choice(page, '#leaks-seat', '1').click();
    await expect(choice(page, '#leaks-presets', 'flips_a_coin')).toHaveAttribute('aria-pressed', 'true');
    await expect(cell(page, 'P0', 'best')).toHaveText('+2.0875');
    await expect(page.locator('#leaks-verdict')).toContainText('costs P1 0.68 chips a hand today');

    await choice(page, '#leaks-presets', '').click();
    await expect(page.locator('#leaks-gap')).toHaveText('0.0005');
  });
});

// ── Lesson 7: learning ────────────────────────────────────────────────────────

test.describe('lesson 7, how a computer learns it', () => {
  const run = (page: Page, steps: number) => page.locator(`#learn-steps [data-steps="${steps}"]`);
  const cells = (page: Page, action: string) => page.locator(`#learn-table tr[data-action="${action}"] td`);

  test('it starts knowing nothing', async ({ page }) => {
    await openMath(page);
    await expect(choice(page, '#learn-method', 'cfr')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#learn-count')).toHaveText('0');
    // The gap of a plan that picks every action equally often.
    await expect(page.locator('#learn-gap')).toHaveText('4.7472');
    await expect(page.locator('#learn-now-gap')).toHaveText('4.7472');
    await expect(page.locator('#learn-verdict')).toContainText('knows nothing yet');
    for (const action of ['Fold', 'Call', 'Raise']) await expect(cells(page, action)).toHaveText(['0.00', '0.33', '0.33']);
  });

  test('one step gives the regrets of the worked example', async ({ page }) => {
    await openMath(page);
    await run(page, 1).click();
    await expect(page.locator('#learn-count')).toHaveText('1');
    // P1 holds a King and faces a bet: the numbers in "Show the rule".
    await expect(cells(page, 'Fold')).toHaveText(['−0.34', '0.00', '0.33']);
    await expect(cells(page, 'Call')).toHaveText(['+0.09', '0.28', '0.33']);
    await expect(cells(page, 'Raise')).toHaveText(['+0.25', '0.72', '0.33']);
  });

  test('plain CFR: the average gets better and the next plan does not', async ({ page }) => {
    await openMath(page);
    await run(page, 100).click();
    await expect(page.locator('#learn-count')).toHaveText('100');
    await expect(page.locator('#learn-gap')).toHaveText('0.3461');
    expect(await numberIn(page.locator('#learn-now-gap'))).toBeGreaterThan(2);
    await expect(page.locator('#learn-verdict')).toContainText('still has mistakes');
  });

  test('CFR+ learns the game much faster', async ({ page }) => {
    await openMath(page);
    await run(page, 100).click();
    await choice(page, '#learn-method', 'cfr_plus').click();
    await expect(page.locator('#learn-count')).toHaveText('0');
    await run(page, 100).click();
    await expect(page.locator('#learn-gap')).toHaveText('0.0268');
    await expect(page.locator('#learn-verdict')).toHaveText(
      'The average plan is close to perfect. After the same 100 steps, Plain CFR has a gap of 0.3461.');
    // CFR+ sets a regret below 0 back to 0.
    for (const action of ['Fold', 'Call', 'Raise']) {
      expect(await numberIn(cells(page, action).first())).toBeGreaterThanOrEqual(0);
    }

    // Each method keeps its own run.
    await choice(page, '#learn-method', 'cfr').click();
    await expect(page.locator('#learn-count')).toHaveText('100');
    await expect(page.locator('#learn-gap')).toHaveText('0.3461');
  });

  test('the steps add up however they are run', async ({ page }) => {
    await openMath(page);
    for (const steps of [10, 1, 10, 1, 1, 1, 1]) await run(page, steps).click();
    await expect(page.locator('#learn-count')).toHaveText('25');
    const split = await page.locator('#learn-gap').innerText();

    await page.locator('#learn-steps').getByRole('button', { name: 'Start again' }).click();
    await expect(page.locator('#learn-count')).toHaveText('0');
    await expect(page.locator('#learn-gap')).toHaveText('4.7472');
    for (const steps of [1, 1, 1, 1, 1, 10, 10]) await run(page, steps).click();
    await expect(page.locator('#learn-gap')).toHaveText(split);
  });

  test('it stops at 1,000 steps, at the same plan as the trainer', async ({ page }) => {
    await openMath(page);
    await choice(page, '#learn-method', 'cfr_plus').click();
    for (let i = 0; i < 9; i++) await run(page, 100).click();
    await run(page, 10).click();
    // 910 steps are done, so 100 more would pass the limit.
    await expect(run(page, 100)).toBeDisabled();
    await expect(run(page, 10)).toBeEnabled();
    for (let i = 0; i < 9; i++) await run(page, 10).click();
    await expect(page.locator('#learn-count')).toHaveText('1,000');
    for (const steps of [1, 10, 100]) await expect(run(page, steps)).toBeDisabled();
    // Lessons 5 and 6 trained the same way, so the gap is the same.
    await expect(page.locator('#learn-gap')).toHaveText('0.0005');
    await expect(page.locator('#leaks-gap')).toHaveText('0.0005');
    // The King at "P1 after a bet", as lesson 4 shows it.
    await expect(cells(page, 'Call').nth(2)).toHaveText('0.42');
    await expect(cells(page, 'Raise').nth(2)).toHaveText('0.58');

    await page.locator('#learn-steps').getByRole('button', { name: 'Start again' }).click();
    for (const steps of [1, 10, 100]) await expect(run(page, steps)).toBeEnabled();
  });

  test('the decision on show can be changed', async ({ page }) => {
    await openMath(page);
    await expect(page.locator('#learn-mix-title')).toHaveText('How often it chooses to raise there');
    await run(page, 10).click();
    await page.locator('#learn-card').selectOption('J');
    await page.locator('#learn-spot').selectOption('');
    await expect(page.locator('#learn-table tbody th')).toHaveText(['Check', 'Bet']);
    await expect(page.locator('#learn-mix-title')).toHaveText('How often it chooses to bet there');
    await expect(page.locator('#learn-readout')).toContainText('Step 10:');
    await expect(page.locator('#learn-readout')).toContainText('The chance to bet is');
    // Regret matching: the chances in the next plan add up to 1.
    const next = await numberIn(cells(page, 'Check').nth(1)) + await numberIn(cells(page, 'Bet').nth(1));
    expect(next).toBeCloseTo(1, 1);
  });

  test('the charts show an earlier step under the pointer', async ({ page }) => {
    await openMath(page);
    await run(page, 100).click();
    await expect(page.locator('#learn-readout')).toContainText('Step 100:');
    await page.locator('#learn-gap-chart').scrollIntoViewIfNeeded();
    const box = (await page.locator('#learn-gap-chart').boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.12, box.y + box.height * 0.5);
    await expect(page.locator('#learn-readout')).toContainText('Step 0:');
    await expect(page.locator('#learn-readout')).toContainText('4.7472 for the next plan and 4.7472 for the average');
    // The numbers above the chart stay at the last step.
    await expect(page.locator('#learn-count')).toHaveText('100');
    await page.mouse.move(box.x + box.width * 0.5, box.y - 40);
    await expect(page.locator('#learn-readout')).toContainText('Step 100:');
  });
});
