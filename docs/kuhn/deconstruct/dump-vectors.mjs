// Writes the golden vectors of both DECON packs (neutral/ and specific/).
//
//   make build && node docs/kuhn/deconstruct/dump-vectors.mjs
//
// It uses only what a consumer can reach: the exports of the built module, and
// the two pages in a real browser with a fixed clock and fixed random draws.
//
//   --site DIR        the game's folder in the built site (default: www/kuhn)
//   --out DIR         where the packs are (default: this directory)
//   CHROMIUM_PATH     a Chromium to use instead of Playwright's own

import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = dirname(fileURLToPath(import.meta.url));
const option = (name, otherwise) => {
  const at = process.argv.indexOf(name);
  return resolve(at < 0 ? otherwise : process.argv[at + 1]);
};
const SITE = option('--site', join(HERE, '../../../www/kuhn'));
const OUT = option('--out', HERE);
const PACKS = ['neutral', 'specific'];

const CARDS = ['J', 'Q', 'K'];
const HISTORIES = ['', 'Check', 'Bet', 'Check,Bet'];
const ACTIONS = ['Check', 'Bet', 'Fold', 'Call'];
const DEALS = [['J', 'Q'], ['J', 'K'], ['Q', 'J'], ['Q', 'K'], ['K', 'J'], ['K', 'Q']];
const THIRD = 1 / 3;
const drawFor = i => (i + 0.5) / 6;

// ── Output ────────────────────────────────────────────────────────────────────

/** JSON with 2-space indent, but lists of plain values stay on one line. */
function pretty(value, pad = '') {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  const inner = pad + '  ';
  if (Array.isArray(value)) {
    if (value.every(v => v === null || typeof v !== 'object')) return `[${value.map(v => JSON.stringify(v)).join(', ')}]`;
    return `[\n${value.map(v => inner + pretty(v, inner)).join(',\n')}\n${pad}]`;
  }
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  if (!entries.length) return '{}';
  return `{\n${entries.map(([k, v]) => `${inner}${JSON.stringify(k)}: ${pretty(v, inner)}`).join(',\n')}\n${pad}}`;
}

async function save(epic, slug, behavior, data) {
  const text = pretty({ epic: `DECON-${epic}`, behavior, data }) + '\n';
  JSON.parse(text);
  for (const pack of PACKS) {
    const file = join(OUT, pack, 'vectors', slug, `${behavior}.json`);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, text);
    console.log(file);
  }
}

// ── The engine, through its exports ───────────────────────────────────────────

