# The lab contract

A **lab** is a page, or a part of one, that is this game's whole trainer. The
specs in `tests/leduc/` say what a lab does. This file says what a lab must offer so
that those specs can run against it.

Today there are two labs, and one Playwright project for each: `leduc-page` is the
trainer on its own page, and `leduc-embedded` is the same trainer in a frame inside
another page. The math page is not a lab, and its spec does not use this
contract.

## The parts

A spec names a part. A driver (`tests/leduc/lab.ts`) knows where the part is;
`tests/leduc/parts.ts` holds the selectors for the trainer's own page. A test fails
if this list and `parts.ts` name different parts.

| Part | What it is |
|---|---|
| `title` | The lab's heading |
| `subtitle` | The line with the links to both repositories |
| `version` | The version, such as ` v0.3.0`. For this repository's own page, it is the one in `Cargo.toml` |
| `rules` | The rules panel. It has the attribute `open` when it is open |
| `seat-p1` | Chooses the P1 seat |
| `wins` | Hands I won |
| `losses` | Hands I lost |
| `splits` | Hands that split |
| `chips` | Chips I am up or down, such as `+3` |
| `label-p0` | Who sits in seat P0 |
| `label-p1` | Who sits in seat P1 |
| `card-p0` | P0's card: its rank, or `?` while it is hidden |
| `card-p1` | P1's card, in the same way |
| `card-public` | The public card. It has the class `empty` until it is turned up |
| `round` | The round: 1 or 2 |
| `bet-size` | The size of a bet in this round |
| `pot` | Chips in the pot |
| `history-1` | Each action in round one, one element each |
| `history-2` | Each action in round two, one element each |
| `status` | What is happening. It starts with `Error` when something broke |
| `actions` | Every button I can press now |
| `deal` | Deals. It is enabled once the lab is ready, and says `Deal Again` after a hand |
| `check` | Checks |
| `bet` | Bets |
| `call` | Calls |
| `raise` | Raises |
| `fold` | Folds |
| `opponent` | The list of opponents: `random`, `beats_random`, `trained_10`, `trained_100`, `trained_400` |
| `opponent-note` | A note on the chosen opponent |
| `chances` | The panel that shows how likely the opponent's action was |
| `chances-actions` | The name of each action in it |
| `chances-numbers` | The chance of each action in it, such as `33.3%` |
| `chances-gap` | The exploitability of the opponent that acted |
| `hint` | The hint panel |
| `hint-actions` | The name of each action in it |
| `hint-gap` | Which strategy the hint is from, and its exploitability |
| `training-toggle` | Opens the training panel |
| `train` | Trains, pauses and continues; its text says which |
| `reset` | Throws the training away |
| `train-iteration` | Iterations so far |
| `train-range` | The lowest and highest value the game can have, given the training so far |
| `train-status` | What went wrong with training, if anything |
| `chart` | The exploitability chart |
| `chart-line` | The line in the chart. It is absent before any training |
| `chart-tip` | The label for the point under the pointer |
| `saved-gaps` | The exploitability of each saved strategy |
| `strategy-toggle` | Opens the strategy grid |
| `grid` | The grid |
| `grid-name` | Which strategy the grid shows, and its exploitability |
| `grid-public` | Chooses the public card. The empty value is round one |
| `grid-line` | Chooses how round one went, such as `Bet,Call` |
| `grid-cells` | The 18 cells. Each has its card in `data-card` |
| `grid-live` | The cell for my decision now, if there is one |
| `grid-numbers` | Every chance in the cells, such as `50.0`. Each is inside its `td` |

## Random numbers

A lab takes each random number from `Math.random`, in this order:

1. the deal, when a hand starts;
2. each opponent action, as it comes up;
3. the public card, when round one ends.

The last two mix, in the order the hand needs them. A driver's `random` fixes
the sequence. `rand` in `tests/leduc/helpers.ts` works out the number for a result.

## Pauses

- The opponent waits 700 ms before it acts.
- The training worker waits 40 ms between steps, so the page can still play.
- Both use `setTimeout`. `lab.noPauses()` replaces the lab's, not the worker's.

`lab.quiet(ms)` lets time pass, and is only for proving that nothing happens.

## Storage

The rules panel opens on the first visit only. The lab stores that visit in
`localStorage`, under `pktoy-leduc:rules-seen`.

## The worker

Training runs in a worker loaded from a file named `worker.js`. When it cannot
load, or fails later, `train-status` says `Error`, `train` goes back to `Train`,
and the training is thrown away as `reset` does.

## Running the specs against another lab

Two variables point the `leduc-page` project at a different lab:

| Variable | What it is | Default |
|---|---|---|
| `LAB_URL` | The lab's address | `./`, the page in this repository |
| `LAB_DRIVER` | A module whose default export is a `Driver` | the page driver |

A lab with the same parts needs only the address:

```sh
LAB_URL=https://imperialbower.github.io/pktoy/leduc/ npx playwright test --project=leduc-page
```

A lab built another way needs a driver too:

```sh
LAB_URL=http://localhost:3000/leduc.html LAB_DRIVER=../book/leduc-driver.ts npx playwright test --project=leduc-page
```
