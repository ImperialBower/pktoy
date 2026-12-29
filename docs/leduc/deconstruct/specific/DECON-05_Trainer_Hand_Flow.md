# DECON-05: Trainer Hand Flow

> **How it works.** This epic explains one slice of pktoy-leduc, working from
> the code. The excerpts are quoted from commit
> [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df),
> and from its engine, `pkcore` 0.27.1, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- This is the table where you play. You sit in one of two seats, and the AI sits in the other.
- You press **Deal**, then the buttons for your legal actions. Each button says what it costs.
- The AI waits a moment before it acts, so that it feels like a player.
- After round one, the public card turns up by itself.
- The AI's card stays hidden until the hand is over. Then it is shown, even if somebody folded.
- A line of text always says what just happened and what comes next.
- The page keeps score: wins, losses, splits and chips. Changing seats starts the score again.
- If you change seats in the middle of a hand, that hand is thrown away and a new one starts at once.

## Context

This slice is one hand of Leduc as a person plays it on the trainer page: seats, turns,
pauses, the hidden card, the result and the score.

This epic does **not** cover:

- the rules behind the buttons ([DECON-01](DECON-01_Game_Rules_And_Tree.md));
- how the opponent chooses ([DECON-02](DECON-02_Strategies_And_Opponents.md));
- the panels around the table: odds, hints, the grid, training, and the choice of
  opponent ([DECON-06](DECON-06_Trainer_Panels_And_Training.md)).

## Status

| Component | Status |
|---|---|
| Table display | Planned |
| Turns, pauses and the public card | Planned |
| Result and score | Planned |
| Seats | Planned |
| Rules panel, version, page without an engine | Planned |

## Goals

- A player can finish a hand with **only legal buttons** and never has to guess whose turn it is.
- The opponent's card is **not on the page** until the hand is over.
- An old hand can **never act** on a new one.

## Scope

1. **Start.** The page opens with the user as P0, all scores at 0, no cards shown, one button `Deal`,
   and the status `Deal to start a new hand.`
2. **Deal.** Dealing starts a hand. The opponent for the whole hand is the one chosen at that moment
   ([DECON-06](DECON-06_Trainer_Panels_And_Training.md), rule 3).
3. **Draws.** Each hand uses one draw for the deal, one for each action of the opponent, and one for the
   public card, in the order in which the hand needs them.
4. **The user's turn.** One button for each legal action, in the order of [DECON-01](DECON-01_Game_Rules_And_Tree.md), rule 7. A button shows
   its cost if there is one, such as `Bet (+2)` or `Raise (+8)`. The status ends with `Your turn.`
5. **The opponent's turn.** No buttons. The status ends with `The opponent is thinking…`. After 700 ms the
   opponent acts.
6. **The public card.** When round one is over, there are no buttons, and the status ends with
   `The public card is next.` After 500 ms the card turns up by itself.
7. **Status.** The status says what just happened and then what comes next, for example
   `Opponent: Raise. Your turn.` or `The public card is K. Your turn.` The user's own action is not
   repeated.
8. **Table.** During a hand and after it, the table shows:
   - the round, 1 or 2, and its bet size, 2 or 4;
   - the pot, and the chips of each player, antes included;
   - the public card, or `?` before it turns up;
   - the actions of each round, in order.

   Before the first hand, and after a change of seats between hands, the round and the bet size are `–` and
   the chips are 0.
9. **Seats.** The labels say `You (P0)` and `Opponent (P1)`, or the other way round.
10. **Hidden card.** The user's card is always shown. The opponent's card is `?` until the hand is over, and
    is then shown, after a fold too.
11. **Result.** The status ends with one of these, where a win or a loss of 1 says `chip`:
    - `You win 5 chips!`
    - `You lose 5 chips.`
    - `Split pot. No chips change hands.`
12. **Score.** Each finished hand adds one win, loss or split, and its net chips. A total above 0 has a plus
    sign, such as `+21`.
