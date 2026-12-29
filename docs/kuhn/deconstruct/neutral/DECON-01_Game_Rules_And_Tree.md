# DECON-01: Game Rules And Tree

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice is the game itself: the cards, the deals, the legal actions, the
endings and the payoffs. Every later epic reads its answers.

This epic does **not** cover:

- how to play well (DECON-02, DECON-03);
- how a hand looks on screen, or the pot display (DECON-05);
- other games, such as Leduc or three-player Kuhn.

## Status

| Component | Status |
|---|---|
| Cards, deals and draw-to-deal mapping | Planned |
| Legal actions, turns and endings | Planned |
| Payoffs | Planned |
| Whole-game listing (30 endings, 24 spots, 12 decisions) | Planned |
| Refusals | Planned |

## Goals

- One **source of truth** for the rules, used by the trainer, the scorer and the
  learners.
- The **whole game** can be listed, so a page can show it and a solver can walk it.
- A nonsense request gets a **refusal**, never a guess.

## Scope

1. **Cards.** The deck is Jack, Queen, King, shown as `J`, `Q`, `K`. The King is
   highest and the Jack is lowest.
2. **Players and stakes.** There are two players, P0 and P1. Each antes 1 chip.
   The only bet is 1 chip, and there are no raises.
3. **Deals.** There are 6 equally likely deals. In order, with P0's card first:
   JQ, JK, QJ, QK, KJ, KQ.
4. **Dealing by a draw.** A draw `r` with 0 ≤ r < 1 picks deal number
   `floor(6r)`, counted from 0. Dealing also reports the first legal actions.
5. **Actions.** The names are `Check`, `Bet`, `Call`, `Fold`. A **history** is the
   ordered list of actions so far.
6. **Legal actions, in this order:**
   - nothing yet, or after `Check`: `Check`, `Bet`;
   - after `Bet`, or after `Check, Bet`: `Fold`, `Call`;
   - after any ending: none.
7. **Passive and active.** The first legal action (`Check` or `Fold`) is the
   **passive** one. The second (`Bet` or `Call`) is the **active** one. Later epics
   write a choice as the chance of the active action.
8. **Turns.** P0 acts when the history has 0 or 2 actions. P1 acts when it has 1.
9. **Endings and payoffs.** Payoffs are net chips from the start of the hand,
   antes included, and always sum to zero:
   - `Check, Check`: the high card wins 1;
   - `Bet, Fold`: P0 wins 1, whatever the cards;
   - `Bet, Call`: the high card wins 2;
   - `Check, Bet, Fold`: P1 wins 1, whatever the cards;
   - `Check, Bet, Call`: the high card wins 2.
10. **Decisions.** A player sees their own card and the history, and nothing
    else. One **decision** is one card at one history. There are 24 **spots** (6
    deals at 4 histories) but only 12 decisions, six for each player.
11. **Listing.** The whole game lists as 30 endings: the deals in the order of
    rule 3, and within each deal the lines `Check, Check`; `Check, Bet, Fold`;
    `Check, Bet, Call`; `Bet, Fold`; `Bet, Call`.
12. **Refusals.** These requests are refused, and nothing changes:
    - a card that is not `J`, `Q` or `K` (case matters);
    - the same card for both players;
    - an unknown action, alone or in the history;
    - a history that cannot happen;
    - an action that is not legal now, including any action after an ending.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Deal | Six deals in order; a draw picks one | `vectors/game-rules/deals.json` (`in_order`, `by_draw`) |
| Move | Every action at every decision of every deal: the new history, then either the next legal actions or the payoff, or a refusal | `vectors/game-rules/moves.json` |
| Whole game | 30 endings in order, with 24 spots and 12 decisions | `vectors/game-rules/tree.json` (`endings`, `decisions`, `info_sets`) |
| Refusal | Each kind of bad request | `vectors/game-rules/refusals.json` |

Notes on the vector fields:

- `payoff` is `[P0, P1]` in chips.
- `before` and `history` list actions in order.
- In `vectors/game-rules/tree.json`, `decisions` counts the 24 spots and `info_sets` counts the 12
  decisions of rule 10.
