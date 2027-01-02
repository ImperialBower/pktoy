// Lesson 6: Was the shuffle fair? Rust shuffles for an honest seat or a cheater,
// asks the questions, and checks the answers (games/mental/src/fair.rs). This file
// keeps the reader's choices and the number of the next try. fair-draw.js shows
// the results.

import { $, choices } from '../shared/lesson.js';
import { clearResults, drawCount, drawDecks, drawRefusal, drawRounds, drawTry } from './fair-draw.js';

const SEATS = [['honest', 'Honest'], ['cheating', 'Cheating']];
// Rust has the tries 0 to 399. "Try 400 times" makes each of them.
const TRIES = 400;

let table;
let seat = 'cheating';
let next = 0;

const rounds = () => Number($('fair-rounds').value);

/** Runs `ask`, which asks Rust. If Rust refuses, its reason stands in place of the results. */
function attempt(ask) {
  try {
    ask();
  } catch (error) {
    console.error(error);
    drawRefusal(error);
  }
}

/** Old results are not true for new choices, so they go away. */
function startAgain() {
  next = 0;
  clearResults();
}

function showDecks() {
  drawDecks(JSON.parse(table.decks(seat)));
}

function tryOnce() {
  attempt(() => {
    drawTry(JSON.parse(table.attempt(seat, rounds(), next)), next);
    next = (next + 1) % TRIES;
  });
}

function tryAll() {
  attempt(() => drawCount(JSON.parse(table.count(seat, rounds())), rounds()));
}

/** Starts the toy with Rust's `FairTable`. */
export function setUpFair(FairTable) {
  table = FairTable;
  choices($('fair-seat'), SEATS, seat, name => {
    if (name === seat) return;
    seat = name;
    startAgain();
    attempt(showDecks);
  });
  $('fair-rounds').addEventListener('input', () => {
    drawRounds(rounds());
    startAgain();
  });
  $('fair-once').addEventListener('click', tryOnce);
  $('fair-all').addEventListener('click', tryAll);
  drawRounds(rounds());
  showDecks();
}
