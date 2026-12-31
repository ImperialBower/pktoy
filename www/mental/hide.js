// Lesson 3: Hide a card. Rust masks the cards, moves them, opens them, and plays
// the watcher (games/mental/src/mask.rs). This file keeps the reader's choices,
// and asks for the cards again after each one. hide-draw.js shows them.

import { $, choices } from '../shared/lesson.js';
import { drawCards, drawOpened, drawRefusal } from './hide-draw.js';

const ORDERS = ['123', '132', '213', '231', '312', '321'];
const AGAIN = [[false, 'Off'], [true, 'On']];

let table;
let order = ORDERS[0];
let again = false;
let view;

/** Asks Rust for the cards after these choices, and shows them, or shows why not. */
function show() {
  try {
    view = JSON.parse(table.shuffle(order, again));
  } catch (error) {
    console.error(error);
    drawRefusal(error);
    return;
  }
  drawCards(view);
}

/** Starts the toy with Rust's `MaskTable`. */
export function setUpHide(MaskTable) {
  table = MaskTable;
  choices($('hide-order'), ORDERS.map(name => [name, [...name].join(' ')]), order, name => {
    order = name;
    show();
  });
  choices($('hide-again'), AGAIN, again, value => {
    again = value;
    show();
  });
  $('hide-unmask').addEventListener('click', () => drawOpened(view));
  show();
}
