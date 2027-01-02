// Lesson 5: Prove it. Rust makes the false key, opens a card with it, and checks
// each proof (games/mental/src/prove.rs). This file turns proofs on and off, and
// asks Rust about the challenge on the slider. prove-draw.js shows it.

import { $, choices } from '../shared/lesson.js';
import {
  clearAnswers, drawChallenge, drawChecks, drawCount, drawForge, drawProofs, drawRefusedChallenge,
} from './prove-draw.js';

const PROOFS = [[false, 'Off'], [true, 'On']];

let table;

/** Asks both seats the challenge on the slider, and shows their answers, or shows why not. */
function ask() {
  const challenge = Number($('prove-challenge').value);
  drawChallenge(challenge);
  let checks;
  try {
    checks = JSON.parse(table.ask(challenge));
  } catch (error) {
    console.error(error);
    drawRefusedChallenge(error);
    return;
  }
  drawChecks(checks);
}

/** Starts the toy with Rust's `ProofTable`. */
export function setUpProve(ProofTable) {
  table = ProofTable;
  drawForge(JSON.parse(table.forge()));
  choices($('prove-proofs'), PROOFS, false, on => {
    drawProofs(on);
    // A screen reader says only what changes in a part that already shows. So the
    // answers go away with the proofs, and come back one frame after they show.
    if (on) requestAnimationFrame(ask);
    else clearAnswers();
  });
  $('prove-challenge').addEventListener('input', ask);
  $('prove-all').addEventListener('click', () => drawCount(JSON.parse(table.ask_all())));
  drawProofs(false);
}