async function engineVectors() {
  const k = await import(pathToFileURL(join(SITE, 'pkg/pktoy_kuhn.js')));
  k.initSync({ module: await readFile(join(SITE, 'pkg/pktoy_kuhn_bg.wasm')) });
  const ask = (call, ...args) => JSON.parse(call(...args));
  const math = (method, ...args) => JSON.parse(k.KuhnMath[method](...args));
  const answer = reply => (reply.error === undefined ? reply : { refused: true, message: reply.error });
  const split = reply => (typeof reply.history === 'string' ? { ...reply, history: reply.history ? reply.history.split(',') : [] } : reply);
  const list = history => (history ? history.split(',') : []);

  // DECON-01
  const draws = [0, 0.083, 0.166, 1 / 6, 0.183, 0.35, 0.5, 0.517, 0.683, 0.85, 0.9999999];
  await save('01', 'game-rules', 'deals', {
    in_order: DEALS.map((_, i) => ask(k.KuhnTrainer.deal, drawFor(i))),
    by_draw: draws.map(draw => ({ draw, ...ask(k.KuhnTrainer.deal, draw) })),
  });
  const game = math('game');
  await save('01', 'game-rules', 'tree', { ...game, endings: game.endings.map(split) });
  await save('01', 'game-rules', 'moves', DEALS.flatMap(([p0, p1]) => HISTORIES.flatMap(h => ACTIONS.map(action => {
    const reply = answer(ask(k.KuhnTrainer.apply_action, p0, p1, h, action));
    return { p0_card: p0, p1_card: p1, before: list(h), action, result: reply.refused ? { refused: true } : split(reply) };
  }))));
  await save('01', 'game-rules', 'refusals', [
    ['a card that is not in the deck', ['A', 'K', '', 'Check']],
    ['a card in lower case', ['j', 'K', '', 'Check']],
    ['the same card twice', ['J', 'J', '', 'Check']],
    ['an unknown action', ['J', 'K', '', 'Raise']],
    ['an unknown action in the history', ['J', 'K', 'Raise', 'Check']],
    ['a history that cannot happen', ['J', 'K', 'Fold', 'Check']],
    ['a call with no bet', ['J', 'K', '', 'Call']],
    ['a check when facing a bet', ['J', 'K', 'Bet', 'Check']],
    ['any action after check-check', ['J', 'K', 'Check,Check', 'Check']],
    ['any action after a fold', ['J', 'K', 'Bet,Fold', 'Bet']],
  ].map(([why, [p0_card, p1_card, h, action]]) =>
    ({ why, p0_card, p1_card, before: list(h), action, ...answer(ask(k.KuhnTrainer.apply_action, p0_card, p1_card, h, action)) })));

  // DECON-02
  const alphas = [0, 0.1, 1 / 6, 0.2, 0.333, THIRD];
  const rows = reply => reply.rows.map(split);
  await save('02', 'equilibrium', 'table', alphas.map(alpha => ({ alpha, rows: rows(ask(k.KuhnTrainer.full_strategy_table, alpha)) })));
  await save('02', 'equilibrium', 'clamped-alpha', [-0.5, 0.34, 0.9].map(alpha => ({ alpha, rows: rows(ask(k.KuhnTrainer.full_strategy_table, alpha)) })));
  await save('02', 'equilibrium', 'plans', {
    accepted: alphas.map(alpha => ({ alpha, plan: math('equilibrium', alpha).mix })),
    refused: [-0.1, 0.334, 0.34, 1].map(alpha => ({ alpha, ...answer(math('equilibrium', alpha)) })),
  });
  const sampled = [];
  for (const alpha of [0, 0.2, THIRD]) for (const h of HISTORIES) for (const card of CARDS) {
    for (const draw of [0, 0.25, 0.5, 0.7, 0.9, 0.9999]) {
      sampled.push({ alpha, card, history: list(h), draw, action: ask(k.KuhnTrainer.gto_action, card, h, alpha, draw).action });
    }
  }
  await save('02', 'equilibrium', 'sampling', sampled);
  await save('02', 'equilibrium', 'refusals', [
    ['a card that is not in the deck', 'A', ''],
    ['an unknown action in the history', 'Q', 'Raise'],
    ['a hand that is over', 'Q', 'Bet,Call'],
    ['a history that cannot happen', 'Q', 'Call'],
  ].map(([why, card, h]) => {
    const [odds, choice] = [ask(k.KuhnTrainer.p0_hint, card, h, 0.2), ask(k.KuhnTrainer.gto_action, card, h, 0.2, 0.5)];
    return { why, card, history: list(h), odds: answer(odds), choice: answer(choice) };
  }));

  // DECON-03
  const at = alpha => math('equilibrium', alpha).mix;
  const leak = (place, chance) => at(THIRD).with(place, chance);
  const plans = [
    ...[0, 0.1, 0.2, THIRD].map(alpha => [`equilibrium at alpha ${alpha === THIRD ? '1/3' : alpha}`, at(alpha)]),
    ['a coin flip every time', Array(12).fill(0.5)],
    ['never bet, never call', Array(12).fill(0)],
    ['always bet, always call', Array(12).fill(1)],
    ['P1 Jack never bluffs', leak(3, 0)],
    ['P1 Queen always calls', leak(7, 1)],
    ['P1 Queen never calls', leak(7, 0)],
    ['P0 Jack never bluffs', leak(0, 0)],
    ['P0 Jack bets half the time', leak(0, 0.5)],
    ['uneven play', [0.1, 0.35, 0.8, 0.25, 0.15, 0.9, 0.05, 0.45, 0.95, 0.2, 0.6, 0.85]],
  ];
  const spots = plan => HISTORIES.flatMap(h => CARDS.map(card => ({ card, history: list(h), ...math('spot', plan, card, h) })));
  /** Places where the best reply may choose either action: it earns the same, or play never gets there. */
  const free = (plan, reply) => {
    const played = plan.map((n, i) => reply[i] ?? n);
    return spots(played).flatMap(({ actions: [a, b], reachable }, i) =>
      (reply[i] !== null && (!reachable || Math.abs(a.value - b.value) < 1e-9) ? [i] : []));
  };
  await save('03', 'scoring', 'scores', plans.map(([name, plan]) => {
    const { value, best_response, nash_conv, exploitability, replies } = math('score', plan);
    const either = replies.map(reply => free(plan, reply));
    return {
      name, plan, value, best_response, gap: nash_conv, half_gap: exploitability,
      best_replies: replies.map((reply, p) => reply.map((n, i) => (either[p].includes(i) ? 'either' : n))),
    };
  }));
  await save('03', 'scoring', 'spots', plans.map(([name, plan]) => ({ name, plan, spots: spots(plan) })));
  const good = Array(12).fill(0.5);
  await save('03', 'scoring', 'refusals', {
    plans: [
      ['11 numbers', Array(11).fill(0.5)], ['13 numbers', Array(13).fill(0.5)], ['no numbers', []],
      ['a chance below 0', good.with(4, -0.1)], ['a chance above 1', good.with(4, 1.1)],
    ].map(([why, plan]) => ({ why, plan, score: answer(math('score', plan)), spot: answer(math('spot', plan, 'Q', 'Bet')) })),
    spots: [['A', ''], ['Q', 'Raise'], ['Q', 'Bet,Call'], ['Q', 'Call']]
      .map(([card, h]) => ({ card, history: list(h), ...answer(math('spot', good, card, h)) })),
  });

  // DECON-04
  const active = probabilities => probabilities[1].prob;
  await save('04', 'learning', 'trainer-learner', [0, 1, 2, 3, 10, 100, 1000, 10_000, 100_000].map(rounds => {
    const { exploitability, alpha, rows } = ask(k.KuhnTrainer.run_cfr, rounds);
    if (ask(k.KuhnTrainer.exploitability_at, rounds).exploitability !== exploitability) throw new Error('the two gaps differ');
    return { rounds, gap: exploitability, alpha, average: rows.map(r => active(r.learned)), equilibrium: rows.map(r => active(r.nash)) };
  }));
  const learn = steps => {
    const learner = new k.KuhnLearner();
    const reports = steps.map(n => {
      const { iteration, nash_conv, current_nash_conv, rows } = JSON.parse(learner.step(n));
      return {
        steps: iteration, average_gap: nash_conv, next_gap: current_nash_conv,
        regrets: rows.map(r => r.regret), next: rows.map(r => r.current), average: rows.map(r => r.average),
      };
    });
    learner.free();
    return reports;
  };
  await save('04', 'learning', 'lesson-learner', learn([0, 1, 1, 1, 4, 3, 90, 900, 9000]));
  await save('04', 'learning', 'split-runs', { batches: [10, 0, 90], reports: learn([10, 0, 90]) });
}

