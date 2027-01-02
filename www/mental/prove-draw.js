// Drawing only, for Lesson 5: the false key, the checks and the counts from Rust
// go in, and the page shows them. Nothing here asks Rust for a value or works one
// out.

import { $ } from '../shared/lesson.js';
import { masked } from './words.js';

/** Shows each seat's keys, the joint key, and the card that seat 1 opens alone. */
export function drawForge({ honest, chosen, false_key: falseKey, joint, masked: card, value, card: name }) {
  $('prove-seat-0').textContent = `secret ${honest.secret}, public key ${honest.public}`;
  $('prove-seat-1').textContent = `picks ${chosen}, and makes the false key ${falseKey}`;
  $('prove-joint').textContent = joint;
  $('prove-card').replaceChildren(masked(card));
  $('prove-opened').textContent = `Seat 1 opens it alone with ${chosen}. That gives ${value}, the ${name}.`;
}

/** With proofs off, the joint key and the opened card. With proofs on, the question. */
export function drawProofs(on) {
  $('prove-off').hidden = on;
  $('prove-on').hidden = !on;
}

/** Shows the number on the slider. */
export function drawChallenge(challenge) {
  $('prove-challenge-value').textContent = challenge;
}

/** One seat's answer, and what Rust says about it. */
function checkText({ commitment, response, left, right, accepted }, seat) {
  const verdict = accepted ? 'are equal. The key is good.' : 'are not equal. The key is refused.';
  return `Seat ${seat} shows ${commitment}, then answers ${response}. Check: ${left} and ${right} ${verdict}`;
}

/** Shows the check of each seat. */
export function drawChecks(checks) {
  drawMessage('');
  checks.forEach((check, seat) => { $(`prove-check-${seat}`).textContent = checkText(check, seat); });
}

/** Takes the answers and the count away. */
export function clearAnswers() {
  for (const id of ['prove-check-0', 'prove-check-1', 'prove-count']) $(id).textContent = '';
}

/** Shows Rust's reason in place of the checks. The slider and the buttons stay. */
export function drawRefusedChallenge(error) {
  drawMessage(`Rust refused the challenge: ${error.message ?? error}.`);
}

function drawMessage(text) {
  $('prove-message').textContent = text;
  $('prove-answers').hidden = text !== '';
}

/** Shows how many challenges each seat passes. */
export function drawCount({ asked, passed }) {
  $('prove-count').textContent = passed
    .map((number, seat) => `Seat ${seat} passes ${number} of ${asked}.`).join(' ');
}
