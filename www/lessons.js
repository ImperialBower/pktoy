// The lessons. Rust works out every value (src/math.rs); this file only draws.

const CARDS = ['J', 'Q', 'K'];
const CARD_CLASS = { J: 'jack', Q: 'queen', K: 'king' };
// A plan is counted in rounds out of 60, because 60 divides by 3, 4 and 5.
// So each best plan on this page is a whole number of rounds.
const ROUNDS = 60;
const EQUAL = [20, 20, 20];
// Two values closer than this are the same number with rounding noise.
const SAME = 1e-9;

const $ = id => document.getElementById(id);

let CycleMath, CycleLearner;

/** Reads an answer from Rust. A refused question is a bug here, so be loud. */
function read(json, from) {
  const reply = JSON.parse(json);
  if (reply.error) throw new Error(`${from}: ${reply.error}`);
  return reply;
}

const ask = (method, ...args) => read(CycleMath[method](...args), `CycleMath.${method}`);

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

/** Chips with a sign: "+0.50", "−1.00", "0.00". */
function chips(value, digits = 2) {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return (value < 0 ? '−' : '+') + size;
}

const count = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** A share as rounds out of 60: "15", or "14.4". */
const rounds = share => String(Number((share * ROUNDS).toFixed(1)));

/** Draws a card by chance, each as often as its share in `mix`. */
function draw(mix) {
  let at = Math.random();
  for (const [i, share] of mix.entries()) {
    if (at < share) return CARDS[i];
    at -= share;
  }
  // Only rounding gets here. The last card that the plan plays is right.
  return CARDS[mix.findLastIndex(share => share > 0)];
}

/** "You win 2 chips.", "Nobody pays." */
function outcome(earned) {
  return earned === 0 ? 'Nobody pays.' : `You ${earned > 0 ? 'win' : 'lose'} ${count(Math.abs(earned), 'chip')}.`;
}

/** "J", "J and Q", "J, Q and K". */
function list(names) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

// ── Shared parts ──────────────────────────────────────────────────────────────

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

/**
 * Three sliders that always add up to `ROUNDS`. When one moves, the other two
 * share what is left, in the proportion they had when the move began.
 */
function planSliders(box, start, onChange) {
  let plan = [...start];
  let moving = null;
  let before = plan;

  const rows = CARDS.map((card, i) => {
    const output = el('span', { className: 'slider-value' });
    const input = el('input', { type: 'range', min: 0, max: ROUNDS, step: 1 });
    // The number is beside the label, not in it: a label should not change.
    input.setAttribute('aria-label', `Play ${card}`);
    input.dataset.card = card;
    input.addEventListener('input', () => {
      if (moving !== i) [moving, before] = [i, plan];
      const [a, b] = [0, 1, 2].filter(other => other !== i);
      const left = ROUNDS - Number(input.value);
      const total = before[a] + before[b];
      const next = [];
      next[i] = Number(input.value);
      next[a] = Math.round(total ? left * before[a] / total : left / 2);
      next[b] = left - next[a];
      show(next);
      onChange(plan);
    });
    const node = el('div', { className: 'slider' },
      el('div', { className: 'slider-head' }, el('span', { textContent: `Play ${card}` }), output),
      input);
    return { node, input, output };
  });

  function show(next) {
    plan = next;
    rows.forEach(({ input, output }, i) => {
      input.value = plan[i];
      output.textContent = `${plan[i]} of ${ROUNDS} rounds`;
      input.setAttribute('aria-valuetext', output.textContent);
    });
  }

  box.replaceChildren(...rows.map(row => row.node));
  show(plan);
  return {
    get: () => plan,
    set(next) {
      moving = null;
      show([...next]);
      onChange(plan);
    },
  };
}

