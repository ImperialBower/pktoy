// The words that the Play page and the lessons page both use for a hand.

/** Chips for seat 0 and seat 1: "[2, -2]". */
const chipsWon = payoff => `[${payoff.join(', ')}]`;

/** The words for the end of a hand. Empty while a seat is still to act. */
export function resultText(result) {
  if (!result) return '';
  const [first, second] = result.shown;
  const cards = first && second ? `Everyone sees ${first} against ${second}.` : 'No card shown.';
  return `${cards} Payoff ${chipsWon(result.payoff)}.`;
}
