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

/** The parts of the lessons page, and the links between the two pages. */
export const MATH = {
  warning: '#warning',
  /** The links from the top of the page to each lesson on it. */
  lessonLinks: 'nav a[href^="#"]',
  lesson: '.lesson',
  /** "Loading…", or why the toy could not load. */
  status: '#trust .toy-status',
  /** All of the toy that needs the WebAssembly. Hidden until it loads. */
  body: '#trust .toy-body',
  /** Words that stay with no WebAssembly. */
  question: '#trust .guess-question',
  reason: '#trust .reason',
  guess: '#trust .guess button',
  guessReply: '#trust .guess-reply',
  /** Two buttons. Each has its dealer's name in `data-value`. */
  dealer: '#trust-dealer button',
  again: '#trust-again',
  /** An error from Rust. */
  message: '#trust-message',
  /** All of the hand. Hidden on an error. */
  hand: '#trust-hand',
  /** What seat 0, seat 1 and the dealer see: one cell for each slot. */
  sees: ['#trust-sees-0 td', '#trust-sees-1 td', '#trust-sees-dealer td'],
  /** The card that nobody gets, as the dealer names it. */
  undealt: '#trust-undealt',
  bets: '#trust-bets li',
  turn: '#trust-turn',
  actions: '#trust-actions button',
  result: '#trust-result',
  version: '#version',
  /** The link to the Play page. */
  back: 'header a[href="./"]',
  /** The Play page's link to the lessons. */
  learn: 'a[href="math.html"]',
} as const;

/** Words the lessons page must use as they are here. */
export const MATH_TEXT = {
  title: 'How to deal with no dealer',
  hidden: '?',
  noCard: 'No card shown',
  right: 'Yes. Use the toy to see why.',
  wrong: 'Not quite. Use the toy to find out.',
  notLoaded: 'could not load',
} as const;

/** The parts of Lesson 2, on the lessons page. */
export const LOCK = {
  /** "Loading…", or why the toy could not load. */
  status: '#lock .toy-status',
  /** All of the toy that needs the WebAssembly. Hidden until it loads. */
  body: '#lock .toy-body',
  /** Words that stay with no WebAssembly. */
  reason: '#lock .reason',
  guess: '#lock .guess button',
  guessReply: '#lock .guess-reply',
  /** The slider, and the number it is on. */
  secret: '#lock-secret',
  secretValue: '#lock-secret-value',
  /** An error from Rust. */
  message: '#lock-message',
  /** The key and the search. Hidden on an error. */
  key: '#lock-key',
  public: '#lock-public',
  /** How the public key comes from the secret. */
  how: '#lock-how',
  search: '#lock-search',
  /** One item for each step that shows, and one for the steps that do not. */
  steps: '#lock-steps li',
  result: '#lock-result',
} as const;

/** Words Lesson 2 must use as they are here. */
export const LOCK_TEXT = {
  found: 'The search found the secret: 7. It took 7 steps.',
  rightGuess: 'Yes, with a search',
  wrongGuess: 'No, never',
} as const;

/** The parts of Lesson 3, on the lessons page. */
export const HIDE = {
  /** "Loading…", or why the toy could not load. */
  status: '#hide .toy-status',
  /** All of the toy that needs the WebAssembly. Hidden until it loads. */
  body: '#hide .toy-body',
  /** Words that stay with no WebAssembly. */
  reason: '#hide .reason',
  guess: '#hide .guess button',
  guessReply: '#hide .guess-reply',
  /** Six buttons, one for each order: "3 1 2". */
  order: '#hide-order button',
  /** Two buttons: "Off" and "On". */
  again: '#hide-again button',
  /** An error from Rust. */
  message: '#hide-message',
  /** All of the cards. Hidden on an error. */
  cards: '#hide-cards',
  /** Three masked cards each. */
  before: '#hide-before .masked',
  after: '#hide-after .masked',
  /** What the watcher says. */
  watcher: '#hide-watcher',
  unmask: '#hide-unmask',
  /** The cards inside, after "Unmask". */
  opened: '#hide-opened',
} as const;

/** Words Lesson 3 must use as they are here. */
export const HIDE_TEXT = {
  lost: 'No old card is here. I cannot tell the order.',
  rightGuess: 'Yes, each one',
  wrongGuess: 'No, they are hidden',
} as const;

/** The parts of Lesson 4, on the lessons page. */
export const TOKENS = {
  /** "Loading…", or why the toy could not load. */
  status: '#tokens .toy-status',
  /** All of the toy that needs the WebAssembly. Hidden until it loads. */
  body: '#tokens .toy-body',
  /** Words that stay with no WebAssembly. */
  reason: '#tokens .reason',
  guess: '#tokens .guess button',
  guessReply: '#tokens .guess-reply',
  /** Each seat's secret and public key. */
  seats: ['#tokens-seat-0', '#tokens-seat-1'],
  joint: '#tokens-joint',
  /** The masked card of each slot. */
  masked: '#tokens .masked',
  /** For slot 0 and slot 1: the token button of each seat. */
  give: ['#tokens-slot-0 button', '#tokens-slot-1 button'],
  /** Slot 2 must have none. */
  slot2Buttons: '#tokens-slot-2 button',
  /** What the tokens of each slot give, or an error from Rust. */
  answer: ['#tokens-answer-0', '#tokens-answer-1', '#tokens-answer-2'],
} as const;

/** Words Lesson 4 must use as they are here. */
export const TOKENS_TEXT = {
  noToken: 'No token yet. The card is shut.',
  neverGiven: 'No seat gives a token. The card stays shut.',
  rightGuess: 'No, I need you',
  wrongGuess: 'Yes, one is enough',
} as const;
