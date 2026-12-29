// The math page. pkcore works out every value; this file only draws.
// A "plan" is a LeducOpponent: a strategy for both seats, held by the WebAssembly.
// LeducMath (src/math.rs) scores plans and makes new ones from them.

const CARDS = ['J', 'Q', 'K'];
const CARD_NAME = { J: 'Jack', Q: 'Queen', K: 'King' };
const CARD_CLASS = { J: 'jack', Q: 'queen', K: 'king' };
// The six moments of one betting round when a player must choose.
const SPOTS = [
  ['',                'P0 opens'],
  ['Check',           'P1 after a check'],
  ['Bet',             'P1 after a bet'],
  ['Check,Bet',       'P0 after a check, then a bet'],
  ['Bet,Raise',       'P0 after a bet, then a raise'],
  ['Check,Bet,Raise', 'P1 after a check, a bet, then a raise'],
];
// Lanctot et al. 2017, for P0. The reading list has the link.
const PUBLISHED_VALUE = -0.085606;
// The page trains one plan for lessons 4 to 6, and keeps it at these stages.
const STAGES = [10, 100, 1000];
// After each of these steps, lesson 5 gets the two numbers that close in on the value.
const CHECKPOINTS = [1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 100, 150, 200, 300, 500, 700, 1000];
// Two values closer than this are the same number with rounding noise.
const SAME = 1e-9;
// Two values of a trained plan closer than this are the same for the reader.
const NEAR = 0.005;

const $ = id => document.getElementById(id);

let LeducMath, LeducLearner, LeducOpponent, LeducTable, LeducTrainer;

/** Reads an answer from pkcore. A refused call is a bug here, so be loud. */
function read(json, from) {
  const reply = JSON.parse(json);
  if (reply.error) throw new Error(`${from}: ${reply.error}`);
  return reply;
}

const ask = (method, ...args) => read(LeducMath[method](...args), `LeducMath.${method}`);
const look = (cards, shown, history) => read(LeducTable.look(cards, shown, history), 'LeducTable.look');
const spotOf = (plan, card, shown, history) => ask('spot', plan, card, shown, history);

// ── Small helpers ─────────────────────────────────────────────────────────────

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function svg(tag, attrs = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 8 of 20 → "2/5". */
function fraction(steps, of) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const d = gcd(steps, of);
  return steps % of === 0 ? String(steps / of) : `${steps / d}/${of / d}`;
}

/** Chips with a sign: "+0.50", "−1.00", "0.00". */
function chips(value, digits = 2) {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return (value < 0 ? '−' : '+') + size;
}

const number = n => n.toLocaleString('en-US');
const count = (n, noun) => `${number(n)} ${noun}${n === 1 ? '' : 's'}`;
const percent = chance => `${Math.round(chance * 100)}%`;
const spoken = betting => betting.replaceAll(',', ', ');

/** "Check", "Check and Bet", "Fold, Call and Raise". */
function list(names) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

function fill(select, options, start) {
  select.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
  select.value = start;
}

// ── Shared parts ──────────────────────────────────────────────────────────────

/**
 * A labelled slider that counts in whole steps up to `max`.
 * `onMove` gets the new step. `show` turns a step into the text beside the label.
 */
function slider(label, start, onMove, { max, show }) {
  const output = el('span', { className: 'slider-value' });
  const input = el('input', { type: 'range', min: 0, max, step: 1, value: start });
  const update = () => {
    output.textContent = show(Number(input.value));
    input.setAttribute('aria-valuetext', output.textContent);
  };
  input.addEventListener('input', () => { update(); onMove(Number(input.value)); });
  update();
  // The number is beside the label, not in it: a label should not change.
  input.setAttribute('aria-label', label);
  const node = el('div', { className: 'slider' },
    el('div', { className: 'slider-head' }, el('span', { textContent: label }), output),
    input);
  return { node, input };
}

/** A row of buttons with one pressed. `onPick` gets the value of the new one. */
function choices(box, options, start, onPick) {
  const buttons = new Map(options.map(([value, textContent]) => [value, el('button', { type: 'button', textContent })]));
  const press = chosen => {
    for (const [value, button] of buttons) button.setAttribute('aria-pressed', String(value === chosen));
  };
  for (const [value, button] of buttons) {
    button.dataset.value = value;
    button.addEventListener('click', () => { press(value); onPick(value); });
  }
  press(start);
  box.replaceChildren(...buttons.values());
}