- `message` is informative (SD-02).

## Design

```
                     P0
            Check /      \ Bet
                P1        P1
        Check /   \ Bet   | \
     high ±1     P0   Fold   Call
           Fold / \ Call  P0 +1  high ±2
         P1 +1     high ±2
```

**Why payoffs count the ante.** A fold loses the chip already paid, so it is
worth −1 and not 0. Every lesson and every expected value depends on this
baseline. A rebuild that starts counting after the ante gives different numbers
everywhere.

**Why the action order is fixed.** Buttons, probability rows, regrets and the
12-number plan (DECON-03) all pair by position. The passive action comes first in
every one of them.

**Why 12 decisions and not 24.** A player cannot tell apart two spots that differ
only in the hidden card, so one plan must cover both. That limit is the whole
reason bluffing works.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| God-mode | N/A: nobody can change the rules at run time | — | The deck, ante and bet are fixed |
| Player | Ask what is legal, and act | Act out of turn or outside the legal actions | No request can create an impossible hand |
| Page author | Deal, move and list the game | Change a payoff | Every page gets the same answer to the same question |

Administrative, Learner and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — One hand

- [ ] **0a.** Cards, deals and the draw mapping. Proves: `vectors/game-rules/deals.json`.
- [ ] **0b.** Legal actions, turns, endings and payoffs. Proves: `vectors/game-rules/moves.json`.

### Phase 1 — The whole game

- [ ] **1a.** List every ending and count spots and decisions. Proves: `vectors/game-rules/tree.json`.
- [ ] **1b.** Refuse bad requests. Proves: `vectors/game-rules/refusals.json`.

## Test Plan

- **Given** a draw of 0.166, **when** a hand is dealt, **then** it is JQ; at
  exactly 1/6 it is JK. (`vectors/game-rules/deals.json`)
- **Given** J against K after `Check, Bet`, **when** P0 calls, **then** the hand
  ends and the payoff is −2 and +2. (`vectors/game-rules/moves.json`)
- **Given** J against K with no history, **when** P0 tries `Call`, **then** the
  move is refused. (`vectors/game-rules/refusals.json`)
- **Given** the whole game, **when** it is listed, **then** there are 30 endings
  in the order of rule 11. (`vectors/game-rules/tree.json`)

## Not specified (implementer's choice)

- How cards, actions and histories are represented or passed around.
- Whether a hand is an object that remembers, or is rebuilt from its history.
- How a refusal is reported (error value, exception, result type).
- What a draw outside 0 ≤ r < 1 does.
- Whether the listing is computed or stored.

## Spec decisions

> **Spec decision SD-02:** Must refusals use the original's words?
> **Options:** pin the messages / require only the refusal. **Chosen:** require
> only the refusal. The messages are built from internal error names, and no
> user meets them in normal play. Every `message` field in the pack is
> informative.

## Verification

Any implementation must reproduce every file under `vectors/game-rules/`, within
SD-02:

1. `vectors/game-rules/deals.json`: every deal and every draw.
2. `vectors/game-rules/moves.json`: all 96 moves, with `refused` where the action is not legal.
3. `vectors/game-rules/tree.json`: all 30 endings in order, and both counts.
4. `vectors/game-rules/refusals.json`: every request is refused.

## Dependencies

**Builds on:** none. **Blocks:** DECON-02, DECON-03, DECON-04, DECON-05, DECON-07.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Deal by draw: `src/lib.rs:190-215`. Move: `src/lib.rs:221-281`.
- Text parsing and case rules: `src/lib.rs:29-57`.
- Whole-game walk and its result: `src/math.rs:108-170`.
- Engine rules: legal actions `pkcore 0.27.0 src/games/kuhn.rs:469-477`, endings
  `pkcore 0.27.0 src/games/kuhn.rs:413-420`, payoffs
  `pkcore 0.27.0 src/games/kuhn.rs:540-565`, deal order
  `pkcore 0.27.0 src/games/kuhn.rs:796-803`.
- Tests: `src/math.rs:398-419`, `tests/helpers.ts:7-14`.
