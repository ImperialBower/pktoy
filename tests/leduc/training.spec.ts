import { expect, test, type Lab } from './lab';
import { act, dealAs, rand } from './helpers';

async function train(lab: Lab): Promise<void> {
  await lab.part('training-toggle').click();
  await lab.part('train').click();
}

async function trainFully(lab: Lab): Promise<void> {
  await train(lab);
  await expect(lab.part('train')).toHaveText('Trained', { timeout: 20_000 });
}

test.describe('training', () => {
  test('gets close to perfect play, and says how close', async ({ lab }) => {
    await lab.open();
    await trainFully(lab);
    await expect(lab.part('train-iteration')).toHaveText('400');
    const gaps = (await lab.part('saved-gaps').allTextContents()).map(Number);
    expect(gaps).toHaveLength(3);
    expect(gaps[1]).toBeLessThan(0.1);
    expect(gaps[1]).toBeLessThan(gaps[0]);
    expect(gaps[2]).toBeLessThan(gaps[1]);
    const range = (await lab.part('train-range').textContent())!;
    const [low, high] = range.match(/-?\d+\.\d+/g)!.map(Number);
    expect(low).toBeLessThanOrEqual(-0.0856);
    expect(high).toBeGreaterThanOrEqual(-0.0856);
  });

  test('the page still plays while training runs', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Fold')]);
    await train(lab);
    await act(lab, 'Bet');
    await expect(lab.part('deal')).toHaveText('Deal Again');
    await expect(lab.part('train')).toHaveText('Pause');
  });

  test('pause stops it and continue goes on', async ({ lab }) => {
    await lab.open();
    await train(lab);
    await expect(lab.part('train-iteration')).not.toHaveText('0');
    await lab.part('train').click();
    await expect(lab.part('train')).toHaveText('Continue');
    await lab.quiet(200);
    const paused = Number(await lab.part('train-iteration').textContent());
    await lab.quiet(300);
    await expect(lab.part('train-iteration')).toHaveText(String(paused));
    expect(paused).toBeLessThan(400);
    await lab.part('train').click();
    await expect.poll(async () => Number(await lab.part('train-iteration').textContent())).toBeGreaterThan(paused);
  });

  test('reset throws the trained opponents away', async ({ lab }) => {
    await lab.open();
    await train(lab);
    await expect(lab.option('opponent', 'trained_10')).toBeEnabled();
    await lab.part('opponent').selectOption('trained_10');
    await lab.part('reset').click();
    await expect(lab.part('opponent')).toHaveValue('random');
    await expect(lab.option('opponent', 'trained_10')).toBeDisabled();
    await lab.quiet(200);
    await expect(lab.part('train-iteration')).toHaveText('0');
    await expect(lab.part('train')).toHaveText('Train');
    // It can start again from nothing.
    await lab.part('train').click();
    await expect(lab.option('opponent', 'trained_10')).toBeEnabled();
  });

  test('the chart names the point under the pointer', async ({ lab }) => {
    await lab.open();
    await trainFully(lab);
    await lab.part('chart').hover();
    await expect(lab.part('chart-tip')).toHaveText(/^\d+ iterations: \d\.\d{4}$/);
    await lab.part('title').hover();
    await expect(lab.part('chart-tip')).toBeHidden();
  });

  test('a worker that cannot load says so', async ({ lab }) => {
    await lab.breakWorker();
    await lab.open();
    await train(lab);
    await expect(lab.part('train-status')).toContainText('Error');
    await expect(lab.part('train')).toHaveText('Train');
  });

  test('a worker that fails part of the way leaves no old numbers', async ({ lab }) => {
    await lab.failWorkerAfter(12);
    await lab.open();
    await train(lab);
    await expect(lab.part('train-status')).toContainText('Error');
    await expect(lab.part('train')).toHaveText('Train');
    await expect(lab.part('train-iteration')).toHaveText('0');
    await expect(lab.part('train-range')).toHaveText('');
    await expect(lab.part('chart-line')).toHaveCount(0);
    await expect(lab.option('opponent', 'trained_10')).toBeDisabled();
  });
});

test.describe('the trained opponent', () => {
  test('is off, and says why, until it is trained', async ({ lab }) => {
    await lab.open();
    for (const point of [10, 100, 400]) {
      const option = lab.option('opponent', `trained_${point}`);
      await expect(option).toBeDisabled();
      await expect(option).toHaveText(`Trained, ${point} iterations (train it first)`);
    }
  });

  test('starts at the next hand and shows its exploitability', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Fold'), rand.deal('QK')]);
    await trainFully(lab);
    await lab.part('opponent').selectOption('trained_400');
    await expect(lab.part('opponent-note')).toContainText('Starts at the next hand.');
    await expect(lab.part('opponent-note')).toContainText(/Exploitability: 0\.\d{4} chips a hand/);
    await act(lab, 'Bet');
    await expect(lab.part('chances-numbers')).toHaveText(['33.3%', '33.3%', '33.3%']);
    await expect(lab.part('chances-gap')).toBeHidden();
    await act(lab, 'Deal', 'Bet');
    await expect(lab.part('chances-gap')).toContainText(/Exploitability: 0\.\d{4}/);
  });
});

test.describe('hints', () => {
  test('there is none before training', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Fold')]);
    await act(lab, 'Bet');
    await expect(lab.part('hint')).toBeHidden();
  });

  test('after I act, the most trained strategy shows its choice', async ({ lab }) => {
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Fold'), rand.deal('QK')]);
    await trainFully(lab);
    await expect(lab.part('hint')).toBeHidden();
    await act(lab, 'Bet');
    await expect(lab.part('hint-actions')).toHaveText(['Check', 'Bet']);
    await expect(lab.part('hint-gap')).toContainText(/Trained, 400 iterations\. Exploitability: 0\.\d{4}/);
    await act(lab, 'Deal');
    await expect(lab.part('hint')).toBeHidden();
  });
});

for (const width of [375, 320]) {
  test(`every panel fits a ${width} px phone`, async ({ page, lab }) => {
    await page.setViewportSize({ width, height: 667 });
    await dealAs(lab, 0, [rand.deal('QK'), rand.facingBet('Raise')]);
    await trainFully(lab);
    await lab.part('strategy-toggle').click();
    await act(lab, 'Bet');
    await expect(lab.part('hint')).toBeVisible();
    expect(await lab.overflow()).toBeLessThanOrEqual(0);
    const problems = await lab.part('grid-cells').evaluateAll(cells =>
      cells.filter(el => el.scrollWidth > el.clientWidth).map(el => el.textContent));
    expect(problems).toEqual([]);
  });
}
