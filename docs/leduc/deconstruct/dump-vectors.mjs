// Writes the golden vectors of both DECON packs (neutral/ and specific/).
//
//   make build && node docs/leduc/deconstruct/dump-vectors.mjs
//
// It uses only what a consumer can reach: the exports of the built module, and
// the two pages in a real browser with a fixed clock and fixed random draws.
//
//   --site DIR        the game's folder in the built site (default: www/leduc)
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
const SITE = option('--site', join(HERE, '../../../www/leduc'));
const OUT = option('--out', HERE);
const PACKS = ['neutral', 'specific'];

const CARDS = ['J', 'Q', 'K'];
const DECK = [...'JJQQKK'];
const ACTIONS = ['Check', 'Bet', 'Call', 'Raise', 'Fold'];
/** The six moments of one betting round when a player must choose. */
const SPOTS = ['', 'Check', 'Check,Bet', 'Check,Bet,Raise', 'Bet', 'Bet,Raise'];
const FOLDS = ['Check,Bet,Fold', 'Check,Bet,Raise,Fold', 'Bet,Fold', 'Bet,Raise,Fold'];
const STAYS = ['Check,Check', 'Check,Bet,Call', 'Check,Bet,Raise,Call', 'Bet,Call', 'Bet,Raise,Call'];
const DEALS = CARDS.flatMap(a => CARDS.map(b => a + b));
const publicsFor = deal => CARDS.filter(card => deal !== card + card);
const SAME = 1e-9;

const list = text => (text ? text.split(',') : []);
const sum = numbers => numbers.reduce((a, b) => a + b, 0);

/** The draw in the middle of the step that deals these two cards. */
function dealDraw(cards) {
  const first = DECK.indexOf(cards[0]);
  const second = DECK.findIndex((card, i) => card === cards[1] && i !== first);
  return (first * 5 + (second < first ? second : second - 1) + 0.5) / 30;
}

/** The draw in the middle of the step that turns up `rank` after this deal. */
function publicDraw(cards, rank) {
  const left = [...DECK];
  for (const card of cards) left.splice(left.indexOf(card), 1);
  return (left.indexOf(rank) + 0.5) / 4;
}

// ── Output ────────────────────────────────────────────────────────────────────

const plain = v => v === null || typeof v !== 'object';
const flat = v => plain(v) || (Array.isArray(v) && v.every(plain));

