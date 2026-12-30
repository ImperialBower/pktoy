# Goal

**A reader can open a fourth game on the site, "Kuhn with no dealer", play a hand that no dealer deals, and learn in six short lessons how the cards stay secret and fair.**

Why: the site teaches how a solver plays poker. It does not teach how two
players can deal cards with no dealer to trust. `pkkuhn-mental` has that
math as a study crate, but only people who write Rust can see it.

Set: 2026-12-29. The goal before this one (five ways to solve Leduc) is shown.

## Deliverables

Each Run step starts with `make serve`. "Play" is
`http://localhost:8080/mental/` and "Lessons" is
`http://localhost:8080/mental/math.html` (both new). The toy numbers are
P = 467, Q = 233, G = 4.

| ID | Deliverable | Show | Status |
|---|---|---|---|
| D-1 | The game is on the home page, and Play runs **one whole hand with no dealer** | Run (new): on `/`, follow "Kuhn with no dealer". Set seed 2026. Play Check, Bet, Call.<br>See: joint key `163`, seat 0 holds K, seat 1 holds Q, slot 2 "never opened", payoff `[2, -2]`, and a warning that the numbers are a toy and not safe. Then Bet, Fold shows no card | shown 2026-12-29 35a3242 |
| D-2 | Lesson 1, **Why not trust a dealer?** | Run (new): in Lesson 1, choose the cheating dealer. Play Bet, Call.<br>See: seat 0 holds J, seat 1 holds K, payoff `[-2, 2]`, and the dealer names the card not dealt (Q) | todo |
| D-3 | Lesson 2, **A lock made of numbers**: a public key, and why a small one breaks | Run (new): in Lesson 2, set the secret to 7.<br>See: public key `39`, and the search gives the secret `7` back | todo |
| D-4 | Lesson 3, **Hide a card**: mask, mask again, unmask | Run (new): in Lesson 3, move the cards with "mask again" off, then on.<br>See: off, the page names the new order from the public numbers. On, no masked card is equal to an old one, and unmask gives the same card | todo |
| D-5 | Lesson 4, **Two keys, one lock**: a joint key and reveal tokens | Run (new): in Lesson 4, open a card with one token, then with two.<br>See: one token gives no card. Two tokens give the card. Slot 2 gets no token and stays shut | todo |
| D-6 | Lesson 5, **Prove it**: a proof of a key stops a false key | Run (new): in Lesson 5, make the false key with proofs off, then on.<br>See: off, the attacker opens the King alone. On, the false key fails all `232` challenges | todo |
| D-7 | Lesson 6, **Was the shuffle fair?** | Run (new): in Lesson 6, let the cheater turn the J into a K, 400 times, with 1 round, then 40.<br>See: 1 round, the cheater passes between 140 and 260 times. 40 rounds, `0` times | todo |

Status is `todo`, `doing`, or `shown <YYYY-MM-DD> <short commit>`.

The D-1 numbers are from `cargo run --example kuhn_hand --features solutions`
in pkkuhn-mental at `d98f500`, not from a browser. If the pin moves, or the
browser gives other numbers, measure again.

## Not goals

- No cryptography code in this repo. pkkuhn-mental knows, the shim passes, the page draws.
- No real curve: no module 9, no `real` feature, no arkworks.
- No play between two computers, no network, no stakes. One page plays both seats.
- No fill-in code exercises on the site. Those stay in pkkuhn-mental.
- No change to the cycle, Kuhn or Leduc pages. The home page gets one new entry.
- No threads in the browser build, and nothing from another origin.

## Assumptions

- The folder and URL name is `mental`. The title is "Kuhn with no dealer".
- Six lessons, not seven. Fiat–Shamir (module 6) is a part of Lesson 5. Module 8 is the Play page.
- pktoy takes pkkuhn-mental as a git dependency at a fixed commit, with `solutions` on.
- pkkuhn-mental is on pkcore 0.27 from `d98f500`, so the page carries one pkcore.

## For agents

1. Before you start a task, name the deliverable it serves (`D-n`). If it
   serves none, say so and ask before you do it.
2. Unless told otherwise, work on the first deliverable that is not `shown`.
3. A deliverable is done only when its Run step gives its See result. Check
   it with `/showme D-n`. Passing tests are not enough.
4. Do not do things in "Not goals". If one of them blocks you, stop and say so.
5. Do not edit the Goal, the Deliverables text, or Not goals. Propose the
   change to the developer.
