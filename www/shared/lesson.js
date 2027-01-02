// What the lessons of more than one game share: small helpers, buttons and
// charts. Each game loads its own WebAssembly, so nothing here names one.

export const CARDS = ['J', 'Q', 'K'];
export const CARD_CLASS = { J: 'jack', Q: 'queen', K: 'king' };
// Two values closer than this are the same number with rounding noise.
export const SAME = 1e-9;

export const $ = id => document.getElementById(id);

/** Reads an answer from Rust. A refused question is a bug here, so be loud. */
export function read(json, from) {
  const reply = JSON.parse(json);
  if (reply.error) throw new Error(`${from}: ${reply.error}`);
  return reply;
}

// ── Small helpers ─────────────────────────────────────────────────────────────

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function svg(tag, attrs = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 8 of 20 → "2/5". */
export function fraction(steps, of) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const d = gcd(steps, of);
  return steps % of === 0 ? String(steps / of) : `${steps / d}/${of / d}`;
}

/** Chips with a sign: "+0.50", "−1.00", "0.00". */
export function chips(value, digits = 2) {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return (value < 0 ? '−' : '+') + size;
}

/** "1 chip", "3 chips". `show` turns the number into text. */
export const count = (n, noun, show = String) => `${show(n)} ${noun}${n === 1 ? '' : 's'}`;

/** "J", "J and Q", "J, Q and K". */
export function list(names) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

// ── Parts of a page ───────────────────────────────────────────────────────────

/** A row of buttons with one pressed. `onPick` gets the value of the new one. */
export function choices(box, options, start, onPick) {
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

export function setUpGuesses() {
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

/** Builds the toy of one lesson and shows it. */
export function reveal(id, setUp) {
  setUp();
  $(id).querySelector('.toy-status').hidden = true;
  $(id).querySelector('.toy-body').hidden = false;
}

// ── Charts ────────────────────────────────────────────────────────────────────

const PLOT = { left: 38, right: 280, top: 14, bottom: 184 };

/**
 * Draws a line chart. Places along x go from 0 to 1.
 * `marks` is [x, [y of each series]]: where the reader is now.
 * `legend` names the series when their lines end too close together to label.
 * `bands` are drawn under the lines: each point is [x, lowest, highest].
 */
export function lineChart(chart, {
  xTicks, xTitle, yTicks, low, high, digits, format = v => chips(v, digits),
  series, bands = [], reference, referenceText = format(reference), marks, legend = [],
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
  for (const { style, points } of bands) {
    const edge = [...points.map(([at, , top]) => [at, top]), ...points.map(([at, bottom]) => [at, bottom]).reverse()];
    parts.push(svg('polygon', { class: 'band ' + style, points: edge.map(([at, v]) => `${x(at)},${y(v)}`).join(' ') }));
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
export function placeOnChart(chart, event) {
  const box = chart.getBoundingClientRect();
  const at = (event.clientX - box.left) / box.width * chart.viewBox.baseVal.width;
  return Math.min(1, Math.max(0, (at - PLOT.left) / (PLOT.right - PLOT.left)));
}
