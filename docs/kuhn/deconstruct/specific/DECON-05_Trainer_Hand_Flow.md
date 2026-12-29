# DECON-05: Trainer Hand Flow

> **How it works.** This epic explains one slice of pktoy-kuhn, working from
> the code. The excerpts are quoted from commit
> [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011),
> and from its engine, `pkcore` 0.27.0, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- This slice is the card table on the trainer page. You play one side, and the AI
  plays the other.
- You pick a **seat**: P0, who acts first, or P1.
- You press Deal. You see your card, and the AI's card stays face down.
- When it is your turn, you get two buttons. After you act, the AI "thinks" for a
  moment and answers.
- When the hand ends, the AI's card is turned over, even after a fold. The page says
  what you won or lost and updates your score.
- Changing seats wipes the score and drops the hand you were playing.
- A move that the AI was still thinking about must never land in the next hand.
- The rules come from [DECON-01](DECON-01_Game_Rules_And_Tree.md) and the AI's odds from [DECON-02](DECON-02_Equilibrium_Family.md). The panels around the
  table are in [DECON-06](DECON-06_Trainer_Study_Panels.md).

## Context

This slice is one person playing hands against the AI: seats, dealing, turns, the
hidden card, the pot, the result and the score.

This epic does **not** cover:

- the alpha slider, the odds panels, the strategy table or the learning panel
  ([DECON-06](DECON-06_Trainer_Study_Panels.md));
- colors, layout and animation;
- saving anything between visits. The original saves nothing.

## Status

| Component | Status |
|---|---|
| Seats and labels | Planned |
| Deal, turns and AI replies with delays | Planned |
| Hidden card and reveal | Planned |
| Pot, history, result text | Planned |
| Score | Planned |
| Missing engine | Planned |

## Goals

- Play a **whole hand** from either seat with nothing but buttons.
- Keep the AI's card **secret on screen** until the hand is over.
- Never let a **stale AI move** touch a new hand.

## Scope

1. **Seats.** The user sits as P0 at first, and can switch to P1 at any time. P1's
   card is always at the top and P0's at the bottom. The labels are `Opponent (P1)`
   and `You (P0)`, or `You (P1)` and `Opponent (P0)`.
2. **Before a hand.** Both cards show `?`, the pot is 2, the history is empty, the
   status is `Deal to start a new hand.` and the only button is `Deal`.
3. **Dealing.** One draw picks the deal ([DECON-01](DECON-01_Game_Rules_And_Tree.md)). The user's card is shown and the
   AI's stays `?`. The pot is 2 and the history is empty.
   - As P0, the status is `Your turn. You act first.` with buttons for the legal
     actions.
   - As P1, the AI opens: the status is `Opponent (P0) is thinking…`, with no
     buttons.
4. **Buttons.** One per legal action, in the order of [DECON-01](DECON-01_Game_Rules_And_Tree.md), labelled `Check`,
   `Bet (+1)`, `Fold` and `Call (+1)`. No button can be pressed while the AI thinks.
5. **AI turns.** The AI answers 700 ms after its turn starts. It makes one draw and
   takes its action from the odds of [DECON-02](DECON-02_Equilibrium_Family.md), at the alpha set *at that moment*
   ([DECON-06](DECON-06_Trainer_Study_Panels.md)). While it thinks, the status is `Opponent is thinking…` if the AI is P1,
   and `Opponent (P0) is thinking…` if it is P0.
6. **After the AI acts.** The status is `Opponent checks.`, `Opponent bets.`,
   `Opponent folds.` or `Opponent calls.`
   - If the user must act, ` Your turn.` is added and the buttons appear.
   - If the hand is over, the result follows 400 ms later.
7. **After the user ends the hand,** the result shows at once.
8. **History and pot.** The history lists the actions so far. The pot is 2 plus 1 for
   each `Bet` and each `Call`. A fold does not change it.