const PLOT = { left: 38, right: 280, top: 14, bottom: 184 };

/**
 * Draws a line chart. Places along x go from 0 to 1.
 * `marks` is [x, [y of each series]]: where the reader is now.
 * `legend` names the series when their lines end too close together to label.
 */
function lineChart(chart, {
  xTicks, xTitle, yTicks, low, high, digits, format = v => chips(v, digits),
  series, reference, referenceText = format(reference), marks, legend = [],
}) {
  const x = at => PLOT.left + at * (PLOT.right - PLOT.left);
  const y = value => PLOT.top + (high - Math.min(high, Math.max(low, value))) / (high - low) * (PLOT.bottom - PLOT.top);
  const parts = [];
  for (const v of yTicks) {
    parts.push(
      svg('line', { class: 'grid', x1: PLOT.left, x2: PLOT.right, y1: y(v), y2: y(v) }),
      svg('text', { class: 'soft end', x: PLOT.left - 6, y: y(v) + 4.5 }, format(v)));
  }
  for (const [at, text] of xTicks) parts.push(svg('text', { class: 'soft', x: x(at), y: PLOT.bottom + 20 }, text));
  parts.push(svg('text', { class: 'soft', x: x(0.5), y: PLOT.bottom + 40 }, xTitle));
  if (reference !== undefined) {
    parts.push(
      svg('line', { class: 'reference', x1: PLOT.left, x2: PLOT.right, y1: y(reference), y2: y(reference) }),
      svg('text', { class: 'soft start', x: PLOT.right + 7, y: y(reference) + 4.5 }, referenceText));
  }
  for (const { style, name, points } of series) {
    parts.push(svg('polyline', { class: 'series ' + style, points: points.map(([at, v]) => `${x(at)},${y(v)}`).join(' ') }));
    if (name) parts.push(svg('text', { class: 'start', x: PLOT.right + 7, y: y(points.at(-1)[1]) + 4.5 }, name));
  }
  legend.forEach((name, i) => {
    parts.push(
      svg('circle', { class: 'dot ' + series[i].style, cx: PLOT.right + 12, cy: PLOT.top + 40 + 20 * i, r: 5 }),
      svg('text', { class: 'start', x: PLOT.right + 22, y: PLOT.top + 44.5 + 20 * i }, name));
  });
  const [at, values] = marks;
  parts.push(
    svg('line', { class: 'marker', x1: x(at), x2: x(at), y1: PLOT.top, y2: PLOT.bottom }),
    ...values.map((v, i) => svg('circle', { class: 'dot ' + series[i].style, cx: x(at), cy: y(v), r: 5 })));
  chart.replaceChildren(...parts);
}

/** Where along x the pointer is, from 0 to 1. */
function placeOnChart(chart, event) {
  const box = chart.getBoundingClientRect();
  const at = (event.clientX - box.left) / box.width * chart.viewBox.baseVal.width;
  return Math.min(1, Math.max(0, (at - PLOT.left) / (PLOT.right - PLOT.left)));
}

/** A click or a drag on the chart moves the slider `input()` gives. `step` turns a place into a step. */
function followPointer(chart, input, step = (at, max) => Math.round(at * max)) {
  const follow = event => {
    input().value = step(placeOnChart(chart, event), Number(input().max));
    input().dispatchEvent(new Event('input'));
  };
  chart.classList.add('follows');
  chart.addEventListener('pointerdown', follow);
  chart.addEventListener('pointermove', event => { if (event.buttons) follow(event); });
}

/** One bar for each row, on a scale from −`limit` to +`limit` chips. */
function drawBars(box, rows, limit) {
  box.replaceChildren(...rows.map(({ name, value, active }) => {
    const bar = el('span', { className: 'bar-fill ' + (value < 0 ? 'down' : 'up') });
    bar.style.width = `${Math.abs(value) / limit * 50}%`;
    const row = el('div', { className: 'bar-row' + (active ? ' active' : '') },
      el('span', { className: 'bar-name', textContent: name }),
      el('span', { className: 'bar-track' }, bar),
      el('span', { className: 'bar-value', textContent: chips(value) }));
    row.dataset.name = name;
    return row;
  }));
  const scale = el('span');
  scale.append(...[`−${limit}`, '0', `+${limit}`].map(textContent => el('span', { textContent })));
  box.append(el('div', { className: 'bar-scale' }, scale));
}

