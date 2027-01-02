// The walks page. pkcore does every walk; this file presses its buttons.
// The drawings are in walks-draw.js, and the long runs in race-worker.js.

import { $, CARDS, chips, choices, el, placeOnChart, read, reveal, setUpGuesses } from '../shared/lesson.js';
import { CARD_NAME, fill, many, number } from './shared.js';
import { dealMap, raceChart } from './walks-draw.js';

const METHODS = [
  ['cfr', 'Plain CFR'],
  ['turn_card', 'Turn one card'],
  ['deal_hand', 'Deal one hand'],
  ['one_reply', 'One reply'],
  ['play_hand', 'Play one hand'],
];
const NAME = Object.fromEntries(METHODS);
const SEEDS = [1, 2, 3, 4, 5];
const EXPLORE = 0.6; // what the paper found to work well

let LeducFirstWalks, LeducWalker, WalkMath, whole;

const percent = share => `${Math.round(share * 100)}% of the time`;

/** Adds a button for each size, and one to start again. */
function stepButtons(box, sizes, noun, onStep, onAgain) {
  for (const size of sizes) {
    const button = el('button', { type: 'button', textContent: many(size, noun) });
    button.dataset.steps = size;
    button.addEventListener('click', () => onStep(size));
    box.append(button);
  }
  const again = el('button', { type: 'button', className: 'quiet', textContent: 'Start again' });
  again.addEventListener('click', onAgain);
  box.append(again);
}

// ── Lessons 1 to 4: one walk on the map ───────────────────────────────────────

/** What a walk did, in words. */
function tell({ player, cells, line }) {
  const [only] = cells;
  const who = `This walk changed the plan of P${player}.`;
  const deals = new Set(cells.map(({ p0, p1 }) => p0 + p1));
  const boards = [...new Set(cells.map(({ board }) => board).filter(Boolean))];
  if (deals.size > 1) {
    return `${who} It played every deal, with ${boards.length === 1 ? `one public card: a ${CARD_NAME[boards[0]]}` : 'every public card'}.`;
  }
  const cards = `P0 has a ${CARD_NAME[only.p0]}, and P1 has a ${CARD_NAME[only.p1]}.`;
  const turned = boards.length ? `The public card is a ${CARD_NAME[boards[0]]}.` : 'The hand ended before the public card.';
  if (line === undefined) return `${who} ${cards} ${turned}`;
  const [first, second] = line.split('|').map(round => round.replaceAll(',', ', '));
  return `${who} ${cards} Round 1: ${first}. ${turned}${second ? ` Round 2: ${second}.` : ''}`;
}

/** Fills the lesson `id` with walks of `method`. Returns a way to start again. */
function setUpWalks(id, method, { sizes = [1], explore = () => EXPLORE } = {}) {
  const part = name => $(`${id}-${name}`);
  const map = dealMap(part('map'), whole);
  let walker, waiting, count, total, largest;

  // A step is two walks, one for each player. The page shows them one by one.
  function next() {
    if (!waiting.length) waiting = read(walker.trace(), 'LeducWalker.trace').walks;
    const walk = waiting.shift();
    count += 1;
    total += walk.states;
    largest = Math.max(largest, walk.largest_change);
    map.light(walk);
    return walk;
  }

  function draw(walk) {
    const of = (value, all) => (walk ? `${number(value)} of ${number(all)}` : '–');
    part('states').textContent = of(walk?.states, whole.states);
    part('public').textContent = of(walk?.public_states, whole.public_states);
    part('decisions').textContent = of(walk?.decisions, whole.decisions);
    if (part('change')) {
      part('change').textContent = walk ? walk.largest_change.toFixed(2) : '–';
      part('largest').textContent = largest.toFixed(2);
    }
    part('walks').textContent = number(count);
    part('total').textContent = number(total);
    part('cells').textContent = `${map.reached()} of ${map.size}`;
    part('verdict').textContent = walk ? tell(walk) : 'The map is empty. Press “1 walk”.';
  }

  function startAgain() {
    walker?.free();
    walker = new LeducWalker(method, SEEDS[0], explore());
    [waiting, count, total, largest] = [[], 0, 0, 0];
    map.clear();
    draw();
  }

  stepButtons(part('steps'), sizes, 'walk', size => {
    let walk;
    for (let i = 0; i < size; i++) walk = next();
    draw(walk);
  }, startAgain);
  startAgain();
  return startAgain;
}

// ── Lesson 2: Kuhn has no public card ─────────────────────────────────────────

function setUpTurn() {
  setUpWalks('turn', 'turn_card');
  const show = steps => {
    const { turn_card, cfr } = read(WalkMath.kuhn(steps), 'WalkMath.kuhn');
    $('turn-kuhn-card').textContent = String(turn_card);
    $('turn-kuhn-cfr').textContent = String(cfr);
    $('turn-kuhn-verdict').textContent = turn_card === cfr
      ? 'The two gaps are equal, to the last digit.'
      : 'The two gaps are different.';
  };
  choices($('turn-kuhn'), [10, 50, 200].map(n => [n, many(n, 'step')]), 50, show);
  show(50);
}

