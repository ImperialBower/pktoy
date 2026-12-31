// Drawing only, for Lesson 3: the cards from Rust go in, and the page shows
// them. Nothing here asks Rust for a value or works one out.

import { $ } from '../shared/lesson.js';
import { masked } from './words.js';

/** What the watcher says about the order that it names, or about none. */
const watcherText = named => (named
  ? `The new order is ${named.join(', ')}.`
  : 'No old card is here. I cannot tell the order.');

/** Puts three masked cards in a row, with a space between each two. */
function fill(box, cards) {
  box.replaceChildren(...cards.flatMap(card => [masked(card), ' ']));
}

/** Shows the masked cards and the watcher's answer. The opened cards go away. */
export function drawCards(view) {
  fill($('hide-before'), view.before);
  fill($('hide-after'), view.after);
  $('hide-watcher').textContent = `The watcher says: “${watcherText(view.named)}”`;
  $('hide-opened').textContent = '';
  $('hide-message').textContent = '';
  $('hide-cards').hidden = false;
}

/** Shows the cards inside. */
export function drawOpened(view) {
  $('hide-opened').textContent = `The cards are ${view.opened.join(', ')}.`;
}

/** Takes the cards off the page: Rust's reason stands in their place. */
export function drawRefusal(error) {
  $('hide-cards').hidden = true;
  $('hide-message').textContent = `Rust refused the cards: ${error.message ?? error}.`;
}
