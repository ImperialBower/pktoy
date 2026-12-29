// Trains a Leduc strategy away from the page, so the page never freezes.
//
// The page sends { type: 'run', points } or { type: 'pause' }. To start again,
// the page throws this worker away and makes a new one.

import init, { LeducTrainer } from './pkg/pktoy_leduc.js';

// Training is much faster than this. The pause lets a person watch it learn.
const PACE_MS = 40;

const ready = init().then(() => { trainer = new LeducTrainer(); });
let trainer = null;
let points = [];
let iteration = 0;
let running = false;
let timer = 0;

function tick() {
  try {
    const next = points.find(point => point > iteration);
    if (next === undefined) {
      running = false;
      postMessage({ type: 'done' });
      return;
    }
    // Small steps first, because the strategy changes most at the start.
    const step = Math.min(iteration < 10 ? 1 : 5, next - iteration);
    const progress = JSON.parse(trainer.step(step));
    if (progress.error) throw new Error(progress.error);
    iteration = progress.iteration;
    postMessage({ type: 'progress', ...progress });
    if (iteration === next) postMessage({ type: 'snapshot', iteration, rows: trainer.snapshot() });
    timer = setTimeout(tick, PACE_MS);
  } catch (error) {
    running = false;
    postMessage({ type: 'error', message: String(error) });
  }
}

onmessage = async ({ data }) => {
  if (data.type === 'pause') {
    running = false;
    clearTimeout(timer);
  } else if (data.type === 'run' && !running) {
    running = true;
    points = data.points;
    try {
      await ready;
    } catch (error) {
      running = false;
      postMessage({ type: 'error', message: String(error) });
      return;
    }
    // A pause can arrive during the wait.
    clearTimeout(timer);
    if (running) tick();
  }
};