// ── Lesson 3: right on average ────────────────────────────────────────────────

function setUpDeal() {
  setUpWalks('deal', 'deal_hand', { sizes: [1, 10, 100] });
  const LIMIT = 1000;
  let walks;

  function add(count) {
    const report = read(walks.add(count), 'LeducFirstWalks.add');
    $('deal-mean-count').textContent = number(report.walks);
    $('deal-table').tBodies[0].replaceChildren(...report.actions.map((action, i) => {
      const values = [chips(report.full[i], 3), ...[report.last, report.mean].map(of => (report.walks ? chips(of[i], 3) : '–'))];
      const row = el('tr', {}, el('th', { scope: 'row', textContent: action }), ...values.map(textContent => el('td', { textContent })));
      row.dataset.action = action;
      return row;
    }));
    for (const button of $('deal-mean-steps').querySelectorAll('[data-steps]')) {
      button.disabled = report.walks + Number(button.dataset.steps) > LIMIT;
    }
  }

  function startAgain() {
    walks?.free();
    walks = new LeducFirstWalks('deal_hand', $('deal-card').value, '');
    add(0);
  }

  fill($('deal-card'), CARDS.map(card => [card, CARD_NAME[card]]), 'K');
  $('deal-card').addEventListener('change', startAgain);
  stepButtons($('deal-mean-steps'), [1, 10, 100], 'walk', add, startAgain);
  startAgain();
}

// ── Long runs ─────────────────────────────────────────────────────────────────

/** Sends `job` to a worker of its own. Returns a way to stop it. */
function runAway(job, { onRun, onDone, onError }) {
  const worker = new Worker(new URL('./race-worker.js', import.meta.url), { type: 'module' });
  const fail = message => { worker.terminate(); console.error(message); onError(); };
  worker.onerror = event => fail(event.message);
  worker.onmessage = ({ data }) => {
    if (data.type === 'run') onRun(data.run, data.points);
    else if (data.type === 'error') fail(data.message);
    else { worker.terminate(); onDone(); }
  };
  worker.postMessage(job);
  return () => worker.terminate();
}

const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;

// ── Lesson 4: explore ─────────────────────────────────────────────────────────

