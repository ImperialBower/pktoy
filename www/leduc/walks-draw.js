// The drawings of the walks page. Nothing here calls the WebAssembly.

import { el, lineChart } from '../shared/lesson.js';
import { CARD_NAME, number } from './shared.js';

const keyOf = cell => `${cell.p0}${cell.p1}${cell.board}`;

/** Draws the empty map in `box`: a board for each public rank. Returns a way to light it. */
export function dealMap(box, { ranks, cells }) {
  const deals = new Map(cells.map(cell => [keyOf(cell), cell.deals]));
  const places = new Map();
  box.replaceChildren(...ranks.map(board => {
    const cellAt = (p0, p1) => {
      const key = keyOf({ p0, p1, board });
      const td = el('td', { textContent: deals.get(key) ?? '', className: deals.has(key) ? '' : 'none' });
      td.dataset.cell = key;
      if (deals.has(key)) places.set(key, td);
      return td;
    };
    const table = el('table', { className: 'board' },
      el('caption', { textContent: `Public card: ${CARD_NAME[board]}` }),
      el('thead', {}, el('tr', {}, el('td', { className: 'none' }), ...ranks.map(p1 => el('th', { scope: 'col', textContent: `P1 ${p1}` })))),
      el('tbody', {}, ...ranks.map(p0 => el('tr', {}, el('th', { scope: 'row', textContent: `P0 ${p0}` }), ...ranks.map(p1 => cellAt(p0, p1))))));
    table.dataset.board = board;
    return table;
  }));

  return {
    /** Shows the cells of one walk, over those of the walks before it. */
    light(walk) {
      for (const td of places.values()) td.classList.remove('lit', 'early');
      for (const cell of walk.cells) {
        if (cell.board) places.get(keyOf(cell)).classList.add('lit', 'been');
        // The hand ended before the public card, so it is on no board yet.
        else if (walk.cells.length === 1) for (const board of ranks) places.get(keyOf({ ...cell, board }))?.classList.add('early');
      }
    },
    clear() { for (const td of places.values()) td.classList.remove('lit', 'early', 'been'); },
    reached: () => [...places.values()].filter(td => td.classList.contains('been')).length,
    size: places.size,
  };
}

/**
 * Draws the race. `lines` has for each method its name and its points,
 * { cost, gap, low, high }. `from` and `to` are the ends of the cost, as powers of ten,
 * and `at` is where the reader looks, as a power of ten.
 */
export function raceChart(chart, { lines, from, to, at, shown, title }) {
  const across = cost => (Math.log10(cost) - from) / (to - from);
  const power = gap => Math.log10(Math.max(gap, 1e-9));
  const seen = lines.map(({ method, points }) => ({
    style: method,
    points: points.filter(({ cost }) => across(cost) >= 0 && across(cost) <= 1.01),
  })).filter(line => line.points.length);
  const ticks = [];
  for (let n = from; n <= to; n++) ticks.push([(n - from) / (to - from), number(10 ** n)]);
  lineChart(chart, {
    xTicks: ticks, xTitle: title, low: -1.5, high: 1, yTicks: [1, 0, -1], format: v => String(10 ** v),
    bands: seen.map(({ style, points }) => ({ style, points: points.map(p => [across(p.cost), power(p.low), power(p.high)]) })),
    series: seen.map(({ style, points }) => ({ style, points: points.map(p => [across(p.cost), power(p.gap)]) })),
    marks: [(at - from) / (to - from), seen.map(({ style }) => power(shown.get(style).gap))],
  });
}