function setUpGuesses() {
  for (const guess of document.querySelectorAll('.guess')) {
    const buttons = [...guess.querySelectorAll('button')];
    const reply = guess.querySelector('.guess-reply');
    for (const button of buttons) {
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
        reply.textContent = button.textContent === guess.dataset.right
          ? 'Yes. Use the toy to see why.'
          : 'Not quite. Use the toy to find out.';
      });
    }
  }
}

// ── Lesson 1: the size of the game ────────────────────────────────────────────

function setUpSize() {
  const game = ask('game');
  $('size-count').textContent =
    `${game.deals} deals × ${game.endings / game.deals} ways to finish each = ${number(game.endings)} endings`;
  $('size-table').tBodies[0].replaceChildren(
    ...[['Round one', game.rounds[0]], ['Round two', game.rounds[1]], ['The whole game', game]].map(([name, round]) =>
      el('tr', {},
        el('th', { scope: 'row', textContent: name }),
        el('td', { textContent: number(round.spots) }),
        el('td', { textContent: number(round.decisions) }))));

  const cardOptions = CARDS.map(card => [card, card]);
  fill($('size-p0'), cardOptions, 'Q');
  fill($('size-p1'), cardOptions, 'K');
  let shown = '', history = '';

  function draw() {
    const cards = $('size-p0').value + $('size-p1').value;
    const hand = look(cards, shown, history);
    const [first, second = ''] = hand.history.split('|');
    const said = betting => (betting ? spoken(betting) : 'no bets yet');
    $('size-path').textContent = `Round one: ${said(first)}.`
      + (shown ? ` Public card: ${shown}. Round two: ${said(second)}.` : '');
    $('size-pot').textContent =
      `The pot holds ${count(hand.chips[0] + hand.chips[1], 'chip')}: ${hand.chips[0]} from P0 and ${hand.chips[1]} from P1.`;

    const step = (textContent, go) => {
      const button = el('button', { type: 'button', textContent });
      button.addEventListener('click', () => { go(); draw(); });
      return button;
    };
    let buttons = [];
    if (hand.turn === 'terminal') {
      const [p0] = hand.payoff;
      $('size-status').textContent = p0 === 0
        ? 'The hand is over. The cards are equal, so the pot is split and nobody wins a chip.'
        : `The hand is over. P${p0 > 0 ? 0 : 1} wins ${count(Math.abs(p0), 'chip')}.`;
    } else if (hand.turn === 'chance') {
      $('size-status').textContent = 'Round one is over. Turn up the public card.';
      const ranks = [...new Set(ask('runouts', cards).runouts.map(runout => runout.public))];
      buttons = ranks.map(rank => step(`Public card: ${rank}`, () => { shown = rank; }));
    } else {
      const me = Number(hand.turn.at(-1));
      $('size-status').textContent =
        `P${me} holds ${cards[me]} and acts now. P${me} cannot see P${1 - me}’s card.`;
      buttons = hand.legal_actions.map(({ action, cost }) => step(cost ? `${action} (+${cost})` : action, () => {
        history = read(LeducTable.apply(cards, shown, history, action), 'LeducTable.apply').history;
      }));
    }

    const box = $('size-actions');
    const hadFocus = box.contains(document.activeElement);
    box.replaceChildren(...buttons);
    // The button that was pressed is gone, so hand its focus on.
    if (hadFocus) (box.querySelector('button') ?? $('size-reset')).focus();
  }

  const restart = () => { shown = ''; history = ''; draw(); };
  $('size-p0').addEventListener('change', restart);
  $('size-p1').addEventListener('change', restart);
  $('size-reset').addEventListener('click', restart);
  draw();
}

// ── Lesson 2: what one card can change ────────────────────────────────────────

