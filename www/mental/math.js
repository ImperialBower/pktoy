// The lessons page: loads the WebAssembly and starts the toy of each lesson. Each
// lesson has a file of its own.

import { $, reveal, setUpGuesses } from '../shared/lesson.js';
import { setUpFair } from './fair.js';
import { setUpHide } from './hide.js';
import { setUpLock } from './lock.js';
import { setUpProve } from './prove.js';
import { setUpTokens } from './tokens.js';
import { setUpTrust } from './trust.js';

/** Each lesson: its id on the page, what starts its toy, and the Rust table that the toy asks. */
const LESSONS = [
  ['trust', setUpTrust, 'DealerTable'],
  ['lock', setUpLock, 'KeyTable'],
  ['hide', setUpHide, 'MaskTable'],
  ['tokens', setUpTokens, 'TokenTable'],
  ['prove', setUpProve, 'ProofTable'],
  ['fair', setUpFair, 'FairTable'],
];

/** Says that the toy of one lesson could not load. */
function drawNotLoaded(id) {
  $(id).querySelector('.toy-status').textContent = 'The toy could not load. The words of the lesson still hold.';
}

/** Starts the toy of one lesson. If it fails, the other lessons still start. */
function start(wasm, [id, setUp, table]) {
  try {
    if (!wasm[table]) throw new Error(`the WebAssembly has no ${table}`);
    reveal(id, () => setUp(wasm[table]));
  } catch (error) {
    console.error(error);
    drawNotLoaded(id);
  }
}

async function boot() {
  setUpGuesses();
  let wasm;
  try {
    wasm = await import('./pkg/pktoy_mental.js');
    await wasm.default();
    $('version').textContent = wasm.AppInfo.version();
  } catch (error) {
    console.error(error);
    $('version').textContent = 'unavailable';
    for (const [id] of LESSONS) drawNotLoaded(id);
    return;
  }
  for (const lesson of LESSONS) start(wasm, lesson);
  // The toys change the height of the page, so go to the linked lesson now.
  if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  document.body.dataset.ready = 'true';
}

boot();