9. **Result.** The AI's card is shown, even after a fold. The status is `You win 1
   chip!`, `You win 2 chips!`, `You lose 1 chip.` or `You lose 2 chips.` The only
   button is `Deal Again`.
10. **Score.** For the user's own seat: wins, losses and chips. Each hand adds one win
    or one loss, and its payoff to chips. Chips are written with a sign, and `+0` at
    zero ([SD-10](#sd-10)). Dealing again keeps the score.
11. **Switching seats** drops the current hand without scoring it, cancels any AI move
    in progress, sets the score to zero and returns to rule 2. Choosing the seat
    already taken does nothing.
12. **Draw order.** Each hand uses one draw for the deal, then one for each AI
    decision, in order. The AI draws even when its odds are 0 or 1.
13. **Secrecy.** Until the result, the AI's card is not anywhere on the page. The AI's
    choice uses only its own card, the history, alpha and the draw.
14. **No engine.** If the game engine cannot load, the page says so ([SD-09](#sd-09)).
15. **Version.** The page shows the version of the site that is running.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Hand | Every screen of 38 hands, 20 as P0 and 18 as P1 | [`hands.json`](vectors/hand-flow/hands.json) |
| Session | Score over several hands, seat switches, and a move cancelled in mid-think | [`session.json`](vectors/hand-flow/session.json) |
| Delay | 700 ms to answer, 400 ms to the result | [`delays.json`](vectors/hand-flow/delays.json) |
| No engine | The page reports it | [`engine-missing.json`](vectors/hand-flow/engine-missing.json) |

Notes on the vector fields:

- Each frame is the screen `after` one event: a press, or time passing.
- `top` and `bottom` are `[label, card]`. `score` is `[wins, losses, chips]`.
- `buttons` lists only the buttons that can be pressed.
- The hands were played at the starting alpha. Each hand's draws were chosen to force
  its line. They cover every line that a low draw (0.1) or a high draw (0.8) makes
  the AI play.

## Design

```
          Deal                     user acts
idle ───────────► user's turn ───────────────► result ──► Deal Again
   │ (as P1)          ▲    │ hand goes on         ▲
   └──► AI thinks ────┘    └──► AI thinks ─400 ms─┘
          700 ms                  700 ms
