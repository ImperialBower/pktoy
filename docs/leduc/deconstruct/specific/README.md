# pktoy-leduc in plain words

> A front door to this folder for anyone who has not read pktoy-leduc's code or its
> design documents.
>
> - The DECON epics and the vectors are the precise version.
> - This page tells the same story without the precision, then defines the words the
>   epics lean on.
> - Go to [`MANIFEST.md`](MANIFEST.md) once this page makes sense.

## What pktoy-leduc is

- A website for learning **Leduc hold'em**, a small poker game made for research.
- The deck has six cards: two Jacks, two Queens, two Kings. There are two rounds of betting, and
  one public card between them.
- The site has two pages:
  - the **trainer**, where you play against an AI, and can train a better one while you watch;
  - the **math page**, with seven short lessons that show why good play looks the way it does.
- Its smaller sister, pktoy-kuhn, does the same for Kuhn poker. Kuhn can be solved with a pencil. Leduc
  cannot, so here the computer has to learn.

## What this folder adds

It takes the site apart into 8 pieces. For each one it gives:

1. the rules that any version must follow;
2. a tour of the code that follows them here;
3. **golden vectors**: questions and answers taken from the running program.

The [neutral pack](../neutral/MANIFEST.md) next door has the same rules and vectors without the
code. Use it to rebuild the site in another language.

## One hand, start to finish

You sit as P0. The AI plays the plan that was trained for 400 steps. The hand is `a Jack that bets` in
[`trained-play.json`](vectors/panels/trained-play.json).

**The deal ([DECON-01](DECON-01_Game_Rules_And_Tree.md))**

- One random number picks one of 30 deals. This one is JQ: you get a Jack and the AI gets a Queen.
- You each paid 1 chip, so the pot is 2.
- Your legal actions are Check and Bet. A bet in round one is 2 chips.

**The bluff ([DECON-05](DECON-05_Trainer_Hand_Flow.md), [DECON-06](DECON-06_Trainer_Panels_And_Training.md))**

- You press Bet. A Jack is the worst card, so this is a bluff.
- A hint appears: the trained plan would check 92.6% of the time and bet 7.4%. It came *after* your
  choice, so the choice was yours.

**The answer ([DECON-02](DECON-02_Strategies_And_Opponents.md))**

- The AI thinks for 700 ms. Then it looks up its row for "a Queen that faces a bet": fold 0.3%, call
  62.2%, raise 37.5%. A random number picks the raise.
- You now face a raise. You can fold or call. There is no second raise.

**Was the call right? ([DECON-03](DECON-03_Scoring_Strategies.md), [DECON-08](DECON-08_Lessons_4_To_7.md))**

- You call. The pot is 10.
- Lesson 4 can check that. For a Jack that bet and was raised, a fold is worth −3.00 and a call −1.89. Both
  lose, but the call loses less.
- It says something about the bluff too. At the start, checking a Jack and betting it are both worth −0.84.
  That is why a good plan may do both.

**The public card ([DECON-01](DECON-01_Game_Rules_And_Tree.md))**

- After 500 ms the public card turns up: a Jack. You have a pair, and nothing can beat you now.
- A bet in round two is 4 chips. You bet. The AI folds.
- `You win 5 chips!` That is what the AI put in, its first chip included.

**Where the plan came from ([DECON-04](DECON-04_Learning_By_Self_Play.md))**

- Nobody told the AI how to play. It played every deal against itself 400 times, and each time it did more of
  what it regretted not doing.
- After 1 step, the best possible opponent would win 2.37 chips a hand from it. After 400 steps, 0.0012.

**The lessons ([DECON-07](DECON-07_Lessons_1_To_3.md))**

- Lesson 2 explains your lucky card: a lower card beats a higher one 1 time in 4 if nobody folds.

## A leak, start to finish

A second example, from lesson 6 ([DECON-08](DECON-08_Lessons_4_To_7.md)). It is the first bad habit in [`lesson-6-leaks.json`](vectors/lessons-4-to-7/lesson-6-leaks.json).

- Both players start with a plan that is close to perfect. Then P0's Jack stops bluffing in round one.
- What P0 earns today does not change: −0.0856, as before.
- But P1 *could* now earn +0.2336, so P1 is missing 0.1480. That is almost all of the gap.
- Why? When a Jack never bets, each bet says "I am strong", and P1 can fold to it.
- The trap: "it costs nothing" and "it is safe" are different things.

## The words

| Word | What it means here |
|---|---|
| **P0**, **P1** | The two players. P0 acts first in both rounds |
| **Public card** | The card that turns up after round one. Both players use it |
| **Pair** | Your card matches the public card. It beats everything else |
| **History** | The actions so far, round by round, such as `Bet, Call` |
| **Spot** | One point in the game with both cards seen. There are 3,780. In the grid and the lessons, it means one point in the betting of a round |
| **Decision** (information set) | All that a player can see: own card, public card, betting. There are 288 |
| **Plan** (strategy) | 288 rows, one for each decision, with a chance for each action |
| **Nash equilibrium** | A pair of plans where nobody can do better by changing alone. The site also says "perfect play" |
| **Value** | Average chips per hand |
| **Best reply** (best response) | The plan that earns the most against the other player's plan |
| **Gap** (NashConv) | What both players are missing, added up. Zero at an equilibrium. The math page shows it |
| **Exploitability** | Half of the gap. The trainer shows it ([SD-05](DECON-03_Scoring_Strategies.md#sd-05)) |
| **Leak** | A habit that the other player can use |
| **Regret** | A running total of how much better an action would have done |
| **CFR** | Counterfactual regret minimization: learning by self-play from regrets |
| **CFR+** | The same with three small changes. It learns much faster, and the trainer uses it |
| **Step** (iteration) | One time through the whole game by a learner |
| **Draw** | A random number from 0 to 1 that picks a card or an action |
| **Engine** | The part that knows the rules and does the math. Here it is `pkcore`, compiled to WebAssembly |
| **DECON** | One of the 8 documents in this folder |
| **Golden vector** | A file with real answers from the original program |
| **Normative**, **informative** | Must be matched; is only there to help |
| **Spec decision** (SD) | A place where the original was unclear or odd, and what this pack decided |
| **EPIC-127a** | The trainer's design document, in the pkcore repo |

## How to read a DECON epic

- **In plain words**: the story, for everyone.
- **Context**: what the piece is and what it leaves out.
- **Status**: always `Planned`, because it describes work for a rebuild.
- **Goals**: what the piece is for.
- **Scope**: the numbered rules. This is the contract.
- **Domain map**: which vector file proves which rule.
- **Design**: a sketch, and why the rules are what they are.
- **How pktoy-leduc does it**: a tour of the code.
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
