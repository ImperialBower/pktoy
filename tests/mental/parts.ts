/** The parts of the Play page, by name. No spec file holds a selector of its own. */
export const PARTS = {
  /** "Loading…", or why the page could not load. */
  status: '.toy-status',
  /** All that needs the WebAssembly. Hidden until it loads. */
  body: '.toy-body',
  warning: '#warning',
  rules: '.rules',
  /** The five steps of the hand. Hidden until a hand is dealt. */
  hand: '#hand',
  /** The public log, with its heading. Hidden until a hand is dealt. */
  seen: '#seen',
  seed: '#seed',
  deal: '#deal',
  /** What is wrong with the seed, or an error from Rust. */
  message: '#message',
  /** Each seat's secret and public key. */
  keys: ['#keys-0', '#keys-1'],
  joint: '#joint',
  deckOpen: '#deck-open',
  /** The deck after seat 0's shuffle, then after seat 1's. */
  deckAfter: ['#deck-after-0', '#deck-after-1'],
  /** The card each seat holds in private. */
  cards: ['#card-0', '#card-1'],
  slot2: '#slot-2',
  /** One item for each action so far. */
  bets: '#bets li',
  /** One button for each legal action. */
  actions: '#actions button',
  result: '#result',
  /** One item for each public step. */
  log: '#log li',
  version: '#version',
  /** The home page's link to this page. */
  homeLink: '#games a[href="mental/"]',
} as const;

/** Words the page must use as they are here. */
export const TEXT = {
  title: 'Kuhn with no dealer',
  warning: 'These numbers are a toy. They are not safe. Never use them for real stakes.',
  neverOpened: 'never opened',
  noCard: 'No card shown',
  proofOk: 'proof ok',
  badSeed: 'Give a whole number from 0 to 4294967295.',
  notLoaded: 'could not load',
} as const;
