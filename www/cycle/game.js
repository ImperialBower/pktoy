// The game: you against one of three opponents. Rust scores each round and
// makes each plan (src/math.rs); this file keeps the totals and draws.

import {
  $, chips, choices, count, el, list, SAME,
} from '../shared/lesson.js';
import {
  ask, CYCLE_CARDS, draw, drawRows, face, load, outcome, rounds, turnUp, word,
} from './shared.js';

// How many rounds it takes before the page says how you play.
const ENOUGH = 10;
const SHOWN = 12;

/** Each opponent: its name, what the page says, and its plan for the next card. */
const OPPONENTS = {
  habit: {
    name: 'A habit',
    note: 'They play one card in two of every three rounds. Find it, and play the card that beats it.',
    plan: game => CYCLE_CARDS.map((_, i) => (i === game.favourite ? 4 : 1) / 6),
  },
  learner: {
    name: 'A learner',
    note: 'They start with equal shares, and learn from every card you play. If you have a habit, they find it.',
    plan: game => ask('plan', game.theirRegret).mix,
  },
  best: {
    name: 'The best plan',
    note: 'They play the best plan for this prize. On average, each of your cards earns 0 against it. You can only be lucky or unlucky.',
    plan: game => ask('answer', prize).mix,
  },
};

let who = 'habit';
let prize = 2;
let game;

const add = (totals, more) => totals.map((total, i) => total + more[i]);

/** They choose now, before you do. So their card cannot depend on yours. */
function nextCard() {
  game.plan = OPPONENTS[who].plan(game);
  game.faceDown = draw(game.plan);
}

function start() {
  game = {
    score: 0, played: [0, 0, 0], myRegret: [0, 0, 0], theirRegret: [0, 0, 0],
    history: [], favourite: Math.floor(Math.random() * CYCLE_CARDS.length),
  };
  nextCard();
  // A new opponent has a new secret.
  $('their-plan').open = false;
  $('who-note').textContent = OPPONENTS[who].note;
  show();
}

function play(mine) {
  const theirs = game.faceDown;
  const { earned, regret } = ask('round', prize, mine, theirs);
  game.score += earned;
  game.played[CYCLE_CARDS.indexOf(mine)] += 1;
  game.myRegret = add(game.myRegret, regret);
  // The same round from their side.
  game.theirRegret = add(game.theirRegret, ask('round', prize, theirs, mine).regret);
  game.history.unshift({ mine, theirs, earned });
  nextCard();
  show();
}

function show() {
  const [last] = game.history;
  turnUp($('mine'), last?.mine);
  turnUp($('theirs'), last?.theirs);
  $('score').textContent = chips(game.score, 0);
  $('result').textContent = last
    ? `You play ${word(last.mine)}. They play ${word(last.theirs)}. ${outcome(last.earned)}`
    : 'Their card is face down. Play yours.';
  $('history').replaceChildren(...game.history.slice(0, SHOWN).map(({ mine, theirs, earned }) => el('li', {
    className: earned > 0 ? 'won' : earned < 0 ? 'lost' : '',
  }, face(mine), ' against ', face(theirs), `: ${chips(earned, 0)}`)));
  $('plan-text').textContent =
    `For their next card, in 60 rounds: ${CYCLE_CARDS.map((card, i) => `${word(card)} ${rounds(game.plan[i])}`).join(', ')}.`;
  showReport();
}

/** What a player who knew your habits could do, and what you wish you had done. */
function showReport() {
  const total = game.history.length;
  const ready = total >= ENOUGH;
  $('report-table').hidden = !ready;
  if (!ready) {
    $('report').textContent = `Play ${count(ENOUGH - total, 'more round')} to see how easy you are to read.`;
    return;
  }
  const { best, cards } = ask('replies', prize, game.played.map(times => times / total));
  const read = best < SAME
    ? 'You have been impossible to read: no card wins from the way you play.'
    : `A player who knew how often you play each card would play ${list(cards.map(word)).replace(' and ', ' or ')}, and win ${best.toFixed(2)} chips a round from you.`;
  const most = Math.max(...game.myRegret);
  const wish = most > 0
    ? ` Against the cards they played, ${word(CYCLE_CARDS[game.myRegret.indexOf(most)])} every time would have left you ${count(most, 'chip')} better off.`
    : ' Against the cards they played, no single card would have done better.';
  $('report').textContent = read + wish;
  drawRows($('report-rows'), i => [count(game.played[i], 'time'), chips(game.myRegret[i], 0)]);
}

async function boot() {
  const status = document.querySelector('.toy-status');
  try {
    await load();
    choices($('who'), Object.entries(OPPONENTS).map(([key, { name }]) => [key, name]), who, picked => {
      who = picked;
      start();
    });
    choices($('prize'), [1, 2, 3].map(p => [p, count(p, 'chip')]), prize, picked => {
      prize = picked;
      start();
    });
    $('hand').replaceChildren(...CYCLE_CARDS.map(card => {
      const button = el('button', { type: 'button' });
      turnUp(button, card);
      button.setAttribute('aria-label', `Play ${word(card)}`);
      button.addEventListener('click', () => play(card));
      return button;
    }));
    $('again').addEventListener('click', start);
    start();
  } catch (error) {
    console.error(error);
    $('version').textContent = 'unavailable';
    status.textContent = 'The game could not load. The lessons may still work.';
    return;
  }
  status.hidden = true;
  document.querySelector('.toy-body').hidden = false;
  document.body.dataset.ready = 'true';
}

boot();
