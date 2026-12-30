# pktoy-kuhn in plain words

> A front door to this folder for anyone who has not read pktoy-kuhn's code or its
> design documents.
>
> - The DECON epics and the vectors are the precise version.
> - This page tells the same story without the precision, then defines the words the
>   epics lean on.
> - Go to [`MANIFEST.md`](MANIFEST.md) once this page makes sense.

## What pktoy-kuhn is

- A website for learning **Kuhn poker**, the smallest poker game worth studying.
- The deck has three cards: Jack, Queen, King. There is one bet, of one chip.
- The site has two pages:
  - the **trainer**, where you play against an AI that never makes a mistake;
  - the **math page**, with seven short lessons that show why its odds are right.
- The game is tiny, but it already needs bluffing. That makes it a good place to learn how
  poker math works.

## What this folder adds

It takes the site apart into 8 pieces. For each one it gives:

1. the rules that any version must follow;
2. a tour of the code that follows them here;
3. **golden vectors**: questions and answers taken from the running program.

The [neutral pack](../neutral/MANIFEST.md) next door has the same rules and vectors without the
code. Use it to rebuild the site in another language.

## One hand, start to finish

You sit as P0. The hand is the case `P0-JK-check-bet-fold` in [`hands.json`](vectors/hand-flow/hands.json).

**The deal ([DECON-01](DECON-01_Game_Rules_And_Tree.md))**

- One random number picks one of six deals. This one is JK: you get the Jack and the AI gets the
  King.
- You each paid 1 chip, so the pot is 2.
- Your legal actions are Check and Bet.

**The odds ([DECON-02](DECON-02_Equilibrium_Family.md))**

- Alpha starts at 0.333. Perfect play bets your Jack 33.3% of the time, as a bluff.
- With a King after a check, the AI always bets.

**The table ([DECON-05](DECON-05_Trainer_Hand_Flow.md))**

- You press Check. The page says `Opponent is thinking…`.
- After 700 ms the AI bets. The pot is 3, and the page says `Opponent bets. Your turn.`
- You press Fold. The hand is over at once: `You lose 1 chip.` The King is turned over.

**The panels ([DECON-06](DECON-06_Trainer_Study_Panels.md))**

- When you checked, `Your GTO line` showed `Check 66.7%` and `Bet 33.3%`.
- When the AI bet, `AI Strategy` showed `Bet 100.0%`. Look closely: only a King bets every time.
  The panel told you its card *before* you chose to fold ([SD-11](DECON-06_Trainer_Study_Panels.md#sd-11)).

**The score ([DECON-03](DECON-03_Scoring_Strategies.md))**

- Was the fold right? The scorer says a call there is worth −2 and a fold is worth −1. It was.
- Over many hands, perfect play still costs P0 1/18 of a chip per hand. That is the price of
  acting first.

**The lessons ([DECON-07](DECON-07_Lessons_1_To_5.md))**

- Lesson 3 explains why your Jack may bluff: one bluff for every three value bets.
- Lesson 5 shows that you may bluff less, or never, and still be perfect.

**The learner ([DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-08](DECON-08_Lessons_6_To_7.md))**

- Lesson 7 starts a computer that knows only the rules. After 10,000 steps it has found almost
  the same odds by itself.

## A leak, start to finish

A second example, from lesson 6 ([DECON-08](DECON-08_Lessons_6_To_7.md)). It is the preset `P1’s Queen never calls` in
[`leaks.json`](vectors/lessons-6-to-7/leaks.json).

- Both players start perfect. Then P1's Queen stops calling bets.
- What P1 earns today does not change: +0.0556, as before.
- But P0 *could* now earn +0.1111, so P0 is missing 0.1667. That is the gap.
- The advice says how: always bet the Jack, never bet the King.
- The trap: "it costs nothing" and "it is safe" are different things.

## The words

| Word | What it means here |
|---|---|
| **P0**, **P1** | The two players. P0 always acts first |
| **History** | The actions so far in this hand, such as `Check, Bet` |
| **Spot** | One deal at one history. There are 24 |
| **Decision** (information set) | One card at one history: all that a player can see. There are 12 |
| **Active**, **passive** | Bet and Call are active. Check and Fold are passive |
| **Plan** (mix, strategy) | 12 chances, one for each decision, of taking the active action |
| **Alpha** | How often P0 opens a Jack with a bet. From 0 to 1/3 |
| **Nash equilibrium** | A pair of plans where nobody can do better by changing alone. The site also says "perfect play" and "GTO" |
| **Value** | Average chips per hand |
| **Best reply** | The plan that earns the most against the other player's plan |
| **Gap** (NashConv) | What both players are missing, added up. Zero at an equilibrium |
| **Exploitability** | Careful: the trainer uses it for the whole gap, the scorer for half ([SD-05](DECON-03_Scoring_Strategies.md#sd-05)) |
| **Leak** | A mistake that the other player can use |
| **Indifferent** | Two actions earn the same |
| **Regret** | A running total of how much better an action would have done |
| **CFR** | Counterfactual regret minimization: learning by self-play from regrets |
| **Engine** | The part that knows the rules and does the math. Here it is `pkcore`, compiled to WebAssembly |
| **DECON** | One of the 8 documents in this folder |
| **Golden vector** | A file with real answers from the original program |
| **Normative**, **informative** | Must be matched; is only there to help |
| **Spec decision** (SD) | A place where the original was unclear or odd, and what this pack decided |
| **EPIC-WEB** | The project's own design documents, in `docs/` |

## How to read a DECON epic

- **In plain words**: the story, for everyone.
- **Context**: what the piece is and what it leaves out.
- **Status**: always `Planned`, because it describes work for a rebuild.
- **Goals**: what the piece is for.
- **Scope**: the numbered rules. This is the contract.
- **Domain map**: which vector file proves which rule.
- **Design**: a sketch, and why the rules are what they are.
- **How pktoy-kuhn does it**: a tour of the code.
- **Perspectives**: who may do what.
- **Work Items** and **Test Plan**: an order to build it in, and what to check.
- **Not specified**: what you are free to choose.
- **Spec decisions**: the odd cases.
- **Verification** and **Dependencies**: when you are done, and what comes first.
- **Code references**: links to the exact lines.

## Where to go next

- [`MANIFEST.md`](MANIFEST.md): the index. Reading order, coverage, out of scope, and every spec
  decision in one table.
- [`vectors/README.md`](vectors/README.md): how the vector files are laid out and how to use them.
- [`APPENDIX_Engineering_Constraints.md`](APPENDIX_Engineering_Constraints.md): how the original was
  built and tested.
- [`EPIC-WEB-05`](../../../EPIC-WEB-05_Learn_The_Math.md): the original design of the math page.
