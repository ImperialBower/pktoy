// Lesson 1: Why not trust a dealer? Rust deals every card and works out every
// payoff (games/mental/src/dealer.rs). This file keeps the dealer, the hand
// number and the actions so far, and asks for the hand again after each one.
// math-draw.js shows it.

import { $, choices } from '../shared/lesson.js';
import { drawDeal, drawDealMessage, hideDeal } from './math-draw.js';

const DEALERS = [['honest', 'Honest'], ['cheating', 'Cheating']];

let table;
let dealer = 'honest';
let deals = 0; // the number of this hand, from 0
let names = [];

/** Asks Rust for this hand after these actions, and shows it, or shows why not. */
function show(nextNames) {
  let view;
  try {
    view = JSON.parse(table.hand(dealer, deals, nextNames.join(',')));
  } catch (error) {
    console.error(error);
    names = [];
    hideDeal();
    drawDealMessage(`Rust refused the hand: ${error.message ?? error}.`);
    return;
  }
  names = nextNames;
  drawDealMessage('');
  drawDeal(view, name => show([...names, name]));
}

/** Starts the next hand, from the dealer that is chosen now. */
function dealNext() {
  deals += 1;
  show([]);
}

/** Starts the toy with Rust's `DealerTable`. */
export function setUpTrust(DealerTable) {
  table = DealerTable;
  choices($('trust-dealer'), DEALERS, dealer, name => {
    dealer = name;
    dealNext();
  });
  $('trust-again').addEventListener('click', dealNext);
  show([]);
}
