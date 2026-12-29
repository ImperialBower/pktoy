# DECON-01: Game Rules And Tree

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice is the game itself: the cards, the two rounds, the legal actions,
the endings and the payoffs. Every later epic reads its answers.

This epic does **not** cover:

- how to play well (DECON-02, DECON-03, DECON-04);
- how a hand looks on screen, or the pauses between moves (DECON-05);
- other games, such as Kuhn poker, or Leduc with other chip sizes.

## Status

| Component | Status |
|---|---|
| Cards, deals, public card and draws | Planned |
| Legal actions, turns and rounds | Planned |
| Chips and payoffs | Planned |
| Whole-game counts and runouts | Planned |
| Refusals | Planned |

## Goals

- One **source of truth** for the rules, used by the trainer, the scorer and the
  learners.
- The **whole game** can be walked, so a page can count it and a learner can solve it.
- A nonsense request gets a **refusal**, never a guess.

## Scope

1. **Cards.** The deck has six cards: two Jacks, two Queens and two Kings, shown as
   `J`, `Q`, `K`. The King is highest and the Jack is lowest. Suits do not exist.
2. **Stakes.** There are two players, P0 and P1. Each antes 1 chip. A bet or a raise is
   2 chips in round one and 4 chips in round two. Each round allows at most 2 bets,
   raises included.
3. **Deals.** There are 30 equally likely deals: 6 cards for P0, then 5 for P1. Their
   order runs through the deck `J J Q Q K K` for P0, and for each card through the other
   five in the same order for P1.
4. **Dealing by a draw.** A draw `r` with 0 ≤ r < 1 picks deal number `floor(30r)`,
   counted from 0. A draw of 1 or more picks the last deal. Draws on a step boundary are
   covered by SD-03.
5. **Public card.** When round one ends with both players in, one of the 4 cards left
   turns up, each equally likely. A draw `r` picks card number `floor(4r)` of the cards
   left, in deck order.
6. **Actions.** The names are `Check`, `Bet`, `Call`, `Raise`, `Fold`. The **history** is
   the ordered list of actions in each round.
7. **Legal actions, in this order:**
   - no bet yet in this round: `Check`, `Bet`;
   - after the first bet: `Fold`, `Call`, `Raise`;
   - after a raise: `Fold`, `Call`;
   - when a card is next, or the hand is over: none.
8. **Turns.** P0 opens **both** rounds. After that the players alternate.
9. **Chips.** Each action changes only the chips of the player who acts:
   - `Check` and `Fold` cost nothing;
   - `Call` brings the player level with the other;
   - `Bet` and `Raise` bring the player level, then add the bet size of the round.
10. **End of a round.** A round ends with `Call`, or with `Check, Check`. After round
    one the public card is next. After round two there is a showdown. A `Fold` ends the
    whole hand at once.
11. **Showdown.** A card that matches the public card is a pair, and a pair wins. If
    nobody has a pair, the higher card wins. Two equal cards split the pot.
12. **Payoffs.** Payoffs are net chips from the start of the hand, ante included. The
    winner wins what the loser put in, after a fold too. A split pays 0 to both. The two
    payoffs always sum to zero, and the largest is 13.
13. **Decisions.** A player sees their own card, the public card and all the betting, and
    nothing else. Those three make one **decision**. The game has 288:
    - 18 in round one: 3 cards at 6 moments;
    - 270 in round two: 3 cards, 3 public cards, 5 ways round one went, 6 moments;
    - 144 for each player.
14. **Size.** With both cards seen, the game has 3,780 **spots** (180 and 3,600 in the two
    rounds) and 5,520 endings (120 and 5,400). Two equal cards count as different cards here.
15. **Ways round one can go on.** There are five, in this order: `Check, Check`;
    `Check, Bet, Call`; `Check, Bet, Raise, Call`; `Bet, Call`; `Bet, Raise, Call`.
16. **Runouts.** For one deal, the game lists each of the 4 public cards that can come,
    its chance (0.25) and the payoffs if nobody ever bets.
17. **Refusals.** These requests are refused, and nothing changes:
    - a card that is not `J`, `Q` or `K` (case matters);
    - one private card, or three;
    - a third card of one rank;
    - an unknown or empty action;
    - an action that is not legal now;
    - betting before the deal, or in round two with no public card;
    - more than two rounds;
    - a public card before round one is over, or after a fold;
    - a public card asked for when none is due.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Deal | 30 deals in order; a draw picks one; the first view of a hand | `vectors/game-rules/deals.json` (`in_order`, `by_draw`, `first_view`) |
| Public card | The 4 cards left, in order; a draw picks one | `vectors/game-rules/deals.json` (`public_cards`, `public_by_draw`) |
| Move | Every action at all 36 betting positions: whose turn, chips, legal actions, and what each action leads to | `vectors/game-rules/betting.json` |
| Payoff | Every fold in both rounds, and every showdown for every deal and public card | `vectors/game-rules/payoffs.json` |
| Whole game | Stakes, counts for each round, the five ways of rule 15 | `vectors/game-rules/counts.json` |
| Runout | The 4 public cards of every deal | `vectors/game-rules/runouts.json` |
| Refusal | Each kind of bad request | `vectors/game-rules/refusals.json` |

Notes on the vector fields:

- `cards` is P0's card then P1's, and `public` is empty in round one.
- `payoff` and `chips` are `[P0, P1]` in chips.
- `legal` lists each action with what it costs, such as `Raise 4`.
- In `vectors/game-rules/payoffs.json`, `p0_wins` is keyed by deal and public card, such as `JK J`.
- `message` is informative (SD-02).