/** JSON with 2-space indent, but a list or an object of plain values stays on one line. */
function pretty(value, pad = '') {
  if (plain(value)) return JSON.stringify(value);
  const inner = pad + '  ';
  if (Array.isArray(value)) {
    if (value.every(plain)) return `[${value.map(v => JSON.stringify(v)).join(', ')}]`;
    return `[\n${value.map(v => inner + pretty(v, inner)).join(',\n')}\n${pad}]`;
  }
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  if (entries.every(([, v]) => flat(v))) return `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${pretty(v)}`).join(', ')} }`;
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
  const k = await import(pathToFileURL(join(SITE, 'pkg/pktoy_leduc.js')));
  k.initSync({ module: await readFile(join(SITE, 'pkg/pktoy_leduc_bg.wasm')) });
  const { LeducTable: table, LeducOpponent: opponent, LeducMath: math, LeducTrainer, LeducLearner } = k;

  /** A reply, or a refusal with its message. Some calls answer with text and some throw. */
  const answer = call => {
    let reply;
    try {
      reply = call();
    } catch (error) {
      return { refused: true, message: error.message };
    }
    if (typeof reply !== 'string') return { refused: false };
    reply = JSON.parse(reply);
    return reply.error === undefined ? reply : { refused: true, message: reply.error };
  };
  const ask = call => {
    const reply = answer(call);
    if (reply.refused) throw new Error(reply.message);
    return reply;
  };
  const rounds = history => {
    const [first, second = ''] = history.split('|');
    return { round_one: list(first), round_two: list(second) };
  };
  const view = ({ private: cards, public: shown, history, turn, chips, legal_actions, payoff }) => ({
    cards, public: shown, ...rounds(history), turn, chips,
    legal: legal_actions.map(({ action, cost }) => `${action} ${cost}`), payoff,
  });

  // DECON-01
  const game = '01', rules = 'game-rules';
  const spread = count => Array.from({ length: count }, (_, i) => (i + 0.5) / count);
  await save(game, rules, 'deals', {
    in_order: spread(30).map(draw => ask(() => table.deal(draw)).private),
    first_view: view(ask(() => table.deal(dealDraw('QK')))),
    by_draw: [0, 0.03, 0.034, 0.05, 0.3, 0.5167, 0.75, 0.99, 0.9999999, 1].map(draw => ({ draw, cards: ask(() => table.deal(draw)).private })),
    public_cards: DEALS.map(deal => ({ cards: deal, in_order: spread(4).map(draw => ask(() => table.reveal(deal, 'Check,Check', draw)).public) })),
    public_by_draw: [0, 0.2499, 0.25, 0.4999, 0.5, 0.75, 0.9999999, 1].map(draw => ({ cards: 'QK', draw, public: ask(() => table.reveal('QK', 'Bet,Call', draw)).public })),
  });
  const at = (deal, shown, history) => view(ask(() => table.look(deal, shown, history)));
  const betting = [...SPOTS.map(spot => ['', spot]), ...STAYS.flatMap(line => SPOTS.map(spot => ['J', `${line}|${spot}`]))];
  await save(game, rules, 'betting', betting.map(([shown, history]) => {
    const text = history.replace(/\|$/, '');
    const { turn, chips, legal } = at('QK', shown, text);
    return {
      cards: 'QK', public: shown, ...rounds(text), turn, chips, legal,
      then: Object.fromEntries(ACTIONS.map(action => {
        const reply = answer(() => table.apply('QK', shown, text, action));
        return [action, reply.refused ? 'refused' : `${reply.turn}, chips ${reply.chips.join(' and ')}${reply.payoff ? `, payoff ${reply.payoff.join(' and ')}` : ''}`];
      })),
    };
  }));
  await save(game, rules, 'payoffs', {
    round_one_folds: FOLDS.map(line => {
      const { chips, payoff } = at('QK', '', line);
      for (const deal of DEALS) if (String(at(deal, '', line).payoff) !== String(payoff)) throw new Error('a fold that depends on the cards');
      return { round_one: list(line), chips, payoff };
    }),
    round_two: STAYS.flatMap(line => [...STAYS, ...FOLDS].map(second => {
      const p0_wins = {};
      let chips;
      for (const deal of DEALS) for (const shown of publicsFor(deal)) {
        const hand = at(deal, shown, `${line}|${second}`);
        if (hand.turn !== 'terminal' || hand.payoff[0] + hand.payoff[1] !== 0) throw new Error('not a zero-sum ending');
        chips = hand.chips;
        p0_wins[`${deal} ${shown}`] = hand.payoff[0];
      }
      return { round_one: list(line), round_two: list(second), chips, p0_wins };
    })),
  });
  await save(game, rules, 'counts', { stakes: ask(() => table.rules()), round_one_lines: ask(() => table.round_one_lines()).map(list), ...ask(() => math.game()) });
  await save(game, rules, 'runouts', DEALS.map(deal => ({ cards: deal, runouts: ask(() => math.runouts(deal)).runouts })));
  await save(game, rules, 'refusals', {
    hands: [
      ['one card', 'Q', '', ''], ['three cards', 'QKJ', '', ''], ['a card that is not in the deck', 'QA', '', ''],
      ['a card in lower case', 'qK', '', ''], ['a public card that is not in the deck', 'QK', 'X', 'Check,Check'],
      ['two public cards', 'QK', 'JJ', 'Check,Check'], ['three cards of one rank', 'JJ', 'J', 'Check,Check'],
      ['an unknown action', 'QK', '', 'Shove'], ['an empty action', 'QK', '', 'Check,'], ['a call with no bet', 'QK', '', 'Call'],
      ['a fold with no bet', 'QK', '', 'Check,Fold'], ['a second raise', 'QK', '', 'Bet,Raise,Raise'], ['an action after a fold', 'QK', '', 'Bet,Fold,Check'],
      ['a third check', 'QK', '', 'Check,Check,Check'], ['betting before the deal', '', '', 'Check'],
      ['a second round with no public card', 'QK', '', 'Check,Check|Check'], ['three rounds', 'QK', 'J', 'Check,Check|Check|Check'],
      ['a public card before round one ends', 'QK', 'J', 'Bet'], ['a public card after a fold', 'QK', 'J', 'Bet,Fold'],
    ].map(([why, cards, shown, history]) => ({ why, cards, public: shown, history, ...answer(() => table.look(cards, shown, history)) })),
    reveals: [
      ['in the middle of round one', 'QK', 'Bet'], ['after a fold', 'QK', 'Bet,Fold'], ['one card', 'Q', ''],
    ].map(([why, cards, history]) => ({ why, cards, history, ...answer(() => table.reveal(cards, history, 0.5)) })),
    acts: [
      ['an unknown action', '', 'Shove'], ['a fold with no bet', '', 'Fold'], ['after a fold', 'Bet,Fold', 'Check'], ['when the public card is next', 'Check,Check', 'Check'],
    ].map(([why, history, action]) => ({ why, cards: 'QK', history, action, ...answer(() => table.apply('QK', '', history, action)) })),
    runouts: ['', 'J', 'JA', 'JQK'].map(cards => ({ cards, ...answer(() => math.runouts(cards)) })),
  });

  // Strategies as rows: { card, public, history, probs }.
  const uniform = JSON.parse(new LeducTrainer().snapshot());
  const load = rows => opponent.from_json(JSON.stringify(rows));
  const random = opponent.random();
  const decisions = uniform.map(({ card, public: shown, history }) => {
    const { player, actions } = ask(() => math.spot(random, card, shown, history));
    return { card, public: shown, history, player, actions: actions.map(a => a.action) };
  });
  const key = row => `${row.card} ${row.public} ${row.history}`;
  /** Every row of a strategy, in the order of `decisions`, read through the 16 blocks of the grid. */
  const rowsOf = strategy => {
    const found = new Map();
    for (const [shown, line] of [['', ''], ...CARDS.flatMap(card => STAYS.map(way => [card, way]))]) {
      for (const { betting: now, cells } of ask(() => strategy.grid(shown, line))) for (const { card, probabilities } of cells) {
        const history = shown ? (now ? `${line}|${now}` : line) : now;
        found.set(key({ card, public: shown, history }), probabilities.map(p => p.prob));
      }
    }
    return decisions.map(d => ({ card: d.card, public: d.public, history: d.history, probs: found.get(key(d)) }));
  };
  /** A made-up strategy whose chances are quarters, so every number is exact. */
  const uneven = load(uniform.map((row, i) => ({
    ...row,
    probs: row.probs.length === 2 ? [(i % 5) / 4, 1 - (i % 5) / 4] : [[0, 0.25, 0.75], [0.5, 0.25, 0.25], [0.25, 0, 0.75], [1, 0, 0]][i % 4],
  })));
  const mixed = (first, second) => {
    const [a, b] = [rowsOf(first), rowsOf(second)];
    return load(decisions.map((d, i) => (d.player === 0 ? a : b)[i]));
  };
  const beatsRandom = opponent.beats_random();

  // DECON-02
  const slug2 = 'strategies';
  await save('02', slug2, 'decisions', decisions.map(({ card, public: shown, history, player, actions }) => ({ card, public: shown, ...rounds(history), player, actions })));
  // The value of each action to a player who answers Random, and plays the best reply from there on.
  const replies = [mixed(beatsRandom, random), mixed(random, beatsRandom)];
  await save('02', slug2, 'beats-random', {
    rows: rowsOf(beatsRandom).map((row, i) => {
      const { player, actions } = decisions[i];
      const values = ask(() => math.spot(replies[player], row.card, row.public, row.history)).actions.map(a => a.value);
      const best = Math.max(...values);
      return {
        card: row.card, public: row.public, ...rounds(row.history), player, plays: actions[row.probs.indexOf(1)],
        equal_best: actions.filter((_, a) => best - values[a] < SAME), values,
      };
    }),
  });
  await save('02', slug2, 'grid', [['', ''], ...CARDS.flatMap(card => STAYS.map(way => [card, way]))].map(([shown, line]) => ({
    public: shown, round_one: list(line),
    spots: ask(() => uneven.grid(shown, line)).map(({ player, betting: now, cells }) => ({
      player, betting: list(now), actions: cells[0].probabilities.map(p => p.action), chances: Object.fromEntries(cells.map(c => [c.card, c.probabilities.map(p => p.prob)])),
    })),
  })));
  const draws = [0, 0.2499, 0.25, 0.3, 0.5, 0.7, 0.75, 0.9999, 1];
  const picks = (strategy, cards, shown, history) => ({
    cards, public: shown, ...rounds(history), chances: ask(() => strategy.probabilities(cards, shown, history)).probabilities.map(p => `${p.action} ${p.prob}`),
    picks: draws.map(draw => ask(() => strategy.act(cards, shown, history, draw)).action),
  });
  const asked = [['QK', '', ''], ['QK', '', 'Check'], ['QK', '', 'Bet'], ['QJ', '', 'Bet'], ['KQ', '', 'Check,Bet'], ['JK', 'J', 'Check,Check'], ['QK', 'J', 'Bet,Call|Bet'], ['QQ', 'K', 'Bet,Raise,Call|Check,Bet,Raise']];
  await save('02', slug2, 'choosing', {
    draws,
    random: asked.map(a => picks(random, ...a)), beats_random: asked.map(a => picks(beatsRandom, ...a)), uneven: asked.map(a => picks(uneven, ...a)),
  });
  const changed = change => { const rows = structuredClone(uniform); return change(rows) ?? rows; };
  const loaded = (why, text) => {
    const reply = answer(() => opponent.from_json(text));
    return { why, ...reply };
  };
  await save('02', slug2, 'loading', [
    ['the 288 rows of Random', changed(() => {})],
    ['the rows in reverse order', changed(rows => rows.reverse())],
    ['chances that miss 1 by 0.0000000001', changed(rows => { rows[0].probs = [0.5, 0.5 + 1e-10]; })],
    ['chances that miss 1 by 0.00000001', changed(rows => { rows[0].probs = [0.5, 0.5 + 1e-8]; })],
    ['287 rows', changed(rows => rows.slice(0, 287))],
    ['no rows', []],
    ['one row twice', changed(rows => { rows.push(rows[0]); })],
    ['a chance too many', changed(rows => { rows[0].probs = [0.5, 0.5, 0]; })],
    ['a chance too few', changed(rows => { rows[0].probs = [1]; })],
    ['a chance below 0', changed(rows => { rows[0].probs = [-0.1, 1.1]; })],
    ['chances that add up to 1.4', changed(rows => { rows[0].probs = [0.9, 0.5]; })],
    ['a decision that does not exist', changed(rows => { rows[0].history = 'Fold'; })],
    ['a card that is not in the deck', changed(rows => { rows[0].card = 'A'; })],
    ['a row with no chances', changed(rows => { delete rows[0].probs; })],
  ].map(([why, rows]) => loaded(why, JSON.stringify(rows))).concat(loaded('text that is not rows', 'nonsense')));
  await save('02', slug2, 'refusals', {
    choices: [
      ['before the deal', '', '', ''], ['the public card is next', 'QK', '', 'Check,Check'], ['the hand is over', 'QK', '', 'Bet,Fold'],
      ['a history that cannot happen', 'QK', '', 'Call'], ['a card that is not in the deck', 'QA', '', ''], ['three cards of one rank', 'JJ', 'J', 'Check,Check'],
    ].map(([why, cards, shown, history]) => ({ why, cards, public: shown, history, ...answer(() => random.probabilities(cards, shown, history)), choice_refused: answer(() => random.act(cards, shown, history, 0.5)).refused ?? false })),
    blocks: [
      ['a public card with no round one', 'J', ''], ['a public card in the middle of round one', 'J', 'Bet'], ['round one with no public card', '', 'Bet,Call'], ['a public card that is not in the deck', 'X', 'Bet,Call'],
    ].map(([why, shown, line]) => ({ why, public: shown, round_one: line, ...answer(() => random.grid(shown, line)) })),
  });

  // DECON-03
  const slug3 = 'scoring';
  const always = strongest => load(decisions.map(({ card, public: shown, history, actions }) => ({
    card, public: shown, history, probs: actions.map((action, i) => Number(strongest ? i === actions.length - 1 : action === (actions.includes('Check') ? 'Check' : 'Fold'))),
  })));
  const nobodyBets = math.check_down();
  const plans = [
    ['Random', random], ['Beats random', beatsRandom], ['nobody bets, and every bet is called', nobodyBets], ['always the last legal action', always(true)],
    ['checks, and folds to every bet', always(false)], ['uneven play', uneven], ['P0 uneven, P1 Random', mixed(uneven, random)], ['P0 Random, P1 uneven', mixed(random, uneven)],
    ['P0 beats random, P1 Random', replies[0]], ['P0 Random, P1 beats random', replies[1]],
  ];
  const scoreOf = plan => {
    const { value, best_response, nash_conv, exploitability } = ask(() => math.score(plan));
    const half = ask(() => plan.nash_gap());
    if (half.exploitability !== exploitability || half.nash_conv !== nash_conv) throw new Error('the two scores differ');
    return { value, best_response, gap: nash_conv, half_gap: exploitability, value_range: half.value_range };
  };
  await save('03', slug3, 'scores', plans.map(([name, plan]) => ({ name, ...scoreOf(plan) })));
  await save('03', slug3, 'action-values', [plans[0], plans[2], plans[5]].map(([name, plan]) => ({
    name,
    decisions: decisions.map(d => {
      const { player, actions, reachable } = ask(() => math.spot(plan, d.card, d.public, d.history));
      return { card: d.card, public: d.public, ...rounds(d.history), player, reachable, chances: actions.map(a => a.chance), values: actions.map(a => a.value) };
    }),
  })));
  const LEAKS = ['never_folds', 'never_raises', 'jack_never_bluffs', 'king_always_bets', 'folds_without_a_pair', 'flips_a_coin'];
  const differences = (before, after) => {
    const [a, b] = [rowsOf(before), rowsOf(after)];
    return decisions.flatMap((d, i) => (String(a[i].probs) === String(b[i].probs) ? []
      : [{ card: d.card, public: d.public, ...rounds(d.history), player: d.player, before: a[i].probs, after: b[i].probs }]));
  };
  await save('03', slug3, 'leaks', LEAKS.flatMap(leak => [0, 1].map(seat => {
    const plan = math.leak(uneven, leak, seat);
    return { plan: 'uneven play', leak, seat, score: scoreOf(plan), changed_rows: differences(uneven, plan) };
  })));
  const reply = (why, card, shown, history, chances) => {
    let plan;
    const got = answer(() => { plan = math.with_row(random, card, shown, history, chances); return plan; });
    return { why, card, public: shown, history, chances: chances.map(n => (Number.isNaN(n) ? 'not a number' : n)), ...got, ...(got.refused ? {} : { changed_rows: differences(random, plan), score: scoreOf(plan) }) };
  };
  await save('03', slug3, 'changed-rows', [
    reply('a good row in round one', 'Q', '', '', [0.25, 0.75]), reply('a good row in round two', 'Q', 'K', 'Bet,Call', [0.25, 0.75]), reply('three actions', 'J', '', 'Bet', [1, 0, 0]),
    reply('too many chances', 'Q', '', '', [0.5, 0.25, 0.25]), reply('too few chances', 'Q', '', '', [1]), reply('no chances', 'Q', '', '', []),
    reply('chances that add up to 1.1', 'Q', '', '', [0.5, 0.6]), reply('a chance below 0', 'Q', '', '', [-0.1, 1.1]), reply('a chance that is not a number', 'Q', '', '', [NaN, 0.5]),
    reply('two chances where there are three actions', 'Q', '', 'Bet', [0.5, 0.5]), reply('a history that cannot happen', 'Q', '', 'Call', [0.5, 0.5]), reply('a round that is over', 'Q', '', 'Bet,Call', [0.5, 0.5]),
  ]);
  await save('03', slug3, 'refusals', {
    decisions: [
      ['a card that is not in the deck', 'A', '', ''], ['an unknown action', 'Q', '', 'Shove'], ['a history that cannot happen', 'Q', '', 'Call'], ['a round that is over', 'Q', '', 'Bet,Call'],
      ['a hand that is over', 'Q', '', 'Bet,Fold'], ['a public card before round one ends', 'Q', 'K', 'Bet'], ['a showdown', 'Q', 'K', 'Bet,Call|Check,Check'],
    ].map(([why, card, shown, history]) => ({ why, card, public: shown, history, ...answer(() => math.spot(random, card, shown, history)) })),
    leaks: [['a leak that does not exist', 'tilts', 0], ['a seat that does not exist', 'never_folds', 2]].map(([why, leak, seat]) => ({ why, leak, seat, ...answer(() => math.leak(random, leak, seat)) })),
  });

  // DECON-04
  const slug4 = 'learning';
  const trainer = new LeducTrainer();
  const progress = [], snapshots = [];
  let done = 0;
  for (const point of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 50, 100, 200, 400, 1000]) {
    const { iteration, gap } = ask(() => trainer.step(point - done));
    done = point;
    progress.push({ steps: iteration, gap: gap.nash_conv, half_gap: gap.exploitability, value_range: gap.value_range });
    if ([1, 10, 100, 400].includes(point)) {
      const text = trainer.snapshot();
      if (opponent.from_json(text).nash_gap() !== JSON.stringify(gap)) throw new Error('a snapshot lost something');
      snapshots.push({ steps: point, rows: JSON.parse(text).map(r => ({ card: r.card, public: r.public, ...rounds(r.history), chances: r.probs })) });
    }
  }
  await save('04', slug4, 'trainer-progress', progress);
  await save('04', slug4, 'trainer-plans', snapshots);
  const learn = (method, steps) => {
    const learner = new LeducLearner(method);
    return steps.map(n => {
      const { iteration, nash_conv, current_nash_conv, rows } = ask(() => learner.step(n));
      return {
        steps: iteration, average_gap: nash_conv, next_gap: current_nash_conv,
        rows: rows.map(({ player, card, history, actions, regret, current, average }) => ({ player, card, round_one: list(history), actions, regret, next: current, average })),
      };
    });
  };
  await save('04', slug4, 'plain-learner', learn('cfr', [0, 1, 1, 1, 7, 90, 900]));
  await save('04', slug4, 'plus-learner', learn('cfr_plus', [0, 1, 1, 1, 7, 90, 900]));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const checks = Object.fromEntries(['cfr', 'cfr_plus'].map(method => [method, same(learn(method, [3, 0, 7]).at(-1), learn(method, [10]).at(-1))]));
  const trained = learn('cfr_plus', [25])[0];
  await save('04', slug4, 'agreements', {
    batches_of_3_0_and_7_equal_one_of_10: checks,
    plus_learner_equals_trainer_after_25: trained.average_gap === ask(() => new LeducTrainer().step(25)).gap.nash_conv,
    unknown_method: answer(() => new LeducLearner('magic')),
  });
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

const clean = text => text.replace(/\s+/g, ' ').trim();
const text = async locator => clean(await locator.evaluate(node => node.textContent));
const texts = async locator => (await locator.evaluateAll(nodes => nodes.map(node => node.textContent))).map(clean);

/** Asks again and again, in real time, until `ready` says yes. The page's own clock may be stopped. */
async function until(what, ready) {
  for (const end = Date.now() + 60_000; Date.now() < end;) {
    if (await ready()) return;
    await new Promise(done => setTimeout(done, 5));
  }
  throw new Error(`gave up waiting: ${what}`);
}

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
  await page.waitForFunction(() => !document.getElementById('opponent').disabled && document.getElementById('btn-deal'));
  await page.clock.pauseAt(1_000_000);
  return page;
}

const setDraws = (page, draws) => page.evaluate(d => { window.draws = d; }, draws);
const press = (page, name) => page.evaluate(id => document.getElementById(id).click(), `btn-${name.toLowerCase()}`);
const choose = (page, id, value) => page.evaluate(([name, v]) => {
  const select = document.getElementById(name);
  select.value = v;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}, [id, value]);
const slide = (page, selector, n) => page.locator(selector).evaluate((input, value) => {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}, n);

const tableFrame = page => page.evaluate(() => {
  const tidy = node => node.textContent.replace(/\s+/g, ' ').trim();
  const show = id => document.getElementById(id);
  const rows = (panel, box) => (show(panel).hidden ? null
    : [...show(box).children].map(r => [...r.querySelectorAll('.prob-label, .prob-pct')].map(tidy).join(' ')));
  const live = show('grid').querySelector('td.live');
  return {
    table: {
      status: tidy(show('status')),
      p0: `${tidy(show('label-p0'))}: ${tidy(show('card-p0'))}`,
      p1: `${tidy(show('label-p1'))}: ${tidy(show('card-p1'))}`,
      public: show('card-public').classList.contains('empty') ? null : tidy(show('card-public')),
      round: tidy(show('round')), bet_size: tidy(show('bet-size')), pot: tidy(show('pot-chips')),
      chips: [tidy(show('chips-p0')), tidy(show('chips-p1'))],
      history_1: [...show('history-1').children].map(tidy),
      history_2: [...show('history-2').children].map(tidy),
      buttons: [...show('action-area').querySelectorAll('button:not(:disabled)')].map(tidy),
    },
    score: Object.fromEntries(['wins', 'losses', 'splits', 'chips'].map(id => [id, tidy(show(`sc-${id}`))])),
    panels: {
      ai: rows('ai-panel', 'prob-rows'), ai_note: show('ai-panel').hidden ? null : tidy(show('ai-gap')),
      hint: rows('hint-panel', 'hint-rows'), hint_note: show('hint-panel').hidden ? null : tidy(show('hint-gap')),
      grid: {
        public: show('grid-public').value, round_one: show('grid-line').disabled ? null : show('grid-line').value,
        marked: live ? `${tidy(live.closest('tr').previousSibling)}: ${live.dataset.card}` : null,
      },
      opponent_note: tidy(show('opponent-note')),
    },
  };
});

/** Lets the page do what it is waiting to do. */
async function wait(page, status) {
  const ms = status.endsWith('thinking…') ? 700 : status.endsWith('is next.') ? 500 : null;
  if (ms === null) throw new Error(`nothing to wait for: ${status}`);
  await page.clock.runFor(ms);
  return `${ms} ms`;
}

/** Plays one hand to its end. `replies` are the user's actions. The draws make the opponent's. */
async function playHand(page, replies, draws) {
  await setDraws(page, draws);
  const frames = [];
  const look = async after => frames.push({ after, ...(await tableFrame(page)) });
  await press(page, 'deal');
  await look('Deal');
  const left = [...replies];
  while (!/You (win|lose)|Split pot/.test(frames.at(-1).table.status)) {
    const { status, buttons } = frames.at(-1).table;
    if (status.startsWith('Error')) throw new Error(status);
    if (buttons.length) {
      if (!left.length) throw new Error(`the hand needs another reply: ${status}`);
      const action = left.shift();
      await press(page, action);
      await look(`you: ${action}`);
    } else {
      await look(await wait(page, status));
    }
  }
  if (left.length || await page.evaluate(() => window.draws.length)) throw new Error('something was left over');
  return frames;
}

/** The user's replies and the draws that make Random play one whole line. */
function script(seat, deal, shown, first, second) {
  const replies = [], draws = [dealDraw(deal)];
  for (const [n, round] of [first, second].entries()) {
    if (round === null) continue;
    if (n === 1) draws.push(publicDraw(deal, shown));
    list(round).forEach((action, i) => {
      if (i % 2 === seat) {
        replies.push(action);
        return;
      }
      const before = list(round).slice(0, i);
      const legal = /Bet|Raise/.test(before.at(-1) ?? '') ? (before.includes('Raise') ? ['Fold', 'Call'] : ['Fold', 'Call', 'Raise']) : ['Check', 'Bet'];
      draws.push((legal.indexOf(action) + 0.5) / legal.length);
    });
  }
  return { replies, draws };
}

/** For each seat: every way round one can end, every way round two can end, and each kind of showdown. */
const HANDS = [
  ...FOLDS.map((line, i) => [['QK', 'JQ', 'KJ', 'JJ'][i], null, line, null]),
  ['QK', 'J', STAYS[0], STAYS[0]], ['KQ', 'Q', STAYS[1], STAYS[1]], ['QQ', 'K', STAYS[2], STAYS[2]], ['JK', 'J', STAYS[3], STAYS[3]], ['KQ', 'K', STAYS[4], STAYS[4]],
  ['QJ', 'K', STAYS[0], FOLDS[0]], ['JK', 'Q', STAYS[1], FOLDS[1]], ['KK', 'Q', STAYS[3], FOLDS[2]], ['QJ', 'Q', STAYS[4], FOLDS[3]],
  ['KJ', 'Q', STAYS[2], STAYS[3]], ['JQ', 'Q', STAYS[4], STAYS[0]],
];

async function handVectors(browser, base) {
  const seats = await Promise.all([0, 1].map(async seat => {
    const page = await trainer(browser, base);
    if (seat === 1) await page.locator('#role-p1').click();
    const hands = [];
    for (const [deal, shown, first, second] of HANDS) {
      const { replies, draws } = script(seat, deal, shown, first, second);
      const frames = await playHand(page, replies, draws);
      const id = [`P${seat}`, deal, first.replaceAll(',', '-'), ...(second ? [shown, second.replaceAll(',', '-')] : [])].join('_').toLowerCase();
      hands.push({ id, seat, cards: deal, public: shown, round_one: list(first), round_two: list(second), frames: frames.map(({ after, table }) => ({ after, ...table })), score_after: frames.at(-1).score });
    }
    return hands;
  }));
  await save('05', 'hand-flow', 'hands', seats.flat());
}

async function sessionVectors(browser, base) {
  const page = await trainer(browser, base);
  const frames = [];
  const look = async after => {
    const { table, score } = await tableFrame(page);
    frames.push({ after, score, ...table });
  };
  const play = async (name, ...hand) => {
    const { replies, draws } = script(...hand);
    await playHand(page, replies, draws);
    await look(name);
  };
  await look('load');
  await play('a won hand', 0, 'QK', null, 'Bet,Fold', null);
  await play('a lost hand', 0, 'QK', 'J', 'Bet,Call', 'Check,Check');
  await play('a split hand', 0, 'QQ', 'K', 'Check,Check', 'Check,Check');
  await page.locator('#role-p0').click();
  await look('choose the seat already taken');
  await page.locator('#role-p1').click();
  await look('switch to P1 between hands');
  await play('a won hand as P1', 1, 'QK', 'J', 'Check,Check', 'Check,Check');
  await page.locator('#role-p0').click();
  await setDraws(page, [dealDraw('QK'), dealDraw('JQ'), 0.75]);
  await press(page, 'deal');
  await press(page, 'Check');
  await look('switch to P0, Deal, then Check: the opponent is thinking');
  await page.clock.runFor(600);
  await page.locator('#role-p1').click();
  await look('600 ms later, switch to P1 in the middle of the hand');
  await page.clock.runFor(699);
  await look('699 ms: the old move did not land');
  await page.clock.runFor(1);
  await look('1 ms more: the opponent opens the new hand');
  await save('05', 'hand-flow', 'session', frames);

  const timed = await trainer(browser, base);
  const status = () => text(timed.locator('#status'));
  const waits = [];
  const time = async (what, ms) => {
    const before = await status();
    await timed.clock.runFor(ms - 1);
    const early = await status();
    await timed.clock.runFor(1);
    const after = await status();
    if (before !== early || early === after) throw new Error(`${what}: not after ${ms} ms`);
    waits.push({ what, ms, status_before: before, status_1ms_early: early, status_after: after });
  };
  await setDraws(timed, [dealDraw('QK'), 0.5, publicDraw('QK', 'J')]);
  await press(timed, 'deal');
  await press(timed, 'Bet');
  await time('the opponent answers', 700);
  await time('the public card turns up', 500);
  await save('05', 'hand-flow', 'delays', waits);
}

async function rulesVectors(browser, base) {
  const context = await browser.newContext();
  const visit = async where => {
    const page = await where.newPage();
    await page.goto(base);
    await page.waitForFunction(() => document.getElementById('btn-deal'));
    return page;
  };
  const open = page => page.locator('#rules').evaluate(node => node.open);
  const first = await visit(context);
  const result = { rules: await texts(first.locator('#rules li')), open_on_first_visit: await open(first) };
  result.open_on_second_visit = await open(await visit(context));
  const blocked = await browser.newContext();
  await blocked.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  await visit(blocked);
  result.open_when_the_browser_keeps_nothing = await open(await visit(blocked));
  await save('05', 'hand-flow', 'rules-panel', result);
}

async function failureVectors(browser, base) {
  const open = async (path, block) => {
    const page = await (await browser.newContext()).newPage();
    await page.route(block, route => route.abort());
    await page.goto(base + path);
    return page;
  };
  const t = await open('', '**/*.wasm');
  await t.waitForFunction(() => document.getElementById('status').textContent.startsWith('The page could not start'));
  await save('05', 'hand-flow', 'engine-missing', {
    status_starts: (await text(t.locator('#status'))).split(':')[0],
    action_buttons: await texts(t.locator('#action-area button')),
    enabled: Object.fromEntries(await Promise.all(['opponent', 'btn-train', 'btn-reset', 'grid-public'].map(async id => [id, await t.locator(`#${id}`).isEnabled()]))),
  });
  const m = await open('math.html', '**/*.wasm');
  await m.waitForFunction(() => document.querySelector('.toy-status').textContent.includes('could not'));
  const quiz = m.locator('#size .guess');
  await quiz.locator('button', { hasText: '5,520' }).click();
  await save('07', 'lessons-1-to-3', 'engine-missing', {
    toy_notes: await texts(m.locator('.toy-status')), toys_shown: await m.locator('.toy-body:visible').count(), quiz_still_answers: await text(quiz.locator('.guess-reply')),
  });
}

