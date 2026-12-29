# DECON-05: Trainer Hand Flow

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice is one person playing hands against the AI: seats, dealing, turns, the
hidden card, the pot, the result and the score.

This epic does **not** cover:

- the alpha slider, the odds panels, the strategy table or the learning panel
  (DECON-06);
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
3. **Dealing.** One draw picks the deal (DECON-01). The user's card is shown and the
   AI's stays `?`. The pot is 2 and the history is empty.
   - As P0, the status is `Your turn. You act first.` with buttons for the legal
     actions.
   - As P1, the AI opens: the status is `Opponent (P0) is thinking…`, with no
     buttons.
4. **Buttons.** One per legal action, in the order of DECON-01, labelled `Check`,
   `Bet (+1)`, `Fold` and `Call (+1)`. No button can be pressed while the AI thinks.
5. **AI turns.** The AI answers 700 ms after its turn starts. It makes one draw and
   takes its action from the odds of DECON-02, at the alpha set *at that moment*
   (DECON-06). While it thinks, the status is `Opponent is thinking…` if the AI is P1,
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
    zero (SD-10). Dealing again keeps the score.
11. **Switching seats** drops the current hand without scoring it, cancels any AI move
    in progress, sets the score to zero and returns to rule 2. Choosing the seat
    already taken does nothing.
12. **Draw order.** Each hand uses one draw for the deal, then one for each AI
    decision, in order. The AI draws even when its odds are 0 or 1.
13. **Secrecy.** Until the result, the AI's card is not anywhere on the page. The AI's
    choice uses only its own card, the history, alpha and the draw.
14. **No engine.** If the game engine cannot load, the page says so (SD-09).
15. **Version.** The page shows the version of the site that is running.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Hand | Every screen of 38 hands, 20 as P0 and 18 as P1 | `vectors/hand-flow/hands.json` |
| Session | Score over several hands, seat switches, and a move cancelled in mid-think | `vectors/hand-flow/session.json` |
| Delay | 700 ms to answer, 400 ms to the result | `vectors/hand-flow/delays.json` |
| No engine | The page reports it | `vectors/hand-flow/engine-missing.json` |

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

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | Choose a seat, deal, act, switch at any time | See the AI's card on the page before the result, or act out of turn | The hidden card is not on the page until the hand is over |
| Administrative | Publish a new version, whose number the page shows | Change a hand in progress | An open page keeps the version it loaded |

God-mode, Learner, Page author and Observer/operator: N/A for this slice. The odds panel can still give the card away: see SD-11.

## Work Items

### Phase 0 — As P0

- [ ] **0a.** Table before a hand, deal, buttons. Proves: the first frames of
  `vectors/hand-flow/hands.json`.
- [ ] **0b.** AI replies, results, pot. Proves: the `P0-…` hands of `vectors/hand-flow/hands.json`, and
  `vectors/hand-flow/delays.json`.

### Phase 1 — Both seats

- [ ] **1a.** Play as P1. Proves: the `P1-…` hands of `vectors/hand-flow/hands.json`.
- [ ] **1b.** Score, switching and cancelled moves. Proves: `vectors/hand-flow/session.json`.

### Phase 2 — When things break

- [ ] **2a.** Report a missing engine. Proves: `vectors/hand-flow/engine-missing.json`.
- [ ] **2b.** Show the version. Proves: rule 15, by reading the page.

## Test Plan

- **Given** P0 with K against Q, **when** the user bets and the AI folds, **then** the
  status is `You win 1 chip!`, the pot is 3 and the Queen is shown. (`vectors/hand-flow/hands.json`,
  `P0-KQ-bet-fold`)
- **Given** the user is P1, **when** a hand is dealt, **then** there are no buttons
  until the AI opens. (`vectors/hand-flow/hands.json`)
- **Given** the AI is thinking, **when** the user switches seats and 5 seconds pass,
  **then** nothing on the table changes. (`vectors/hand-flow/session.json`)
- **Given** the AI is thinking, **when** 699 ms have passed, **then** it has not acted;
  at 700 ms it has. (`vectors/hand-flow/delays.json`)

## Not specified (implementer's choice)

- Colors, card art, layout and any animation.
- How a pending move is cancelled.
- Whether pressed buttons stay visible but disabled, or disappear, while the AI
  thinks.
- What the page shows while the engine loads.
- Whether the program itself holds both cards.
- Keyboard shortcuts. The original has none.

## Spec decisions

> **Spec decision SD-09:** What must the page do when the engine cannot load?
> **Options:** pin the original's screen / require only a visible report. **Chosen:**
> require only a visible report. In the original, the Deal button stays on screen and
> does nothing, and switching seats replaces the error message. Both are accidents.
> `vectors/hand-flow/engine-missing.json` is informative.

> **Spec decision SD-10:** How is a score of zero chips written? **Options:** `0` / `+0` /
> either. **Chosen:** either. The original shows `0` when the page opens and `+0` at
> every later zero.

## Verification

Any implementation must reproduce every file under `vectors/hand-flow/`, within
SD-09 and SD-10:

1. `vectors/hand-flow/hands.json`: every frame of all 38 hands, given the same deal and AI actions.
2. `vectors/hand-flow/session.json`: every frame, including the cancelled move.
3. `vectors/hand-flow/delays.json`: nothing 1 ms early, and the change on time.

## Dependencies

**Builds on:** DECON-01, DECON-02. **Blocks:** DECON-06.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Start, user action, AI actions, end: `www/index.html:1230-1382`.
- Seat switch: `www/index.html:1386-1423`. Score:
  `www/index.html:955-966`. Pot: `www/index.html:997-1004`.
- Hidden card: `www/index.html:977-980`. Loading:
  `www/index.html:905-920`. Version: `src/lib.rs:19-25`,
  `www/index.html:909`.
- Tests: `tests/game.spec.ts:21-354`, `tests/p1-mode.spec.ts:43-366`.
- Design history: `docs/EPIC-WEB-04_Play_As_P1.md:62-63` planned a "You (P1)" label
  in the score bar. The built bar keeps Wins, Losses and Chips for both seats.
