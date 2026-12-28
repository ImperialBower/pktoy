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

let CycleMath;

/** Asks Rust. A refused question is a bug here, so be loud. */
function ask(method, ...args) {
  const reply = JSON.parse(CycleMath[method](...args));
  if (reply.error) throw new Error(`CycleMath.${method}: ${reply.error}`);
  return reply;
}

// ── Small helpers ─────────────────────────────────────────────────────────────

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/** Chips with a sign: "+0.50", "−1.00", "0.00". */
function chips(value, digits = 2) {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return (value < 0 ? '−' : '+') + size;
}

const count = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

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
  const { replies, best, cards } = ask('replies', prize, plan.map(rounds => rounds / ROUNDS));
  const safe = best < SAME;
  drawBars($(`${lesson}-bars`), replies, safe ? [] : cards, prize);
  $(`${lesson}-verdict`).textContent = safe
    ? 'None of their cards wins from this plan. Each one earns 0.'
    : `Their best ${cards.length > 1 ? 'cards are' : 'card is'} ${list(cards)}. `
      + `They win ${best.toFixed(2)} chips from you in an average round.`;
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
  const draw = plan => {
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
  const sliders = planSliders($('habit-plan'), presets[0][1], draw);
  draw(sliders.get());
}

// ── Lesson 2: the prize ───────────────────────────────────────────────────────

function setUpPrize() {
  let prize = 2;
  const draw = plan => drawReplies('prize', prize, plan);
  const sliders = planSliders($('prize-plan'), EQUAL, draw);
  choices($('prize-choice'), [1, 2, 3].map(p => [p, count(p, 'chip')]), prize, picked => {
    prize = picked;
    draw(sliders.get());
  });
  $('prize-answer').addEventListener('click', () => {
    sliders.set(ask('answer', prize).mix.map(share => Math.round(share * ROUNDS)));
  });
  draw(sliders.get());
}

// ── Lesson 3: the regrets of one round ────────────────────────────────────────

function setUpRegret() {
  const prize = 2;
  /** The habit that the page describes: half J, then a quarter each. */
  const theyPlay = () => {
    const at = Math.random();
    return at < 0.5 ? 'J' : at < 0.75 ? 'Q' : 'K';
  };
  const turnUp = (id, card) => {
    $(id).className = `card ${card ? CARD_CLASS[card] : 'down'}`;
    $(id).textContent = card ?? '?';
  };
  const drawRows = (mine, cells) => {
    $('regret-rows').replaceChildren(...CARDS.map((card, i) => {
      const name = el('th', { scope: 'row', textContent: card === mine ? `${card} (yours)` : card });
      const row = el('tr', { className: card === mine ? 'mine' : '' },
        name, ...cells(card, i).map(textContent => el('td', { textContent })));
      row.dataset.card = card;
      return row;
    }));
  };

  function play(mine) {
    const theirs = theyPlay();
    const { earned, regret } = ask('round', prize, mine, theirs);
    const wouldEarn = CARDS.map(card => ask('round', prize, card, theirs).earned);
    turnUp('regret-mine', mine);
    turnUp('regret-theirs', theirs);
    drawRows(mine, (_, i) => [chips(wouldEarn[i], 0), chips(regret[i], 0)]);

    const outcome = earned === 0 ? 'Nobody pays.'
      : `You ${earned > 0 ? 'win' : 'lose'} ${count(Math.abs(earned), 'chip')}.`;
    $('regret-result').textContent = `You play ${mine}. They play ${theirs}. ${outcome}`;
    const most = Math.max(...regret);
    $('regret-verdict').textContent = most > 0
      ? `${CARDS[regret.indexOf(most)]} was the best card. It would have left you ${count(most, 'chip')} better off, so that is its regret.`
      : `${mine} was the best card. No card has a regret above 0.`;
  }

  turnUp('regret-mine');
  turnUp('regret-theirs');
  drawRows(null, () => ['–', '–']);
  $('regret-cards').replaceChildren(...CARDS.map(card => {
    const button = el('button', { type: 'button', textContent: card });
    button.setAttribute('aria-label', `Play ${card}`);
    button.addEventListener('click', () => play(card));
    return button;
  }));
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
    ({ CycleMath } = wasm);
    $('version').textContent = wasm.AppInfo.version();
    reveal('habit', setUpHabit);
    reveal('prize', setUpPrize);
    reveal('regret', setUpRegret);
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
