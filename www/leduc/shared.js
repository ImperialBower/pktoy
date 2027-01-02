// What Leduc's pages share. Helpers that other games use too
// are in ../shared/lesson.js.

import { count } from '../shared/lesson.js';

// What perfect play is worth to P0: Lanctot et al. 2017. The README has the link.
export const PUBLISHED_VALUE = -0.085606;
export const CARD_NAME = { J: 'Jack', Q: 'Queen', K: 'King' };
// The six moments of one betting round when a player must choose.
export const SPOTS = [
  ['',                'P0 opens'],
  ['Check',           'P1 after a check'],
  ['Bet',             'P1 after a bet'],
  ['Check,Bet',       'P0 after a check, then a bet'],
  ['Bet,Raise',       'P0 after a bet, then a raise'],
  ['Check,Bet,Raise', 'P1 after a check, a bet, then a raise'],
];

export const number = n => n.toLocaleString('en-US');
export const many = (n, noun) => count(n, noun, number);

export function fill(select, options, start) {
  select.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
  select.value = start;
}
