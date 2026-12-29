# Leduc hold'em

The words of the methods page (`www/leduc/methods.html`). Each line that starts
with `>` must be on the page as it is here. A browser test checks that, so change
both together. The seven lessons (`www/leduc/math.html`) have their words in their
HTML.

## How a computer solves Leduc

> A computer can learn this game from the rules alone. It plays against itself, and changes its plan after each step. Run each method, and watch its mistakes get smaller.

> The gap says how far a plan is from perfect. It is what P0 could win with the best answer to the plan, plus what P1 could win, in chips a hand. A perfect plan has a gap of 0.

## CFR

> Take a guess first. One computer runs 10 steps, and another runs 100. How much smaller is the gap after 100 steps?

The answer is about 5 times: 1.8540 after 10 steps, and 0.3461 after 100.

> In each step, the computer plays all 30 deals, every public card and every betting line. Then it changes the plan of both players at once.

> CFR is short for counterfactual regret minimization. It gives each decision its own list of regrets, one for each action. After each step it adds to the lists: how much more would this action have earned here? The next plan takes the actions with the most regret most often. That plan keeps swinging, because each player keeps answering the other. The average of all the plans evens out the swings, so the average is the plan to keep. CFR never forgets: a mistake from step 1 counts as much as a mistake from step 100. That is one reason why it needs many steps.

## CFR+

> Take a guess first. An action has looked bad for a long time, and in plain CFR its total regret is −30. Now it becomes good, and gains 1 in each step. How many steps does CFR+ need before it plays the action again?

The answer is 1 step. Plain CFR needs more than 30.

> A step plays the whole game, as in CFR. But it does so twice, once for each player.

> CFR+ is CFR with three small changes. First, it forgets debts: after each step, it sets every total regret below 0 back to 0. So an action that becomes good is played again at once. Second, later plans count more in the average: the plan of step 100 counts 100 times, and the plan of step 1 counts once. So the poor early plans fade. Third, the players take turns: P0 changes first, and then P1 learns against the new plan of P0. With these changes, even the next plan gets close to perfect.

## DCFR

> Take a guess first. After 100 steps, plain CFR has a total regret of −30.17 for a fold with a King after a bet. What total does DCFR have?

The answer is about −0.4.

> A step plays the whole game twice, once for each player, as in CFR+. Then it moves every total closer to 0.

> DCFR is short for discounted CFR. The early plans were poor, so the lessons from them are poor too. CFR keeps them for ever. DCFR lets them fade: after each step, it multiplies every total by a number below 1. A total below 0 is cut in half each time, so an old debt is soon almost gone. A total above 0 loses half after step 1, but only about one part in 1,000 after step 100. In the average, later plans count more than in CFR+: the plan of step 100 counts 10,000 times as much as the plan of step 1. The players take turns, as in CFR+.

## Fictitious Play

> Take a guess first. P1 holds a King and faces a bet. P1 can fold, call or raise. The computer finds the best answer to how P0 has played so far. How many of the three actions does that answer use?

The answer is only one.

> In each step, each player finds the best answer to the average plan of the other. Then both add their answer to their own average.

> Fictitious Play is from 1951, long before CFR. It keeps no regrets. Each player looks at everything the other has done so far, takes the average of it, and finds the best answer. The answer never mixes: it takes one action at each decision, every time. So the answer alone is easy to beat. But the best answer changes from step to step, and the average of the answers does mix. That average gets close to perfect, slowly: after 1,000 steps, one more answer changes it by only about one part in 1,000.

## External-sampling MCCFR

> Take a guess first. A state is one moment of one hand. One step of plain CFR goes through all 9,451 states of the game. About how many does one step of external sampling go through?

The answer is about 40.

> In each step, the computer makes two walks through the game, one for each player. The cards are dealt at random, once in each walk.

> External sampling is one kind of Monte Carlo CFR, or MCCFR. Monte Carlo means that it uses random numbers. In a walk, one player learns. That player tries every action. The other player takes only one, at random, as their plan says. So a step is very small, and its regrets are only a rough guess. But the errors go both ways, and over many steps they even out. Luck still matters: another seed gives another gap. This is how a computer can learn a game that is too big to play in full, even once.
