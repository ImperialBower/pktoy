// The math page. pkcore works out every value; this file only draws.
// KuhnMath (src/math.rs) takes a "mix": 12 chances, four moments × J, Q, K.

const CARDS = ['J', 'Q', 'K'];
const MOMENTS = [
  { history: '',          who: 'P0', when: 'P0 opens',                      action: 'Bet' },
  { history: 'Check',     who: 'P1', when: 'P1 after a check',              action: 'Bet' },
  { history: 'Bet',       who: 'P1', when: 'P1 after a bet',                action: 'Call' },
  { history: 'Check,Bet', who: 'P0', when: 'P0 after a check, then a bet',  action: 'Call' },
];
// Sliders move in sixtieths, so 1/4, 1/3 and 1/2 are exact.
const STEPS = 60;
// Two values closer than this are the same number with rounding noise.
const SAME = 1e-9;

const $ = id => document.getElementById(id);
const place = (history, card) =>
  MOMENTS.findIndex(m => m.history === history) * CARDS.length + CARDS.indexOf(card);

let KuhnMath, KuhnLearner;

/** Call KuhnMath and read its JSON. A refused mix is a bug here, so be loud. */
function ask(method, ...args) {
  const reply = JSON.parse(KuhnMath[method](...args));
  if (reply.error) throw new Error(`KuhnMath.${method}: ${reply.error}`);
  return reply;
}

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