// ── The pages, in a browser ───────────────────────────────────────────────────

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' };

async function serve() {
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://x').pathname;
    try {
      // The whole site, because a page also asks for ../shared/.
      const body = await readFile(join(SITE, '..', path.endsWith('/') ? path + 'index.html' : path));
      response.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'text/html' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return server;
}

const text = locator => locator.evaluate(node => node.textContent.replace(/\s+/g, ' ').trim());
const texts = locator => locator.evaluateAll(nodes => nodes.map(node => node.textContent.replace(/\s+/g, ' ').trim()));

/** A new trainer page whose clock moves only when told, and whose draws are given. */
async function trainer(browser, base) {
  const page = await (await browser.newContext()).newPage();
  await page.addInitScript(() => {
    window.draws = [];
    Math.random = () => {
      if (!window.draws.length) throw new Error('a draw nobody planned');
      return window.draws.shift();
    };
  });
  await page.clock.install({ time: 0 });
  await page.goto(base);
  await page.waitForFunction(() => document.getElementById('app-version').textContent !== '');
  await page.clock.pauseAt(1_000_000);
  return page;
}

const setDraws = (page, draws) => page.evaluate(d => { window.draws = d; }, draws);
const press = (page, name) => page.evaluate(id => document.getElementById(id).click(), `btn-${name.toLowerCase()}`);
const slide = (page, selector, n) => page.locator(selector).evaluate((input, value) => {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}, n);

const tableFrame = page => page.evaluate(() => {
  const clean = node => node.textContent.replace(/\s+/g, ' ').trim();
  const show = id => document.getElementById(id);
  const lines = (panel, rows) => (getComputedStyle(show(panel)).display === 'none'
    ? null
    : [...show(rows).children].map(r => [...r.querySelectorAll('.prob-label, .prob-pct')].map(clean).join(' ')));
  return {
    table: {
      status: clean(show('status')),
      top: [clean(show('label-top')), clean(show('card-p1'))],
      bottom: [clean(show('label-bottom')), clean(show('card-p0'))],
      history: [...show('history-row').children].map(clean),
      pot: Number(clean(show('pot-chips'))),
      buttons: [...show('action-area').querySelectorAll('button:not(:disabled)')].map(clean),
      score: ['sc-wins', 'sc-losses', 'sc-chips'].map(id => clean(show(id))),
    },
    panels: {
      ai: lines('ai-panel', 'prob-rows'),
      own: lines('p0-panel', 'p0-prob-rows'),
      active_row: document.querySelector('.st-card-row.active')?.dataset.rowKey ?? null,
    },
  };
});

/** Plays one hand to its end. `replies` are the user's actions; `aiDraws` the AI's draws. */
async function playHand(page, deal, replies, aiDraws) {
  await setDraws(page, [drawFor(deal), ...aiDraws]);
  const frames = [];
  const look = async after => frames.push({ after, ...(await tableFrame(page)) });
  const over = () => /^You (win|lose)/.test(frames.at(-1).table.status);
  await press(page, 'deal');
  await look('deal');
  const left = [...replies];
  while (!over()) {
    const { status, buttons } = frames.at(-1).table;
    if (buttons.length) {
      if (!left.length) throw new Error('the hand needs another reply');
      const action = left.shift();
      await press(page, action);
      await look(`user: ${action}`);
    } else if (status.endsWith('thinking…')) {
      await page.clock.runFor(700);
      await look('700 ms');
    } else {
      await page.clock.runFor(400);
      await look('400 ms');
    }
  }
  return { frames, unused: left.length, draws_left: await page.evaluate(() => window.draws.length) };
}

async function handVectors(browser, base) {
  const seat = async who => {
    const page = await trainer(browser, base);
    if (who === 'P1') await page.locator('#role-p1').click();
    const hands = [], panels = [], seen = new Set();
    // Every line the AI can play at the default alpha, found by trying low and high draws.
    const replies = who === 'P0' ? [['Check', 'Fold'], ['Check', 'Call'], ['Bet']] : [['Check'], ['Bet'], ['Fold'], ['Call']];
    for (let deal = 0; deal < 6; deal++) for (const reply of replies) for (const first of [0.1, 0.8]) for (const second of who === 'P1' ? [0.1, 0.8] : [0.1]) {
      const [p0_card, p1_card] = DEALS[deal];
      if (who === 'P1') {
        // The AI's opening decides which replies are legal, so look before playing.
        const opening = await page.evaluate(async ([card, draw]) => {
          const m = await import('./pkg/pktoy_kuhn.js');
          return JSON.parse(m.KuhnTrainer.gto_action(card, '', 0.333, draw)).action;
        }, [p0_card, first]);
        if ((opening === 'Bet') !== ['Fold', 'Call'].includes(reply[0])) continue;
      }
      const played = await playHand(page, deal, reply, [first, second]);
      const line = played.frames.at(-1).table.history.join(',');
      const key = `${deal}:${line}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const id = `${who}-${p0_card}${p1_card}-${line.replaceAll(',', '-').toLowerCase()}`;
      const start = played.frames[0].table.score;
      hands.push({
        id, seat: who, p0_card, p1_card, line: line.split(','),
        frames: played.frames.map(({ after, table: { score, ...rest } }) => ({ after, ...rest })),
        score_change: Number(played.frames.at(-1).table.score[2].replace('+', '')) - Number(start[2].replace('+', '')),
      });
      panels.push({ id, seat: who, p0_card, p1_card, frames: played.frames.map(f => ({ after: f.after, history: f.table.history, ...f.panels })) });
    }
    return { hands, panels };
  };
  const [p0, p1] = await Promise.all([seat('P0'), seat('P1')]);
  await save('05', 'hand-flow', 'hands', [...p0.hands, ...p1.hands]);
  await save('06', 'study-panels', 'panels-in-play', [...p0.panels, ...p1.panels]);
}

async function sessionVectors(browser, base) {
  const page = await trainer(browser, base);
  const frames = [];
  const look = async after => frames.push({ after, ...(await tableFrame(page)).table });
  await look('load');
  for (const [name, deal, replies, draws] of [
    ['a won hand', 5, ['Bet'], [0.1]], ['a lost hand', 1, ['Bet'], [0.5]], ['a second lost hand', 3, ['Bet'], [0.5]],
  ]) {
    await playHand(page, deal, replies, draws);
    await look(name);
  }
  await page.locator('#role-p0').click();
  await look('choose the seat already taken');
  await setDraws(page, [drawFor(1), 0.5]);
  await press(page, 'deal');
  await press(page, 'Check');
  await look('a hand in progress');
  await page.locator('#role-p1').click();
  await look('switch to P1 while the AI thinks');
  await page.clock.runFor(5000);
  await look('5000 ms later');
  await playHand(page, 4, ['Fold'], [0.5]);
  await look('a lost hand as P1');
  await page.locator('#role-p0').click();
  await look('switch back to P0');
  await save('05', 'hand-flow', 'session', frames);

  const status = async () => text(page.locator('#status'));
  const waits = [];
  const wait = async (what, ms) => {
    const [before] = [await status(), await page.clock.runFor(ms - 1)];
    const early = await status();
    await page.clock.runFor(1);
    waits.push({ what, ms, status_before: before, status_1ms_early: early, status_after: await status() });
  };
  await setDraws(page, [drawFor(1), 0.5]);
  await press(page, 'deal');
  await press(page, 'Bet');
  await wait('the AI answers', 700);
  await wait('the result follows the last action of the AI', 400);
  await save('05', 'hand-flow', 'delays', waits);
}

async function failureVectors(browser, base) {
  const open = async (path, block) => {
    const page = await (await browser.newContext()).newPage();
    await page.route(block, route => route.abort());
    await page.goto(base + path);
    return page;
  };
  const t = await open('', '**/*.wasm');
  await t.waitForFunction(() => document.getElementById('status').textContent.startsWith('Failed'));
  await save('05', 'hand-flow', 'engine-missing', {
    status_starts: (await text(t.locator('#status'))).split(':')[0],
    deal_shown: await t.locator('#btn-deal').isVisible(),
    learning_buttons_enabled: [await t.locator('#cfr-run').isEnabled(), await t.locator('#cfr-step').isEnabled()],
  });
  const m = await open('math.html', '**/*.wasm');
  await m.waitForFunction(() => document.querySelector('.toy-status').textContent.includes('could not'));
  const quiz = m.locator('#size .guess');
  await quiz.locator('button', { hasText: '30' }).click();
  await save('07', 'lessons-1-to-5', 'engine-missing', {
    toy_notes: await texts(m.locator('.toy-status')),
    toys_shown: await m.locator('.toy-body:visible').count(),
    quiz_still_answers: await text(quiz.locator('.guess-reply')),
  });
}

async function panelVectors(browser, base) {
  const page = await trainer(browser, base);
  const cells = () => page.evaluate(() => [...document.querySelectorAll('.st-section')].map(section => ({
    title: section.querySelector('.st-section-header').textContent,
    rows: [...section.querySelectorAll('.st-card-row')].map(row => [row.querySelector('.st-card-label').textContent,
      ...[...row.querySelectorAll('.st-action')].map(a => `${a.children[0].textContent} ${a.children[2].textContent}`)].join(' | ')),
  })));
  const settings = [];
  for (const position of [333, 332, 200, 167, 1, 0]) {
    await slide(page, '#alpha-slider', position);
    settings.push({
      position,
      shown: await text(page.locator('#alpha-display')),
      note: await text(page.locator('#alpha-hint')),
      table_note: await text(page.locator('#strategy-alpha-note')),
      table: await cells(),
    });
  }
  const { min, max, step } = await page.locator('#alpha-slider').evaluate(({ min, max, step }) => ({ min, max, step }));
  await save('06', 'study-panels', 'alpha-control', { min: Number(min), max: Number(max), step: Number(step), start: 333, settings });

  // The slider moves while two panels are open.
  await slide(page, '#alpha-slider', 333);
  const live = [];
  const look = async after => {
    const { table, panels } = await tableFrame(page);
    live.push({ after, status: table.status, ...panels });
  };
  await page.locator('#role-p1').click();
  await setDraws(page, [drawFor(0), 0.8, 0.1]);
  await press(page, 'deal');
  await slide(page, '#alpha-slider', 0);
  await look('deal, then alpha to 0 while the AI thinks');
  await page.clock.runFor(700);
  await look('700 ms');
  await slide(page, '#alpha-slider', 333);
  await look('alpha to 333');
  await page.locator('#role-p0').click();
  await setDraws(page, [drawFor(4), 0.1]);
  await press(page, 'deal');
  await press(page, 'Bet');
  await look('as P0 with a King: Bet');
  await slide(page, '#alpha-slider', 100);
  await look('alpha to 100');
  await save('06', 'study-panels', 'live-slider', live);
}

async function learningPanelVectors(browser, base) {
  const page = await trainer(browser, base);
  const panel = () => page.evaluate(() => {
    const body = document.getElementById('cfr-body');
    const value = body.querySelector('.cfr-exploit-val');
    if (!value) return { note: body.textContent.trim() };
    const actions = column => [...column.children].map(a => `${a.children[0].textContent} ${a.children[2].textContent}`);
    return {
      gap: value.textContent,
      grade: [...value.classList].at(-1),
      target: body.querySelector('.cfr-exploit-hint').textContent,
      badge: body.querySelector('.cfr-iter-badge').textContent,
      sections: [...body.querySelectorAll('.cfr-section')].map(section => ({
        title: section.querySelector('.cfr-section-header').textContent,
        columns: [...section.querySelectorAll('.cfr-col-hdr')].map(h => h.textContent),
        rows: [...section.querySelectorAll('.cfr-card-row')].map(row => ({
          card: row.children[0].textContent, learned: actions(row.children[1]), equilibrium: actions(row.children[2]),
        })),
      })),
    };
  });
  const controls = () => page.evaluate(() => ({
    open: document.getElementById('cfr-wrap').open,
    run_enabled: !document.getElementById('cfr-run').disabled,
    step_label: document.getElementById('cfr-step').textContent,
  }));
  const choices = await texts(page.locator('#cfr-preset option'));
  const idle = { ...(await controls()), chosen: await page.locator('#cfr-preset').inputValue(), ...(await panel()) };
  const runs = [];
  for (const rounds of ['100', '1000', '10000', '100000']) {
    await page.locator('#cfr-preset').evaluate((select, v) => { select.value = v; }, rounds);
    await page.evaluate(() => document.getElementById('cfr-run').click());
    runs.push({ rounds: Number(rounds), ...(await panel()) });
  }
  const tour = [];
  await page.evaluate(() => { document.getElementById('cfr-wrap').open = false; document.getElementById('cfr-step').click(); });
  for (let i = 0; i < 4; i++) {
    tour.push({ at_ms: i * 900, ...(await controls()), badge: (await panel()).badge });
    await page.clock.runFor(900);
  }
  tour.push({ at_ms: 3600, ...(await controls()), badge: (await panel()).badge });
  await save('06', 'study-panels', 'learning-panel', { choices, idle, runs, tour });
}

async function lesson(browser, base, hash = '') {
  const page = await (await browser.newContext()).newPage();
  await page.clock.install({ time: 0 });
  await page.goto(`${base}math.html${hash}`);
  await page.waitForSelector('body[data-ready="true"]');
  return page;
}

const sliders = (page, box) => page.locator(`${box} .slider`).evaluateAll(nodes => nodes.map(node => ({
  label: node.querySelector('input').getAttribute('aria-label'),
  shown: node.querySelector('.slider-value').textContent,
})));
const bars = (page, box) => page.locator(`${box} .bar-row`).evaluateAll(rows => rows.map(row =>
  `${row.querySelector('.bar-name').textContent} ${row.querySelector('.bar-value').textContent}`));

async function earlyLessonVectors(browser, base) {
  const save7 = (behavior, data) => save('07', 'lessons-1-to-5', behavior, data);

  async function quizzes() {
    const page = await lesson(browser, base);
    const found = [];
    for (const box of await page.locator('.guess').all()) {
      const options = await texts(box.locator('button'));
      const replies = [];
      for (const button of await box.locator('button').all()) {
        await button.click();
        replies.push(await text(box.locator('.guess-reply')));
      }
      found.push({
        lesson: await box.evaluate(node => node.closest('.lesson').id),
        question: await text(box.locator('.guess-question')), options, replies,
      });
    }
    await save7('quizzes', found);
  }

  async function size() {
    const page = await lesson(browser, base);
    const deals = [];
    const pick = p => page.locator('#tree-actions button', { hasText: p }).click();
    for (const option of await page.locator('#tree-deal option').evaluateAll(all => all.map(o => o.value))) {
      const moments = [];
      for (const path of [[], ['Check'], ['Check', 'Check'], ['Check', 'Bet'], ['Check', 'Bet', 'Fold'], ['Check', 'Bet', 'Call'], ['Bet'], ['Bet', 'Fold'], ['Bet', 'Call']]) {
        await page.locator('#tree-deal').selectOption(option);
        await page.locator('#tree-reset').click();
        for (const action of path) await pick(action);
        moments.push({ history: path, status: await text(page.locator('#tree-status')), buttons: await texts(page.locator('#tree-actions button')) });
      }
      deals.push({
        deal: await page.locator('#tree-deal option:checked').textContent(), moments,
        ends: await texts(page.locator('#tree-svg .node:has(rect) text')),
      });
    }
    const groups = async () => ({
      count: await text(page.locator('#group-count')),
      titles: await texts(page.locator('#group-body .group-title')),
      tiles: await page.locator('#group-body .tiles').evaluateAll(all => all.map(t => [...t.children].map(c => c.textContent))),
    });
    const open = await groups();
    await page.locator('#group-toggle').click();
    await save7('lesson-1-size', { count: await text(page.locator('#tree-count')), deals, both_cards: open, one_card: await groups() });
  }

  async function value() {
    const page = await lesson(browser, base);
    const view = async () => ({
      sliders: await sliders(page, '#value-sliders'), note: await text(page.locator('#value-note')),
      bars: await bars(page, '#value-bars'), verdict: await text(page.locator('#value-verdict')),
    });
    const spots = [];
    const go = async (h, card) => { await page.locator('#value-spot').selectOption(h); await page.locator('#value-card').selectOption(card); };
    const first = { spot: await text(page.locator('#value-spot option:checked')), card: await page.locator('#value-card').inputValue() };
    for (const h of HISTORIES) for (const card of CARDS) {
      await go(h, card);
      spots.push({ spot: await text(page.locator('#value-spot option:checked')), card, ...(await view()) });
    }
    await go('Bet', 'Q');
    const moved = [];
    for (const [jack, king] of [[60, 60], [20, 60], [21, 60], [0, 60], [0, 0]]) {
      await slide(page, '#value-sliders .slider:nth-child(1) input', jack);
      await slide(page, '#value-sliders .slider:nth-child(2) input', king);
      moved.push(await view());
    }
    await save7('lesson-2-value', { first, spots, queen_facing_a_bet: moved });
  }

  async function bluff() {
    const page = await lesson(browser, base);
    const start = await sliders(page, '#bluff-slider');
    const steps = [];
    for (let n = 0; n <= 60; n++) {
      await slide(page, '#bluff-slider input', n);
      steps.push({ sixtieths: n, shown: (await sliders(page, '#bluff-slider'))[0].shown, bars: await bars(page, '#bluff-bars'), verdict: await text(page.locator('#bluff-verdict')) });
    }
    await save7('lesson-3-bluff', { start, steps });
  }

  async function why() {
    const page = await lesson(browser, base);
    const start = await sliders(page, '#why-sliders');
    const plans = [];
    for (let bluff = 0; bluff <= 60; bluff += 10) for (let call = 0; call <= 60; call += 10) {
      await slide(page, '#why-sliders .slider:nth-child(1) input', bluff);
      await slide(page, '#why-sliders .slider:nth-child(2) input', call);
      plans.push({ jack_bluffs: bluff, queen_calls: call, best: await text(page.locator('#why-best')), verdict: await text(page.locator('#why-verdict')) });
    }
    await save7('lesson-4-why', { start, sixtieths: plans });
  }

  async function family() {
    const page = await lesson(browser, base);
    const start = { ...(await sliders(page, '#family-slider'))[0], keeps_up: await page.locator('#family-keep').isChecked() };
    const settings = [];
    for (const keeps_up of [true, false]) {
      await page.locator('#family-keep').setChecked(keeps_up);
      for (let n = 0; n <= 12; n++) {
        await slide(page, '#family-slider input', n);
        settings.push({
          keeps_up, thirty_sixths: n, shown: (await sliders(page, '#family-slider'))[0].shown, bars: await bars(page, '#family-chances'),
          earns: await text(page.locator('#family-value')), verdict: await text(page.locator('#family-verdict')),
        });
      }
    }
    await save7('lesson-5-family', { start, settings });
  }

  await Promise.all([quizzes(), size(), value(), bluff(), why(), family()]);
}

async function lateLessonVectors(browser, base) {
  const save8 = (behavior, data) => save('08', 'lessons-6-to-7', behavior, data);
  const leakView = page => page.evaluate(() => {
    const show = id => document.getElementById(id);
    return {
      plan: [...document.querySelectorAll('#leaks-sliders input')].map(i => Number(i.value)),
      earnings: [...show('leaks-table').tBodies[0].rows].map(r => [...r.cells].map(c => c.textContent)),
      gap: show('leaks-gap').textContent,
      verdict: show('leaks-verdict').textContent,
      advice: [...show('leaks-replies').children].map(box => ({ heading: box.querySelector('p').textContent, lines: [...box.querySelectorAll('li')].map(l => l.textContent) })),
      preset: [...show('leaks-presets').children].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent),
    };
  });
  const hashOf = page => page.evaluate(() => window.location.hash);

  async function leaks() {
    const page = await lesson(browser, base);
    const names = await texts(page.locator('#leaks-presets button'));
    const presets = [];
    for (const name of names) {
      await page.locator('#leaks-presets button', { hasText: name }).click();
      presets.push({ name, ...(await leakView(page)) });
    }
    const others = [];
    for (const plan of [
      Array(12).fill(0), Array(12).fill(60), [6, 21, 48, 15, 9, 54, 3, 27, 57, 12, 36, 51],
      [0, 0, 0, 20, 0, 60, 0, 20, 60, 0, 20, 60], [20, 0, 60, 30, 0, 60, 0, 20, 60, 0, 40, 60], [20, 0, 60, 20, 0, 60, 0, 20, 60, 0, 20, 60],
    ]) {
      await page.evaluate(p => { window.location.hash = 'mix=' + p.join(','); }, plan);
      await page.waitForFunction(p => [...document.querySelectorAll('#leaks-sliders input')].map(i => i.value).join() === p.join(), plan);
      others.push(await leakView(page));
    }
    await save8('leaks', { presets, other_plans: others });
  }

  async function address() {
    const cases = [];
    const twelve = '0,5,10,15,20,25,30,35,40,45,50,60';
    await Promise.all([
      ['12 numbers', `#mix=${twelve}`], ['no address', ''], ['11 numbers', '#mix=0,5,10,15,20,25,30,35,40,45,50'],
      ['13 numbers', `#mix=${twelve},1`], ['a number above 60', '#mix=0,5,10,15,20,25,30,35,40,45,50,61'],
      ['a negative number', '#mix=-1,5,10,15,20,25,30,35,40,45,50,60'], ['a decimal', '#mix=0.5,5,10,15,20,25,30,35,40,45,50,60'],
    ].map(async ([why, hash], i) => { cases[i] = { why, address: hash, plan: (await leakView(await lesson(browser, base, hash))).plan }; }));
    const page = await lesson(browser, base);
    await page.clock.pauseAt(1_000_000);
    const written = [{ after: 'load', address: await hashOf(page) }];
    await slide(page, '#leaks-sliders fieldset:nth-of-type(1) .slider:nth-of-type(1) input', 30);
    await page.clock.runFor(249);
    written.push({ after: 'one slider moves, then 249 ms', address: await hashOf(page) });
    await page.clock.runFor(1);
    written.push({ after: '1 ms more', address: await hashOf(page) });
    await save8('address', { read: cases, written });
  }

  async function learner() {
    const page = await lesson(browser, base);
    const view = () => page.evaluate(() => {
      const show = id => document.getElementById(id).textContent;
      return {
        steps: show('learn-count'), average_gap: show('learn-gap'), next_gap: show('learn-now-gap'), verdict: show('learn-verdict'),
        readout: show('learn-readout'),
        reference: document.querySelector('#learn-mix-chart .reference + text')?.textContent ?? null,
        notes: [...document.querySelectorAll('#learn-table tbody tr[data-card]')].map(r => [r.dataset.history, ...[...r.cells].map(c => c.textContent)].join(' | ')),
        disabled: [...document.querySelectorAll('#learn-steps button:disabled')].map(b => b.textContent),
      };
    });
    const buttons = await texts(page.locator('#learn-steps button'));
    const step = n => page.locator(`#learn-steps [data-steps="${n}"]`).click();
    const run = [{ pressed: [], ...(await view()) }];
    for (const pressed of [[1], [1], [10], [100], [1000], Array(8).fill(1000)]) {
      for (const n of pressed) await step(n);
      run.push({ pressed, ...(await view()) });
    }
    const decisions = [];
    for (const [i, name] of (await texts(page.locator('#learn-decision option'))).entries()) {
      await page.locator('#learn-decision').selectOption(String(i));
      const { reference, readout } = await view();
      decisions.push({ name, reference, readout });
    }
    await page.locator('#learn-steps .quiet').click();
    const { steps, verdict } = await view();
    await save8('learner', { buttons, run, decisions_at_the_end: decisions, start_again: { steps, verdict } });
  }

  await Promise.all([leaks(), address(), learner()]);
}

async function pageVectors() {
  const server = await serve();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const base = `http://127.0.0.1:${server.address().port}/${basename(SITE)}/`;
  try {
    await Promise.all([
      handVectors(browser, base), sessionVectors(browser, base), failureVectors(browser, base), panelVectors(browser, base),
      learningPanelVectors(browser, base), earlyLessonVectors(browser, base), lateLessonVectors(browser, base),
    ]);
  } finally {
    await browser.close();
    server.close();
  }
}

await Promise.all([engineVectors(), pageVectors()]);
