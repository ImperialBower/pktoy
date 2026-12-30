# DECON-06: Trainer Panels And Training

> **How it works.** This epic explains one slice of pktoy-leduc, working from
> the code. The excerpts are quoted from commit
> [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df),
> and from its engine, `pkcore` 0.27.1, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- Around the table there are panels that show what is going on behind the hand.
- **What the AI does with this hand** shows the odds that the AI just used.
- **What the trained strategy does with your hand** is a hint. It comes *after* you act, so you decide
  first and compare later.
- **Opponent** chooses who you play next. Three of the five choices must be trained first.
- **Train a strategy** runs CFR+ in front of you. It saves a plan after 10, 100 and 400 steps.
- **Strategy grid** shows the opponent's whole plan, one block at a time, and marks your place in it.
- Training happens in the background, so you can keep playing.
- Watch out: the odds and the grid can give away the AI's card ([SD-10](#sd-10)).

## Context

This slice is everything around the table on the trainer page: the choice of opponent, two odds
panels, the strategy grid, and training.

This epic does **not** cover:

- the hand itself ([DECON-05](DECON-05_Trainer_Hand_Flow.md));
- the plans and the numbers behind the panels ([DECON-02](DECON-02_Strategies_And_Opponents.md), [DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md)).

## Status

| Component | Status |
|---|---|
| Choice of opponent | Planned |
| Odds of the opponent, and the hint | Planned |
| Strategy grid | Planned |
| Training: run, pause, continue, reset | Planned |
| Training chart and saved plans | Planned |

## Goals

- The opponent has **no secrets** about its method: its plan can be read at any time.
- The hint **never plays for the user**. It comes after the choice.
- Training **never stops play**.

## Scope

**The opponent**

1. **Five choices.** `Random`, `Beats random`, and `Trained, 10 iterations`, `Trained, 100 iterations`,
   `Trained, 400 iterations`. The page starts with Random.
2. **Train first.** A trained choice that is not ready is off and says `(train it first)`.
3. **Next hand.** A new choice starts with the next deal. The hand in progress keeps its opponent.
4. **Note.** A note describes the chosen opponent. For a trained one it adds the exploitability with 4
   decimals. If the choice differs from the opponent of the hand in progress, the note ends with
   `Starts at the next hand.`

**The odds**

5. **Opponent's odds.** After each action of the opponent, a panel shows the chance of every action that was
   legal there, as a percentage with 1 decimal. It goes away when the user acts, deals or changes seats. For
   a trained opponent it also shows the exploitability.
6. **Hint.** After each action of the user, a panel shows what the most trained plan so far does in the
   position **before** that action. It names the plan and its exploitability:
   - it is there only if a plan has been trained;
   - it stays until the user's next action, and goes away on a deal, a change of seats or a reset.

**The grid**

7. **Which plan.** During a hand, the grid shows the plan of the hand's opponent. Between hands, it shows the
   chosen one. It names the plan and its exploitability.
8. **Which block.** Two controls choose the block ([DECON-02](DECON-02_Strategies_And_Opponents.md), rule 6): the public card, or `Not yet`, and how
   round one went. The second control is off for `Not yet`.
9. **Following the hand.** Each time the table changes during a hand, the controls move to the block of the
   hand. The user can look elsewhere until the next change.
10. **Cells.** The 6 spots come in the order of [DECON-02](DECON-02_Strategies_And_Opponents.md), rule 7. Each cell shows the chance of every legal
    action as a percentage with 1 decimal.
11. **Your place.** On the user's turn, if the grid shows the block of the hand, the cell of the user's card at
    the current spot is marked.

**Training**

12. **Run.** One button starts, pauses and goes on. It says `Train`, `Pause`, `Continue`, and at the end
    `Trained`, when it is off.
13. **Steps.** Training uses the plus learner ([DECON-04](DECON-04_Learning_By_Self_Play.md)) up to 400 steps. The page is updated after each of the
    first 10 steps, then after every 5 steps: 88 updates in all.
14. **Saved plans.** After 10, 100 and 400 steps the average plan is saved, a message says so, its choice under
    Opponent turns on, and a table lists it with its exploitability.
