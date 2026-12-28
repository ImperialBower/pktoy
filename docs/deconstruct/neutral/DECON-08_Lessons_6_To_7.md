# DECON-08: Lessons 6 To 7

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice is the last two lessons of the math page. They are workbenches: one for breaking a
perfect plan, and one for watching a learner find it.

This epic does **not** cover:

- number formats, quizzes and controls (DECON-07);
- how scores and regrets are computed (DECON-03, DECON-04).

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

1. **Plan.** 12 controls in sixtieths, in the order of DECON-03. It starts at `Perfect play`,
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

8. **Steps.** Buttons run 1, 10, 100 or 1,000 more rounds of the lesson learner of DECON-04.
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
| Leak | Earnings, gap, verdict, advice and marked preset, for 6 presets and 6 other plans | `vectors/lessons-6-to-7/leaks.json` |
| Address | Which addresses are accepted, and when one is written | `vectors/lessons-6-to-7/address.json` |
| Learner | Readings, verdict, notes and disabled buttons as steps are pressed | `vectors/lessons-6-to-7/learner.json` |

Notes on the vector fields:

- `plan` is in sixtieths. `earnings` rows are player, now, could earn, missing.
- `notes` rows are history, card, passive regret, active regret, next, average.
- In `vectors/lessons-6-to-7/learner.json`, `pressed` lists the buttons pressed since the entry before.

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
would also list choices picked by rounding noise (SD-06). Because of the filter, the advice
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

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Set any plan, share it, and run the learner up to 10,000 rounds | Edit the learner's regrets | A shared address always gives a valid plan |
| Page author | Choose presets, limits and thresholds | — | Advice comes only from the scorer |
| Observer/operator | N/A: nobody else can see what a user does | — | Sharing happens only when the user copies the address |

God-mode, Administrative and Player: N/A for this slice.

## Work Items

### Phase 0 — Break it

- [ ] **0a.** Controls, presets, earnings, gap and verdict. Proves: `vectors/lessons-6-to-7/leaks.json`.
- [ ] **0b.** Advice. Proves: `vectors/lessons-6-to-7/leaks.json` (`advice`).
- [ ] **0c.** Address. Proves: `vectors/lessons-6-to-7/address.json`.

### Phase 1 — Learn it

- [ ] **1a.** Steps, readings, verdict and notes. Proves: `vectors/lessons-6-to-7/learner.json` (`run`).
- [ ] **1b.** Charts, reference and readout. Proves: `vectors/lessons-6-to-7/learner.json` (`decisions_at_the_end`).

## Test Plan

- **Given** `P1’s Queen never calls`, **when** the advice is read, **then** P0 should always bet
  the Jack and never bet the King, and P1 has nothing to change. (`vectors/lessons-6-to-7/leaks.json`)
- **Given** `P0’s Jack never bluffs`, **when** the earnings are read, **then** both players earn
  what they did before, and P1 is missing 0.0556. (`vectors/lessons-6-to-7/leaks.json`)
- **Given** an address with a number above 60, **when** the page loads, **then** it shows perfect
  play. (`vectors/lessons-6-to-7/address.json`)
- **Given** one control moves, **when** 249 ms have passed, **then** the address has not changed;
  at 250 ms it has. (`vectors/lessons-6-to-7/address.json`)
- **Given** 9,112 rounds, **when** the buttons are read, **then** only `1,000 steps` is disabled.
  (`vectors/lessons-6-to-7/learner.json`)

## Not specified (implementer's choice)

- How charts are drawn, and which steps between presses are recorded for them.
- How the user picks a point on a chart, and what replaces it without a pointer.
- Whether steps run at once or are animated.
- How a user copies the address.

## Spec decisions

> **Spec decision SD-15:** Using a link in the page's contents list removes the plan from the
> address. Keep that? **Options:** pin / let a rebuild keep the plan. **Chosen:** let a rebuild
> keep the plan. In the original the plan stays on screen, but a reload then returns to perfect
> play. This contradicts the page's own promise that the address keeps the plan.

## Verification

Any implementation must reproduce every file under `vectors/lessons-6-to-7/`, within
SD-07 and SD-15:

1. `vectors/lessons-6-to-7/leaks.json`: every number, verdict and line of advice, and the marked preset.
2. `vectors/lessons-6-to-7/address.json`: the plan for every address, and the timing of the write.
3. `vectors/lessons-6-to-7/learner.json`: every reading, note and verdict after each press.

## Dependencies

**Builds on:** DECON-03, DECON-04, DECON-07. **Blocks:** none.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Lesson 6: address `www/math.js:542-552`, advice `www/math.js:554-571`, presets and
  drawing `www/math.js:573-656`.
- Lesson 7: `www/math.js:658-776`.
- Text: `www/math.html:295-400`.
- Tests: `tests/math.spec.ts:365-512`.
- Design history: `docs/EPIC-WEB-05_Learn_The_Math.md`. Its criterion 5, a test with a human
  reader, is still open.
