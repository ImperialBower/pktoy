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

let KuhnMath;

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
function fraction(steps) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const d = gcd(steps, STEPS);
  return d === STEPS || steps === 0 ? String(steps / STEPS) : `${steps / d}/${STEPS / d}`;
}

/** Chips with a sign: "+0.50", "−1.00", "0.00". */
function chips(value, digits = 2) {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return (value < 0 ? '−' : '+') + size;
}

const count = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

// ── Shared parts ──────────────────────────────────────────────────────────────

/** A labelled slider in sixtieths. `onMove` gets the new number of steps. */
function slider(label, steps, onMove) {
  const output = el('span', { className: 'slider-value' });
  const input = el('input', { type: 'range', min: 0, max: STEPS, step: 1, value: steps });
  const show = () => {
    output.textContent = fraction(Number(input.value));
    input.setAttribute('aria-valuetext', output.textContent);
  };
  input.addEventListener('input', () => { show(); onMove(Number(input.value)); });
  show();
  // The number is beside the label, not in it: a label should not change.
  input.setAttribute('aria-label', label);
  return el('div', { className: 'slider' },
    el('div', { className: 'slider-head' }, el('span', { textContent: label }), output),
    input);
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
      });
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
  const plot = { left: 34, right: 318, top: 14, bottom: 184 };
  const x = share => plot.left + share * (plot.right - plot.left);
  const y = value => plot.top + (2 - value) / 4 * (plot.bottom - plot.top);
  const chart = $('bluff-chart');
  const marker = svg('g');

  // The chart. The lines are pkcore's values, joined up.
  for (const v of [-2, -1, 0, 1, 2]) {
    chart.append(
      svg('line', { class: 'grid', x1: plot.left, x2: plot.right, y1: y(v), y2: y(v) }),
      svg('text', { class: 'soft end', x: plot.left - 6, y: y(v) + 4.5 }, chips(v, 0)));
  }
  for (const n of [0, 15, 30, 45, 60]) {
    chart.append(svg('text', { class: 'soft', x: x(n / STEPS), y: plot.bottom + 20 }, fraction(n)));
  }
  chart.append(svg('text', { class: 'soft', x: (plot.left + plot.right) / 2, y: plot.bottom + 40 }, 'Share of bets that are bluffs'));
  const curve = Array.from({ length: 13 }, (_, i) => i / 12).map(share => [share, queenFacing(share).actions]);
  ['passive', 'active'].forEach((name, i) => {
    chart.append(
      svg('polyline', {
        class: 'series ' + name,
        points: curve.map(([share, actions]) => `${x(share)},${y(actions[i].value)}`).join(' '),
      }),
      svg('text', { class: 'start', x: plot.right + 7, y: y(curve.at(-1)[1][i].value) + 4.5 }, curve.at(-1)[1][i].action));
  });
  chart.append(marker);

  function draw(n) {
    const spot = queenFacing(n / STEPS);
    drawBars($('bluff-bars'), spot);
    $('bluff-verdict').textContent = verdict(spot);
    marker.replaceChildren(
      svg('line', { class: 'marker', x1: x(n / STEPS), x2: x(n / STEPS), y1: plot.top, y2: plot.bottom }),
      ...spot.actions.map(({ value }, i) =>
        svg('circle', { class: 'dot ' + ['passive', 'active'][i], cx: x(n / STEPS), cy: y(value), r: 5 })));
  }

  const start = 20;
  const control = slider('Share of bets that are bluffs', start, draw);
  $('bluff-slider').append(control);
  draw(start);

  const follow = event => {
    const box = chart.getBoundingClientRect();
    const at = (event.clientX - box.left) / box.width * chart.viewBox.baseVal.width;
    const share = (at - plot.left) / (plot.right - plot.left);
    const input = control.querySelector('input');
    input.value = Math.round(Math.min(1, Math.max(0, share)) * STEPS);
    input.dispatchEvent(new Event('input'));
  };
  chart.addEventListener('pointerdown', follow);
  chart.addEventListener('pointermove', event => { if (event.buttons) follow(event); });
}

// ── Boot ──────────────────────────────────────────────────────────────────────

async function boot() {
  setUpGuesses();
  try {
    const wasm = await import('./pkg/pktoy_kuhn.js');
    await wasm.default();
    KuhnMath = wasm.KuhnMath;
    setUpSize();
    setUpValue();
    setUpBluff();
  } catch (e) {
    console.error(e);
    for (const status of document.querySelectorAll('.toy-status')) {
      status.textContent = 'This toy could not load. The text of the lesson still works.';
    }
    return;
  }
  for (const status of document.querySelectorAll('.toy-status')) status.hidden = true;
  for (const body of document.querySelectorAll('.toy-body')) body.hidden = false;
  document.body.dataset.ready = 'true';
}

boot();
