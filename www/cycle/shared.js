// What the game and the lessons share. Rust works out every value
// (src/math.rs); these parts ask for it and draw it.

export const CARDS = ['J', 'Q', 'K'];
const CARD_CLASS = { J: 'jack', Q: 'queen', K: 'king' };
// A plan is counted in rounds out of 60, because 60 divides by 3, 4 and 5.
// So each best plan here is a whole number of rounds.
export const ROUNDS = 60;

export const $ = id => document.getElementById(id);

let CycleMath;

/** Loads the WebAssembly, shows its version, and gives back all that it exports. */
export async function load() {
  const wasm = await import('./pkg/pktoy_cycle.js');
  await wasm.default();
  ({ CycleMath } = wasm);
  $('version').textContent = wasm.AppInfo.version();
  return wasm;
}

/** Reads an answer from Rust. A refused question is a bug here, so be loud. */
export function read(json, from) {
  const reply = JSON.parse(json);
  if (reply.error) throw new Error(`${from}: ${reply.error}`);
  return reply;
}

export const ask = (method, ...args) => read(CycleMath[method](...args), `CycleMath.${method}`);

// ── Small helpers ─────────────────────────────────────────────────────────────

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/** Chips with a sign: "+0.50", "−1.00", "0.00". */
export function chips(value, digits = 2) {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return (value < 0 ? '−' : '+') + size;
}

export const count = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** A share as rounds out of 60: "15", or "14.4". */
export const rounds = share => String(Number((share * ROUNDS).toFixed(1)));

/** Draws a card by chance, each as often as its share in `mix`. */
export function draw(mix) {
  let at = Math.random();
  for (const [i, share] of mix.entries()) {
    if (at < share) return CARDS[i];
    at -= share;
  }
  // Only rounding gets here. The last card that the plan plays is right.
  return CARDS[mix.findLastIndex(share => share > 0)];
}

/** "You win 2 chips.", "Nobody pays." */
export function outcome(earned) {
  return earned === 0 ? 'Nobody pays.' : `You ${earned > 0 ? 'win' : 'lose'} ${count(Math.abs(earned), 'chip')}.`;
}

/** "J", "J and Q", "J, Q and K". */
export function list(names) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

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

/** One table row for each card. `cells(i)` gives the texts after its name. */
export function drawRows(body, cells, mine) {
  body.replaceChildren(...CARDS.map((card, i) => {
    const row = el('tr', { className: card === mine ? 'mine' : '' },
      el('th', { scope: 'row', textContent: card === mine ? `${card} (yours)` : card }),
      ...cells(i).map(textContent => el('td', { textContent })));
    row.dataset.card = card;
    return row;
  }));
}

/** Shows a card face up, or face down when there is no card. */
export function turnUp(place, card) {
  place.className = `card ${card ? CARD_CLASS[card] : 'down'}`;
  place.textContent = card ?? '?';
}
