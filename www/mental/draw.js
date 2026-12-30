// Drawing only: a hand from Rust goes in, and the page shows it. Nothing here
// asks Rust for a value or works one out, so shared widgets can replace this
// file later.

import { $, CARD_CLASS, el } from '../shared/lesson.js';

/** Puts these parts in a box, with a space between each two. */
function fill(box, parts) {
  box.replaceChildren(...parts.flatMap((part, i) => (i ? [' ', part] : [part])));
}

/** One masked card, "(149, 459)". It does not break in the middle. */
const masked = ([c1, c2]) => el('span', { className: 'masked', textContent: `(${c1}, ${c2})` });

/** A list with one item for each line. */
function drawLines(box, lines) {
  box.replaceChildren(...lines.map(textContent => el('li', { textContent })));
}

/** A card a seat holds: its letter, in its colour. */
function drawCard(box, card) {
  box.textContent = card;
  box.className = `card ${CARD_CLASS[card] ?? ''}`.trim();
}

/** Chips for seat 0 and seat 1: "[2, -2]". */
const chipsWon = payoff => `[${payoff.join(', ')}]`;

/** The words for the end of a hand. Empty while a seat is still to act. */
function resultText(result) {
  if (!result) return '';
  const [first, second] = result.shown;
  const cards = first && second ? `Everyone sees ${first} against ${second}.` : 'No card shown.';
  return `${cards} Payoff ${chipsWon(result.payoff)}.`;
}

/**
 * Shows a hand. `onAction` gets the name of an action when the reader picks
 * one of the buttons.
 */
export function drawHand(view, onAction) {
  view.seats.forEach(({ secret, public: key }, seat) => {
    $(`keys-${seat}`).textContent = `secret ${secret}, public ${key}`;
  });
  $('joint').textContent = view.joint;

  fill($('deck-open'), view.deck.open.map(masked));
  view.deck.after.forEach((cards, seat) => {
    fill($(`deck-after-${seat}`), [...cards.map(masked), el('span', { className: 'ok', textContent: 'proof ok' })]);
  });

  view.private.forEach((card, seat) => drawCard($(`card-${seat}`), card));
  $('slot-2').textContent = 'never opened';

  const { betting } = view;
  drawLines($('bets'), betting.lines);
  $('turn').textContent = betting.over ? '' : `Seat ${betting.seat} to act`;
  $('actions').replaceChildren(...betting.legal.map(name => {
    const button = el('button', { type: 'button', textContent: name });
    button.addEventListener('click', () => onAction(name));
    return button;
  }));

  $('result').textContent = resultText(view.result);
  drawLines($('log'), view.log);

  $('hand').hidden = false;
  $('seen').hidden = false;
}

/** Takes the hand off the page: an error stands in its place. */
export function hideHand() {
  $('hand').hidden = true;
  $('seen').hidden = true;
}

/** Shows what is wrong, or nothing. */
export function drawMessage(text) {
  $('message').textContent = text;
}
