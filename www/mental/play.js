// The Play page: one hand of Kuhn poker with no dealer. Rust makes every
// number (games/mental); this file keeps the seed and the actions so far, and
// asks for the hand again after each one. draw.js shows it.

import { $ } from '../shared/lesson.js';
import { drawHand, drawMessage, hideHand } from './draw.js';

// The seed goes to Rust as a 32-bit number.
const LAST_SEED = 4294967295;
const BAD_SEED = `Give a whole number from 0 to ${LAST_SEED}.`;

let MentalTable;

// The hand on the page. No hand yet: no seed.
let seed = null;
let names = [];

/** The seed in the box, or null if it is not a whole number in range. */
function seedInBox() {
  const text = $('seed').value.trim();
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value <= LAST_SEED ? value : null;
}

/**
 * Asks Rust for a hand, and shows it. If Rust refuses, its reason stands in
 * place of the hand: a hand with a failed proof must not stay on the page.
 */
function show(nextSeed, nextNames) {
  let view;
  try {
    view = JSON.parse(MentalTable.hand(nextSeed, nextNames.join(',')));
  } catch (error) {
    console.error(error);
    seed = null;
    names = [];
    hideHand();
    drawMessage(`Rust refused the hand: ${error.message ?? error}.`);
    return;
  }
  seed = nextSeed;
  names = nextNames;
  drawMessage('');
  drawHand(view, name => show(seed, [...names, name]));
}

/** Starts a new hand from the seed in the box. */
function deal(event) {
  event.preventDefault();
  const value = seedInBox();
  if (value === null) {
    drawMessage(BAD_SEED);
    return;
  }
  show(value, []);
}

async function boot() {
  const status = document.querySelector('.toy-status');
  try {
    const wasm = await import('./pkg/pktoy_mental.js');
    await wasm.default();
    ({ MentalTable } = wasm);
    $('version').textContent = wasm.AppInfo.version();
    $('deal-form').addEventListener('submit', deal);
  } catch (error) {
    console.error(error);
    $('version').textContent = 'unavailable';
    status.textContent = 'The hand could not load. The rules above still hold.';
    return;
  }
  status.hidden = true;
  document.querySelector('.toy-body').hidden = false;
  document.body.dataset.ready = 'true';
}

boot();