15. **Numbers.** The panel shows the steps, the exploitability with 4 decimals, and a sentence with the range
    of [DECON-03](DECON-03_Scoring_Strategies.md), rule 5, and the published value, −0.0856.
16. **Chart.** The chart shows exploitability against steps:
    - steps go from 0 to 400 on an even scale;
    - exploitability goes from 0.001 to 10, and each line is ten times the next;
    - values outside are drawn at the edge;
    - pointing at the chart shows the steps and the exploitability of the nearest update.
17. **In the background.** The user can play and use every other control while training runs.
18. **Reset.** Reset stops training and forgets the steps, the chart and every saved plan. If a trained opponent
    was chosen, the choice goes back to Random. A hand in progress keeps its opponent. Reset is off until
    training has started.
19. **Failure.** If training cannot run, the panel says `Training stopped.` with a reason, and the button says
    `Train` again. Play goes on.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Panels in play | Odds, note and grid position on every screen of two hands, plus changes during a hand | [`panels-in-play.json`](vectors/panels/panels-in-play.json) |
| Grid | Three blocks of two plans, and the choices of both controls | [`grid-views.json`](vectors/panels/grid-views.json) |
| Training run | All 88 updates, the messages, the state before and after, the chart | [`training-run.json`](vectors/panels/training-run.json) |
| Training buttons | Train, pause, reset, train again, continue, and failure | [`training-controls.json`](vectors/panels/training-controls.json) |
| Trained opponent | Five notes, and two hands with odds and hints | [`trained-play.json`](vectors/panels/trained-play.json) |

Notes on the vector fields:

- `ai` and `hint` are the rows of the two odds panels, or `null` when the panel is not there.
- `grid.marked` is the marked cell: its spot and card.
- `choices` lists the opponents. `[off]` means that a choice cannot be made.
- In [`trained-play.json`](vectors/panels/trained-play.json) the grid was closed, so `round_one` and `marked` say nothing.
- In that file the opponent plays the 400-step plan, so its odds fall under [SD-07](DECON-04_Learning_By_Self_Play.md#sd-07).

## Design

```
            ┌────────── the table ─────────────┐
 my action ─┤ hint: the position BEFORE it     │
            │ AI odds: hidden                  │
 AI action ─┤ AI odds: the row it just used    │
            └─────────┬────────────────────────┘
                      ▼ every change
             grid follows the hand, marks my cell

 Train ─► background: 1 2 … 10 | 15 20 … 100 | 105 … 400
                       save ▲           save ▲      save ▲
```

**Why the hint comes late.** A hint before the choice would turn the game into copying. After the choice, the
user can compare a decision that was really theirs.

**Why the first steps come one by one.** The plan changes most at the start. From step 1 to step 10 the
exploitability falls from 2.37 to 0.61. Later steps would look the same on the chart.

**Why training is in the background.** The numbers come quickly, but the page would still stop for a moment at
each update. A user in the middle of a hand should not notice that a plan is being trained.

## How pktoy-leduc does it

**1. The hint reads the position before the move** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L1015-L1020)). `renderHint` runs before
`play`, so `hand` is still the old position. That one line of order is rule 6:

```js
function myAction(action) {
  $('ai-panel').hidden = true;
  renderHint();
  play(action);
  next('');
}
```

**2. The best plan so far is the last one that exists** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L628-L629)). Reset deletes the
trained plans, and then this finds nothing:

```js
const mostTrained = () => Object.keys(OPPONENTS).findLast(name => OPPONENTS[name].trained && built[name]);
```

**3. The grid takes the hand's opponent, not the menu's** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L786-L798)):

```js
const name = inHand() ? handOpponentName : $('opponent').value;
const strategy = inHand() ? handOpponent : opponentFor(name);
const publicCard = $('grid-public').value;
$('grid-line').disabled = !publicCard;
if (!$('strategy').open) return;
$('grid-name').textContent = 'The strategy of: ' + OPPONENTS[name].label + '. ' + gapText(strategy);

const line = publicCard ? $('grid-line').value : '';
const [first, second = ''] = (hand?.history ?? '').split('|');
const myTurn = hand?.turn === 'player' + me;
const handIsHere = myTurn && hand.public === publicCard && (!publicCard || first === line);
const bettingNow = publicCard ? second : first;
```

