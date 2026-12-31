// Lesson 4: Two keys, one lock. Rust makes the joint key, the masked cards and
// each token, and opens the cards (games/mental/src/tokens.rs). This file keeps
// which tokens are given, and asks about one slot after each click.
// tokens-draw.js shows it.

import { drawRefusedSlot, drawSeats, drawSlot, tokenButtons } from './tokens-draw.js';

// Slot 2 is never dealt, so no seat has a token to give for it.
const DEALT = [0, 1];

let table;
// For each slot: is the token of seat 0 given, and that of seat 1?
const given = DEALT.map(() => [false, false]);

/** Asks Rust what the given tokens open in this slot, and shows it, or shows why not. */
function show(slot) {
  let view;
  try {
    view = JSON.parse(table.open(slot, ...given[slot]));
  } catch (error) {
    console.error(error);
    drawRefusedSlot(slot, given[slot], error);
    return;
  }
  drawSlot(slot, view);
}

/** Starts the toy with Rust's `TokenTable`. */
export function setUpTokens(TokenTable) {
  table = TokenTable;
  drawSeats(JSON.parse(table.deal()));
  for (const slot of DEALT) {
    tokenButtons(slot).forEach((button, seat) => button.addEventListener('click', () => {
      given[slot][seat] = !given[slot][seat];
      show(slot);
    }));
    show(slot);
  }
}
