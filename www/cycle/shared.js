// What the game and the lessons share. Rust works out every value
// (src/math.rs); these parts ask for it and draw it.

import {
  $, count, el, read,
} from '../shared/lesson.js';

// A plan is counted in rounds out of 60, because 60 divides by 3, 4 and 5.
// So each best plan here is a whole number of rounds.
export const ROUNDS = 60;

/** The cards by the names Rust gives them, in the order of every list of three. */
export const CYCLE_CARDS = ['Rock', 'Paper', 'Scissors'];
const EMOJI = { Rock: '🪨', Paper: '📄', Scissors: '✂️' };

let CycleMath;

/** Loads the WebAssembly, shows its version, and gives back all that it exports. */
export async function load() {
  const wasm = await import('./pkg/pktoy_cycle.js');
  await wasm.default();
  ({ CycleMath } = wasm);
  $('version').textContent = wasm.AppInfo.version();
  return wasm;
}

export const ask = (method, ...args) => read(CycleMath[method](...args), `CycleMath.${method}`);

// ── Small helpers ─────────────────────────────────────────────────────────────

/** A card's name inside a sentence: "rock". */
export const word = card => card.toLowerCase();

/** A card's picture. A screen reader says its name. */
export function face(card) {
  const node = el('span', { textContent: EMOJI[card] });
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', card);
  return node;
}

/** A share as rounds out of 60: "15", or "14.4". */
export const rounds = share => String(Number((share * ROUNDS).toFixed(1)));

/** Draws a card by chance, each as often as its share in `mix`. */
export function draw(mix) {
  let at = Math.random();
  for (const [i, share] of mix.entries()) {
    if (at < share) return CYCLE_CARDS[i];
    at -= share;
  }
  // Only rounding gets here. The last card that the plan plays is right.
  return CYCLE_CARDS[mix.findLastIndex(share => share > 0)];
}

/** "You win 2 chips.", "Nobody pays." */
export function outcome(earned) {
  return earned === 0 ? 'Nobody pays.' : `You ${earned > 0 ? 'win' : 'lose'} ${count(Math.abs(earned), 'chip')}.`;
}

/** One table row for each card. `cells(i)` gives the texts after its name. */
export function drawRows(body, cells, mine) {
  body.replaceChildren(...CYCLE_CARDS.map((card, i) => {
    const row = el('tr', { className: card === mine ? 'mine' : '' },
      el('th', { scope: 'row' }, face(card), card === mine ? ' (yours)' : ''),
      ...cells(i).map(textContent => el('td', { textContent })));
    row.dataset.card = card;
    return row;
  }));
}

/** Shows a card face up, or face down when there is no card. */
export function turnUp(place, card) {
  place.className = card ? 'card' : 'card down';
  place.replaceChildren(card ? face(card) : '?');
}
