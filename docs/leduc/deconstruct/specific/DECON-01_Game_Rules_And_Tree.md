# DECON-01: Game Rules And Tree

> **How it works.** This epic explains one slice of pktoy-leduc, working from
> the code. The excerpts are quoted from commit
> [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df),
> and from its engine, `pkcore` 0.27.1, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- **Leduc hold'em** is a small poker game made for research. The deck has six cards: two Jacks,
  two Queens and two Kings.
- Two players each pay 1 chip and get one private card. They are called **P0** and **P1**.
- There are two rounds of betting. Between them, one **public card** turns up, and both players use it.
- If your card matches the public card, you have a **pair**, and a pair beats everything.
- You can check or bet. If you face a bet, you can fold, call, or raise once.
- One hand can go 5,520 ways, but a player only ever faces 288 different decisions.
- This slice is the referee. It deals, says who may do what, and pays the winner.
- It also refuses things that make no sense, such as a call when nobody has bet.
- Everything else in this pack stands on it: the opponents ([DECON-02](DECON-02_Strategies_And_Opponents.md)), the scoring ([DECON-03](DECON-03_Scoring_Strategies.md)), the
  learners ([DECON-04](DECON-04_Learning_By_Self_Play.md)) and both web pages.

## Context

This slice is the game itself: the cards, the two rounds, the legal actions,
the endings and the payoffs. Every later epic reads its answers.

This epic does **not** cover:

