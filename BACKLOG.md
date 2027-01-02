# Backlog

> Written by the `/backlog` skill on 2027-01-02 at `2bd2141`. Items tagged 🤖
> are machine suggestions.

## Current goal

**Met on 2027-01-02.** All seven deliverables of "Kuhn with no dealer" (D-1 to D-7) are done. ([GOALS.md](docs/GOALS.md)) Nothing is parked now. Set the next goal with `/goal`.

## EPICs / Features

- [ ] **EPIC-160: The Three-Card Cycle** — In progress. ([EPIC-160](docs/EPIC-160_The_Three_Card_Cycle.md))
  - **5c:** someone who knows no maths reads the lessons. This needs a person.
  - **5b:** the box is open, but the links are already in `www/kuhn/math.html` and `www/leduc/math.html`.
  - **5d:** update the Status table and pkdocs.
- [ ] **EPIC-WEB-05: Learn the Math** — Built, but exit criterion 5 is open: a person who knows only the rules reads lessons 1 to 4. ([EPIC-WEB-05](docs/EPIC-WEB-05_Learn_The_Math.md))
- [ ] **EPIC-170: Four Ways to Walk the Tree** — Planned, two steps done (0a, 0b). ([EPIC-170](docs/EPIC-170_Four_Ways_To_Walk.md))
  - **Next:** step 0c, add the `leduc-walks` Playwright project. Nothing blocks it.
  - 🤖 **Check first:** `www/leduc/methods.html` came after this plan, and already teaches external sampling. The plan does not name that page. Decide what the new page still needs to teach.
  - 🤖 The Status table says the shared helpers are "Planned", but step 0b is done.
  - **Deferred:** the race on a longer deck. pkcore 0.31.0 has the game (`LadderRules::leduc().with_ranks(13)`). One choice is left: recorded runs or a smaller budget, because 10⁹ states is too many for a browser.
- [ ] 🤖 **A "change the rules" page** — The reader turns one dial (ranks, copies, board card, bet sizes, raise cap) and sees how hard the game is to solve. pkcore 0.31.0 has the parts: `LadderGame`, `GameSize`, `Matchup`, `Solvability`. Its [first results](https://github.com/ImperialBower/pkcore/blob/main/docs/EPIC-140_RESULTS.md) say that the board card and the raise cap make a game costly, and more ranks do not. Needs an EPIC.

## GitHub issues

None open. No open pull requests.

## 🤖 Tech debt

4 suggestions in [docs/TECHNICAL_DEBT.md](docs/TECHNICAL_DEBT.md):

- [ ] 🤖 No `--locked` on Cargo commands (`Makefile:23`)
- [ ] 🤖 The Leduc version test checks only the shape (`tests/leduc/game.spec.ts:157`)
- [ ] 🤖 `LAB_DRIVER` also replaces the `embedded` driver (`tests/leduc/lab.ts:60`)
- [ ] 🤖 The Leduc trainer copies shared helpers (`www/leduc/index.html:565`). The old goal parked this. It is free to start now.

## Notes

- 🤖 In `pkkuhn-mental`, `ShuffleCheater::attempt` (`src/m7_shuffle.rs:390`) always prepares for the same question: `rng.next_u64() >> 63` is always 0 with `ToyRng`, which gives 53 bits. The chance to pass is still one half for each round. A fix there changes the numbers of Lesson 6 here.
- The move into this repository is finished: the old repositories are archived and their addresses redirect. [pktoy-move-plan.md](docs/pktoy-move-plan.md) still says "In progress", and its boxes are open.
- This repository and `pkkuhn-mental` both use pkcore 0.31. Move them together, or `games/mental` does not compile.
- The Kuhn half of the lab specs is open in bower, `docs/EPIC-31_Lab_Specs.md`. It is not tracked here.
- The open checkboxes in `docs/kuhn/deconstruct/` and `docs/leduc/deconstruct/` are steps for someone who rebuilds the app. They are not work for this repository.