function setUpCard() {
  // With nobody betting, the value of the first action is the value of the card.
  const nobodyBets = LeducMath.check_down();
  const worth = CARDS.map(card => [card, spotOf(nobodyBets, card, '', '').actions[0].value]);
  nobodyBets.free();

  const cardOptions = CARDS.map(card => [card, CARD_NAME[card]]);
  fill($('card-mine'), cardOptions, 'J');
  fill($('card-theirs'), cardOptions, 'K');

  function draw() {
    const mine = $('card-mine').value;
    const { runouts } = ask('runouts', mine + $('card-theirs').value);
    const result = ({ payoff }) => (payoff[0] > 0 ? 'win' : payoff[0] < 0 ? 'lose' : 'split');
    const say = { win: 'You win', lose: 'You lose', split: 'Split' };
    $('card-tiles').replaceChildren(...runouts.map(runout => {
      const tile = el('div', { className: 'tile ' + result(runout) },
        el('span', { className: 'card ' + CARD_CLASS[runout.public], textContent: runout.public }),
        el('span', { textContent: say[result(runout)] }));
      tile.dataset.result = result(runout);
      return tile;
    }));
    const wins = runouts.filter(runout => result(runout) === 'win').length;
    const losses = runouts.filter(runout => result(runout) === 'lose').length;
    $('card-count').textContent = wins + losses === 0
      ? `The cards are equal. All ${runouts.length} public cards split the pot.`
      : `You win with ${wins} of the ${runouts.length} cards that can come, and you lose with ${losses}.`;

    drawBars($('card-bars'), worth.map(([card, value]) => ({ name: CARD_NAME[card], value, active: card === mine })), 1);
    const value = worth.find(([card]) => card === mine)[1];
    $('card-verdict').textContent =
      `Against a card you cannot see, a ${CARD_NAME[mine]} is worth ${chips(value)} chips a hand.`;
  }

  $('card-mine').addEventListener('change', draw);
  $('card-theirs').addEventListener('change', draw);
  draw();
}

// ── Lesson 3: the price of a call ─────────────────────────────────────────────

function setUpOdds() {
  const random = LeducOpponent.random();
  const lines = ['Check,Check', 'Bet,Call', 'Bet,Raise,Call'];

  /** The chips in play: P0 has a Jack, P1 a Queen, and a King is up. */
  function sizes(line) {
    const before = look('JQ', 'K', line);
    const after = look('JQ', 'K', line + '|Bet');
    const cost = (hand, name) => hand.legal_actions.find(({ action }) => action === name).cost;
    return { pot: before.chips[0] + before.chips[1], bet: cost(before, 'Bet'), call: cost(after, 'Call') };
  }

  /** A fold and a call for P1's Queen, when `share` of P0's bets are Jacks and the rest Kings. */
  function facing(line, share) {
    // P1 holds a Queen and a King is up. So P0 has two Jacks to bet with, but only one King.
    const jack = share <= 2 / 3 ? Math.min(1, share / (2 * (1 - share))) : 1;
    const king = share <= 2 / 3 ? 1 : Math.min(1, 2 * (1 - share) / share);
    let plan = random;
    for (const [card, bet] of [['J', jack], ['Q', 0], ['K', king]]) {
      const next = LeducMath.with_row(plan, card, 'K', line, [1 - bet, bet]);
      if (plan !== random) plan.free();
      plan = next;
    }
    const { actions } = spotOf(plan, 'Q', 'K', line + '|Bet');
    plan.free();
    return actions.filter(({ action }) => action !== 'Raise');
  }

  let line, of, series, control;

  function draw(n) {
    const [fold, call] = facing(line, n / of);
    const limit = Math.abs(series[1].points[0][1]);
    drawBars($('odds-bars'), [fold, call].map(({ action, value }, i) => ({ name: action, value, active: i === 1 })), limit);

    const gap = call.value - fold.value;
    $('odds-verdict').textContent = Math.abs(gap) < SAME
      ? 'Fold and Call are worth the same. It does not matter which you choose.'
      : `${gap > 0 ? 'Call' : 'Fold'} is better, by ${Math.abs(gap).toFixed(2)} chips a hand.`;

    lineChart($('odds-chart'), {
      yTicks: [-limit, 0, limit], low: -limit, high: limit, digits: 0,
      xTicks: [0, 1, 2, 3, 4].map(t => [t / 4, fraction(t * of / 4, of)]),
      xTitle: 'Share of bets that are bluffs',
      series,
      marks: [n / of, [fold.value, call.value]],
    });
  }

  function choose() {
    line = $('odds-line').value;
    const { pot, bet, call } = sizes(line);
    $('odds-pot').textContent =
      `The pot holds ${count(pot, 'chip')} before the bet. The bet is ${bet}. A call costs ${call}.`;
    // In these steps, a call is as good as a fold at step 8 for every pot.
    of = 2 * (pot + bet + call);
    // Both lines are straight, so two points draw them.
    const ends = [0, 1].map(share => facing(line, share));
    series = ['passive', 'active'].map((style, i) => ({
      style,
      name: ends[0][i].action,
      points: ends.map((actions, share) => [share, actions[i].value]),
    }));
    control = slider('Share of bets that are bluffs', of / 2, draw, { max: of, show: n => fraction(n, of) });
    $('odds-slider').replaceChildren(control.node);
    draw(of / 2);
  }

  fill($('odds-line'), lines.map(each => [each, `${spoken(each)}: the pot is ${sizes(each).pot}`]), lines[0]);
  $('odds-line').addEventListener('change', choose);
  followPointer($('odds-chart'), () => control.input);
  choose();
}

