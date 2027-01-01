# Backlog

> Written by the `/backlog` skill on 2026-12-30 at `eac3e86`. Updated
> for pkcore 0.31.0 on 2027-01-01 at `09c14da`. Items tagged 🤖 are machine
> suggestions.

## Current goal

**A reader can open a fourth game, "Kuhn with no dealer", play a hand that no dealer deals, and learn in six short lessons how the cards stay secret and fair.** ([GOALS.md](docs/GOALS.md))

- D-1 Play one whole hand with no dealer: done 2026-12-29
- D-2 Lesson 1, Why not trust a dealer?: done 2026-12-30
- D-3 Lesson 2, A lock made of numbers: done 2026-12-31
- D-4 Lesson 3, Hide a card: done 2026-12-31
- D-5 Lesson 4, Two keys, one lock: done 2026-12-31
- D-6 Lesson 5, Prove it: design and [plan](docs/superpowers/plans/2027-01-01-kuhn-with-no-dealer-lesson-5.md) done, not built
- D-7 Lesson 6, Was the shuffle fair?: todo

## EPICs / Features

- [ ] **Kuhn with no dealer: Lessons 5 and 6** (`D-6`, `D-7`) — Lesson 5 has a design and a plan. Lesson 6 has none. The page they go on is there: `www/mental/math.html`, with Lessons 1 to 4.
- [ ] **EPIC-160: The Three-Card Cycle** — In progress. ([EPIC-160](docs/EPIC-160_The_Three_Card_Cycle.md))
  - **5c:** someone who knows no maths reads the lessons. This needs a person.
  - **5b:** the box is open, but the links are already in `www/kuhn/math.html` and `www/leduc/math.html`.
  - **5d:** update the Status table and pkdocs.
- [ ] **EPIC-WEB-05: Learn the Math** — Built, but exit criterion 5 is open: a person who knows only the rules reads lessons 1 to 4. ([EPIC-WEB-05](docs/EPIC-WEB-05_Learn_The_Math.md))
- [ ] **EPIC-170: Four Ways to Walk the Tree** — Planned, two steps done (0a, 0b). ([EPIC-170](docs/EPIC-170_Four_Ways_To_Walk.md))
  - **Not blocked now:** step 0a is done. pkcore 0.30.0 has EPIC-141, and this repository pins it.
  - **Can start now:** step 0c, add the `leduc-walks` Playwright project.
  - **Deferred, but not blocked by pkcore now:** the race on a longer deck. pkcore 0.31.0 has EPIC-140. Its `LadderGame` can play Leduc's rules with 13 ranks (`LadderRules::leduc().with_ranks(13)`). Two things are left: move the pin to 0.31.0, and choose recorded runs or a smaller budget, because 10⁹ states is too many for a browser.
- [ ] **Move to pkcore 0.31.0** — Not urgent. 0.31.0 only adds code; the Kuhn and Leduc games did not change. No open lesson needs it. The race on a longer deck does.
  - **First:** `pkkuhn-mental`. Its `pkcore = "0.30"` does not accept 0.31. Change it, test, push.
  - **Then:** `Cargo.toml` here, and the `rev` in `games/mental/Cargo.toml`, in one commit.
- [ ] 🤖 **A "change the rules" page** — The reader turns one dial (ranks, copies, board card, bet sizes, raise cap) and sees how hard the game is to solve. pkcore 0.31.0 has the parts: `LadderGame`, `GameSize`, `Matchup`, `Solvability`. Its [first results](https://github.com/ImperialBower/pkcore/blob/main/docs/EPIC-140_RESULTS.md) say that the board card and the raise cap make a game costly, and more ranks do not. Needs the move to 0.31.0 and an EPIC.

## GitHub issues

None open. PR [#3](https://github.com/ImperialBower/pktoy/pull/3) (`mental-goal`) is open.

## 🤖 Tech debt

4 suggestions in [docs/TECHNICAL_DEBT.md](docs/TECHNICAL_DEBT.md). Three are free to start:

- [ ] 🤖 No `--locked` on Cargo commands (`Makefile:23`)
- [ ] 🤖 The Leduc version test checks only the shape (`tests/leduc/game.spec.ts:157`)
- [ ] 🤖 `LAB_DRIVER` also replaces the `embedded` driver (`tests/leduc/lab.ts:60`)

## Parked by the current goal

"No change to the Kuhn or Leduc pages" parks this.

- [ ] 🤖 The Leduc trainer copies shared helpers (`www/leduc/index.html:565`)

## Notes

- The move into this repository is finished: the old repositories are archived and their addresses redirect. [pktoy-move-plan.md](docs/pktoy-move-plan.md) still says "In progress", and its boxes are open.
- This repository and `pkkuhn-mental` both use pkcore 0.30. Move them together, or `games/mental` does not compile.
- The Kuhn half of the lab specs is open in bower, `docs/EPIC-31_Lab_Specs.md`. It is not tracked here.
- The open checkboxes in `docs/kuhn/deconstruct/` and `docs/leduc/deconstruct/` are steps for someone who rebuilds the app. They are not work for this repository.
