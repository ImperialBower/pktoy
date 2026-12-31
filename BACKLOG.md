# Backlog

> Written by the `/backlog` skill on 2026-12-30 at `eac3e86`. Items tagged 🤖
> are machine suggestions.

## Current goal

**A reader can open a fourth game, "Kuhn with no dealer", play a hand that no dealer deals, and learn in six short lessons how the cards stay secret and fair.** ([GOALS.md](docs/GOALS.md))

- D-1 Play one whole hand with no dealer: done 2026-12-29
- D-2 Lesson 1, Why not trust a dealer?: done 2026-12-30
- D-3 Lesson 2, A lock made of numbers: done 2026-12-31
- D-4 Lesson 3, Hide a card: done 2026-12-31
- D-5 Lesson 4, Two keys, one lock: built 2026-12-31, still `todo` in the goal file
- D-6 Lesson 5, Prove it: todo
- D-7 Lesson 6, Was the shuffle fair?: todo

## EPICs / Features

- [ ] **Kuhn with no dealer: Lessons 5 and 6** (`D-6`, `D-7`) — No design or plan yet. The page they go on is there: `www/mental/math.html`, with Lessons 1 to 4.
- [ ] **EPIC-160: The Three-Card Cycle** — In progress. ([EPIC-160](docs/EPIC-160_The_Three_Card_Cycle.md))
  - **5c:** someone who knows no maths reads the lessons. This needs a person.
  - **5b:** the box is open, but the links are already in `www/kuhn/math.html` and `www/leduc/math.html`.
  - **5d:** update the Status table and pkdocs.
- [ ] **EPIC-WEB-05: Learn the Math** — Built, but exit criterion 5 is open: a person who knows only the rules reads lessons 1 to 4. ([EPIC-WEB-05](docs/EPIC-WEB-05_Learn_The_Math.md))
- [ ] **EPIC-170: Four Ways to Walk the Tree** — Planned, one step done (0b). ([EPIC-170](docs/EPIC-170_Four_Ways_To_Walk.md))
  - **Blocked:** step 0a needs a pkcore release with EPIC-141. That EPIC is Planned, and pkcore 0.28.0 does not have it.
  - **Can start now:** step 0c, add the `leduc-walks` Playwright project.
  - **Deferred:** the race on a longer deck. It needs pkcore EPIC-140, which is Planned.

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
- pkcore 0.28.0 is out. This repository pins 0.27.1. Move it together with `pkkuhn-mental`, so the page carries one pkcore.
- The Kuhn half of the lab specs is open in bower, `docs/EPIC-31_Lab_Specs.md`. It is not tracked here.
- The open checkboxes in `docs/kuhn/deconstruct/` and `docs/leduc/deconstruct/` are steps for someone who rebuilds the app. They are not work for this repository.