13. **Next hand.** After a hand, the only button is `Deal Again`. The table stays as it was until it is
    pressed.
14. **Changing seats.** Choosing the other seat sets the whole score to 0 and clears the table:
    - between hands, the page waits for `Deal`;
    - in the middle of a hand, that hand does not count, and a new one is dealt at once;
    - choosing the seat already taken does nothing.
15. **Old moves.** A pause that began in an old hand never acts on a new one.
16. **Rules panel.** The page explains the game in six sentences, with the chip sizes taken from the rules.
    The panel is open on the first visit and closed later. If the browser keeps nothing between visits, it is
    open every time.
17. **Something goes wrong.** If a step fails, the status says `Error:` with the reason, pending moves are
    dropped, and `Deal` is offered.
18. **No engine.** If the page cannot load what it needs to play, it says so, and offers no way to play
    ([SD-08](#sd-08)).
19. **Version.** The page shows the version of the app.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Hand | Every screen of 30 hands: 15 lines, each from both seats | [`hands.json`](vectors/hand-flow/hands.json) |
| Session | Score, seats, a dropped move | [`session.json`](vectors/hand-flow/session.json) |
| Pause | 700 ms and 500 ms, with the status 1 ms earlier | [`delays.json`](vectors/hand-flow/delays.json) |
| Rules panel | Six sentences, and when it is open | [`rules-panel.json`](vectors/hand-flow/rules-panel.json) |
| No engine | What the page shows | [`engine-missing.json`](vectors/hand-flow/engine-missing.json) |

Notes on the vector fields:

- `after` says what caused the screen: a button, or time that passed.
- `p0` and `p1` are the label and the card, such as `Opponent (P1): ?`.
- `history_1` and `history_2` are the actions of the two rounds.
- In [`hands.json`](vectors/hand-flow/hands.json), the score goes on from one hand to the next within one seat.
- The names of the hands are seat, cards, round one, public card, round two.

## Design

```
 Deal ──► whose turn?
            │
   ┌────────┼──────────────┬───────────────┐
  me     opponent      card is next      over
 buttons  700 ms          500 ms        show card, result, score
   │        │               │               │
   └─ act ──┴── act ────────┴─ turn up      └── Deal Again
        └──────► whose turn? ◄──┘

 change seat ─► score 0 ─► in a hand? ── yes ─► deal at once
                                     └── no ──► wait for Deal
```

**Why the pauses exist.** The opponent's answer is ready at once. Without a pause, a bet and the answer to
it would appear together, and the user could not follow the hand.

**Why a new hand cancels old pauses.** A user can change seats while the opponent is thinking. If the old
move still arrived, it would act in a hand that it does not belong to.

**Why the hidden card must not be on the page.** Anything on the page can be read with the browser's own
tools. A card that is only covered up is not hidden. The odds panel is a different leak ([SD-10](DECON-06_Trainer_Panels_And_Training.md#sd-10)).

## How pktoy-leduc does it

All of this is in [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html). The page holds the last answer from the engine and draws it.

**1. One function decides what happens next** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L989-L1009)). `said` carries what just
happened, so the two halves of the status come together here:

```js
function next(said) {
  render();
  if (hand.turn === 'terminal') {
    endHand(said);
  } else if (hand.turn === 'chance') {
    $('action-area').replaceChildren();
    setStatus(said + 'The public card is next.');
    later(REVEAL_MS, () => {
      hand = read(LeducTable.reveal(hand.private, hand.history, Math.random()));
      next('The public card is ' + hand.public + '. ');
    });
  } else if (hand.turn === 'player' + me) {
    setStatus(said + 'Your turn.');
    renderActions();
  } else {
    $('action-area').replaceChildren();
    setStatus(said + 'The opponent is thinking…', 'thinking');
    later(THINK_MS, opponentAction);
  }
}
```

**2. A pause remembers its hand** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L644-L648)). `handGen` goes up with every deal and every
change of seats. That is the whole of rule 15:

```js
function later(ms, step) {
  const gen = handGen;
  setTimeout(() => { if (gen === handGen) attempt(step); }, ms);
}
```

**3. The card is not sent to the page's text** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L669-L676)). For a face-down card the rank is
an empty string, so nothing on the page holds it:

```js
const over = hand?.turn === 'terminal';
for (const seat of [0, 1]) {
  const faceUp = hand && (seat === me || over);
  drawCard($('card-p' + seat), faceUp ? hand.private[seat] : '', faceUp ? undefined : 'face-down');
  $('chips-p' + seat).textContent = hand?.chips[seat] ?? 0;
  $('label-p' + seat).textContent = (seat === me ? 'You' : 'Opponent') + ' (P' + seat + ')';
}
```

**4. The opponent's turn** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L1022-L1027)). The odds that it used go to the panel ([DECON-06](DECON-06_Trainer_Panels_And_Training.md)), and
the action goes back into step 1:

```js
function opponentAction() {
  const choice = read(handOpponent.act(hand.private, hand.public, hand.history, Math.random()));
  renderAiPanel(choice.probabilities);
  play(choice.action);
  next('Opponent: ' + choice.action + '. ');
}
```

**5. The result** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L1029-L1045)):

```js
function endHand(said) {
  const net = hand.payoff[me];
  const chips = Math.abs(net) + (Math.abs(net) === 1 ? ' chip' : ' chips');
  if (net > 0) {
    score.wins++;
    setStatus(said + 'You win ' + chips + '!', 'win');
  } else if (net < 0) {
    score.losses++;
    setStatus(said + 'You lose ' + chips + '.', 'lose');
  } else {
    score.splits++;
    setStatus(said + 'Split pot. No chips change hands.', 'chop');
  }
  score.chips += net;
  renderScore();
  renderDealButton('Deal Again');
```

**6. Changing seats** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L1049-L1071)). The question "was there a hand?" is asked before the
hand is thrown away:

```js
if (seat === me) return;
const wasInHand = inHand();
me = seat;
handGen++;
hand = null;
score = { wins: 0, losses: 0, splits: 0, chips: 0 };
// …
render();
if (wasInHand) {
  startHand();
} else {
  setStatus('Deal to start a new hand.');
  renderDealButton('Deal');
}
```

**7. The rules panel opens once** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L1081-L1094)):

```js
// Some browsers block storage. Then the rules open on each visit.
try {
  $('rules').open = localStorage.getItem(RULES_SEEN) === null;
  localStorage.setItem(RULES_SEEN, 'yes');
} catch {
  $('rules').open = true;
}
```

Things to notice:

- The opponent's card **is** in the page's memory, in the answer that the script holds. It is only kept off
  the screen.