const gridView = page => page.evaluate(() => {
  const tidy = node => node.textContent.replace(/\s+/g, ' ').trim();
  const rows = [...document.getElementById('grid').rows];
  const spots = [];
  for (let i = 1; i < rows.length; i += 2) {
    spots.push({ spot: tidy(rows[i]), cells: [...rows[i + 1].cells].map(cell => `${cell.dataset.card}: ${[...cell.querySelectorAll('.grid-prob')].map(p => [...p.children].map(tidy).join(' ')).join(', ')}`) });
  }
  return { name: tidy(document.getElementById('grid-name')), columns: [...rows[0].cells].map(tidy), round_one_choice: !document.getElementById('grid-line').disabled, spots };
});

const panelFrames = frames => frames.map(({ after, table, panels }) => ({ after, status: table.status, ...panels }));

async function panelVectors(browser, base) {
  const page = await trainer(browser, base);
  const save6 = (behavior, data) => save('06', 'panels', behavior, data);
  await page.locator('#strategy summary').click();
  await until('the grid', () => page.locator('#grid td').count());

  const views = [];
  const publicChoices = await texts(page.locator('#grid-public option'));
  const lineChoices = await texts(page.locator('#grid-line option'));
  for (const name of ['random', 'beats_random']) {
    await choose(page, 'opponent', name);
    for (const [shown, line] of [['', ''], ['Q', 'Check,Check'], ['K', 'Bet,Raise,Call']]) {
      await choose(page, 'grid-public', shown);
      if (line) await choose(page, 'grid-line', line);
      views.push({ opponent: name, public: shown, round_one: list(line), ...(await gridView(page)) });
    }
  }
  await save6('grid-views', { public_choices: publicChoices, round_one_choices: lineChoices, views });

  await choose(page, 'opponent', 'random');
  const hands = [];
  const hand = async (name, seat, ...rest) => {
    const { replies, draws } = script(seat, ...rest);
    hands.push({ name, frames: panelFrames(await playHand(page, replies, draws)) });
  };
  await hand('Random, as P0', 0, 'QK', 'J', 'Bet,Call', 'Check,Bet,Raise,Call');
  await page.locator('#role-p1').click();
  await hand('Random, as P1', 1, 'KQ', 'Q', 'Bet,Call', 'Check,Bet,Call');
  await page.locator('#role-p0').click();
  await choose(page, 'opponent', 'beats_random');
  await setDraws(page, [dealDraw('QK'), 0.5, 0.5, 0.5, 0.5, 0.5]);
  await press(page, 'deal');
  await press(page, 'Bet');
  await page.clock.runFor(700);
  hands.push({ name: 'Beats random, as P0: Deal, Bet, 700 ms', frames: panelFrames([{ after: '700 ms', ...(await tableFrame(page)) }]) });
  // A new choice waits for the next hand, and the grid stays with the hand.
  const frames = [];
  const look = async after => frames.push({ after, ...(await tableFrame(page)), grid_name: (await gridView(page)).name });
  await choose(page, 'opponent', 'random');
  await look('choose Random in the middle of the hand');
  await choose(page, 'grid-public', 'K');
  await look('choose the public card K in the grid');
  hands.push({ name: 'changes in the middle of a hand', frames: frames.map(f => ({ after: f.after, status: f.table.status, grid_name: f.grid_name, ...f.panels })) });
  await save6('panels-in-play', hands);
}

