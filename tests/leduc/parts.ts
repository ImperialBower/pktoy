/**
 * Every part of the lab a spec may read or press, and where it is on the
 * trainer's own page. `LAB.md` says what each one is; the two must agree.
 */
export const PARTS = {
  // The page
  'title': 'h1',
  'subtitle': '.subtitle',
  'version': '#app-version',
  'rules': '#rules',

  // Seats and score
  'seat-p1': '#role-p1',
  'wins': '#sc-wins',
  'losses': '#sc-losses',
  'splits': '#sc-splits',
  'chips': '#sc-chips',

  // The table
  'label-p0': '#label-p0',
  'label-p1': '#label-p1',
  'card-p0': '#card-p0',
  'card-p1': '#card-p1',
  'card-public': '#card-public',
  'round': '#round',
  'bet-size': '#bet-size',
  'pot': '#pot-chips',
  'history-1': '#history-1 .action-chip',
  'history-2': '#history-2 .action-chip',
  'status': '#status',

  // What I can do
  'actions': '#action-area button',
  'deal': '#btn-deal',
  'check': '#btn-check',
  'bet': '#btn-bet',
  'call': '#btn-call',
  'raise': '#btn-raise',
  'fold': '#btn-fold',

  // The opponent, and what it was likely to do
  'opponent': '#opponent',
  'opponent-note': '#opponent-note',
  'chances': '#ai-panel',
  'chances-actions': '#ai-panel .prob-label',
  'chances-numbers': '#ai-panel .prob-pct',
  'chances-gap': '#ai-gap',

  // The hint
  'hint': '#hint-panel',
  'hint-actions': '#hint-panel .prob-label',
  'hint-gap': '#hint-gap',

  // Training
  'training-toggle': '#training > summary',
  'train': '#btn-train',
  'reset': '#btn-reset',
  'train-iteration': '#train-iteration',
  'train-range': '#train-range',
  'train-status': '#train-status',
  'chart': '#chart',
  'chart-line': '#chart .line',
  'chart-tip': '#chart-tip',
  'saved-gaps': '#saved td:last-child',

  // The strategy grid
  'strategy-toggle': '#strategy > summary',
  'grid': '#grid',
  'grid-name': '#grid-name',
  'grid-public': '#grid-public',
  'grid-line': '#grid-line',
  'grid-cells': '#grid td',
  'grid-live': '#grid td.live',
  'grid-numbers': '#grid td .grid-prob span:last-child',
} as const;

export type PartName = keyof typeof PARTS;
