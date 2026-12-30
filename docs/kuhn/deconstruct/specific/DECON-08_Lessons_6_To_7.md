# DECON-08: Lessons 6 To 7

> **How it works.** This epic explains one slice of pktoy-kuhn, working from
> the code. The excerpts are quoted from commit
> [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011),
> and from its engine, `pkcore` 0.27.0, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- **Lesson 6, Break it.** Change any of the 12 chances, or pick a ready-made **leak**, which
  is a mistake the other player can use. The page shows what each player earns, what they
  could earn, and what to change.
- A leak can cost nothing today. It costs chips only when the other player notices.
- Your plan goes into the page's address, so you can send your leak to a friend.
- **Lesson 7, How does a computer learn it?** Press a button and the computer plays itself
  for 1, 10, 100 or 1,000 steps. You see its regrets, the plan it will play next and the
  average of all its plans.
- The next plan keeps jumping. The average settles.
- The scores come from [DECON-03](DECON-03_Scoring_Strategies.md) and the learning from the lesson learner of [DECON-04](DECON-04_Learning_By_Self_Play.md).

## Context

This slice is the last two lessons of the math page. They are workbenches: one for breaking a
perfect plan, and one for watching a learner find it.

This epic does **not** cover:

- number formats, quizzes and controls ([DECON-07](DECON-07_Lessons_1_To_5.md));
- how scores and regrets are computed ([DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md)).

## Status

| Component | Status |
|---|---|
| Lesson 6: presets, 12 controls, earnings and gap | Planned |
| Lesson 6: advice | Planned |
| Lesson 6: plan in the page address | Planned |
| Lesson 7: steps, gaps, verdict and notes | Planned |
| Lesson 7: history charts and readout | Planned |

## Goals

- Show that a leak has a **price**, even when it costs nothing yet.
- Say **what to change**, not only that something is wrong.
- Let a plan be **shared** with nothing but a link.
- Show the learner's **working**, not only its answer.

## Scope

**Lesson 6: break it**

1. **Plan.** 12 controls in sixtieths, in the order of [DECON-03](DECON-03_Scoring_Strategies.md). It starts at `Perfect play`,
   the equilibrium at α = 1/3: 20, 0, 60, 20, 0, 60, 0, 20, 60, 0, 40, 60.
2. **Presets.** Each one sets all 12 controls. Except for the last, each is perfect play with
   one change:
   - `Perfect play`;
   - `P1’s Jack never bluffs`: place 3 becomes 0;
   - `P1’s Queen always calls`: place 7 becomes 60;
   - `P1’s Queen never calls`: place 7 becomes 0;
   - `P0’s Jack never bluffs`: place 0 becomes 0;
   - `Flip a coin every time`: every place is 30.

   A preset is marked when the plan equals it exactly, however the plan was reached.
3. **Earnings.** For each player, with 4 decimals: what they earn now, what their best reply
   would earn, and the difference, called missing. The gap is the sum of both missing
   numbers.
4. **Verdict.** If the gap is under 1e-9: `Nobody can do better by changing alone. This is a
   perfect plan for both players.` Otherwise: `Somebody can do better. See how below.`
5. **Advice.** For each player, list the choices to change, in plan order. Each reads like `P1
   after a bet with Q: never call. Now: 1/3.` Put the player's best reply into the plan in
   place of their own chances. Then list a choice only if all of these hold:
   - the spot is reachable there;
   - its two actions differ by more than 1e-9 there;
   - the plan does not already do it;
   - it is not a dead second choice. If P0's best reply opens this card with a bet, and
     that choice passes the first two tests, then P0's later call or fold with the card is
     left out.
6. With no advice for a player, say `P0 has nothing to change.`
7. **Address.** The plan is kept in the page address as `#mix=` and 12 whole numbers from 0 to
   60, separated by commas.
   - It is written 250 ms after the last change, and not on loading.
   - On loading, a valid address sets the plan. Anything else gives perfect play.
   - When the address changes later, a valid one sets the plan and any other is ignored.
   - Loading a valid address also opens the page at this lesson.

**Lesson 7: learn it**

8. **Steps.** Buttons run 1, 10, 100 or 1,000 more rounds of the lesson learner of [DECON-04](DECON-04_Learning_By_Self_Play.md).
   Another starts again from nothing. A button is disabled if it would pass 10,000 rounds.
9. **Readings.** Rounds so far, the gap of the average plan and the gap of the next plan, each
   gap with 4 decimals.
10. **Verdict.**
    - at 0 rounds: `The computer knows nothing yet. It flips a coin at every decision.`;
    - average gap under 0.02: `The average plan is close to perfect. Its alpha is 0.18.`,
      where alpha is the average chance that P0 opens a Jack with a bet;
    - otherwise: `The average plan still has mistakes. Run more steps.`
11. **Notes.** For all 12 decisions, grouped by moment: both regrets, signed with 2 decimals,
    then the next plan's and the average plan's chance of the active action, with 2 decimals.