**4. The controls follow the hand** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L688-L692)). Every redraw of the table does this, which
is why a look elsewhere lasts only until the next change:

```js
if (hand) {
  $('grid-public').value = shown;
  if (shown) $('grid-line').value = rounds[0];
}
renderGrid();
```

**5. The trainer lives in a worker** ([`www/worker.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/worker.js#L18-L38)). `points` is 10, 100, 400. The two step sizes
are in one line:

```js
function tick() {
  try {
    const next = points.find(point => point > iteration);
    if (next === undefined) {
      running = false;
      postMessage({ type: 'done' });
      return;
    }
    // Small steps first, because the strategy changes most at the start.
    const step = Math.min(iteration < 10 ? 1 : 5, next - iteration);
    const progress = JSON.parse(trainer.step(step));
    if (progress.error) throw new Error(progress.error);
    iteration = progress.iteration;
    postMessage({ type: 'progress', ...progress });
    if (iteration === next) postMessage({ type: 'snapshot', iteration, rows: trainer.snapshot() });
    timer = setTimeout(tick, PACE_MS);
```

**6. The page takes what the worker sends** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L921-L943)). A saved plan comes as text and is
checked when it is loaded ([DECON-02](DECON-02_Strategies_And_Opponents.md), rule 8):

```js
mine.onmessage = ({ data }) => {
  if (worker !== mine) return; // from before a reset
  try {
    if (data.type === 'progress') {
      showProgress(data);
    } else if (data.type === 'snapshot') {
      built['trained_' + data.iteration] = LeducOpponent.from_json(data.rows);
      renderTraining('You can now play against ' + data.iteration + ' iterations. Choose it under Opponent.');
    } else if (data.type === 'done') {
      training = false;
      renderTraining('Done. Choose a trained opponent, or play on and see a hint after each of your actions.');
```

**7. Reset throws the worker away** ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L952-L967)):

```js
worker?.terminate();
worker = null;
training = false;
curve = [];
for (const name of Object.keys(OPPONENTS)) if (OPPONENTS[name].trained) delete built[name];
if (!built[$('opponent').value]) $('opponent').value = 'random';
```

Things to notice:

- The worker waits 40 ms after each update ([`www/worker.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/worker.js#L8-L9)). The steps themselves are much faster
  ([SD-12](#sd-12)).
- Messages from a worker that was thrown away are ignored: `worker !== mine`.
- After a failure the saved plans stay, but Reset is off ([SD-11](#sd-11)).
- The grid is worked out only while its panel is open ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L791)).

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | Choose the opponent, read its whole plan, compare with a hint, train new plans | Change the opponent of a hand in progress | A hand has one opponent from the deal to the end |
| Learner | Watch exploitability fall as the plan is trained | — | What the chart shows is what was measured |
| Page author | Give the draws and the clock | — | Training uses no random numbers |

God-mode, Administrative and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Opponents and odds

- [ ] **0a.** Choice of opponent, notes, and "next hand". Proves: [`panels-in-play.json`](vectors/panels/panels-in-play.json), last case.
- [ ] **0b.** The opponent's odds. Proves: [`panels-in-play.json`](vectors/panels/panels-in-play.json).

### Phase 1 — Grid

- [ ] **1a.** Blocks and cells. Proves: [`grid-views.json`](vectors/panels/grid-views.json).
- [ ] **1b.** Follow the hand and mark the cell. Proves: [`panels-in-play.json`](vectors/panels/panels-in-play.json).

### Phase 2 — Training

- [ ] **2a.** Run in the background, numbers, saved plans. Proves: [`training-run.json`](vectors/panels/training-run.json).
- [ ] **2b.** Pause, continue, reset, failure. Proves: [`training-controls.json`](vectors/panels/training-controls.json).
- [ ] **2c.** Hints and trained opponents. Proves: [`trained-play.json`](vectors/panels/trained-play.json).

## Test Plan

- **Given** Beats random is playing a hand, **when** the user chooses Random, **then** the note ends with
  `Starts at the next hand.` and the grid still shows Beats random. ([`panels-in-play.json`](vectors/panels/panels-in-play.json))
- **Given** the user holds a Queen and it is their turn at the start of round one, **when** the grid shows round
  one, **then** the cell `P0 acts first`, Q is marked. ([`panels-in-play.json`](vectors/panels/panels-in-play.json))
- **Given** training is over, **when** the user checks a King at the start, **then** the hint says about 25% check and
  75% bet. ([`trained-play.json`](vectors/panels/trained-play.json))
- **Given** a plan saved after 10 steps, **when** the user presses Reset, **then** no plan is left and the opponent is
  Random. ([`training-controls.json`](vectors/panels/training-controls.json))
- **Given** training cannot load, **when** the user presses Train, **then** the panel says so and the button says
  `Train`. ([`training-controls.json`](vectors/panels/training-controls.json))

## Not specified (implementer's choice)

- How the panels look, which ones start open, and how bars are drawn.
- How work is moved to the background.
- Whether scores of plans are kept or computed again.
- What happens to the numbers on the panel after a failure.

## Spec decisions

> <a id="sd-10"></a>**Spec decision SD-10:** May the odds and the grid give away the opponent's card?
> **Options:** hide them until the hand is over / keep them. **Chosen:** keep
> them. Beats random always does the same thing with the same card, and at 55 of
> its 96 spots that depends on the card. In round one, for example, it answers a
> bet with a call only when it holds a King. A trained plan gives away less.
> Seeing the plan is the point of the trainer, and the page is not a fair
> contest. A rebuild may add a way to hide them.

> <a id="sd-11"></a>**Spec decision SD-11:** What is left after a training failure?
> **Options:** as in the original, where saved plans stay but cannot be reset /
> clear everything / keep both the plans and Reset. **Chosen:** any of them. The
> state is hard to reach, and the original does not describe it. No vector covers
> it. Playing on must still work.

> <a id="sd-12"></a>**Spec decision SD-12:** Does the pace of training bind?
> **Options:** 40 ms between updates / any pace. **Chosen:** any pace that lets a
> user see the numbers move. The 40 ms are there only for the eye. The order and
> the content of the 88 updates do bind.

## Verification

Any implementation must reproduce every file under `vectors/panels/`, within [SD-06](DECON-03_Scoring_Strategies.md#sd-06) and [SD-07](DECON-04_Learning_By_Self_Play.md#sd-07):

1. [`panels-in-play.json`](vectors/panels/panels-in-play.json): every screen of two hands, and the changes during a hand.
2. [`grid-views.json`](vectors/panels/grid-views.json): 6 views and the choices.
3. [`training-run.json`](vectors/panels/training-run.json): 88 updates, 5 messages, before and after, and the chart's labels and tips.
4. [`training-controls.json`](vectors/panels/training-controls.json): every state of the buttons. Fields that are missing were moving when the
   picture was taken.
5. [`trained-play.json`](vectors/panels/trained-play.json): five notes and two hands. An opponent's action was forced by the draw, so any
   draw that gives the action shown will do.

## Dependencies

**Builds on:** [DECON-02](DECON-02_Strategies_And_Opponents.md), [DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-05](DECON-05_Trainer_Hand_Flow.md). **Blocks:** none.

## Code references

At [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df), with the `pkcore` engine at 0.27.1
([`0e294b7`](https://github.com/ImperialBower/pkcore/commit/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b)):

- Opponents and notes: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L564-L588), [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L1073-L1079).
- Odds and hint: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L718-L756). Grid: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L758-L823).
- Chart: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L825-L879). Training: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L881-L967), [`www/worker.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/worker.js).
- Texts about exploitability: [`www/index.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/index.html#L511-L533).
- Design: `EPIC-127a_Leduc_Web.md` in the pkcore repo, Phases 2 to 4.
- Tests: [`tests/grid.spec.ts`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/tests/grid.spec.ts), [`tests/training.spec.ts`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/tests/training.spec.ts), [`tests/controls.spec.ts`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/tests/controls.spec.ts).
