# DECON-01: Game Rules And Tree

> **How it works.** This epic explains one slice of pktoy-kuhn, working from
> the code. The excerpts are quoted from commit
> [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011),
> and from its engine, `pkcore` 0.27.0, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- **Kuhn poker** is the smallest poker game worth studying: three cards, two
  players, one bet of one chip.
- The cards are Jack, Queen and King. Each player pays one chip and gets one
  card. The third card stays hidden.
- The players are called **P0** and **P1**. P0 always acts first.
- You can check or bet. If you face a bet, you can fold or call.
- There are 6 deals and 5 ways the betting can go. That makes 30 endings.
- This slice is the referee. It says who may do what, when the hand ends, and
  who wins how many chips.
- It also refuses things that make no sense, such as a call when nobody has bet.
- Everything else in this pack stands on it: the perfect plan
  ([DECON-02](DECON-02_Equilibrium_Family.md)), the scoring ([DECON-03](DECON-03_Scoring_Strategies.md)), the learners ([DECON-04](DECON-04_Learning_By_Self_Play.md)) and both web pages.

## Context

This slice is the game itself: the cards, the deals, the legal actions, the
endings and the payoffs. Every later epic reads its answers.

This epic does **not** cover:

- how to play well ([DECON-02](DECON-02_Equilibrium_Family.md), [DECON-03](DECON-03_Scoring_Strategies.md));
- how a hand looks on screen, or the pot display ([DECON-05](DECON-05_Trainer_Hand_Flow.md));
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
| Deal | Six deals in order; a draw picks one | [`deals.json`](vectors/game-rules/deals.json) (`in_order`, `by_draw`) |
| Move | Every action at every decision of every deal: the new history, then either the next legal actions or the payoff, or a refusal | [`moves.json`](vectors/game-rules/moves.json) |
| Whole game | 30 endings in order, with 24 spots and 12 decisions | [`tree.json`](vectors/game-rules/tree.json) (`endings`, `decisions`, `info_sets`) |
| Refusal | Each kind of bad request | [`refusals.json`](vectors/game-rules/refusals.json) |

Notes on the vector fields:

- `payoff` is `[P0, P1]` in chips.
- `before` and `history` list actions in order.
- In [`tree.json`](vectors/game-rules/tree.json), `decisions` counts the 24 spots and `info_sets` counts the 12
  decisions of rule 10.
- `message` is informative ([SD-02](#sd-02)).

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
12-number plan ([DECON-03](DECON-03_Scoring_Strategies.md)) all pair by position. The passive action comes first in
every one of them.

**Why 12 decisions and not 24.** A player cannot tell apart two spots that differ
only in the hidden card, so one plan must cover both. That limit is the whole
reason bluffing works.

## How pktoy-kuhn does it

The rules live in the `pkcore` engine. This repo wraps them in text-in, JSON-out
functions in [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs), compiled to WebAssembly.

**1. The rules are one table of histories**
([`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L469-L477)). Rule 6 is a match on the actions so far:

```rust
pub fn legal_actions(&self) -> Vec<KuhnAction> {
    match self.history.as_slice() {
        [] | [KuhnAction::Check] => vec![KuhnAction::Check, KuhnAction::Bet],
        [KuhnAction::Bet] | [KuhnAction::Check, KuhnAction::Bet] => {
            vec![KuhnAction::Fold, KuhnAction::Call]
        }
        _ => vec![],
    }
}
```

**2. Payoffs match the finished history**
([`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L540-L565)). This is rule 9. A fold ignores the cards:

```rust
        [KuhnAction::Bet, KuhnAction::Fold] => [1, -1],
        [KuhnAction::Bet, KuhnAction::Call] | [KuhnAction::Check, KuhnAction::Bet, KuhnAction::Call] => {
            if p0_wins {
                [2, -2]
            } else {
                [-2, 2]
            }
        }
        [KuhnAction::Check, KuhnAction::Bet, KuhnAction::Fold] => [-1, 1],
        _ => return Err(PKError::Fubar),
    };
    Ok(payoff)
}
```

**3. A draw becomes a deal** ([`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L190-L215)). The `.min(5)` only guards
against a draw outside the range of rule 4:

```rust
const DEALS: [(KuhnCard, KuhnCard); 6] = [
    (KuhnCard::Jack,  KuhnCard::Queen),
    (KuhnCard::Jack,  KuhnCard::King),
    (KuhnCard::Queen, KuhnCard::Jack),
    (KuhnCard::Queen, KuhnCard::King),
    (KuhnCard::King,  KuhnCard::Jack),
    (KuhnCard::King,  KuhnCard::Queen),
];
let idx = ((rand * 6.0).floor() as usize).min(5);
let (p0, p1) = DEALS[idx];
```

**4. A move replays the hand** ([`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L221-L281)). The page sends the cards,
the history and the action as text each time. The function keeps nothing between
calls, so it rebuilds the hand and lets the engine refuse an impossible history:

```rust
let mut state = match KuhnState::new(p0, p1) {
    Ok(s) => s,
    Err(e) => return err(&format!("Invalid deal: {e}")),
};
for &a in hist.as_slice() {
    state = match state.apply(a) {
        Ok(s) => s,
        Err(e) => return err(&format!("Failed to replay history: {e}")),
    };
}

let next = match state.apply(act) {
    Ok(s) => s,
    Err(e) => return err(&format!("Illegal action '{action}': {e}")),
};
```

**5. The whole game is a walk** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L108-L146)). The listing of rule 11
comes from visiting every branch in order. The 12 decisions fall out of a set:

```rust
Turn::Player(player) => {
    self.decisions += 1;
    self.info_sets.insert(KuhnGame.info_set(node, player)?);
    for action in KuhnGame.legal_actions(node) {
        self.visit(&KuhnGame.apply(node, action)?)?;
    }
}
```

Things to notice:

- Refusal texts carry the engine's wording inside the app's wording, for example
  `Illegal action 'Call': Invalid Action Error`.
- The page never sends a bad request, so users should never see one.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| God-mode | N/A: nobody can change the rules at run time | — | The deck, ante and bet are fixed |
| Player | Ask what is legal, and act | Act out of turn or outside the legal actions | No request can create an impossible hand |
| Page author | Deal, move and list the game | Change a payoff | Every page gets the same answer to the same question |

Administrative, Learner and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — One hand

- [ ] **0a.** Cards, deals and the draw mapping. Proves: [`deals.json`](vectors/game-rules/deals.json).
- [ ] **0b.** Legal actions, turns, endings and payoffs. Proves: [`moves.json`](vectors/game-rules/moves.json).

### Phase 1 — The whole game

- [ ] **1a.** List every ending and count spots and decisions. Proves: [`tree.json`](vectors/game-rules/tree.json).
- [ ] **1b.** Refuse bad requests. Proves: [`refusals.json`](vectors/game-rules/refusals.json).

## Test Plan

- **Given** a draw of 0.166, **when** a hand is dealt, **then** it is JQ; at
  exactly 1/6 it is JK. ([`deals.json`](vectors/game-rules/deals.json))
- **Given** J against K after `Check, Bet`, **when** P0 calls, **then** the hand
  ends and the payoff is −2 and +2. ([`moves.json`](vectors/game-rules/moves.json))
- **Given** J against K with no history, **when** P0 tries `Call`, **then** the
  move is refused. ([`refusals.json`](vectors/game-rules/refusals.json))
- **Given** the whole game, **when** it is listed, **then** there are 30 endings
  in the order of rule 11. ([`tree.json`](vectors/game-rules/tree.json))

## Not specified (implementer's choice)

- How cards, actions and histories are represented or passed around.
- Whether a hand is an object that remembers, or is rebuilt from its history.
- How a refusal is reported (error value, exception, result type).
- What a draw outside 0 ≤ r < 1 does.
- Whether the listing is computed or stored.

## Spec decisions

> <a id="sd-02"></a>**Spec decision SD-02:** Must refusals use the original's words?
> **Options:** pin the messages / require only the refusal. **Chosen:** require
> only the refusal. The messages are built from internal error names, and no
> user meets them in normal play. Every `message` field in the pack is
> informative.

## Verification

Any implementation must reproduce every file under `vectors/game-rules/`, within
[SD-02](#sd-02):

1. [`deals.json`](vectors/game-rules/deals.json): every deal and every draw.
2. [`moves.json`](vectors/game-rules/moves.json): all 96 moves, with `refused` where the action is not legal.
3. [`tree.json`](vectors/game-rules/tree.json): all 30 endings in order, and both counts.
4. [`refusals.json`](vectors/game-rules/refusals.json): every request is refused.

## Dependencies

**Builds on:** none. **Blocks:** [DECON-02](DECON-02_Equilibrium_Family.md), [DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-05](DECON-05_Trainer_Hand_Flow.md), [DECON-07](DECON-07_Lessons_1_To_5.md).

## Code references

At [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011), with the `pkcore` engine at 0.27.0
([`2e7c0ae`](https://github.com/ImperialBower/pkcore/commit/2e7c0ae013e72e12a23883848c01b6350aea5081)):

- Deal by draw: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L190-L215). Move: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L221-L281).
- Text parsing and case rules: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L29-L57).
- Whole-game walk and its result: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L108-L170).
- Engine rules: legal actions [`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L469-L477), endings
  [`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L413-L420), payoffs
  [`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L540-L565), deal order
  [`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L796-L803).
- Tests: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L398-L419), [`tests/helpers.ts`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/tests/helpers.ts#L7-L14).