const trainingView = page => page.evaluate(() => {
  const tidy = id => document.getElementById(id).textContent.replace(/\s+/g, ' ').trim();
  const enabled = id => !document.getElementById(id).disabled;
  return {
    train_button: tidy('btn-train'), train_enabled: enabled('btn-train'), reset_enabled: enabled('btn-reset'),
    iterations: tidy('train-iteration'), exploitability: tidy('train-gap'), range: tidy('train-range'), status: tidy('train-status'),
    opponent: document.getElementById('opponent').value,
    choices: [...document.getElementById('opponent').options].map(o => `${o.textContent}${o.disabled ? ' [off]' : ''}`),
    saved: document.getElementById('saved').hidden ? [] : [...document.getElementById('saved').tBodies[0].rows].map(r => [...r.cells].map(c => c.textContent).join(': ')),
    hint_shown: !document.getElementById('hint-panel').hidden,
  };
});

async function trainingVectors(browser, base) {
  const save6 = (behavior, data) => save('06', 'panels', behavior, data);
  const click = (page, id) => page.evaluate(name => document.getElementById(name).click(), id);
  const button = page => text(page.locator('#btn-train'));

  async function fullRun() {
    const page = await trainer(browser, base);
    const before = await trainingView(page);
    // Each message from the training is one change of the page.
    await page.evaluate(() => {
      window.seen = [];
      const get = id => document.getElementById(id).textContent;
      new MutationObserver(() => window.seen.push([get('train-iteration'), get('train-gap'), get('train-range'), get('train-status'), get('btn-train')]))
        .observe(document.getElementById('training'), { childList: true, subtree: true, characterData: true });
    });
    await click(page, 'btn-train');
    await until('the training', async () => (await button(page)) === 'Trained');
    const seen = (await page.evaluate(() => window.seen)).map(row => row.map(clean));
    const steps = [], messages = [];
    for (const [iterations, gap, range, status, label] of seen) {
      if (iterations !== '0' && iterations !== steps.at(-1)?.iterations) steps.push({ iterations, exploitability: gap, range: range.match(/between (\S+) and (\S+)/).slice(1) });
      if (status !== messages.at(-1)?.status || label !== messages.at(-1)?.button) messages.push({ iterations, status, button: label });
    }
    const after = await trainingView(page);
    const tips = [];
    const box = await page.locator('#training').evaluate(node => { node.open = true; const { left, top, width } = document.getElementById('chart').getBoundingClientRect(); return { left, top, width }; });
    for (const across of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
      await page.locator('#chart').evaluate((node, x) => node.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: 0, bubbles: true })), box.left + ((44 + across * 384) / 440) * box.width);
      tips.push({ across, tip: await text(page.locator('#chart-tip')) });
    }
    await page.locator('#chart').evaluate(node => node.dispatchEvent(new PointerEvent('pointerleave')));
    const tipHidden = await page.locator('#chart-tip').evaluate(node => node.hidden);
    await save6('training-run', { before, steps, messages, after, chart: { labels: await texts(page.locator('#chart text')), tips, tip_hidden_when_the_pointer_leaves: tipHidden } });

    // Play the trained strategies, with the hint.
    const notes = {};
    for (const name of ['random', 'beats_random', 'trained_10', 'trained_100', 'trained_400']) {
      await choose(page, 'opponent', name);
      notes[name] = await text(page.locator('#opponent-note'));
    }
    const hands = [];
    for (const [name, deal, shown, replies, draws] of [
      ['a call in each round', 'KJ', 'Q', ['Check', 'Call', 'Check', 'Call', 'Fold'], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]],
      ['a Jack that bets', 'JQ', 'J', ['Bet', 'Call', 'Bet', 'Call'], [0.99, 0.5, 0.5, 0.5, 0.5]],
    ]) {
      await setDraws(page, [dealDraw(deal), draws[0], publicDraw(deal, shown), ...draws.slice(1)]);
      const frames = [];
      const look = async after => frames.push({ after, ...(await tableFrame(page)) });
      await press(page, 'deal');
      await look('Deal');
      while (!/You (win|lose)|Split pot/.test(frames.at(-1).table.status)) {
        const { status, buttons } = frames.at(-1).table;
        if (status.startsWith('Error')) throw new Error(status);
        // The first reply on the list that is legal now.
        const reply = buttons.length ? replies.find(r => buttons.some(b => b.startsWith(r))) : null;
        if (reply) {
          await press(page, reply);
          await look(`you: ${reply}`);
        } else {
          await look(await wait(page, status));
        }
      }
      hands.push({ name, cards: deal, frames: panelFrames(frames) });
    }
    await save6('trained-play', { notes, opponent: 'trained_400', hands });
  }

  async function controls() {
    const page = await trainer(browser, base);
    const frames = [];
    // How far it got when the button landed depends on the machine, so those numbers are left out.
    const look = async after => {
      const { iterations, exploitability, range, ...rest } = await trainingView(page);
      frames.push({ after, ...rest, ...(iterations === '0' ? { iterations, exploitability, range } : {}) });
    };
    await look('load');
    await click(page, 'btn-train');
    await look('Train');
    await until('the first saved strategy', () => page.locator('#opponent option[value="trained_10"]').evaluate(o => !o.disabled));
    await click(page, 'btn-train');
    await look('Pause, after the first saved strategy');
    const stopped = await text(page.locator('#train-iteration'));
    await new Promise(done => setTimeout(done, 300));
    if (await text(page.locator('#train-iteration')) !== stopped) throw new Error('the pause did not hold');
    if (Number(stopped) >= 100) throw new Error('the pause came too late');
    await choose(page, 'opponent', 'trained_10');
    await setDraws(page, [dealDraw('QK'), 0.5]);
    await press(page, 'deal');
    await press(page, 'Bet');
    const hint = (await tableFrame(page)).panels;
    await look('choose the saved strategy, Deal, Bet');
    await click(page, 'btn-reset');
    await look('Reset');
    const note = (await tableFrame(page)).panels.opponent_note;
    await click(page, 'btn-train');
    await until('training again', () => page.locator('#opponent option[value="trained_10"]').evaluate(o => !o.disabled));
    await click(page, 'btn-train');
    await look('Train again from nothing, then Pause after the first saved strategy');
    await click(page, 'btn-train');
    await look('Continue');
    await until('the end', async () => (await button(page)) === 'Trained');
    await look('wait for the end');

    const broken = await (await browser.newContext()).newPage();
    await broken.route('**/worker.js', route => route.abort());
    await broken.goto(base);
    await broken.waitForFunction(() => document.getElementById('btn-deal'));
    await click(broken, 'btn-train');
    await until('the failure', async () => (await text(broken.locator('#train-status'))).includes('Error'));
    const { train_button, reset_enabled, status } = await trainingView(broken);
    await save6('training-controls', { frames, hint_after_10: { hint: hint.hint, hint_note: hint.hint_note }, note_after_reset: note, training_cannot_load: { train_button, reset_enabled, status_starts: status.split(':')[0] } });
  }

  await Promise.all([fullRun(), controls()]);
}