- how to play well ([DECON-02](DECON-02_Strategies_And_Opponents.md), [DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md));
- how a hand looks on screen, or the pauses between moves ([DECON-05](DECON-05_Trainer_Hand_Flow.md));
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
   covered by [SD-03](DECON-02_Strategies_And_Opponents.md#sd-03).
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
| Deal | 30 deals in order; a draw picks one; the first view of a hand | [`deals.json`](vectors/game-rules/deals.json) (`in_order`, `by_draw`, `first_view`) |
| Public card | The 4 cards left, in order; a draw picks one | [`deals.json`](vectors/game-rules/deals.json) (`public_cards`, `public_by_draw`) |
| Move | Every action at all 36 betting positions: whose turn, chips, legal actions, and what each action leads to | [`betting.json`](vectors/game-rules/betting.json) |
| Payoff | Every fold in both rounds, and every showdown for every deal and public card | [`payoffs.json`](vectors/game-rules/payoffs.json) |
| Whole game | Stakes, counts for each round, the five ways of rule 15 | [`counts.json`](vectors/game-rules/counts.json) |
| Runout | The 4 public cards of every deal | [`runouts.json`](vectors/game-rules/runouts.json) |
| Refusal | Each kind of bad request | [`refusals.json`](vectors/game-rules/refusals.json) |

Notes on the vector fields:

- `cards` is P0's card then P1's, and `public` is empty in round one.
- `payoff` and `chips` are `[P0, P1]` in chips.
- `legal` lists each action with what it costs, such as `Raise 4`.
- In [`payoffs.json`](vectors/game-rules/payoffs.json), `p0_wins` is keyed by deal and public card, such as `JK J`.
- `message` is informative ([SD-02](#sd-02)).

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

**Why the action order is fixed.** Buttons, odds, regrets and the rows of a plan ([DECON-02](DECON-02_Strategies_And_Opponents.md)) all
pair by position.

## How pktoy-leduc does it

The rules live in the `pkcore` engine. This repo wraps them in text-in, JSON-out functions,
compiled to WebAssembly.

**1. The deck deals by position, not by rank**
([`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L441-L475)). `i != j` is what gives 30 deals and not 36. The second
half removes the two private cards and turns up one of the 4 left:

```rust
let Some(private) = state.private else {
    let mut deals = Vec::with_capacity(30);
    for (i, first) in deck.into_iter().enumerate() {
        for (j, second) in deck.into_iter().enumerate() {
            if i != j {
                let deal = LeducState {
                    private: Some([first, second]),
                    chips: [self.rules.ante; 2],
                    ..LeducState::default()
                };
                deals.push((deal, 1.0 / 30.0));
            }
        }
// …
let mut left = deck.to_vec();
for rank in private {
    if let Some(index) = left.iter().position(|card| *card == rank) {
        left.remove(index);
    }
}
left.into_iter()
    .map(|rank| {
        let mut next = state.clone();
        next.public = Some(rank);
        (next, 0.25)
    })
    .collect()
```

**2. Legal actions count the bets** ([`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L477-L494)). This is rule 7. The
cap of 2 is what makes a raise disappear:

```rust
let round = state.round();
if !matches!(round.last(), Some(LeducAction::Bet | LeducAction::Raise)) {
    return vec![LeducAction::Check, LeducAction::Bet];
}
let bets = round
    .iter()
    .filter(|action| matches!(action, LeducAction::Bet | LeducAction::Raise))
    .count();
let mut actions = vec![LeducAction::Fold, LeducAction::Call];
if bets < usize::from(self.rules.max_bets_per_round) {
    actions.push(LeducAction::Raise);
}
actions
```

**3. Chips follow the other player's chips** ([`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L496-L512)). `owed` is
what the other player has in, so `owed + bet` raises by exactly one bet:

```rust
let player = state.next_player();
let round = usize::from(state.public.is_some());
let bet = [self.rules.small_bet, self.rules.big_bet][round];
let owed = state.chips[1 - player];
let mut next = state.clone();
match action {
    LeducAction::Check | LeducAction::Fold => {}
    LeducAction::Call => next.chips[player] = owed,
    LeducAction::Bet | LeducAction::Raise => next.chips[player] = owed + bet,
}
next.rounds[round].push(action);
Ok(next)
```

**4. The winner takes what the loser put in** ([`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L525-L541)). A fold and
a showdown share the last lines. The showdown compares "is it a pair" before the rank
([`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L296-L306)):

```rust
// A pair beats any high card, so compare "is it a pair" first.
let [first, second] = private.map(|rank| (rank == public, rank));
Ok(match first.cmp(&second) {
    std::cmp::Ordering::Greater => Some(0),
    std::cmp::Ordering::Less => Some(1),
    std::cmp::Ordering::Equal => None,
})
```

```rust
let winner = if state.round().last() == Some(&LeducAction::Fold) {
    // The folder acted last, so the next player is the winner.
    Some(state.next_player())
} else {
    state.showdown_winner()?
};
Ok(match winner {
    Some(0) => [f64::from(state.chips[1]), -f64::from(state.chips[1])],
    Some(_) => [-f64::from(state.chips[0]), f64::from(state.chips[0])],
    // Both have put in the same, so a split returns it.
    None => [0.0, 0.0],
})
```

**5. A hand is three short strings** ([`src/hand_text.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/hand_text.rs#L101-L114)). The page sends the cards, the
public card and the history each time. The wrapper keeps nothing. It replays the hand from the
start, so an impossible hand fails on the way:

```rust
pub fn state(&self, game: &LeducGame) -> Result<LeducState, ShimError> {
    let mut state = game.root();
    if let Some(private) = self.private {
        state = Self::deal(game, &state, &self.private_text(), |next| {
            [next.rank(0), next.rank(1)] == private.map(Some)
        })?;
    }
    state = Self::replay(game, state, &self.rounds[0])?;
    if let Some(public) = self.public {
        state = Self::deal(game, &state, &self.public_text(), |next| next.public() == Some(public))?;
    }
    Self::replay(game, state, &self.rounds[1])
}
```

**6. A draw becomes a card** ([`src/table.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/table.rs#L119-L127)). Dealing and turning up the public card are
the same call. It works whenever the game says that a card is next:

```rust
fn chance(hand: &Result<HandText, ShimError>, rand: f64) -> Result<HandView, ShimError> {
    let game = LeducGame::default();
    let hand = hand.as_ref().map_err(Clone::clone)?;
    let outcomes = game.chance_outcomes(&hand.state(&game)?);
    let (next, _) = Sampler::pick(outcomes.iter().map(|(_, weight)| *weight), rand)
        .and_then(|index| outcomes.get(index))
        .ok_or_else(|| ShimError::History(hand.history_text()))?;
    HandView::new(&game, next)
}
```

**7. The counts come from walking everything** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L219-L238)). The decisions fall out of
a set, and the spots out of a counter:

```rust
fn visit(&mut self, game: &LeducGame, state: &LeducState) -> Result<(), ShimError> {
    let round = usize::from(state.public().is_some());
    match game.turn(state) {
        Turn::Chance => {
            for (next, _) in game.chance_outcomes(state) {
                self.visit(game, &next)?;
            }
        }
        Turn::Player(player) => {
            self.spots[round] += 1;
            self.info_sets[round].insert(game.info_set(state, player)?);
            for action in game.legal_actions(state) {
                self.visit(game, &game.apply(state, action)?)?;
            }
        }
        Turn::Terminal => self.endings[round] += 1,
    }
    Ok(())
}
```

Things to notice:

- What an action costs is not a rule of its own. The wrapper plays the action and subtracts
  ([`src/table.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/table.rs#L37-L46)).
- Some refusals carry the engine's words, such as `pkcore: Invalid Action Error`.
- The engine can play Leduc with other chip sizes. This repo always uses the 2005 sizes
  ([`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L154-L161)).

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| God-mode | N/A: nobody can change the rules at run time | — | The deck, ante, bet sizes and cap are fixed |
| Player | Ask what is legal, and act | Act out of turn or outside the legal actions | No request can create an impossible hand |
| Page author | Deal, turn up a card, move, look at a hand, count the game | Change a payoff | Every page gets the same answer to the same question |

Administrative, Learner and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — One round

- [ ] **0a.** Cards, deals and draws. Proves: [`deals.json`](vectors/game-rules/deals.json).
- [ ] **0b.** Legal actions, turns and chips. Proves: [`betting.json`](vectors/game-rules/betting.json), round-one rows.

### Phase 1 — A whole hand

- [ ] **1a.** Public card and round two. Proves: [`betting.json`](vectors/game-rules/betting.json), all rows.
- [ ] **1b.** Folds, showdowns and payoffs. Proves: [`payoffs.json`](vectors/game-rules/payoffs.json).

### Phase 2 — The whole game

- [ ] **2a.** Counts, runouts and the five ways. Proves: [`counts.json`](vectors/game-rules/counts.json), [`runouts.json`](vectors/game-rules/runouts.json).
- [ ] **2b.** Refuse bad requests. Proves: [`refusals.json`](vectors/game-rules/refusals.json).

## Test Plan

- **Given** a draw of 0.03, **when** a hand is dealt, **then** it is JJ; at 0.034 it is JQ.
  ([`deals.json`](vectors/game-rules/deals.json))
- **Given** Q against K after `Bet, Raise`, **when** P0 looks at the legal actions, **then**
  they are Fold and Call, with no second raise. ([`betting.json`](vectors/game-rules/betting.json))
- **Given** J against K with a J up, **when** nobody bets, **then** P0 wins 1.
  ([`runouts.json`](vectors/game-rules/runouts.json))
- **Given** a raise and a call in both rounds, **when** the cards are shown, **then** the
  winner wins 13. ([`payoffs.json`](vectors/game-rules/payoffs.json))
- **Given** two Jacks dealt, **when** a third Jack is asked for as the public card, **then**
  the request is refused. ([`refusals.json`](vectors/game-rules/refusals.json))

## Not specified (implementer's choice)

- How cards, actions and histories are represented or passed around.
- Whether a hand is an object that remembers, or is rebuilt from its history.
- How a refusal is reported (error value, exception, result type).
- What a draw below 0 does.
- Whether the counts are computed or stored.

## Spec decisions

> <a id="sd-02"></a>**Spec decision SD-02:** Must refusals use the original's words?
> **Options:** pin the messages / require only the refusal. **Chosen:** require
> only the refusal. The messages mix internal error names into the text, and no
> user meets them in normal play. Every `message` field in the pack is
> informative.

## Verification

Any implementation must reproduce every file under `vectors/game-rules/`, within [SD-02](#sd-02) and [SD-03](DECON-02_Strategies_And_Opponents.md#sd-03):

1. [`deals.json`](vectors/game-rules/deals.json): every deal, every draw, and the cards left after each deal.
2. [`betting.json`](vectors/game-rules/betting.json): all 36 positions with all 5 actions, `refused` where not legal.
3. [`payoffs.json`](vectors/game-rules/payoffs.json): all 4 folds of round one, and all 45 ways through round two.
4. [`counts.json`](vectors/game-rules/counts.json): stakes, counts and the five ways, exactly.
5. [`runouts.json`](vectors/game-rules/runouts.json): all 9 pairs of ranks.
6. [`refusals.json`](vectors/game-rules/refusals.json): every request is refused.

## Dependencies

**Builds on:** none. **Blocks:** [DECON-02](DECON-02_Strategies_And_Opponents.md), [DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-05](DECON-05_Trainer_Hand_Flow.md), [DECON-07](DECON-07_Lessons_1_To_3.md).

## Code references

At [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df), with the `pkcore` engine at 0.27.1
([`0e294b7`](https://github.com/ImperialBower/pkcore/commit/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b)):

- Text to hand and back: [`src/hand_text.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/hand_text.rs#L29-L67), [`src/hand_text.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/hand_text.rs#L101-L114),
  [`src/hand_text.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/hand_text.rs#L157-L196).
- Deal, reveal, act, look: [`src/table.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/table.rs#L79-L150). What the page is told: [`src/table.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/table.rs#L33-L64).
- Counts and runouts: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L211-L246), [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L323-L354).
- Engine rules: cards [`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L56-L66), stakes
  [`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L154-L161), turns [`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L427-L439), dealing
  [`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L441-L475), legal actions [`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L477-L494),
  chips [`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L496-L512), payoffs [`pkcore src/games/leduc.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/leduc.rs#L525-L541).
- Refusal texts: [`src/error.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/error.rs#L34-L50).
- Tests: [`src/hand_text.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/hand_text.rs#L227-L291), [`src/table.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/table.rs#L182-L293).