## Design

```
deal (30) ─► round one ─┬─ fold ─────────────► pay
                        └─ both in (5 ways)
                              │
                        public card (4)
                              │
                         round two ─┬─ fold ─► pay
                                    └─ both in ─► showdown ─► pay

one round:      Check ─┬─ Check .............. both in
                       └─ Bet ─┬─ Fold / Call
                               └─ Raise ─ Fold / Call
                Bet  ──┬─ Fold / Call
                       └─ Raise ─ Fold / Call
```

**Why payoffs count the ante.** A fold in round one loses the chip already paid, so it is
worth −1 and not 0. Every lesson and every average depends on this baseline. A rebuild that
starts counting after the ante gives different numbers everywhere.

**Why the deal counts cards and not ranks.** JQ fills 4 of the 30 deals, and JJ only 2. A
rebuild that deals the 9 pairs of ranks with equal chance gets every average in the pack
wrong.

**Why 288 decisions and not 3,780.** A player cannot tell apart spots that differ only in the
hidden card, so one plan must cover them all. That limit is the whole reason bluffing works.

**Why the action order is fixed.** Buttons, odds, regrets and the rows of a plan (DECON-02) all
pair by position.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| God-mode | N/A: nobody can change the rules at run time | — | The deck, ante, bet sizes and cap are fixed |
| Player | Ask what is legal, and act | Act out of turn or outside the legal actions | No request can create an impossible hand |
| Page author | Deal, turn up a card, move, look at a hand, count the game | Change a payoff | Every page gets the same answer to the same question |

Administrative, Learner and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — One round

- [ ] **0a.** Cards, deals and draws. Proves: `vectors/game-rules/deals.json`.
- [ ] **0b.** Legal actions, turns and chips. Proves: `vectors/game-rules/betting.json`, round-one rows.

### Phase 1 — A whole hand

- [ ] **1a.** Public card and round two. Proves: `vectors/game-rules/betting.json`, all rows.
- [ ] **1b.** Folds, showdowns and payoffs. Proves: `vectors/game-rules/payoffs.json`.

### Phase 2 — The whole game

- [ ] **2a.** Counts, runouts and the five ways. Proves: `vectors/game-rules/counts.json`, `vectors/game-rules/runouts.json`.
- [ ] **2b.** Refuse bad requests. Proves: `vectors/game-rules/refusals.json`.

## Test Plan

- **Given** a draw of 0.03, **when** a hand is dealt, **then** it is JJ; at 0.034 it is JQ.
  (`vectors/game-rules/deals.json`)
- **Given** Q against K after `Bet, Raise`, **when** P0 looks at the legal actions, **then**
  they are Fold and Call, with no second raise. (`vectors/game-rules/betting.json`)
- **Given** J against K with a J up, **when** nobody bets, **then** P0 wins 1.
  (`vectors/game-rules/runouts.json`)
- **Given** a raise and a call in both rounds, **when** the cards are shown, **then** the
  winner wins 13. (`vectors/game-rules/payoffs.json`)
- **Given** two Jacks dealt, **when** a third Jack is asked for as the public card, **then**
  the request is refused. (`vectors/game-rules/refusals.json`)

## Not specified (implementer's choice)

- How cards, actions and histories are represented or passed around.
- Whether a hand is an object that remembers, or is rebuilt from its history.
- How a refusal is reported (error value, exception, result type).
- What a draw below 0 does.
- Whether the counts are computed or stored.

## Spec decisions

> **Spec decision SD-02:** Must refusals use the original's words?
> **Options:** pin the messages / require only the refusal. **Chosen:** require
> only the refusal. The messages mix internal error names into the text, and no
> user meets them in normal play. Every `message` field in the pack is
> informative.

## Verification

Any implementation must reproduce every file under `vectors/game-rules/`, within SD-02 and SD-03:

1. `vectors/game-rules/deals.json`: every deal, every draw, and the cards left after each deal.
2. `vectors/game-rules/betting.json`: all 36 positions with all 5 actions, `refused` where not legal.
3. `vectors/game-rules/payoffs.json`: all 4 folds of round one, and all 45 ways through round two.
4. `vectors/game-rules/counts.json`: stakes, counts and the five ways, exactly.
5. `vectors/game-rules/runouts.json`: all 9 pairs of ranks.
6. `vectors/game-rules/refusals.json`: every request is refused.

## Dependencies

**Builds on:** none. **Blocks:** DECON-02, DECON-03, DECON-04, DECON-05, DECON-07.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Text to hand and back: `src/hand_text.rs:29-67`, `src/hand_text.rs:101-114`,
  `src/hand_text.rs:157-196`.
- Deal, reveal, act, look: `src/table.rs:79-150`. What the page is told: `src/table.rs:33-64`.
- Counts and runouts: `src/math.rs:211-246`, `src/math.rs:323-354`.
- Engine rules: cards `pkcore 0.27.1 src/games/leduc.rs:56-66`, stakes
  `pkcore 0.27.1 src/games/leduc.rs:154-161`, turns `pkcore 0.27.1 src/games/leduc.rs:427-439`, dealing
  `pkcore 0.27.1 src/games/leduc.rs:441-475`, legal actions `pkcore 0.27.1 src/games/leduc.rs:477-494`,
  chips `pkcore 0.27.1 src/games/leduc.rs:496-512`, payoffs `pkcore 0.27.1 src/games/leduc.rs:525-541`.
- Refusal texts: `src/error.rs:34-50`.
- Tests: `src/hand_text.rs:227-291`, `src/table.rs:182-293`.