```

**Why the pause.** With no delay, the AI's action and the next screen arrive
together, and the user cannot see what happened. The pause makes the AI's move an
event.

**Why a pending move must die.** The user can switch seats while the AI thinks. If
the late move still landed, it would act in a hand that no longer exists. Any design
works if a move belongs to one hand and is dropped with it.

**Why the card is shown after a fold.** This is a trainer and not a casino. Seeing the
folded card tells the user whether the bet was a bluff.

## How pktoy-kuhn does it

All of this is one script inside [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html). It keeps the two cards and the
history in variables and asks the engine about each move.

**1. A hand starts** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L1330-L1360)). A counter, `handGen`, gives each
hand a number:

```js
function startHand() {
  handGen++;
  const gen = handGen;
  // …
  const result = JSON.parse(deal(Math.random()));
  // …
  p0Card = result.p0_card;
  p1Card = result.p1_card;

  if (playingAsP1) {
    // User is P1 (top card); AI is P0 (bottom card)
    showCard(cardP1, p1Card);
    hideCard(cardP0);
    setStatus('Opponent (P0) is thinking\u2026', 'thinking');
    renderActionArea([]);
    setTimeout(() => { if (handGen === gen) aiTurnAsP0(); }, AI_THINK_MS);
  } else {
    showCard(cardP0, p0Card);
    hideCard(cardP1);
    setStatus('Your turn. You act first.');
    renderActionArea(result.legal_actions);
    setActiveRow('0::' + p0Card);
  }
```

**2. The user acts** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L1230-L1272)). The timer remembers the hand's
number and does nothing if it has changed. That is how a stale move dies:

```js
if (result.is_terminal) {
  endHand(result.payoff);
  return;
}

const gen = handGen;
if (playingAsP1) {
  // AI (P0) acts again at Check,Bet
  setStatus('Opponent (P0) is thinking\u2026', 'thinking');
  setTimeout(() => { if (handGen === gen) aiTurnAsP0(); }, AI_THINK_MS);
} else {
  // AI's turn (P1)
  setStatus('Opponent is thinking\u2026', 'thinking');
  setTimeout(() => { if (handGen === gen) aiTurnAsP1(); }, AI_THINK_MS);
}
```

**3. The AI answers** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L1274-L1300)). Alpha is read here, when the
move is made, and not when the user acted:

```js
function aiTurnAsP1() {
  const alpha = alphaValue();
  const result = JSON.parse(gto_action(p1Card, history, alpha, Math.random()));
  // …
  if (applied.is_terminal) {
    setStatus('Opponent ' + aiAction.toLowerCase() + 's.');
    const gen = handGen;
    setTimeout(() => { if (handGen === gen) endHand(applied.payoff); }, 400);
    return;
  }

  // P0 acts again (check-bet scenario)
  setStatus('Opponent ' + aiAction.toLowerCase() + 's. Your turn.');
  renderActionArea(applied.legal_actions);
  setActiveRow('0:' + applied.history + ':' + p0Card);
```

**4. The pot is counted from the history** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L997-L1004)):

```js
function computePot(histStr) {
  let pot = 2;
  if (!histStr) return pot;
  for (const a of histStr.split(',')) {
    if (a === 'Bet' || a === 'Call') pot++;
  }
  return pot;
}
```

**5. The hand ends** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L1362-L1382)). As P1, the payoff's sign is
flipped, because payoffs are listed for P0 first:

```js
const net = playingAsP1 ? -payoff[0] : payoff[0];
const abs = Math.abs(net);
const chips = abs + ' chip' + (abs !== 1 ? 's' : '');
if (net > 0)      setStatus('You win ' + chips + '!', 'win');
else if (net < 0) setStatus('You lose ' + chips + '.', 'lose');
else              setStatus('Chop \u2014 no chips change hands.', 'chop');

updateScore(payoff);
```

**6. Switching seats raises the counter too** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L1386-L1420)):

```js
function switchToMode(asP1) {
  if (playingAsP1 === asP1) return;
  playingAsP1 = asP1;
  handGen++; // cancel any pending AI callbacks
  // …
  // Reset score
  score = { wins: 0, losses: 0, chips: 0 };
  document.getElementById('sc-wins').textContent = '0';
  document.getElementById('sc-losses').textContent = '0';
  const sc = document.getElementById('sc-chips');
  sc.textContent = '+0';
```

Things to notice:

- The page's own variables hold both cards from the start, so a browser's debugger
  can read them. The page itself shows only `?`.
- The result has a third branch, `Chop`, that no Kuhn hand can reach. It is out of
  scope.
- The Deal button is visible before the engine loads and does nothing until then
  ([SD-09](#sd-09)).
- If the engine ever refused a move in mid-hand, the user would have no working
  button except the seat switch.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | Choose a seat, deal, act, switch at any time | See the AI's card on the page before the result, or act out of turn | The hidden card is not on the page until the hand is over |
| Administrative | Publish a new version, whose number the page shows | Change a hand in progress | An open page keeps the version it loaded |

God-mode, Learner, Page author and Observer/operator: N/A for this slice. The odds panel can still give the card away: see [SD-11](DECON-06_Trainer_Study_Panels.md#sd-11).

## Work Items

### Phase 0 — As P0

- [ ] **0a.** Table before a hand, deal, buttons. Proves: the first frames of
  [`hands.json`](vectors/hand-flow/hands.json).
- [ ] **0b.** AI replies, results, pot. Proves: the `P0-…` hands of [`hands.json`](vectors/hand-flow/hands.json), and
  [`delays.json`](vectors/hand-flow/delays.json).

### Phase 1 — Both seats

- [ ] **1a.** Play as P1. Proves: the `P1-…` hands of [`hands.json`](vectors/hand-flow/hands.json).
- [ ] **1b.** Score, switching and cancelled moves. Proves: [`session.json`](vectors/hand-flow/session.json).

### Phase 2 — When things break

- [ ] **2a.** Report a missing engine. Proves: [`engine-missing.json`](vectors/hand-flow/engine-missing.json).
- [ ] **2b.** Show the version. Proves: rule 15, by reading the page.

## Test Plan

- **Given** P0 with K against Q, **when** the user bets and the AI folds, **then** the
  status is `You win 1 chip!`, the pot is 3 and the Queen is shown. ([`hands.json`](vectors/hand-flow/hands.json),
  `P0-KQ-bet-fold`)
- **Given** the user is P1, **when** a hand is dealt, **then** there are no buttons
  until the AI opens. ([`hands.json`](vectors/hand-flow/hands.json))
- **Given** the AI is thinking, **when** the user switches seats and 5 seconds pass,
  **then** nothing on the table changes. ([`session.json`](vectors/hand-flow/session.json))
- **Given** the AI is thinking, **when** 699 ms have passed, **then** it has not acted;
  at 700 ms it has. ([`delays.json`](vectors/hand-flow/delays.json))

## Not specified (implementer's choice)

- Colors, card art, layout and any animation.
- How a pending move is cancelled.
- Whether pressed buttons stay visible but disabled, or disappear, while the AI
  thinks.
- What the page shows while the engine loads.
- Whether the program itself holds both cards.
- Keyboard shortcuts. The original has none.

## Spec decisions

> <a id="sd-09"></a>**Spec decision SD-09:** What must the page do when the engine cannot load?
> **Options:** pin the original's screen / require only a visible report. **Chosen:**
> require only a visible report. In the original, the Deal button stays on screen and
> does nothing, and switching seats replaces the error message. Both are accidents.
> [`engine-missing.json`](vectors/hand-flow/engine-missing.json) is informative.

> <a id="sd-10"></a>**Spec decision SD-10:** How is a score of zero chips written? **Options:** `0` / `+0` /
> either. **Chosen:** either. The original shows `0` when the page opens and `+0` at
> every later zero.

## Verification

Any implementation must reproduce every file under `vectors/hand-flow/`, within
[SD-09](#sd-09) and [SD-10](#sd-10):

1. [`hands.json`](vectors/hand-flow/hands.json): every frame of all 38 hands, given the same deal and AI actions.
2. [`session.json`](vectors/hand-flow/session.json): every frame, including the cancelled move.
3. [`delays.json`](vectors/hand-flow/delays.json): nothing 1 ms early, and the change on time.

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md), [DECON-02](DECON-02_Equilibrium_Family.md). **Blocks:** [DECON-06](DECON-06_Trainer_Study_Panels.md).

## Code references

At [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011), with the `pkcore` engine at 0.27.0
([`2e7c0ae`](https://github.com/ImperialBower/pkcore/commit/2e7c0ae013e72e12a23883848c01b6350aea5081)):

- Start, user action, AI actions, end: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L1230-L1382).
- Seat switch: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L1386-L1423). Score:
  [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L955-L966). Pot: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L997-L1004).
- Hidden card: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L977-L980). Loading:
  [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L905-L920). Version: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L19-L25),
  [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L909).
- Tests: [`tests/game.spec.ts`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/tests/game.spec.ts#L21-L354), [`tests/p1-mode.spec.ts`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/tests/p1-mode.spec.ts#L43-L366).
- Design history: [`docs/EPIC-WEB-04_Play_As_P1.md`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/docs/EPIC-WEB-04_Play_As_P1.md#L62-L63) planned a "You (P1)" label
  in the score bar. The built bar keeps Wins, Losses and Chips for both seats.