// ── The plan that lessons 4 to 6 use ──────────────────────────────────────────

/**
 * Trains a plan with the trainer's own method. `onProgress` gets the step
 * count now and then. Returns the report at each checkpoint, and the plan at
 * each stage.
 */
async function train(onProgress) {
  const trainer = new LeducTrainer();
  const reports = [];
  const plans = new Map();
  let done = 0, drawn = performance.now();
  try {
    for (const point of CHECKPOINTS) {
      reports.push(read(trainer.step(point - done), 'LeducTrainer.step'));
      done = point;
      if (STAGES.includes(point)) plans.set(point, LeducOpponent.from_json(trainer.snapshot()));
      // Let the page draw now and then, so it never looks stuck.
      if (performance.now() - drawn > 50) {
        onProgress(point);
        await new Promise(resolve => setTimeout(resolve));
        drawn = performance.now();
      }
    }
  } finally {
    trainer.free();
  }
  return { reports, plans };
}

// ── Lesson 4: why a good plan mixes ───────────────────────────────────────────

function mixVerdict(actions) {
  const used = actions.filter(({ chance }) => chance >= NEAR);
  const best = actions.reduce((a, b) => (b.value > a.value ? b : a));
  const worst = used.reduce((a, b) => (b.value < a.value ? b : a));
  const names = list(used.map(({ action }) => action));
  const uses = used.length === 1 ? `The plan always does one thing here: ${names}.` : `The plan uses ${names}.`;

  if (best.value - worst.value >= NEAR) {
    const more = `${best.action} is worth ${(best.value - worst.value).toFixed(2)} chips more`;
    return used.length === 1
      ? `${uses} But ${more}. The plan is not finished, and someone can use this.`
      : `${uses} But ${more} than ${worst.action}. The plan is not finished, and someone can use this.`;
  }
  if (used.length > 1) return `${uses} They are worth the same: less than 0.01 chips apart.`;
  const others = actions.filter(action => action !== used[0]);
  const next = others.reduce((a, b) => (b.value > a.value ? b : a));
  return used[0].value - next.value < NEAR
    ? `${uses} ${next.action} is worth the same, so the plan could mix here too.`
    : `${uses} It is worth ${(used[0].value - next.value).toFixed(2)} chips more than ${list(others.map(({ action }) => action)).replace(' and ', ' or ')}.`;
}

function setUpMix({ plans }) {
  let steps = STAGES.at(-1);

  function draw() {
    const { actions, reachable } = spotOf(plans.get(steps), $('mix-card').value, '', $('mix-spot').value);
    const head = el('div', { className: 'mix-row mix-head' },
      ...['Action', 'How often', '', 'Worth'].map(textContent => el('span', { textContent })));
    $('mix-rows').replaceChildren(head, ...actions.map(({ action, chance, value }) => {
      const bar = el('span', { className: 'bar-fill from-left' });
      bar.style.width = percent(chance);
      const row = el('div', { className: 'mix-row' },
        el('span', { className: 'bar-name', textContent: action }),
        el('span', { className: 'bar-track plain' }, bar),
        el('span', { className: 'bar-value mix-chance', textContent: percent(chance) }),
        el('span', { className: 'bar-value mix-worth', textContent: reachable ? chips(value) : '–' }));
      row.dataset.action = action;
      return row;
    }));
    $('mix-verdict').textContent = reachable
      ? mixVerdict(actions)
      : 'With this plan, the other player never lets the hand get here. So no action has a value.';
  }

  choices($('mix-trained'), STAGES.map(stage => [stage, count(stage, 'step')]), steps, stage => { steps = stage; draw(); });
  fill($('mix-card'), CARDS.map(card => [card, CARD_NAME[card]]), 'K');
  fill($('mix-spot'), SPOTS, '');
  $('mix-card').addEventListener('change', draw);
  $('mix-spot').addEventListener('change', draw);
  draw();
}