- [`LAB.md`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/LAB.md#L85-L91) lists the pauses for other pages that reuse the tests. It has the 700 ms but not
  the 500 ms ([SD-09](#sd-09)).

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Administrative | Publish a version, whose number the page shows | Change a hand in progress | Nothing about the game can be configured |
| Player | Deal, act with legal buttons, change seats | See the opponent's card early, or act out of turn | The hidden card is not shown on the page until the hand is over |
| Page author | Run the whole flow with chosen draws and a chosen clock | — | The flow takes chance and time from outside |

God-mode, Learner and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — One hand

- [ ] **0a.** The table, the buttons and the status. Proves: [`hands.json`](vectors/hand-flow/hands.json), P0 hands that end in round one.
- [ ] **0b.** The opponent's turn, the public card and the pauses. Proves: [`hands.json`](vectors/hand-flow/hands.json), all P0 hands;
  [`delays.json`](vectors/hand-flow/delays.json).
- [ ] **0c.** Results and score. Proves: `score_after` in [`hands.json`](vectors/hand-flow/hands.json).

### Phase 1 — A session

- [ ] **1a.** The other seat. Proves: [`hands.json`](vectors/hand-flow/hands.json), P1 hands.
- [ ] **1b.** Changing seats, and dropped moves. Proves: [`session.json`](vectors/hand-flow/session.json).

### Phase 2 — Around the table

- [ ] **2a.** Rules panel. Proves: [`rules-panel.json`](vectors/hand-flow/rules-panel.json).
- [ ] **2b.** A page without an engine. Proves: [`engine-missing.json`](vectors/hand-flow/engine-missing.json), within [SD-08](#sd-08).

## Test Plan

- **Given** K against Q with a K up, **when** both rounds go `Bet, Raise, Call`, **then** the status is
  `You win 13 chips!` and the pot is 26. ([`hands.json`](vectors/hand-flow/hands.json))
- **Given** the opponent is thinking, **when** 699 ms have passed, **then** nothing has changed; 1 ms later it
  acts. ([`delays.json`](vectors/hand-flow/delays.json))
- **Given** the opponent folds, **when** the hand is over, **then** its card is shown.
  ([`session.json`](vectors/hand-flow/session.json))
- **Given** the opponent has been thinking for 600 ms, **when** the user changes seats, **then** a new hand
  starts and the old move never arrives. ([`session.json`](vectors/hand-flow/session.json))

## Not specified (implementer's choice)

- Layout, colors, card pictures and movement.
- Keyboard keys, as long as every button can be reached.
- How the page remembers the first visit.
- The exact words after `Error:`.
- What a screen reader is told, as long as the status is read out when it changes.

## Spec decisions

> <a id="sd-08"></a>**Spec decision SD-08:** What must a page without its engine show?
> **Options:** the original's screen / any clear message. **Chosen:** any clear
> message, with no way to start a hand. The original shows an internal error
> after `The page could not start:`. [`engine-missing.json`](vectors/hand-flow/engine-missing.json) records only
> the stable part.

> <a id="sd-09"></a>**Spec decision SD-09:** Is the 500 ms pause before the public card part of the contract?
> **Options:** follow the lab contract, which lists only the opponent's 700 ms
> and the trainer's 40 ms / follow the running page. **Chosen:** the running
> page, so both 700 ms and 500 ms bind. The missing line looks like an oversight
> in the document. A user sees the pause on every hand that reaches round two.

## Verification

Any implementation must reproduce every file under `vectors/hand-flow/`:

1. [`hands.json`](vectors/hand-flow/hands.json): 30 hands, 198 screens, and the score after each hand.
2. [`session.json`](vectors/hand-flow/session.json): 11 screens.
3. [`delays.json`](vectors/hand-flow/delays.json): both pauses, to the millisecond on a controlled clock.
4. [`rules-panel.json`](vectors/hand-flow/rules-panel.json): the facts in the six sentences, and all three cases. The wording is free.
5. [`engine-missing.json`](vectors/hand-flow/engine-missing.json): within [SD-08](#sd-08).

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md), [DECON-02](DECON-02_Strategies_And_Opponents.md). **Blocks:** [DECON-06](DECON-06_Trainer_Panels_And_Training.md).

## Code references

At [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df), with the `pkcore` engine at 0.27.1
([`0e294b7`](https://github.com/ImperialBower/pkcore/commit/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b)):

- Constants: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L562-L563). State: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L592-L605).
- Errors and pauses: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L633-L648).
- Drawing: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L652-L716). Playing: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L976-L1045).
- Seats: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L1047-L1071). Rules panel: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L430-L440),
  [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L1081-L1094). Start: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L1096-L1126).
- Lab contract: [`LAB.md`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/LAB.md#L72-L96).
- Tests: [`tests/game.spec.ts`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/tests/game.spec.ts), [`tests/controls.spec.ts`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/tests/controls.spec.ts).