/** One bar for each card, on a scale from −`limit` to +`limit` chips. */
function drawBars(box, values, best, limit) {
  box.replaceChildren(...CARDS.map((card, i) => {
    const value = values[i];
    const bar = el('span', { className: 'bar-fill ' + (value < 0 ? 'down' : 'up') });
    bar.style.width = `${Math.abs(value) / limit * 50}%`;
    const row = el('div', { className: 'bar-row' + (best.includes(card) ? ' best' : '') },
      el('span', { textContent: card }),
      el('span', { className: 'bar-track' }, bar),
      el('span', { className: 'bar-value', textContent: chips(value) }));
    row.dataset.card = card;
    return row;
  }));
  const scale = el('span');
  scale.append(...[`−${limit}`, '0', `+${limit}`].map(textContent => el('span', { textContent })));
  box.append(el('div', { className: 'bar-scale' }, scale));
}

/** Draws what the other player can do about `plan`. */
function drawReplies(lesson, prize, plan) {
  const { replies, best, cards } = ask('replies', prize, plan.map(n => n / ROUNDS));
  const safe = best < SAME;
  drawBars($(`${lesson}-bars`), replies, safe ? [] : cards, prize);
  $(`${lesson}-verdict`).textContent = safe
    ? 'None of their cards wins from this plan. Each one earns 0.'
    : `Their best ${cards.length > 1 ? 'cards are' : 'card is'} ${list(cards)}. `
      + `They win ${best.toFixed(2)} chips from you in an average round.`;
}

