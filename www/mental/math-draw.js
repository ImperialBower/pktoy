// Drawing only, for the lessons page: a hand from Rust goes in, and the page
// shows it. Nothing here asks Rust for a value or works one out.

import { $, CARD_CLASS, el } from '../shared/lesson.js';
import { resultText } from './words.js';

const HIDDEN = '?';

/** One cell of the table: a card, or "?" for a card that is not seen. */
const cell = card => el('td', {}, el('span', {
  className: `card ${CARD_CLASS[card] ?? 'unseen'}`,
  textContent: card ?? HIDDEN,
}));

/**
 * What one seat sees in each slot: its own card, and what a showdown opened.
 * No seat ever sees slot 2.
 */
const seenBy = (seat, view) =>
  [0, 1].map(slot => (slot === seat ? view.private[slot] : view.result?.shown[slot])).concat(null);

/**
 * Shows a hand. `onAction` gets the name of an action when the reader picks
 * one of the buttons.
 */
export function drawDeal(view, onAction) {
  for (const seat of [0, 1]) drawRow($(`trust-sees-${seat}`), seenBy(seat, view));
  drawRow($('trust-sees-dealer'), view.deck);
  $('trust-undealt').textContent = view.undealt;

  const { betting } = view;
  $('trust-bets').replaceChildren(...betting.lines.map(textContent => el('li', { textContent })));
  $('trust-turn').textContent = betting.over ? '' : `Seat ${betting.seat} to act`;
  $('trust-actions').replaceChildren(...betting.legal.map(name => {
    const button = el('button', { type: 'button', textContent: name });
    button.addEventListener('click', () => onAction(name));
    return button;
  }));
  $('trust-result').textContent = resultText(view.result);

  $('trust-hand').hidden = false;
}

/** Puts new cells after the name of a row. */
function drawRow(row, cards) {
  row.replaceChildren(row.querySelector('th'), ...cards.map(cell));
}

/** Takes the hand off the page: an error stands in its place. */
export function hideDeal() {
  $('trust-hand').hidden = true;
}

/** Shows what is wrong, or nothing. */
export function drawDealMessage(text) {
  $('trust-message').textContent = text;
}