// ── Lesson 5: what the game is worth ──────────────────────────────────────────

function setUpWorth({ reports }) {
  const last = reports.length - 1;
  // Steps go on a log scale: the first ten matter more than the last ten.
  const across = step => Math.log(step) / Math.log(reports[last].iteration);
  const [lows, highs] = [0, 1].map(side => reports.map(report => [across(report.iteration), report.gap.value_range[side]]));

  function draw(i) {
    const { iteration, gap } = reports[i];
    const [low, high] = gap.value_range;
    $('worth-low').textContent = chips(low, 4);
    $('worth-high').textContent = chips(high, 4);
    $('worth-gap').textContent = gap.nash_conv.toFixed(4);
    $('worth-verdict').textContent = gap.nash_conv < 0.001
      ? `The two numbers almost meet. The game is worth about ${chips(PUBLISHED_VALUE, 3)} chips a hand to P0.`
      : `The value of the game is somewhere between the two numbers. So is the published value, ${chips(PUBLISHED_VALUE, 4)}.`;

    lineChart($('worth-chart'), {
      yTicks: [-2, -1, 0, 1, 2], low: -3, high: 3, digits: 0,
      xTicks: [1, 10, 100, 1000].map(step => [across(step), number(step)]),
      xTitle: 'Steps of training',
      reference: PUBLISHED_VALUE, referenceText: chips(PUBLISHED_VALUE, 4),
      series: [{ style: 'passive', points: lows }, { style: 'active', points: highs }],
      marks: [across(iteration), [low, high]],
      legend: ['At least', 'At most'],
    });
  }

  const start = reports.findIndex(report => report.iteration === STAGES[0]);
  const control = slider('Steps of training', start, draw, { max: last, show: i => count(reports[i].iteration, 'step') });
  $('worth-slider').append(control.node);
  // The checkpoints are not evenly spaced, so go to the one nearest the pointer.
  followPointer($('worth-chart'), () => control.input, at =>
    reports.reduce((best, report, i) =>
      (Math.abs(across(report.iteration) - at) < Math.abs(across(reports[best].iteration) - at) ? i : best), 0));
  draw(start);
}

// ── Lesson 6: break it ────────────────────────────────────────────────────────

function setUpLeaks({ plans }) {
  const perfect = plans.get(STAGES.at(-1));
  const habits = [
    ['', 'No bad habit'],
    ['jack_never_bluffs', 'The Jack never bluffs in round one'],
    ['king_always_bets', 'The King always bets in round one'],
    ['never_raises', 'Never raises'],
    ['never_folds', 'Never folds'],
    ['folds_without_a_pair', 'Folds without a pair in round two'],
    ['flips_a_coin', 'Flips a coin every time'],
  ];
  const before = ask('score', perfect);
  let seat = 0, habit = '';

  function draw() {
    let score = before;
    if (habit) {
      const plan = LeducMath.leak(perfect, habit, seat);
      score = ask('score', plan);
      plan.free();
    }
    const { value, best_response, nash_conv } = score;
    const now = [value, -value];
    const missing = now.map((earned, i) => Math.abs(best_response[i] - earned));

    $('leaks-table').tBodies[0].replaceChildren(...['P0', 'P1'].map((player, i) => {
      const cells = { now: chips(now[i], 4), best: chips(best_response[i], 4), missing: missing[i].toFixed(4) };
      const row = el('tr', {}, el('th', { scope: 'row', textContent: player }));
      row.dataset.player = player;
      for (const [column, textContent] of Object.entries(cells)) {
        const cell = el('td', { textContent });
        cell.dataset.column = column;
        row.append(cell);
      }
      return row;
    }));
    $('leaks-gap').textContent = nash_conv.toFixed(4);

    const other = 1 - seat;
    const lost = [before.value, -before.value][seat] - now[seat];
    const today = lost < 0.00005
      ? `This habit costs P${seat} nothing today, because P${other} plays as before.`
      : lost < NEAR
        ? `This habit costs P${seat} almost nothing today: less than 0.01 chips a hand.`
        : `This habit costs P${seat} ${lost.toFixed(2)} chips a hand today.`;
    $('leaks-verdict').textContent = habit
      ? `${today} But P${other} could win ${missing[other].toFixed(2)} chips a hand more with a new plan.`
      : `The plan is close to perfect. Neither player can win more than ${Math.max(...missing).toFixed(4)} chips a hand with a new plan.`;
  }

  choices($('leaks-seat'), [[0, 'P0'], [1, 'P1']], seat, chosen => { seat = chosen; draw(); });
  choices($('leaks-presets'), habits, habit, chosen => { habit = chosen; draw(); });
  draw();
}