12. **Charts.** One shows both gaps after each step. The other shows both chances for one
    chosen decision, starting at P1 with a Jack after a check. Steps are on a logarithmic
    scale from 0 to 10,000.
13. **Reference.** For P1's decisions, the second chart shows the perfect chance, such as
    `Perfect: 1/3`. For P0's it shows none.
14. **Readout.** A sentence gives both gaps and both chances at one step. This is the latest
    step, or the recorded step nearest to the pointer while it is over a chart.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Leak | Earnings, gap, verdict, advice and marked preset, for 6 presets and 6 other plans | [`leaks.json`](vectors/lessons-6-to-7/leaks.json) |
| Address | Which addresses are accepted, and when one is written | [`address.json`](vectors/lessons-6-to-7/address.json) |
| Learner | Readings, verdict, notes and disabled buttons as steps are pressed | [`learner.json`](vectors/lessons-6-to-7/learner.json) |

Notes on the vector fields:

- `plan` is in sixtieths. `earnings` rows are player, now, could earn, missing.
- `notes` rows are history, card, passive regret, active regret, next, average.
- In [`learner.json`](vectors/lessons-6-to-7/learner.json), `pressed` lists the buttons pressed since the entry before.

## Design

```
12 controls ◄──► page address
     │
     ▼
   scorer ──► earnings, gap ──► verdict
     └──► best replies ──► advice (only choices that matter)
```

**Why advice is filtered.** A best reply names all six choices, but many do not matter: they
earn the same, or play never gets there. Listing them would hide the one that costs chips. It
would also list choices picked by rounding noise ([SD-06](DECON-03_Scoring_Strategies.md#sd-06)). Because of the filter, the advice
does not depend on how ties are broken, and it is binding.

**Why the dead second choice is dropped.** If P0 should always bet a Jack at once, "and call
if you check first" is noise.

**Why the address is written late.** A drag changes the plan many times a second, and browsers
limit how often a page may change its address.

**Why the lesson shows two plans.** The point of the lesson is that the last plan is not the
answer. After 1,000 rounds the average plan's gap is 0.0145, while the next plan's is 0.4301.
Only seeing both makes that clear.

**Why there is no reference for P0.** Perfect play for P0 depends on alpha, and the learner
chooses its own.

## How pktoy-kuhn does it

Both lessons are in [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js).

**1. The address is checked before use** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L543-L552)). The pattern allows exactly 12
whole numbers, and the next line checks the size:

```js
const Address = {
  read() {
    const match = window.location.hash.match(/^#mix=(\d+(?:,\d+){11})$/);
    const plan = match?.[1].split(',').map(Number);
    return plan?.every(n => n <= STEPS) ? plan : null;
  },
  write(plan) {
    window.history.replaceState(null, '', '#mix=' + plan.join(','));
  },
};
```

**2. Advice asks the scorer about each choice** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L558-L571)). `played` is the plan
with the best reply put in. This is rule 5:

```js
function advice(player, plan, reply) {
  const played = plan.map((n, i) => reply[i] ?? n / STEPS);
  const matters = (history, card) => {
    const { actions, reachable } = ask('spot', played, card, history);
    return reachable && Math.abs(actions[1].value - actions[0].value) > SAME;
  };
  return MOMENTS.filter(m => m.who === player).flatMap(m => CARDS.flatMap(card => {
    const i = place(m.history, card);
    // A card that P0 should bet at once never gets to the second choice.
    const skipped = m.history === 'Check,Bet' && reply[place('', card)] === 1 && matters('', card);
    if (skipped || !matters(m.history, card) || plan[i] === reply[i] * STEPS) return [];
    return [`${m.when} with ${card}: ${reply[i] === 1 ? 'always' : 'never'} ${m.action.toLowerCase()}. Now: ${fraction(plan[i])}.`];
  }));
}
```

**3. Every change redraws, then saves after a pause** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L624-L629)):

```js
function changed() {
  draw();
  // Browsers limit how often a page may change its address, so wait for a pause.
  clearTimeout(saving);
  saving = setTimeout(() => Address.write(plan), 250);
}
```

**4. A long run is recorded along the way** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L683-L691)). The learner runs in
small batches so that the charts have points. [DECON-04](DECON-04_Learning_By_Self_Play.md) says that batches do not change the
result:

```js
function run(steps) {
  const end = last().iteration + steps;
  // Every early step gets its own point. Later points are 2% apart.
  for (let at = last().iteration; at < end;) {
    const next = Math.min(end, Math.max(at + 1, Math.ceil(at * 1.02)));
    reports.push(report(next - at));
    at = next;
  }
}
```

**5. The verdict looks at the average plan** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L725-L729)). `CLOSE` is 0.02:

```js
$('learn-verdict').textContent = iteration === 0
  ? 'The computer knows nothing yet. It flips a coin at every decision.'
  : nash_conv < CLOSE
    ? `The average plan is close to perfect. Its alpha is ${rows[0].average.toFixed(2)}.`
    : 'The average plan still has mistakes. Run more steps.';
```

Things to notice:

- The verdict can go back. The gap falls as a trend and can cross 0.02 more than once.
- Under the plan controls, the page says that its address keeps your plan. A link in the page's
  contents list replaces it ([SD-15](#sd-15)).
- The readout keeps an old step if you run more rounds with the keyboard while the pointer rests
  on a chart.
- A comment in the script says "Only P1 has one perfect number". Some of P0's choices have one too:
  a Jack facing a bet always folds.
- The readout under the charts needs a pointer. The other toys also work from the keyboard.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Set any plan, share it, and run the learner up to 10,000 rounds | Edit the learner's regrets | A shared address always gives a valid plan |
| Page author | Choose presets, limits and thresholds | — | Advice comes only from the scorer |
| Observer/operator | N/A: nobody else can see what a user does | — | Sharing happens only when the user copies the address |

God-mode, Administrative and Player: N/A for this slice.

## Work Items

### Phase 0 — Break it

- [ ] **0a.** Controls, presets, earnings, gap and verdict. Proves: [`leaks.json`](vectors/lessons-6-to-7/leaks.json).
- [ ] **0b.** Advice. Proves: [`leaks.json`](vectors/lessons-6-to-7/leaks.json) (`advice`).
- [ ] **0c.** Address. Proves: [`address.json`](vectors/lessons-6-to-7/address.json).

### Phase 1 — Learn it

- [ ] **1a.** Steps, readings, verdict and notes. Proves: [`learner.json`](vectors/lessons-6-to-7/learner.json) (`run`).
- [ ] **1b.** Charts, reference and readout. Proves: [`learner.json`](vectors/lessons-6-to-7/learner.json) (`decisions_at_the_end`).

## Test Plan

- **Given** `P1’s Queen never calls`, **when** the advice is read, **then** P0 should always bet
  the Jack and never bet the King, and P1 has nothing to change. ([`leaks.json`](vectors/lessons-6-to-7/leaks.json))
- **Given** `P0’s Jack never bluffs`, **when** the earnings are read, **then** both players earn
  what they did before, and P1 is missing 0.0556. ([`leaks.json`](vectors/lessons-6-to-7/leaks.json))
- **Given** an address with a number above 60, **when** the page loads, **then** it shows perfect
  play. ([`address.json`](vectors/lessons-6-to-7/address.json))
- **Given** one control moves, **when** 249 ms have passed, **then** the address has not changed;
  at 250 ms it has. ([`address.json`](vectors/lessons-6-to-7/address.json))
- **Given** 9,112 rounds, **when** the buttons are read, **then** only `1,000 steps` is disabled.
  ([`learner.json`](vectors/lessons-6-to-7/learner.json))

## Not specified (implementer's choice)

- How charts are drawn, and which steps between presses are recorded for them.
- How the user picks a point on a chart, and what replaces it without a pointer.
- Whether steps run at once or are animated.
- How a user copies the address.

## Spec decisions

> <a id="sd-15"></a>**Spec decision SD-15:** Using a link in the page's contents list removes the plan from the
> address. Keep that? **Options:** pin / let a rebuild keep the plan. **Chosen:** let a rebuild
> keep the plan. In the original the plan stays on screen, but a reload then returns to perfect
> play. This contradicts the page's own promise that the address keeps the plan.

## Verification

Any implementation must reproduce every file under `vectors/lessons-6-to-7/`, within
[SD-07](DECON-03_Scoring_Strategies.md#sd-07) and [SD-15](#sd-15):

1. [`leaks.json`](vectors/lessons-6-to-7/leaks.json): every number, verdict and line of advice, and the marked preset.
2. [`address.json`](vectors/lessons-6-to-7/address.json): the plan for every address, and the timing of the write.
3. [`learner.json`](vectors/lessons-6-to-7/learner.json): every reading, note and verdict after each press.

## Dependencies

**Builds on:** [DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-07](DECON-07_Lessons_1_To_5.md). **Blocks:** none.

## Code references

At [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011), with the `pkcore` engine at 0.27.0
([`2e7c0ae`](https://github.com/ImperialBower/pkcore/commit/2e7c0ae013e72e12a23883848c01b6350aea5081)):

- Lesson 6: address [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L542-L552), advice [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L554-L571), presets and
  drawing [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L573-L656).
- Lesson 7: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L658-L776).
- Text: [`www/math.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.html#L295-L400).
- Tests: [`tests/math.spec.ts`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/tests/math.spec.ts#L365-L512).
- Design history: [`docs/EPIC-WEB-05_Learn_The_Math.md`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/docs/EPIC-WEB-05_Learn_The_Math.md). Its criterion 5, a test with a human
  reader, is still open.
