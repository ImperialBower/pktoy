// Lesson 2: A lock made of numbers. Rust makes the public key and runs the search
// (games/mental/src/key.rs). This file shows them, and shortens a long search.

import { $, count, el } from '../shared/lesson.js';

// A longer search shows this many steps at each end.
const END = 6;

let table;
let publicKey;

/** Runs `ask`, which asks Rust. If Rust refuses, its reason stands in place of the key. */
function attempt(ask) {
  let refused = '';
  try {
    ask();
  } catch (error) {
    console.error(error);
    refused = `Rust refused the number: ${error.message ?? error}.`;
  }
  $('lock-message').textContent = refused;
  $('lock-key').hidden = refused !== '';
}

/** Shows the public key of the secret on the slider. The last search goes away. */
function showKey() {
  const secret = Number($('lock-secret').value);
  $('lock-secret-value').textContent = secret;
  $('lock-steps').replaceChildren();
  $('lock-result').textContent = '';
  attempt(() => {
    publicKey = JSON.parse(table.key(secret)).public;
    $('lock-public').textContent = publicKey;
    const start = secret === 1 ? 'Take 1 four' : `Multiply ${secret} fours together`;
    $('lock-how').textContent = `${start}, divide by 467, and keep the remainder.`;
  });
}

/** Asks Rust to search with the public key only, and shows the steps. */
function showSearch() {
  attempt(() => {
    const { found, steps } = JSON.parse(table.search(publicKey));
    $('lock-steps').replaceChildren(...stepItems(steps));
    $('lock-result').textContent = `The search found the secret: ${found}. It took ${count(steps.length, 'step')}.`;
  });
}

/** One item for each step. The middle of a long search is one line. */
function stepItems(steps) {
  const items = steps.map(([secret, value]) => el('li', { textContent: `4^${secret} = ${value}` }));
  const last = items.at(-1);
  last.className = 'found';
  last.append(' found');

  const left = items.length - 2 * END;
  if (left <= 0) return items;
  const gap = el('li', { className: 'gap', textContent: `… ${count(left, 'more step')} …` });
  return [...items.slice(0, END), gap, ...items.slice(-END)];
}

/** Starts the toy with Rust's `KeyTable`. */
export function setUpLock(KeyTable) {
  table = KeyTable;
  $('lock-secret').addEventListener('input', showKey);
  $('lock-search').addEventListener('click', showSearch);
  showKey();
}