async function lesson(browser, base) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${base}math.html`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  return page;
}

const sliderView = (page, box) => page.locator(`${box} .slider`).evaluate(node => ({
  label: node.querySelector('input').getAttribute('aria-label'), shown: node.querySelector('.slider-value').textContent,
  position: Number(node.querySelector('input').value), max: Number(node.querySelector('input').max),
}));
const bars = (page, box) => page.locator(`${box} .bar-row`).evaluateAll(rows => rows.map(row =>
  `${row.querySelector('.bar-name').textContent} ${row.querySelector('.bar-value').textContent}${row.classList.contains('active') ? ' [marked]' : ''}`));
const pressed = (page, box) => page.locator(`${box} [aria-pressed="true"]`).evaluateAll(all => all.map(b => b.textContent));
const point = (page, chart, across) => page.locator(chart).evaluate((node, at) => {
  const { left, width } = node.getBoundingClientRect();
  node.dispatchEvent(new PointerEvent('pointerdown', { clientX: left + ((38 + at * 242) / 360) * width, clientY: 0, bubbles: true }));
}, across);

async function earlyLessonVectors(browser, base) {
  const save7 = (behavior, data) => save('07', 'lessons-1-to-3', behavior, data);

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
      found.push({ lesson: await box.evaluate(node => node.closest('.lesson').id), question: await text(box.locator('.guess-question')), options, replies });
    }
    await save7('quizzes', found);
  }

  async function size() {
    const page = await lesson(browser, base);
    const view = async () => ({
      path: await text(page.locator('#size-path')), pot: await text(page.locator('#size-pot')), status: await text(page.locator('#size-status')), buttons: await texts(page.locator('#size-actions button')),
    });
    const start = { p0: await page.locator('#size-p0').inputValue(), p1: await page.locator('#size-p1').inputValue(), ...(await view()) };
    const walk = async steps => {
      await page.locator('#size-reset').click();
      for (const step of steps) await page.evaluate(label => [...document.querySelectorAll('#size-actions button')].find(b => b.textContent.startsWith(label)).click(), step);
    };
    const moments = [];
    const show = async (deal, steps) => { await walk(steps); moments.push({ cards: deal, pressed: steps, ...(await view()) }); };
    for (const line of [...SPOTS, ...FOLDS, ...STAYS]) await show('QK', list(line));
    for (const line of [...SPOTS, ...FOLDS, ...STAYS]) await show('QK', [...list('Bet,Raise,Call'), 'Public card: J', ...list(line)]);
    const deals = [];
    for (const deal of DEALS) {
      await page.locator('#size-p0').selectOption(deal[0]);
      await page.locator('#size-p1').selectOption(deal[1]);
      await walk(['Check', 'Check']);
      const offered = await texts(page.locator('#size-actions button'));
      const ends = [];
      for (const shown of offered) {
        await walk(['Check', 'Check', shown, 'Check', 'Check']);
        ends.push(await text(page.locator('#size-status')));
      }
      deals.push({ cards: deal, public_cards: offered, after_four_checks: ends });
    }
    await save7('lesson-1-size', { count: await text(page.locator('#size-count')), table: await page.locator('#size-table tbody tr').evaluateAll(rows => rows.map(r => [...r.cells].map(c => c.textContent))), start, moments, deals });
  }

  async function card() {
    const page = await lesson(browser, base);
    const start = [await page.locator('#card-mine').inputValue(), await page.locator('#card-theirs').inputValue()];
    const pairs = [];
    for (const mine of CARDS) for (const theirs of CARDS) {
      await page.locator('#card-mine').selectOption(mine);
      await page.locator('#card-theirs').selectOption(theirs);
      pairs.push({
        yours: mine, theirs, public_cards: await page.locator('#card-tiles .tile').evaluateAll(tiles => tiles.map(t => [...t.children].map(c => c.textContent).join(' '))),
        count: await text(page.locator('#card-count')), worth: await bars(page, '#card-bars'), verdict: await text(page.locator('#card-verdict')),
      });
    }
    await save7('lesson-2-card', { start, pairs });
  }

  async function odds() {
    const page = await lesson(browser, base);
    const choices = await texts(page.locator('#odds-line option'));
    const lines = [];
    for (const line of await page.locator('#odds-line option').evaluateAll(all => all.map(o => o.value))) {
      await page.locator('#odds-line').selectOption(line);
      const start = await sliderView(page, '#odds-slider');
      const steps = [];
      for (let n = 0; n <= start.max; n++) {
        await slide(page, '#odds-slider input', n);
        steps.push({ position: n, share: (await sliderView(page, '#odds-slider')).shown, bars: await bars(page, '#odds-bars'), verdict: await text(page.locator('#odds-verdict')) });
      }
      const clicks = [];
      for (const across of [0, 0.4, 1]) {
        await point(page, '#odds-chart', across);
        clicks.push({ across, position: (await sliderView(page, '#odds-slider')).position });
      }
      lines.push({ round_one: list(line), pot: await text(page.locator('#odds-pot')), start, chart_labels: await texts(page.locator('#odds-chart text')), steps, chart_clicks: clicks });
    }
    await save7('lesson-3-odds', { choices, lines });
  }

  await Promise.all([quizzes(), size(), card(), odds()]);
}

async function lateLessonVectors(browser, base) {
  const save8 = (behavior, data) => save('08', 'lessons-4-to-7', behavior, data);

  async function mix() {
    const page = await lesson(browser, base);
    const start = { trained: await pressed(page, '#mix-trained'), card: await page.locator('#mix-card').inputValue(), spot: await text(page.locator('#mix-spot option:checked')) };
    const views = [];
    for (const button of await page.locator('#mix-trained button').all()) {
      await button.click();
      for (const c of CARDS) for (const spot of await page.locator('#mix-spot option').evaluateAll(all => all.map(o => o.value))) {
        await page.locator('#mix-card').selectOption(c);
        await page.locator('#mix-spot').selectOption(spot);
        views.push({
          trained: await text(button), card: c, spot: await text(page.locator('#mix-spot option:checked')),
          rows: await page.locator('#mix-rows .mix-row:not(.mix-head)').evaluateAll(rows => rows.map(r => [r.dataset.action, r.querySelector('.mix-chance').textContent, r.querySelector('.mix-worth').textContent].join(' '))),
          verdict: await text(page.locator('#mix-verdict')),
        });
      }
    }
    await save8('lesson-4-mix', { start, views });
  }

  async function worth() {
    const page = await lesson(browser, base);
    const start = await sliderView(page, '#worth-slider');
    const positions = [];
    for (let n = 0; n <= start.max; n++) {
      await slide(page, '#worth-slider input', n);
      positions.push({ position: n, shown: (await sliderView(page, '#worth-slider')).shown, at_least: await text(page.locator('#worth-low')), at_most: await text(page.locator('#worth-high')), room: await text(page.locator('#worth-gap')), verdict: await text(page.locator('#worth-verdict')) });
    }
    const clicks = [];
    for (const across of [0, 0.2, 1 / 3, 0.5, 0.8, 1]) {
      await point(page, '#worth-chart', across);
      clicks.push({ across: Number(across.toFixed(4)), shown: (await sliderView(page, '#worth-slider')).shown });
    }
    await save8('lesson-5-worth', { start, positions, chart_labels: await texts(page.locator('#worth-chart text')), chart_clicks: clicks });
  }

  async function leaks() {
    const page = await lesson(browser, base);
    const start = { seat: await pressed(page, '#leaks-seat'), habit: await pressed(page, '#leaks-presets') };
    const views = [];
    for (const seat of await page.locator('#leaks-seat button').all()) for (const habit of await page.locator('#leaks-presets button').all()) {
      await seat.click();
      await habit.click();
      views.push({
        seat: await text(seat), habit: await text(habit), table: await page.locator('#leaks-table tbody tr').evaluateAll(rows => rows.map(r => [...r.cells].map(c => c.textContent))),
        gap: await text(page.locator('#leaks-gap')), verdict: await text(page.locator('#leaks-verdict')),
      });
    }
    await save8('lesson-6-leaks', { start, views });
  }

  async function learn() {
    const page = await lesson(browser, base);
    const view = () => page.evaluate(() => {
      const show = id => document.getElementById(id).textContent;
      return {
        steps: show('learn-count'), average_gap: show('learn-gap'), next_gap: show('learn-now-gap'), verdict: show('learn-verdict'), readout: show('learn-readout'), chart_title: show('learn-mix-title'),
        rows: [...document.querySelectorAll('#learn-table tbody tr')].map(r => [...r.cells].map(c => c.textContent).join(' ')),
        off: [...document.querySelectorAll('#learn-steps button:disabled')].map(b => b.textContent),
      };
    });
    const start = { method: await pressed(page, '#learn-method'), buttons: await texts(page.locator('#learn-steps button')), card: await page.locator('#learn-card').inputValue(), spot: await text(page.locator('#learn-spot option:checked')), ...(await view()) };
    const frames = [];
    const press = async (after, ...steps) => {
      for (const n of steps) await page.locator(`#learn-steps [data-steps="${n}"]`).click();
      frames.push({ after, ...(await view()) });
    };
    const method = async (name, label) => {
      await page.locator(`#learn-method [data-value="${name}"]`).click();
      frames.push({ after: `choose ${label}`, ...(await view()) });
    };
    await press('1 step', 1);
    await press('1 step', 1);
    await press('10 steps', 10);
    await press('100 steps', 100);
    await method('cfr_plus', 'CFR+');
    await press('1 step, 1 step, 10 steps, 100 steps', 1, 1, 10, 100);
    await press('100 steps, 8 times', ...Array(8).fill(100));
    await method('cfr', 'Plain CFR');
    await press('100 steps, 8 times', ...Array(8).fill(100));
    await press('10 steps, 8 times, then 1 step, 8 times', ...Array(8).fill(10), ...Array(8).fill(1));
    const decisions = [];
    for (const c of CARDS) for (const spot of await page.locator('#learn-spot option').evaluateAll(all => all.map(o => o.value))) {
      await page.locator('#learn-card').selectOption(c);
      await page.locator('#learn-spot').selectOption(spot);
      const { rows, readout, chart_title } = await view();
      decisions.push({ card: c, spot: await text(page.locator('#learn-spot option:checked')), rows, chart_title, readout });
    }
    const pointed = [];
    for (const across of [0, 0.3, 0.5, 0.7, 0.9, 1]) {
      await point(page, '#learn-gap-chart', across);
      pointed.push({ across, readout: (await view()).readout });
    }
    const labels = { gap_chart: await texts(page.locator('#learn-gap-chart text')), chance_chart: await texts(page.locator('#learn-mix-chart text')) };
    await page.locator('#learn-gap-chart').evaluate(node => node.dispatchEvent(new PointerEvent('pointerleave')));
    pointed.push({ across: null, readout: (await view()).readout });
    await page.locator('#learn-steps .quiet').click();
    const { steps, verdict } = await view();
    await save8('lesson-7-learn', { start, frames, decisions_at_the_end: decisions, pointing_at_the_gap_chart: pointed, chart_labels: labels, start_again: { steps, verdict } });
  }

  await Promise.all([mix(), worth(), leaks(), learn()]);
}

async function pageVectors() {
  const server = await serve();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const base = `http://127.0.0.1:${server.address().port}/${basename(SITE)}/`;
  try {
    await Promise.all([
      handVectors(browser, base), sessionVectors(browser, base), rulesVectors(browser, base), failureVectors(browser, base), panelVectors(browser, base),
      trainingVectors(browser, base), earlyLessonVectors(browser, base), lateLessonVectors(browser, base),
    ]);
  } finally {
    await browser.close();
    server.close();
  }
}

await Promise.all([engineVectors(), pageVectors()]);