// ── Lesson 7: learn it ────────────────────────────────────────────────────────

function setUpLearn() {
  const LIMIT = 1000;
  const CLOSE = 0.05; // a gap this small is close to perfect
  const methods = [['cfr', 'Plain CFR'], ['cfr_plus', 'CFR+']];
  const nameOf = Object.fromEntries(methods);
  // Each method keeps its own learner, so the reader can go back and forth.
  const runs = {};
  let method = 'cfr', pointed = null;

  // Steps go on a log scale: the first ten matter more than the last ten.
  const across = step => Math.log(step + 1) / Math.log(LIMIT + 1);
  // So do gaps: each line of the chart is ten times smaller than the one above.
  const power = gap => Math.log10(Math.max(gap, 1e-9));

  const reports = () => runs[method].reports;
  const last = () => reports().at(-1);
  const report = steps => read(runs[method].learner.step(steps), 'LeducLearner.step');

  function restart() {
    runs[method]?.learner.free();
    runs[method] = { learner: new LeducLearner(method), reports: [] };
    reports().push(report(0));
    pointed = null;
  }

  function run(steps) {
    const end = last().iteration + steps;
    // Every early step gets its own point. Later points are 10% apart.
    for (let at = last().iteration; at < end;) {
      const next = Math.min(end, Math.max(at + 1, Math.ceil(at * 1.1)));
      reports().push(report(next - at));
      at = next;
    }
  }

  const rowOf = shown => shown.rows.find(row => row.card === $('learn-card').value && row.history === $('learn-spot').value);

  function drawCharts() {
    const shown = pointed ?? last();
    const row = rowOf(shown);
    const place = row.actions.length - 1;
    const action = row.actions[place].toLowerCase();
    const xAxis = {
      xTicks: [0, 10, 100, 1000].map(n => [across(n), number(n)]),
      xTitle: 'Steps',
      legend: ['Next plan', 'Average'],
    };
    const lines = (next, average) => ({
      series: [['active', next], ['passive', average]].map(([style, of]) => ({
        style, points: reports().map(r => [across(r.iteration), of(r)]),
      })),
      marks: [across(shown.iteration), [next(shown), average(shown)]],
    });
    lineChart($('learn-gap-chart'), {
      ...xAxis, ...lines(r => power(r.current_nash_conv), r => power(r.nash_conv)),
      low: -3.5, high: 1, yTicks: [1, 0, -1, -2, -3], format: v => String(10 ** v),
    });
    lineChart($('learn-mix-chart'), {
      ...xAxis, ...lines(r => rowOf(r).current[place], r => rowOf(r).average[place]),
      low: 0, high: 1, yTicks: [0, 0.5, 1], format: v => String(v),
    });
    $('learn-mix-title').textContent = `How often it chooses to ${action} there`;
    $('learn-readout').textContent =
      `Step ${number(shown.iteration)}: the gap is ${shown.current_nash_conv.toFixed(4)} for the next plan and ${shown.nash_conv.toFixed(4)} for the average. ` +
      `The chance to ${action} is ${row.current[place].toFixed(2)} in the next plan and ${row.average[place].toFixed(2)} on average.`;
  }

  function drawTable() {
    const { actions, regret, current, average } = rowOf(last());
    $('learn-table').tBodies[0].replaceChildren(...actions.map((action, i) => {
      const row = el('tr', {},
        el('th', { scope: 'row', textContent: action }),
        ...[chips(regret[i]), current[i].toFixed(2), average[i].toFixed(2)].map(textContent => el('td', { textContent })));
      row.dataset.action = action;
      return row;
    }));
  }

  function draw() {
    const { iteration, nash_conv, current_nash_conv } = last();
    $('learn-count').textContent = number(iteration);
    $('learn-gap').textContent = nash_conv.toFixed(4);
    $('learn-now-gap').textContent = current_nash_conv.toFixed(4);

    const other = methods.map(([name]) => name).find(name => name !== method);
    const same = runs[other]?.reports.find(r => r.iteration === iteration);
    const state = nash_conv < CLOSE
      ? 'The average plan is close to perfect.'
      : 'The average plan still has mistakes. Run more steps.';
    $('learn-verdict').textContent = iteration === 0
      ? 'The computer knows nothing yet. It picks each action equally often.'
      : state + (same ? ` After the same ${count(iteration, 'step')}, ${nameOf[other]} has a gap of ${same.nash_conv.toFixed(4)}.` : '');

    for (const button of $('learn-steps').querySelectorAll('[data-steps]')) {
      button.disabled = iteration + Number(button.dataset.steps) > LIMIT;
    }
    drawTable();
    drawCharts();
  }

  choices($('learn-method'), methods, method, chosen => {
    method = chosen;
    pointed = null;
    if (!runs[method]) restart();
    draw();
  });

  for (const steps of [1, 10, 100]) {
    const button = el('button', { type: 'button', textContent: count(steps, 'step') });
    button.dataset.steps = steps;
    button.addEventListener('click', () => { run(steps); draw(); });
    $('learn-steps').append(button);
  }
  const again = el('button', { type: 'button', className: 'quiet', textContent: 'Start again' });
  again.addEventListener('click', () => { restart(); draw(); });
  $('learn-steps').append(again);

  // The worked example in "Show the rule": P1 holds a King and faces a bet.
  fill($('learn-card'), CARDS.map(card => [card, CARD_NAME[card]]), 'K');
  fill($('learn-spot'), SPOTS, 'Bet');
  const decide = () => { drawTable(); drawCharts(); };
  $('learn-card').addEventListener('change', decide);
  $('learn-spot').addEventListener('change', decide);

  for (const chart of [$('learn-gap-chart'), $('learn-mix-chart')]) {
    const point = event => {
      const at = placeOnChart(chart, event);
      const distance = r => Math.abs(across(r.iteration) - at);
      pointed = reports().reduce((best, r) => (distance(r) < distance(best) ? r : best));
      drawCharts();
    };
    chart.addEventListener('pointermove', point);
    chart.addEventListener('pointerdown', point);
    chart.addEventListener('pointerleave', () => { pointed = null; drawCharts(); });
  }

  restart();
  draw();
}