function setUpPlay() {
  const slider = $('play-explore');
  const explore = () => Number(slider.value);
  const startAgain = setUpWalks('play', 'play_hand', { sizes: [1, 10, 100], explore });
  let stop;

  const name = () => { $('play-explore-value').textContent = percent(explore()); };
  function measure() {
    stop?.();
    const gaps = [];
    $('play-gap').textContent = '…';
    stop = runAway({ runs: SEEDS.map(seed => ({ method: 'play_hand', seed, explore: explore() })), budgets: [1_000_000] }, {
      onRun: (_, [{ gap }]) => gaps.push(gap),
      onDone: () => { $('play-gap').textContent = mean(gaps).toFixed(4); },
      onError: () => { $('play-gap').textContent = 'It could not run.'; },
    });
  }
  slider.addEventListener('input', name);
  slider.addEventListener('change', () => { startAgain(); measure(); });
  name();
  // Wait for the reader: the run is work, and most of the page does not need it.
  new IntersectionObserver((seen, observer) => {
    if (!seen.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    if (!stop) measure();
  }).observe(slider);
}

// ── Lesson 5: the race ────────────────────────────────────────────────────────

function setUpRace() {
  // Three budgets for each power of ten, from 1,000 to 10,000,000 states.
  const budgets = Array.from({ length: 13 }, (_, i) => Math.round(10 ** (3 + i / 3)));
  // All five lines cover these costs, as powers of ten.
  const UNITS = {
    states: { name: 'States', from: 4, to: 7 },
    public_states: { name: 'Public states', from: 3, to: 5.4 },
  };
  // One seed of every method first, so that a slow phone soon shows five lines.
  const runs = SEEDS.flatMap(seed => METHODS.filter(([method]) => method !== 'cfr' || seed === SEEDS[0])
    .map(([method]) => ({ method, seed, explore: EXPLORE })));

  let unit = 'states', done = new Map(), finished = false, guess = null, stop = null;
  const runCount = () => [...done.values()].reduce((sum, of) => sum + of.length, 0);
  const look = () => {
    const { from, to } = UNITS[unit];
    return from + Number($('race-look').value) * (to - from);
  };

  /** The runs of `method` as one line, with the cost in `by`. */
  function lineOf(method, by) {
    const points = budgets.map((_, i) => {
      const at = done.get(method).map(points => points[i]);
      const gaps = at.map(point => point.gap);
      return { cost: mean(at.map(point => point[by])), gap: mean(gaps), low: Math.min(...gaps), high: Math.max(...gaps) };
    });
    // A small budget can end in the same step as the one before it.
    return { method, points: points.filter(({ cost }, i) => cost !== points[i - 1]?.cost) };
  }
  const linesBy = by => METHODS.map(([method]) => method).filter(method => done.has(method)).map(method => lineOf(method, by));

  /** What each line shows nearest to the cost 10^`at`, with the smallest gap first. */
  function standing(lines, at) {
    const away = point => Math.abs(Math.log10(point.cost) - at);
    return lines
      .map(({ method, points }) => [method, points.reduce((best, point) => (away(point) < away(best) ? point : best))])
      .sort(([, a], [, b]) => a.gap - b.gap);
  }

  function draw() {
    const lines = linesBy(unit);
    const order = standing(lines, look());
    const shown = new Map(order);
    const { from, to, name } = UNITS[unit];
    $('race-look-value').textContent = `${number(Number((10 ** look()).toPrecision(2)))} ${name.toLowerCase()}`;
    raceChart($('race-chart'), { lines, from, to, at: look(), shown, title: name });
    $('race-table').tBodies[0].replaceChildren(...METHODS.map(([method, text]) => {
      const point = shown.get(method);
      const values = point
        ? [point.gap.toFixed(3), method === 'cfr' ? 'one run' : `${point.low.toFixed(3)} to ${point.high.toFixed(3)}`, String(order.findIndex(([name]) => name === method) + 1)]
        : ['–', '–', '–'];
      const row = el('tr', {}, el('th', { scope: 'row' }, el('span', { className: `swatch ${method}` }), text), ...values.map(textContent => el('td', { textContent })));
      row.dataset.method = method;
      return row;
    }));
    $('race-verdict').textContent = finished
      ? `At this cost, “${NAME[order[0][0]]}” has the smallest gap, and “${NAME[order[1][0]]}” is second. “${NAME[order.at(-1)[0]]}” is last.`
      : '';
  }

  function reply() {
    if (!guess) return;
    if (!finished) {
      $('race-reply').textContent = 'Now race them to find out.';
      return;
    }
    const [[winner]] = standing(linesBy('states'), UNITS.states.to);
    $('race-reply').textContent = guess === winner ? `Yes. It is “${NAME[winner]}”.` : `Not quite. It is “${NAME[winner]}”.`;
  }

  function end(text) {
    stop = null;
    $('race-start').disabled = false;
    $('race-stop').disabled = true;
    $('race-progress').textContent = text;
    draw();
    reply();
  }

  $('race-start').addEventListener('click', () => {
    done = new Map();
    finished = false;
    $('race-start').disabled = true;
    $('race-stop').disabled = false;
    $('race-progress').textContent = `Run 1 of ${runs.length}…`;
    draw();
    reply();
    stop = runAway({ runs, budgets }, {
      onRun({ method }, points) {
        done.set(method, [...(done.get(method) ?? []), points]);
        $('race-progress').textContent = `Run ${Math.min(runCount() + 1, runs.length)} of ${runs.length}…`;
        draw();
      },
      onDone() { finished = true; end('The race is over.'); },
      onError() { end('The race could not run.'); },
    });
  });
  $('race-stop').addEventListener('click', () => { stop(); end(`Stopped after ${many(runCount(), 'run')}.`); });

  choices($('race-guess'), METHODS, null, chosen => { guess = chosen; reply(); });
  choices($('race-unit'), Object.entries(UNITS).map(([value, { name }]) => [value, name]), unit, chosen => { unit = chosen; draw(); });
  $('race-look').addEventListener('input', draw);
  const follow = event => { $('race-look').value = placeOnChart($('race-chart'), event); draw(); };
  $('race-chart').addEventListener('pointerdown', follow);
  $('race-chart').addEventListener('pointermove', follow);
  $('race-progress').textContent = 'It takes some seconds, and longer on a phone.';
  draw();
}

// ── Lesson 6: hands and pairs ─────────────────────────────────────────────────

function setUpReal() {
  const sizes = read(WalkMath.sizes(), 'WalkMath.sizes');
  const show = game => {
    const { hands, pairs } = sizes[game];
    $('real-hands').textContent = number(hands);
    $('real-pairs').textContent = number(pairs);
    $('real-ratio').textContent = number(pairs / hands);
    $('real-verdict').textContent = `One at a time, a walk pays for ${number(pairs)} pairs at a public state. With all the hands together, it pays for the ${number(hands)} hands of each player.`;
  };
  choices($('real-game'), [['leduc', 'Leduc'], ['holdem', 'Texas hold’em']], 'leduc', show);
  show('leduc');
}

async function boot() {
  setUpGuesses();
  try {
    const wasm = await import('./pkg/pktoy_leduc.js');
    await wasm.default();
    ({ LeducFirstWalks, LeducWalker, WalkMath } = wasm);
    whole = read(WalkMath.map(), 'WalkMath.map');
    reveal('everything', () => setUpWalks('everything', 'cfr'));
    reveal('turn', setUpTurn);
    reveal('deal', setUpDeal);
    reveal('play', setUpPlay);
    reveal('race', setUpRace);
    reveal('real', setUpReal);
  } catch (e) {
    console.error(e);
    for (const status of document.querySelectorAll('.toy-status')) {
      status.textContent = 'This toy could not load. The text of the lesson still works.';
    }
    return;
  }
  // The toys change the height of the page, so go to the linked lesson now.
  if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  document.body.dataset.ready = 'true';
}

boot();
