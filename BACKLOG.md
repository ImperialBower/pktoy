# Backlog

> Written by the `/backlog` skill on 2026-12-28 at `cf603e2` of pktoy-leduc, which has since moved
> here. Items tagged 🤖
> are machine suggestions.

## EPICs / Features

- [ ] **EPIC-170: Four Ways to Walk the Tree** — Planned, 0 of 23 steps done. A third page, with six lessons on how much of the game a solver must play. ([EPIC-170](docs/EPIC-170_Four_Ways_To_Walk.md))
  - **Blocked:** step 0a needs a pkcore release with EPIC-141, which is Planned. The solver lessons need it.
  - **Can start now:** step 0b, move the shared page helpers from `www/leduc/math.js` to `www/shared/` (the same work as Task 8 of the [move plan](docs/pktoy-move-plan.md)); and step 0c, add the `leduc-walks` Playwright project.
  - **Deferred:** the race on a longer deck. It needs pkcore EPIC-140, which is Planned.

## Bugs, refactors, GitHub issues

None tracked by a person.

## 🤖 Tech debt

8 suggestions in [docs/TECHNICAL_DEBT.md](docs/TECHNICAL_DEBT.md). First three:

- [ ] 🤖 No `--locked` on Cargo commands (`Makefile`)
- [ ] 🤖 A failed training run leaves old numbers on screen (`www/leduc/index.html:913`)
- [ ] 🤖 The Leduc version test checks only the shape (`tests/leduc/game.spec.ts:157`)

## Notes

- The open checkboxes in `docs/leduc/deconstruct/` are steps for someone who rebuilds this app. They are not work for this repository.
