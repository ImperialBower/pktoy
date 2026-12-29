// The methods page. pkcore runs every method; this file only draws.
// Each section has a learner of its own, held by the WebAssembly.

import { $, CARDS, chips, el, lineChart, read, reveal, setUpGuesses } from '../shared/lesson.js';
import { CARD_NAME, fill, many, number, SPOTS } from './shared.js';

const LIMIT = 1000;
const CLOSE = 0.05; // a gap this small is close to perfect

let LeducLearner;

// Steps go on a log scale: the first ten matter more than the last ten.
const across = step => Math.log(step + 1) / Math.log(LIMIT + 1);
// So do gaps: each line of the chart is ten times smaller than the one above.
const power = gap => Math.log10(Math.max(gap, 1e-9));

/**
 * Fills the section `id`, whose parts are named `<id>-…`, with a run of `method`.
 * With `beside`, the table also shows the regret of that method after the same steps.
 */
function setUpMethod(id, method, beside) {
  const part = name => $(`${id}-${name}`);
  let learner, reports, other, otherLast;

  const last = () => reports.at(-1);
  const report = steps => read(learner.step(steps), 'LeducLearner.step');

  function restart() {
    learner?.free();
    learner = new LeducLearner(method);
    reports = [report(0)];
    if (!beside) return;
    other?.free();
    other = new LeducLearner(beside);
    otherLast = read(other.step(0), 'LeducLearner.step');
  }

  function run(steps) {
    const end = last().iteration + steps;
    // Every early step gets its own point. Later points are 10% apart.
    for (let at = last().iteration; at < end;) {
      const next = Math.min(end, Math.max(at + 1, Math.ceil(at * 1.1)));
      reports.push(report(next - at));
      at = next;
    }
    if (beside) otherLast = read(other.step(steps), 'LeducLearner.step');
  }

  const rowOf = shown => shown.rows.find(row => row.card === part('card').value && row.history === part('spot').value);

  function drawTable() {
    const { actions, regret, current, average } = rowOf(last());
    const regrets = beside ? [regret, rowOf(otherLast).regret] : [regret];
    part('table').tBodies[0].replaceChildren(...actions.map((action, i) => {
      const row = el('tr', {},
        el('th', { scope: 'row', textContent: action }),
        ...[...regrets.map(of => chips(of[i])), current[i].toFixed(2), average[i].toFixed(2)].map(textContent => el('td', { textContent })));
      row.dataset.action = action;
      return row;
    }));
  }

  function draw() {
    const { iteration, nash_conv, current_nash_conv } = last();
    part('count').textContent = number(iteration);
    part('gap').textContent = nash_conv.toFixed(4);
    part('now-gap').textContent = current_nash_conv.toFixed(4);
    part('verdict').textContent = iteration === 0
      ? 'The computer knows nothing yet. It picks each action equally often.'
      : nash_conv < CLOSE
        ? 'The average plan is close to perfect.'
        : 'The average plan still has mistakes. Run more steps.';
    for (const button of part('steps').querySelectorAll('[data-steps]')) {
      button.disabled = iteration + Number(button.dataset.steps) > LIMIT;
    }
    lineChart(part('gap-chart'), {
      xTicks: [0, 10, 100, 1000].map(n => [across(n), number(n)]),
      xTitle: 'Steps',
      legend: ['Next plan', 'Average'],
      series: [['active', 'current_nash_conv'], ['passive', 'nash_conv']].map(([style, gap]) => ({
        style, points: reports.map(r => [across(r.iteration), power(r[gap])]),
      })),
      marks: [across(iteration), [power(current_nash_conv), power(nash_conv)]],
      low: -3.5, high: 1, yTicks: [1, 0, -1, -2, -3], format: v => String(10 ** v),
    });
    drawTable();
  }

  for (const steps of [1, 10, 100]) {
    const button = el('button', { type: 'button', textContent: many(steps, 'step') });
    button.dataset.steps = steps;
    button.addEventListener('click', () => { run(steps); draw(); });
    part('steps').append(button);
  }
  const again = el('button', { type: 'button', className: 'quiet', textContent: 'Start again' });
  again.addEventListener('click', () => { restart(); draw(); });
  part('steps').append(again);

  // P1 holds a King and faces a bet: the worked example of lesson 7.
  fill(part('card'), CARDS.map(card => [card, CARD_NAME[card]]), 'K');
  fill(part('spot'), SPOTS, 'Bet');
  part('card').addEventListener('change', drawTable);
  part('spot').addEventListener('change', drawTable);

  restart();
  draw();
}

/** The settings are pkcore's, so the page asks for them. */
function showDiscounts() {
  const discounts = read(LeducLearner.discounts(), 'LeducLearner.discounts');
  for (const row of $('dcfr-settings').tBodies[0].rows) row.cells[1].textContent = discounts[row.dataset.setting];
}

async function boot() {
  setUpGuesses();
  try {
    const wasm = await import('./pkg/pktoy_leduc.js');
    await wasm.default();
    ({ LeducLearner } = wasm);
    reveal('cfr', () => setUpMethod('cfr', 'cfr'));
    reveal('cfr-plus', () => setUpMethod('cfr-plus', 'cfr_plus', 'cfr'));
    reveal('dcfr', () => { showDiscounts(); setUpMethod('dcfr', 'dcfr', 'cfr'); });
  } catch (e) {
    console.error(e);
    for (const status of document.querySelectorAll('.toy-status')) {
      status.textContent = 'This toy could not load. The text of the section still works.';
    }
    return;
  }
  // The toys change the height of the page, so go to the linked section now.
  if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  document.body.dataset.ready = 'true';
}

boot();