// ── Boot ──────────────────────────────────────────────────────────────────────

/** The toys that are not on the page yet. */
const waiting = () => [...document.querySelectorAll('.lesson')].filter(lesson => lesson.querySelector('.toy-body').hidden);

function say(lessons, text) {
  for (const lesson of lessons) lesson.querySelector('.toy-status').textContent = text;
}

/** Builds the toy of one lesson and shows it. */
function reveal(id, setUp) {
  setUp();
  $(id).querySelector('.toy-status').hidden = true;
  $(id).querySelector('.toy-body').hidden = false;
}

async function boot() {
  setUpGuesses();
  try {
    const wasm = await import('./pkg/pktoy_leduc.js');
    await wasm.default();
    ({ LeducMath, LeducLearner, LeducOpponent, LeducTable, LeducTrainer } = wasm);
    reveal('size', setUpSize);
    reveal('card', setUpCard);
    reveal('odds', setUpOdds);
    reveal('learn', setUpLearn);

    const total = count(CHECKPOINTS.at(-1), 'step');
    say(waiting(), `Training a plan for this toy: 0 of ${total}…`);
    const trained = await train(done => say(waiting(), `Training a plan for this toy: ${number(done)} of ${total}…`));
    reveal('mix', () => setUpMix(trained));
    reveal('worth', () => setUpWorth(trained));
    reveal('leaks', () => setUpLeaks(trained));
  } catch (e) {
    console.error(e);
    say(waiting(), 'This toy could not load. The text of the lesson still works.');
    return;
  }
  // The toys change the height of the page, so go to the linked lesson now.
  if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  document.body.dataset.ready = 'true';
}

boot();
