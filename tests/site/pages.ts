/** Every page of the site, from the site root. A game adds its pages when it moves in. */
export const PAGES = ['', 'cycle/', 'cycle/math.html', 'kuhn/', 'kuhn/math.html', 'leduc/', 'leduc/math.html', 'leduc/methods.html', 'leduc/walks.html', 'mental/', 'mental/math.html'];

/** The front page's games, in lesson order. */
export const GAMES = [
  { name: 'The Three-Card Cycle', href: 'cycle/' },
  { name: 'Kuhn poker', href: 'kuhn/' },
  { name: 'Leduc hold’em', href: 'leduc/' },
  { name: 'Kuhn with no dealer', href: 'mental/' },
];

/** The games that live here. No page may link to an old address of one of them. */
export const MOVED = ['cycle', 'kuhn', 'leduc'];
