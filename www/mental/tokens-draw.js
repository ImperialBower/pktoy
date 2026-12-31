// Drawing only, for Lesson 4: the seats and the slots from Rust go in, and the
// page shows them. Nothing here asks Rust for a value or works one out.

import { $ } from '../shared/lesson.js';
import { masked } from './words.js';

/** The two token buttons of a slot: seat 0's, then seat 1's. */
export const tokenButtons = slot => [...$(`tokens-slot-${slot}`).querySelectorAll('button')];

/** Shows each seat's keys, the joint key and the masked cards. */
export function drawSeats(deal) {
  deal.seats.forEach((seat, n) => {
    $(`tokens-seat-${n}`).textContent = `secret ${seat.secret}, public key ${seat.public}`;
  });
  $('tokens-joint').textContent = deal.joint;
  deal.slots.forEach((card, slot) => $(`tokens-card-${slot}`).replaceChildren(masked(card)));
}

/** What the given tokens leave: nothing yet, a number, or a card. */
function answerText({ tokens, value, card }) {
  if (value === null) return 'No token yet. The card is shut.';
  const start = tokens.includes(null) ? 'One token gives' : 'Two tokens give';
  return `${start} ${value}. ${card ? `That is the ${card}.` : 'That is no card.'}`;
}

/** Shows which tokens are given, with the number of each one that Rust made. */
function drawButtons(slot, given, tokens = []) {
  tokenButtons(slot).forEach((button, seat) => {
    button.setAttribute('aria-pressed', String(given[seat]));
    button.textContent = `Seat ${seat}’s token${tokens[seat] == null ? '' : `: ${tokens[seat]}`}`;
  });
}

/** Shows one slot: its tokens, and what they open. */
export function drawSlot(slot, view) {
  drawButtons(slot, view.tokens.map(token => token !== null), view.tokens);
  $(`tokens-answer-${slot}`).textContent = answerText(view);
}

/** Shows Rust's reason in place of the answer. The buttons stay. */
export function drawRefusedSlot(slot, given, error) {
  drawButtons(slot, given);
  $(`tokens-answer-${slot}`).textContent = `Rust refused the tokens: ${error.message ?? error}.`;
}
