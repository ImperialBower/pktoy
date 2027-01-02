// Drawing only, for Lesson 6: the decks, the tries and the counts from Rust go in,
// and the page shows them. Nothing here asks Rust for a value or works one out.

import { $, count, el } from '../shared/lesson.js';
import { masked } from './words.js';

// What each question of Rust asks about the extra deck.
const QUESTIONS = { old: 'Old to extra', new: 'Extra to new' };

/** Shows the deck before and after the shuffle, and the cards inside. */
export function drawDecks({ before, after, inside_before: insideBefore, inside_after: insideAfter }) {
  $('fair-before').replaceChildren(...before.map(masked));
  $('fair-after').replaceChildren(...after.map(masked));
  $('fair-inside-before').textContent = insideBefore.join(' ');
  $('fair-inside-after').textContent = insideAfter.join(' ');
}

/** Shows the number on the slider. */
export function drawRounds(rounds) {
  $('fair-rounds-value').textContent = rounds;
}

/** Shows each round of a try, and the verdict. Try 0 is "Try 1" on the page. */
export function drawTry({ rounds, accepted }, number) {
  $('fair-message').textContent = '';
  $('fair-list').replaceChildren(...rounds.map(({ question, passed }, n) => el('li', {
    className: passed ? 'pass' : 'fail',
    textContent: `Round ${n + 1}. ${QUESTIONS[question]}: ${passed ? 'pass' : 'fail'}`,
  })));
  $('fair-verdict').textContent = `Try ${number + 1}: the shuffle is ${accepted ? 'accepted' : 'refused'}.`;
}

/** Shows how many of the tries the seat passes. */
export function drawCount({ tries, passed }, rounds) {
  $('fair-message').textContent = '';
  $('fair-count').textContent = `With ${count(rounds, 'round')}, the seat passes ${passed} of ${tries} times.`;
}

/** Takes the last try, the count and the message away. */
export function clearResults() {
  $('fair-message').textContent = '';
  $('fair-list').replaceChildren();
  $('fair-verdict').textContent = '';
  $('fair-count').textContent = '';
}

/** Shows Rust's reason in place of the results. The controls stay. */
export function drawRefusal(error) {
  clearResults();
  $('fair-message').textContent = `Rust refused: ${error.message ?? error}.`;
}