/** One table row for each card. `cells(i)` gives the texts after its name. */
function drawRows(body, cells, mine) {
  body.replaceChildren(...CARDS.map((card, i) => {
    const row = el('tr', { className: card === mine ? 'mine' : '' },
      el('th', { scope: 'row', textContent: card === mine ? `${card} (yours)` : card }),
      ...cells(i).map(textContent => el('td', { textContent })));
    row.dataset.card = card;
    return row;
  }));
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

// ── Lesson 1: a habit has a price ─────────────────────────────────────────────

function setUpHabit() {
  const presets = [
    ['Half J', [30, 15, 15]],
    ['Always J', [60, 0, 0]],
    ['Never K', [30, 30, 0]],
    ['Equal shares', EQUAL],
  ];
  const show = plan => {
    drawReplies('habit', 1, plan);
    for (const button of $('habit-presets').children) {
      button.setAttribute('aria-pressed', String(button.dataset.plan === plan.join()));
    }
  };
  $('habit-presets').replaceChildren(...presets.map(([textContent, plan]) => {
    const button = el('button', { type: 'button', textContent });
    button.dataset.plan = plan.join();
    button.addEventListener('click', () => sliders.set(plan));
    return button;
  }));
  const sliders = planSliders($('habit-plan'), presets[0][1], show);
  show(sliders.get());
}

// ── Lesson 2: the prize ───────────────────────────────────────────────────────

function setUpPrize() {
  let prize = 2;
  const show = plan => drawReplies('prize', prize, plan);
  const sliders = planSliders($('prize-plan'), EQUAL, show);
  choices($('prize-choice'), [1, 2, 3].map(p => [p, count(p, 'chip')]), prize, picked => {
    prize = picked;
    show(sliders.get());
  });
  $('prize-answer').addEventListener('click', () => {
    sliders.set(ask('answer', prize).mix.map(share => Math.round(share * ROUNDS)));
  });
  show(sliders.get());
}

// ── Lesson 3: the regrets of one round ────────────────────────────────────────

function setUpRegret() {
  const prize = 2;
  const habit = [0.5, 0.25, 0.25];
  const turnUp = (id, card) => {
    $(id).className = `card ${card ? CARD_CLASS[card] : 'down'}`;
    $(id).textContent = card ?? '?';
  };

  function play(mine) {
    const theirs = draw(habit);
    const { earned, regret } = ask('round', prize, mine, theirs);
    const wouldEarn = CARDS.map(card => ask('round', prize, card, theirs).earned);
    turnUp('regret-mine', mine);
    turnUp('regret-theirs', theirs);
    drawRows($('regret-rows'), i => [chips(wouldEarn[i], 0), chips(regret[i], 0)], mine);

    $('regret-result').textContent = `You play ${mine}. They play ${theirs}. ${outcome(earned)}`;
    const most = Math.max(...regret);
    $('regret-verdict').textContent = most > 0
      ? `${CARDS[regret.indexOf(most)]} was the best card. It would have left you ${count(most, 'chip')} better off, so that is its regret.`
      : `${mine} was the best card. No card has a regret above 0.`;
  }

  turnUp('regret-mine');
  turnUp('regret-theirs');
  drawRows($('regret-rows'), () => ['–', '–']);
  $('regret-cards').replaceChildren(...CARDS.map(card => {
    const button = el('button', { type: 'button', textContent: card });
    button.setAttribute('aria-label', `Play ${card}`);
    button.addEventListener('click', () => play(card));
    return button;
  }));
}

// ── Lesson 4: from regrets to a plan ──────────────────────────────────────────

function setUpMatch() {
  const prize = 2;
  const habit = [0.25, 0.25, 0.5];
  let totals, plan, played, won, last;

  function show() {
    drawRows($('match-rows'), i => [chips(totals[i], 0), String(Math.max(0, totals[i])), rounds(plan[i])]);
    $('match-result').textContent = last ?? 'No rounds yet. The plan is equal shares.';
    const cards = CARDS.filter((_, i) => plan[i] > 0);
    $('match-verdict').textContent = played === 0 ? ''
      : `After ${count(played, 'round')}, you are ${won === 0 ? 'even' : `${count(Math.abs(won), 'chip')} ${won > 0 ? 'up' : 'down'}`}. `
        + (totals.some(total => total > 0)
          ? `Regret above 0: ${list(cards)}. So you play ${cards.length > 1 ? 'only those' : `only ${cards[0]}`} next.`
          : 'No regret is above 0, so you play equal shares next.');
  }

  function start() {
    [totals, played, won, last] = [[0, 0, 0], 0, 0, undefined];
    plan = ask('plan', totals).mix;
    show();
  }

  function play(times) {
    for (let n = 0; n < times; n += 1) {
      const [mine, theirs] = [draw(plan), draw(habit)];
      const { earned, regret } = ask('round', prize, mine, theirs);
      totals = totals.map((total, i) => total + regret[i]);
      plan = ask('plan', totals).mix;
      played += 1;
      won += earned;
      last = `Round ${played}: you play ${mine}. They play ${theirs}. ${outcome(earned)}`;
    }
    show();
  }

  const button = (textContent, onClick, className = '') => {
    const node = el('button', { type: 'button', textContent, className });
    node.addEventListener('click', onClick);
    return node;
  };
  $('match-play').replaceChildren(
    button('Play 1 round', () => play(1)),
    button('Play 10 rounds', () => play(10)),
    button('Start again', start, 'quiet'));
  start();
}

// ── Lesson 5: two copies learn from each other ────────────────────────────────

const PLOT = { left: 34, right: 350, top: 10, bottom: 160 };

/** Draws the share of Q after each step: the next plan, the average, and the best plan. */
function drawLearning(chart, history, target) {
  const steps = history.length - 1;
  const end = Math.max(10, steps);
  const x = step => PLOT.left + step / end * (PLOT.right - PLOT.left);
  const y = share => PLOT.bottom - share * (PLOT.bottom - PLOT.top);
  const parts = [];
  for (const share of [0, 0.5, 1]) {
    parts.push(
      svg('line', { class: 'grid', x1: PLOT.left, x2: PLOT.right, y1: y(share), y2: y(share) }),
      svg('text', { class: 'soft end', x: PLOT.left - 6, y: y(share) + 4.5 }, rounds(share)));
  }
  parts.push(
    svg('text', { class: 'soft start', x: PLOT.left, y: PLOT.bottom + 20 }, '0'),
    svg('text', { class: 'soft', x: (PLOT.left + PLOT.right) / 2, y: PLOT.bottom + 34 }, 'Steps'),
    svg('text', { class: 'soft end', x: PLOT.right, y: PLOT.bottom + 20 }, String(end)));
  for (const name of ['next', 'average']) {
    parts.push(svg('polyline', {
      class: `series ${name}`,
      points: history.map((report, step) => `${x(step).toFixed(2)},${y(report[name][1]).toFixed(2)}`).join(' '),
    }));
  }
  parts.push(svg('line', { class: 'target', x1: PLOT.left, x2: PLOT.right, y1: y(target), y2: y(target) }));
  for (const name of ['next', 'average']) {
    parts.push(svg('circle', { class: `dot ${name}`, cx: x(steps), cy: y(history.at(-1)[name][1]), r: 4.5 }));
  }
  chart.replaceChildren(...parts);
}

function setUpLearn() {
  const MOST = 1000;
  let prize = 2;
  let learner, history, best;

  /** What the best reply wins from a plan, in the words of lessons 1 and 2. */
  const costOf = mix => ask('replies', prize, mix).best;

  function show() {
    const now = history.at(-1);
    drawRows($('learn-rows'), i => [chips(now.regret[i]), rounds(now.next[i]), rounds(now.average[i]), rounds(best[i])]);
    drawLearning($('learn-chart'), history, best[1]);
    const [next, average] = [costOf(now.next), costOf(now.average)];
    $('learn-verdict').textContent = prize === 1
      ? 'With equal wins, it starts at the best plan. Every regret stays at 0, so there is nothing to learn. Try a bigger prize.'
      : now.iteration === 0
        ? `No steps yet. It plays equal shares, and the best reply wins ${average.toFixed(2)} chips a round from that.`
        : `After ${count(now.iteration, 'step')}, the best reply wins ${next.toFixed(2)} chips a round from the next plan, and ${average.toFixed(2)} from the average.`;
    for (const button of $('learn-steps').querySelectorAll('[data-steps]')) {
      button.disabled = now.iteration + Number(button.dataset.steps) > MOST;
    }
  }

  function step(times) {
    for (let n = 0; n < times; n += 1) history.push(read(learner.step(1), 'CycleLearner.step'));
    show();
  }

  function start() {
    learner?.free();
    learner = new CycleLearner(prize);
    best = ask('answer', prize).mix;
    history = [read(learner.step(0), 'CycleLearner.step')];
    show();
  }

  const again = el('button', { type: 'button', textContent: 'Start again', className: 'quiet' });
  again.addEventListener('click', start);
  $('learn-steps').replaceChildren(...[1, 10, 100].map(times => {
    const button = el('button', { type: 'button', textContent: count(times, 'step') });
    button.dataset.steps = times;
    button.addEventListener('click', () => step(times));
    return button;
  }), again);
  choices($('learn-prize'), [1, 2, 3].map(p => [p, count(p, 'chip')]), prize, picked => {
    prize = picked;
    start();
  });
  start();
}

// ── Boot ──────────────────────────────────────────────────────────────────────

/** Builds the toy of one lesson and shows it. */
function reveal(id, setUp) {
  setUp();
  $(id).querySelector('.toy-status').hidden = true;
  $(id).querySelector('.toy-body').hidden = false;
}

async function boot() {
  setUpGuesses();
  try {
    const wasm = await import('./pkg/pktoy_cycle.js');
    await wasm.default();
    ({ CycleMath, CycleLearner } = wasm);
    $('version').textContent = wasm.AppInfo.version();
    reveal('habit', setUpHabit);
    reveal('prize', setUpPrize);
    reveal('regret', setUpRegret);
    reveal('match', setUpMatch);
    reveal('learn', setUpLearn);
  } catch (error) {
    console.error(error);
    if (!CycleMath) $('version').textContent = 'unavailable';
    for (const status of document.querySelectorAll('.toy-status:not([hidden])')) {
      status.textContent = 'This toy could not load. The text of the lesson still works.';
    }
    return;
  }
  // The toys change the height of the page, so go to the linked lesson now.
  if (window.location.hash) $(window.location.hash.slice(1))?.scrollIntoView();
  document.body.dataset.ready = 'true';
}

boot();
