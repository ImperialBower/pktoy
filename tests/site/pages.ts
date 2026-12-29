/** Every page of the site, from the site root. A game adds its pages when it moves in. */
export const PAGES = ['', 'cycle/', 'cycle/math.html'];

/** The front page's games, in lesson order. `href` is local once the game is in this repository. */
export const GAMES = [
  { name: 'The Three-Card Cycle', href: 'cycle/' },
  { name: 'Kuhn poker', href: 'https://imperialbower.github.io/pktoy-kuhn/' },
  { name: 'Leduc hold’em', href: 'https://imperialbower.github.io/pktoy-leduc/' },
];

/** The games that live here. No page may link to an old address of one of them. */
export const MOVED = ['cycle'];
