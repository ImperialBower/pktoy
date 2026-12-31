// The lessons page. Rust deals every card and works out every payoff
// (games/mental); this file keeps the dealer, the hand number and the actions
// so far, and asks for the hand again after each one. math-draw.js shows it.

import { $, choices, reveal, setUpGuesses } from '../shared/lesson.js';
import { drawDeal, drawDealMessage, hideDeal } from './math-draw.js';

const DEALERS = [['honest', 'Honest'], ['cheating', 'Cheating']];

let DealerTable;

// ── Lesson 1: Why not trust a dealer? ─────────────────────────────────────────

let dealer = 'honest';
let deals = 0; // the number of this hand, from 0
let names = [];

/** Asks Rust for this hand after these actions, and shows it, or shows why not. */
function show(nextNames) {
  let view;
  try {
    view = JSON.parse(DealerTable.hand(dealer, deals, nextNames.join(',')));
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

function setUpTrust() {
  choices($('trust-dealer'), DEALERS, dealer, name => {
    dealer = name;
    dealNext();
  });
  $('trust-again').addEventListener('click', dealNext);
  show([]);
}

// ── Boot ──────────────────────────────────────────────────────────────────────

async function boot() {
  setUpGuesses();
  try {
    const wasm = await import('./pkg/pktoy_mental.js');
    await wasm.default();
    ({ DealerTable } = wasm);
    reveal('trust', setUpTrust);
    $('version').textContent = wasm.AppInfo.version();
  } catch (error) {
    console.error(error);
    $('version').textContent = 'unavailable';
    for (const status of document.querySelectorAll('.toy-status')) {
      status.textContent = 'The toy could not load. The words of the lesson still hold.';
    }
    return;
  }
  // The toy changes the height of the page, so go to the linked lesson now.
  if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  document.body.dataset.ready = 'true';
}

boot();