/** 15 of 60 → "1/4". */
function fraction(steps, of = STEPS) {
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

const count = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

// ── Shared parts ──────────────────────────────────────────────────────────────

/**
 * A labelled slider that counts in steps: `n` means n/`of`, up to `max`.
 * `onMove` gets the new number of steps. `text` is a shorter label to show.
 */
function slider(label, steps, onMove, { max = STEPS, of = STEPS, text = label } = {}) {
  const output = el('span', { className: 'slider-value' });
  const input = el('input', { type: 'range', min: 0, max, step: 1, value: steps });
  const show = () => {
    output.textContent = fraction(Number(input.value), of);
    input.setAttribute('aria-valuetext', output.textContent);
  };
  input.addEventListener('input', () => { show(); onMove(Number(input.value)); });
  show();
  // The number is beside the label, not in it: a label should not change.
  input.setAttribute('aria-label', label);
  const node = el('div', { className: 'slider' },
    el('div', { className: 'slider-head' }, el('span', { textContent: text }), output),
    input);
  return { node, input, set(n) { input.value = n; show(); } };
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
  const y = value => PLOT.top + (high - value) / (high - low) * (PLOT.bottom - PLOT.top);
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

/** A click or a drag on the chart moves its slider. */
function followPointer(chart, input) {
  const follow = event => {
    input.value = Math.round(placeOnChart(chart, event) * Number(input.max));
    input.dispatchEvent(new Event('input'));
  };
  chart.classList.add('follows');
  chart.addEventListener('pointerdown', follow);
  chart.addEventListener('pointermove', event => { if (event.buttons) follow(event); });
}

/** One bar for each action, on a scale from −2 to +2 chips. */
function drawBars(box, spot) {
  box.replaceChildren(...spot.actions.map(({ action, value }, i) => {
    const fill = el('span', { className: 'bar-fill ' + (value < 0 ? 'down' : 'up') });
    fill.style.width = `${Math.abs(value ?? 0) * 25}%`;
    const row = el('div', { className: 'bar-row' + (i === 1 ? ' active' : '') },
      el('span', { className: 'bar-name', textContent: action }),
      el('span', { className: 'bar-track' }, fill),
      el('span', { className: 'bar-value', textContent: value === null ? '–' : chips(value) }));
    row.dataset.action = action;
    return row;
  }));
  const scale = el('span');
  scale.append(...['−2', '0', '+2'].map(t => el('span', { textContent: t })));
  box.append(el('div', { className: 'bar-scale' }, scale));
}

function verdict(spot) {
  const [first, second] = spot.actions;
  const gap = second.value - first.value;
  if (Math.abs(gap) < SAME) return `${first.action} and ${second.action} are worth the same. It does not matter which you choose.`;
  const better = gap > 0 ? second : first;
  const size = Math.abs(gap);
  return `${better.action} is better, by ${size < 0.01 ? 'less than 0.01' : size.toFixed(2)} chips per hand.`;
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

// ── Lesson 1: the tree ────────────────────────────────────────────────────────

const steps = history => (history ? history.split(',') : []);
const actorAt = history => steps(history).length % 2;

/** The betting tree of one deal, read off its endings. */
function treeOf(endings) {
  const nodes = new Map([['', { children: [] }]]);
  for (const { history, payoff } of endings) {
    let at = '';
    for (const action of steps(history)) {
      const next = at ? `${at},${action}` : action;
      if (!nodes.has(next)) {
        nodes.set(next, { children: [], action, parent: at });
        nodes.get(at).children.push(next);
      }
      at = next;
    }
    nodes.get(at).payoff = payoff;
  }
  return nodes;
}

function setUpSize() {
  const game = ask('game');
  const deals = new Map();
  for (const ending of game.endings) {
    const key = `${ending.p0_card},${ending.p1_card}`;
    deals.set(key, [...(deals.get(key) ?? []), ending]);
  }
  const lines = [...deals.values()][0].length;
  $('tree-count').textContent = `${deals.size} deals × ${lines} lines = ${game.endings.length} endings`;

  let history = '';

  for (const key of deals.keys()) {
    const [p0, p1] = key.split(',');
    $('tree-deal').append(new Option(`P0 has ${p0}, P1 has ${p1}`, key));
  }

  function draw() {
    const cards = $('tree-deal').value.split(',');
    const tree = treeOf(deals.get($('tree-deal').value));
    drawTree(tree, history, next => { history = next; draw(); });

    const { children, payoff } = tree.get(history);
    if (payoff) {
      const winner = payoff[0] > 0 ? 0 : 1;
      $('tree-status').textContent = `The hand is over. P${winner} wins ${count(payoff[winner], 'chip')}.`;
    } else {
      const me = actorAt(history);
      const others = CARDS.filter(c => c !== cards[me]);
      $('tree-status').textContent =
        `P${me} holds ${cards[me]} and acts now. P${me} cannot see the other card: P${1 - me} could hold ${others.join(' or ')}.`;
    }

    const box = $('tree-actions');
    const hadFocus = box.contains(document.activeElement);
    box.replaceChildren(...children.map(next => {
      const button = el('button', { type: 'button', textContent: tree.get(next).action });
      button.addEventListener('click', () => { history = next; draw(); });
      return button;
    }));
    // The button that was pressed is gone, so hand its focus on.
    if (hadFocus) (box.querySelector('button') ?? $('tree-reset')).focus();
  }

  $('tree-deal').addEventListener('change', () => { history = ''; draw(); });
  $('tree-reset').addEventListener('click', () => { history = ''; draw(); });
  draw();
  setUpGroups(game, deals);
}

function drawTree(tree, here, go) {
  const at = new Map();
  let leaves = 0;
  (function layOut(key) {
    const { children } = tree.get(key);
    children.forEach(layOut);
    const x = children.length
      ? children.reduce((sum, c) => sum + at.get(c).x, 0) / children.length
      : 40 + 70 * leaves++;
    at.set(key, { x, y: 24 + 73 * steps(key).length });
  })('');

  const passed = key => here === key || key === '' || here.startsWith(key + ',');
  const edges = [], names = [], nodes = [];
  for (const [key, { payoff, action, parent }] of tree) {
    const { x, y } = at.get(key);
    const on = passed(key) ? ' on' : '';
    if (parent !== undefined) {
      const from = at.get(parent);
      edges.push(svg('line', { class: 'edge' + on, x1: from.x, y1: from.y, x2: x, y2: y }));
      const left = x < from.x;
      names.push(svg('text', {
        class: (left ? 'end' : 'start') + (on ? '' : ' soft'),
        x: (from.x + x) / 2 + (left ? -11 : 11), y: (from.y + y) / 2 + 4,
      }, action));
    }
    const node = svg('g', { class: 'node' + on + (key === here ? ' here' : ''), 'data-history': key });
    node.append(
      payoff
        ? svg('rect', { x: x - 18, y: y - 14, width: 36, height: 28, rx: 6 })
        : svg('circle', { cx: x, cy: y, r: 17 }),
      svg('text', { x, y: y + 4.5 }, payoff ? chips(payoff[0], 0) : `P${actorAt(key)}`));
    node.addEventListener('click', () => go(key));
    nodes.push(node);
  }
  $('tree-svg').replaceChildren(...edges, ...names, ...nodes);
}

/** 24 spots that differ, or 12 that a player can tell apart. */
function setUpGroups(game, deals) {
  const moments = [...treeOf([...deals.values()][0])]
    .filter(([, node]) => node.children.length)
    .map(([key]) => key);
  const toggle = $('group-toggle');

  function draw() {
    const hidden = toggle.getAttribute('aria-pressed') === 'true';
    $('group-count').textContent = hidden
      ? `${game.info_sets} decisions. The player sees only one card.`
      : `${game.decisions} spots, if you could see both cards.`;
    $('group-body').replaceChildren(...moments.flatMap(history => {
      const me = actorAt(history);
      const names = [...deals.keys()].map(key => {
        const cards = key.split(',');
        return hidden ? `P${me} has ${cards[me]}` : `${cards[0]} v ${cards[1]}`;
      });
      const title = MOMENTS.find(m => m.history === history).when;
      return [
        el('p', { className: 'group-title', textContent: hidden ? title : `${title} (P0’s card v P1’s card)` }),
        el('div', { className: 'tiles' },
          ...[...new Set(names)].sort((a, b) => CARDS.indexOf(a.at(-1)) - CARDS.indexOf(b.at(-1)))
            .map(textContent => el('div', { className: 'tile', textContent }))),
      ];
    }));
  }

  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-pressed', String(toggle.getAttribute('aria-pressed') !== 'true'));
    draw();
  });
  draw();
}

// ── Lesson 2: the value of a spot ─────────────────────────────────────────────

/** The choices that change the value of `card` after `history`, as [history, card]. */
function choicesThatMatter(history, card) {
  const others = CARDS.filter(c => c !== card);
  const from = {
    '':          ['Check', 'Bet'],
    'Check':     ['', 'Check,Bet'],
    'Bet':       [''],
    'Check,Bet': ['Check'],
  }[history];
  const theirs = from.flatMap(h => others.map(c => [h, c]));
  // If P0 checks and P1 bets, P0 must choose again.
  return history === '' ? [...theirs, ['Check,Bet', card]] : theirs;
}

function setUpValue() {
  const mix = ask('equilibrium', 1 / 3).mix;
  mix[place('', 'J')] = 1 / 2; // the worked example

  for (const m of MOMENTS) $('value-spot').append(new Option(m.when, m.history));
  for (const card of CARDS) $('value-card').append(new Option(card, card));
  $('value-spot').value = 'Bet';
  $('value-card').value = 'Q';

  function drawValue() {
    const history = $('value-spot').value;
    const spot = ask('spot', mix, $('value-card').value, history);
    const other = MOMENTS.find(m => m.history === history).who === 'P0' ? 'P1' : 'P0';
    drawBars($('value-bars'), spot);
    $('value-verdict').textContent = spot.reachable
      ? verdict(spot)
      : `With these choices, ${other} never gets here with you. So this spot has no value.`;
  }

  function drawSpot() {
    const history = $('value-spot').value;
    const { who } = MOMENTS.find(m => m.history === history);
    $('value-sliders').replaceChildren(...choicesThatMatter(history, $('value-card').value).map(([h, card]) => {
      const m = MOMENTS.find(x => x.history === h);
      const label = `${m.when} with ${card}: chance to ${m.action.toLowerCase()}`;
      return slider(label, Math.round(mix[place(h, card)] * STEPS), n => {
        mix[place(h, card)] = n / STEPS;
        drawValue();
      }).node;
    }));
    $('value-note').textContent = `You are ${who}. The bars show what each of your actions is worth, in chips.`;
    drawValue();
  }

  $('value-spot').addEventListener('change', drawSpot);
  $('value-card').addEventListener('change', drawSpot);
  drawSpot();
}

// ── Lesson 3: the price of a bluff ────────────────────────────────────────────

/** P1's Queen facing a bet, when `share` of P0's bets are Jacks and the rest Kings. */
function queenFacing(share) {
  const mix = ask('equilibrium', 0).mix;
  mix[place('', 'J')] = share <= 1 / 2 ? share / (1 - share) : 1;
  mix[place('', 'K')] = share <= 1 / 2 ? 1 : (1 - share) / share;
  return ask('spot', mix, 'Q', 'Bet');
}

function setUpBluff() {
  const curve = Array.from({ length: 13 }, (_, i) => i / 12).map(share => [share, queenFacing(share).actions]);
  const series = ['passive', 'active'].map((style, i) => ({
    style,
    name: curve[0][1][i].action,
    points: curve.map(([share, actions]) => [share, actions[i].value]),
  }));

  function draw(n) {
    const spot = queenFacing(n / STEPS);
    drawBars($('bluff-bars'), spot);
    $('bluff-verdict').textContent = verdict(spot);
    lineChart($('bluff-chart'), {
      yTicks: [-2, -1, 0, 1, 2], low: -2, high: 2, digits: 0,
      xTicks: [0, 15, 30, 45, 60].map(t => [t / STEPS, fraction(t)]),
      xTitle: 'Share of bets that are bluffs',
      series,
      marks: [n / STEPS, spot.actions.map(a => a.value)],
    });
  }

  const start = 20;
  const control = slider('Share of bets that are bluffs', start, draw);
  $('bluff-slider').append(control.node);
  followPointer($('bluff-chart'), control.input);
  draw(start);
}

// ── Lesson 4: why 1/3 ─────────────────────────────────────────────────────────

/** Perfect play, but P1's Jack bluffs `bluff` and P1's Queen calls `call`. */
function p1Plays(bluff, call) {
  const mix = ask('equilibrium', 0).mix;
  mix[place('Check', 'J')] = bluff;
  mix[place('Bet', 'Q')] = call;
  return mix;
}

function setUpWhy() {
  const state = { bluff: 0, call: 0 };
  const best = (bluff, call) => ask('score', p1Plays(bluff / STEPS, call / STEPS)).best_response[0];
  const lowest = best(20, 20);
  const all = Array.from({ length: STEPS + 1 }, (_, n) => n);

  function drawOne(id, name, at) {
    lineChart($(id), {
      yTicks: [0, 0.1, 0.2, 0.3], low: -0.1, high: 0.35, digits: 1,
      xTicks: [0, 20, 40, 60].map(n => [n / STEPS, fraction(n)]),
      xTitle: name,
      reference: lowest, referenceText: chips(lowest, 4),
      series: [{ style: 'active', points: all.map(n => [n / STEPS, at(n)]) }],
      marks: [state[id === 'why-bluff-chart' ? 'bluff' : 'call'] / STEPS, [best(state.bluff, state.call)]],
    });
  }

  function draw() {
    const { bluff, call } = state;
    $('why-best').textContent = chips(best(bluff, call), 4);

    const mix = p1Plays(bluff / STEPS, call / STEPS);
    const gain = (card, history) => {
      const [passive, active] = ask('spot', mix, card, history).actions;
      return active.value - passive.value;
    };
    const jack = gain('J', ''), queen = gain('Q', 'Check,Bet');
    const says = [];
    if (jack > SAME) says.push('P0 bets every Jack, because your Queen folds too often.');
    if (jack < -SAME) says.push('P0 never bets a Jack, because your Queen calls too often.');
    if (queen > SAME) says.push('P0 calls with every Queen, because your Jack bluffs too often.');
    if (queen < -SAME) says.push('P0 folds every Queen to a bet, because your Jack does not bluff enough.');
    $('why-verdict').textContent = says.join(' ')
      || 'P0’s Jack and Queen earn the same either way. P0 cannot do better than this.';

    drawOne('why-bluff-chart', 'Your Jack bluffs', n => best(n, call));
    drawOne('why-call-chart', 'Your Queen calls', n => best(bluff, n));
  }

  const jack = slider('Your Jack bluffs after a check', state.bluff, n => { state.bluff = n; draw(); });
  const queen = slider('Your Queen calls a bet', state.call, n => { state.call = n; draw(); });
  $('why-sliders').append(jack.node, queen.node);
  followPointer($('why-bluff-chart'), jack.input);
  followPointer($('why-call-chart'), queen.input);
  draw();
}

// ── Lesson 5: the alpha family ────────────────────────────────────────────────

function setUpFamily() {
  const PARTS = 36; // alpha moves in thirty-sixths, and stops at 12: 1/3
  const TOP = 12;
  const keep = $('family-keep');

  function p0Plays(n, keepsUp) {
    const mix = ask('equilibrium', n / PARTS).mix;
    if (!keepsUp) mix[place('Check,Bet', 'Q')] = 1 / 3;
    return mix;
  }
  const earns = (n, keepsUp) => -ask('score', p0Plays(n, keepsUp)).best_response[1];

  const all = Array.from({ length: TOP + 1 }, (_, n) => n);
  const lines = [true, false].map(keepsUp => all.map(n => [n / TOP, earns(n, keepsUp)]));

  function draw(n) {
    const mix = p0Plays(n, keep.checked);
    $('family-chances').replaceChildren(...[
      ['Jack bets', '', 'J'],
      ['King bets', '', 'K'],
      ['Queen calls', 'Check,Bet', 'Q'],
    ].map(([name, history, card]) => {
      const chance = mix[place(history, card)];
      const fill = el('span', { className: 'bar-fill from-left' });
      fill.style.width = `${chance * 100}%`;
      return el('div', { className: 'bar-row wide-name' },
        el('span', { className: 'bar-name', textContent: name }),
        el('span', { className: 'bar-track plain' }, fill),
        el('span', { className: 'bar-value', textContent: fraction(Math.round(chance * PARTS), PARTS) }));
    }));

    const value = earns(n, keep.checked);
    const lost = earns(n, true) - value;
    $('family-value').textContent = chips(value, 4);
    $('family-verdict').textContent = lost > SAME
      ? `P1 bluffs with every Jack, because P0’s Queen folds too often. It costs P0 ${lost.toFixed(4)} chips per hand.`
      : 'P1 cannot push P0 any lower. This is a perfect plan for P0.';

    lineChart($('family-chart'), {
      yTicks: [0, -0.1, -0.2], low: -0.2, high: 0, digits: 1,
      xTicks: [0, 3, 6, 9, 12].map(i => [i / TOP, fraction(i, PARTS)]),
      xTitle: 'Alpha',
      series: [
        { style: 'passive', name: 'Keeps up', points: lines[0] },
        { style: 'active', name: 'Stays at 1/3', points: lines[1] },
      ],
      marks: [n / TOP, lines.map(line => line[n][1])],
    });
  }

  const alpha = slider('Alpha', TOP / 2, draw, { max: TOP, of: PARTS });
  $('family-slider').append(alpha.node);
  keep.addEventListener('change', () => draw(Number(alpha.input.value)));
  followPointer($('family-chart'), alpha.input);
  draw(TOP / 2);
}

// ── Lesson 6: break it ────────────────────────────────────────────────────────

/** A plan in the page address: `#mix=` and 12 numbers of sixtieths. */
const Address = {
  read() {
    const match = window.location.hash.match(/^#mix=(\d+(?:,\d+){11})$/);
    const plan = match?.[1].split(',').map(Number);
    return plan?.every(n => n <= STEPS) ? plan : null;
  },
  write(plan) {
    window.history.replaceState(null, '', '#mix=' + plan.join(','));
  },
};

/**
 * What `player` should change to play `reply`, as lines of text.
 * Choices that make no difference are left out.
 */
function advice(player, plan, reply) {
  const played = plan.map((n, i) => reply[i] ?? n / STEPS);
  const matters = (history, card) => {
    const { actions, reachable } = ask('spot', played, card, history);
    return reachable && Math.abs(actions[1].value - actions[0].value) > SAME;
  };
  return MOMENTS.filter(m => m.who === player).flatMap(m => CARDS.flatMap(card => {
    const i = place(m.history, card);
    // A card that P0 should bet at once never gets to the second choice.
    const skipped = m.history === 'Check,Bet' && reply[place('', card)] === 1 && matters('', card);
    if (skipped || !matters(m.history, card) || plan[i] === reply[i] * STEPS) return [];
    return [`${m.when} with ${card}: ${reply[i] === 1 ? 'always' : 'never'} ${m.action.toLowerCase()}. Now: ${fraction(plan[i])}.`];
  }));
}

function setUpLeaks() {
  const perfect = ask('equilibrium', 1 / 3).mix.map(chance => Math.round(chance * STEPS));
  const withLeak = (history, card, n) => perfect.with(place(history, card), n);
  const presets = [
    ['Perfect play', perfect],
    ['P1’s Jack never bluffs', withLeak('Check', 'J', 0)],
    ['P1’s Queen always calls', withLeak('Bet', 'Q', STEPS)],
    ['P1’s Queen never calls', withLeak('Bet', 'Q', 0)],
    ['P0’s Jack never bluffs', withLeak('', 'J', 0)],
    ['Flip a coin every time', perfect.map(() => STEPS / 2)],
  ];
  const plan = [...perfect];
  const controls = [];
  let saving;

  function draw() {
    const { value, best_response, nash_conv, replies } = ask('score', plan.map(n => n / STEPS));
    const now = [value, -value];

    $('leaks-table').tBodies[0].replaceChildren(...['P0', 'P1'].map((player, i) => {
      const cells = { now: chips(now[i], 4), best: chips(best_response[i], 4), missing: Math.abs(best_response[i] - now[i]).toFixed(4) };
      const row = el('tr', {}, el('th', { scope: 'row', textContent: player }));
      row.dataset.player = player;
      for (const [column, textContent] of Object.entries(cells)) {
        const cell = el('td', { textContent });
        cell.dataset.column = column;
        row.append(cell);
      }
      return row;
    }));

    $('leaks-gap').textContent = Math.abs(nash_conv).toFixed(4);
    $('leaks-verdict').textContent = nash_conv < SAME
      ? 'Nobody can do better by changing alone. This is a perfect plan for both players.'
      : 'Somebody can do better. See how below.';

    $('leaks-replies').replaceChildren(...['P0', 'P1'].map((player, i) => {
      const lines = advice(player, plan, replies[i]);
      const box = el('div', {}, el('p', {
        textContent: lines.length ? `${player} should change this:` : `${player} has nothing to change.`,
      }));
      if (lines.length) box.append(el('ul', {}, ...lines.map(textContent => el('li', { textContent }))));
      box.dataset.player = player;
      return box;
    }));

    for (const [i, button] of [...$('leaks-presets').children].entries()) {
      button.setAttribute('aria-pressed', String(presets[i][1].every((n, j) => n === plan[j])));
    }
  }

  function changed() {
    draw();
    // Browsers limit how often a page may change its address, so wait for a pause.
    clearTimeout(saving);
    saving = setTimeout(() => Address.write(plan), 250);
  }

  function load(steps) {
    steps.forEach((n, i) => { plan[i] = n; controls[i].set(n); });
    draw();
  }

  $('leaks-presets').append(...presets.map(([textContent, steps]) => {
    const button = el('button', { type: 'button', textContent });
    button.addEventListener('click', () => { load(steps); changed(); });
    return button;
  }));

  $('leaks-sliders').append(...MOMENTS.map(m => el('fieldset', {},
    el('legend', { textContent: `${m.when}: chance to ${m.action.toLowerCase()}` }),
    ...CARDS.map(card => {
      const i = place(m.history, card);
      controls[i] = slider(`${m.when} with ${card}: chance to ${m.action.toLowerCase()}`, plan[i],
        n => { plan[i] = n; changed(); }, { text: card });
      return controls[i].node;
    }))));

  load(Address.read() ?? perfect);
  window.addEventListener('hashchange', () => {
    const shared = Address.read();
    if (shared) load(shared);
  });
}

// ── Lesson 7: learn it ────────────────────────────────────────────────────────

function setUpLearn() {
  const LIMIT = 10_000;
  const CLOSE = 0.02; // a gap this small is close to perfect
  const decisions = MOMENTS.flatMap(m => CARDS.map(card => ({ ...m, card })));
  const perfect = ask('equilibrium', 1 / 3).mix;
  // Steps go on a log scale: the first ten matter more than the last ten.
  const across = step => Math.log(step + 1) / Math.log(LIMIT + 1);

  let learner, reports, pointed = null;

  const last = () => reports.at(-1);
  const report = steps => {
    const reply = JSON.parse(learner.step(steps));
    if (reply.error) throw new Error(`KuhnLearner.step: ${reply.error}`);
    return reply;
  };

  function restart() {
    learner?.free();
    learner = new KuhnLearner();
    reports = [report(0)];
  }

  function run(steps) {
    const end = last().iteration + steps;
    // Every early step gets its own point. Later points are 2% apart.
    for (let at = last().iteration; at < end;) {
      const next = Math.min(end, Math.max(at + 1, Math.ceil(at * 1.02)));
      reports.push(report(next - at));
      at = next;
    }
  }

  function drawCharts() {
    const chosen = Number($('learn-decision').value);
    const { who, action } = decisions[chosen];
    const shown = pointed ?? last();
    const shared = {
      low: 0, high: 1, yTicks: [0, 0.5, 1], format: v => String(v),
      xTicks: [0, 10, 100, 1000, 10_000].map(n => [across(n), n.toLocaleString('en-US')]),
      xTitle: 'Steps',
    };
    const chart = (id, next, average, more = {}) => lineChart($(id), {
      ...shared, ...more,
      series: [['active', next], ['passive', average]].map(([style, of]) => ({
        style, points: reports.map(r => [across(r.iteration), of(r)]),
      })),
      marks: [across(shown.iteration), [next(shown), average(shown)]],
      legend: ['Next plan', 'Average'],
    });
    chart('learn-gap-chart', r => r.current_nash_conv, r => r.nash_conv);
    // Only P1 has one perfect number to aim for.
    chart('learn-mix-chart', r => r.rows[chosen].current, r => r.rows[chosen].average, who === 'P1'
      ? { reference: perfect[chosen], referenceText: `Perfect: ${fraction(Math.round(perfect[chosen] * STEPS))}` }
      : {});
    $('learn-readout').textContent =
      `Step ${shown.iteration.toLocaleString('en-US')}: the gap is ${shown.current_nash_conv.toFixed(4)} for the next plan and ${shown.nash_conv.toFixed(4)} for the average. ` +
      `The chance to ${action.toLowerCase()} is ${shown.rows[chosen].current.toFixed(2)} in the next plan and ${shown.rows[chosen].average.toFixed(2)} on average.`;
  }

  function draw() {
    const { iteration, nash_conv, current_nash_conv, rows } = last();
    $('learn-count').textContent = iteration.toLocaleString('en-US');
    $('learn-gap').textContent = nash_conv.toFixed(4);
    $('learn-now-gap').textContent = current_nash_conv.toFixed(4);
    $('learn-verdict').textContent = iteration === 0
      ? 'The computer knows nothing yet. It flips a coin at every decision.'
      : nash_conv < CLOSE
        ? `The average plan is close to perfect. Its alpha is ${rows[0].average.toFixed(2)}.`
        : 'The average plan still has mistakes. Run more steps.';

    $('learn-table').tBodies[0].replaceChildren(...rows.flatMap(({ history, card, regret, current, average }, i) => {
      const row = el('tr', {},
        el('th', { scope: 'row', textContent: card }),
        ...[...regret.map(r => chips(r)), current.toFixed(2), average.toFixed(2)].map(textContent => el('td', { textContent })));
      row.dataset.history = history;
      row.dataset.card = card;
      if (i % CARDS.length) return [row];
      const title = el('th', { scope: 'rowgroup', colSpan: 5, className: 'soft-title', textContent: MOMENTS.find(m => m.history === history).when });
      return [el('tr', {}, title), row];
    }));

    for (const button of $('learn-steps').querySelectorAll('[data-steps]')) {
      button.disabled = iteration + Number(button.dataset.steps) > LIMIT;
    }
    drawCharts();
  }

  for (const steps of [1, 10, 100, 1000]) {
    const button = el('button', { type: 'button', textContent: `${steps.toLocaleString('en-US')} step${steps === 1 ? '' : 's'}` });
    button.dataset.steps = steps;
    button.addEventListener('click', () => { run(steps); draw(); });
    $('learn-steps').append(button);
  }
  const again = el('button', { type: 'button', className: 'quiet', textContent: 'Start again' });
  again.addEventListener('click', () => { restart(); draw(); });
  $('learn-steps').append(again);

  decisions.forEach((d, i) => $('learn-decision').append(new Option(`${d.when} with ${d.card}`, i)));
  $('learn-decision').value = String(place('Check', 'J'));
  $('learn-decision').addEventListener('change', drawCharts);

  for (const chart of [$('learn-gap-chart'), $('learn-mix-chart')]) {
    const point = event => {
      const at = placeOnChart(chart, event);
      const distance = r => Math.abs(across(r.iteration) - at);
      pointed = reports.reduce((best, r) => (distance(r) < distance(best) ? r : best));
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

async function boot() {
  setUpGuesses();
  try {
    const wasm = await import('./pkg/pktoy_kuhn.js');
    await wasm.default();
    ({ KuhnMath, KuhnLearner } = wasm);
    setUpSize();
    setUpValue();
    setUpBluff();
    setUpWhy();
    setUpFamily();
    setUpLeaks();
    setUpLearn();
  } catch (e) {
    console.error(e);
    for (const status of document.querySelectorAll('.toy-status')) {
      status.textContent = 'This toy could not load. The text of the lesson still works.';
    }
    return;
  }
  for (const status of document.querySelectorAll('.toy-status')) status.hidden = true;
  for (const body of document.querySelectorAll('.toy-body')) body.hidden = false;
  // The toys change the height of the page, so go to the linked lesson now.
  if (Address.read()) $('leaks').scrollIntoView();
  else if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  document.body.dataset.ready = 'true';
}

boot();
