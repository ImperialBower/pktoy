# Leduc hold'em

The words of the methods page (`www/leduc/methods.html`). Each line that starts
with `>` must be on the page as it is here. A browser test checks that, so change
both together. The seven lessons (`www/leduc/math.html`) have their words in their
HTML.

## How a computer solves Leduc

> A computer can learn this game from the rules alone. It plays against itself, and changes its plan after each step. Run each method, and watch its mistakes get smaller.

> The gap says how far a plan is from perfect. It is what P0 could win with the best answer to the plan, plus what P1 could win, in chips a hand. A perfect plan has a gap of 0.

## CFR

> Start with one decision. After a hand, you can ask: how much more would another action have earned? That number is the regret of the action. Add it up over many hands, and you see which action you should have taken more often. Regret matching is the rule that uses it: share your play between the actions with a total above 0, and give more to a larger total.

> Poker has many decisions, and you cannot see the other card. So CFR gives each decision its own list of regrets. It weighs a decision by how likely the cards and the other player make it, as if you had tried to get there. That “as if” is the word counterfactual. CFR is short for counterfactual regret minimization.

> Why does it work? In a game for two, where one player wins what the other loses, there is a proof. If the regret per step of both players goes to 0, their average plans go to a Nash equilibrium. That is a pair of plans where neither player can win more with a change. On this page, “perfect” means that.

> Take a guess first. One computer runs 10 steps, and another runs 100. How much smaller is the gap after 100 steps?

The answer is about 5 times: 1.8540 after 10 steps, and 0.3461 after 100.

> In each step, the computer plays all 30 deals, every public card and every betting line. Then it changes the plan of both players at once.

> The next plan keeps swinging, because each player keeps answering the other. The average evens out the swings, so the average is the plan to keep. The proof gives a limit on the gap, and with 10 times the steps that limit gets only about 3 times smaller. Here, CFR did better than its promise. But it never forgets: a mistake from step 1 counts as much as a mistake from step 100. That is one reason why it needs many steps.

## CFR+

> Regret matching does not play an action with a total below 0. But plain CFR goes on counting below 0. So a bad start can put an action deep in debt. If the action becomes good later, it must first pay back all of that debt.

> CFR+ is CFR with three small changes. First, it forgets debts: after each step, it sets every total below 0 back to 0. Second, later plans count more in the average, because the early plans were poor. Third, the players take turns: P0 changes first, and then P1 learns against the new plan of P0.

> The proof still holds, so the average plan still goes to an equilibrium. The proof does not promise that CFR+ is faster than CFR. But in real games it is often much faster.

> Take a guess first. An action has looked bad for a long time, and in plain CFR its total regret is −30. Now it becomes good, and gains 1 in each step. How many steps does CFR+ need before it plays the action again?

The answer is 1 step. Plain CFR needs more than 30.

> A step plays the whole game, as in CFR. But it does so twice, once for each player.

> Look at “Fold” with the King. After 100 steps, plain CFR has a large debt there, and CFR+ has 0. In the average, the plan of step 100 counts 100 times, and the plan of step 1 counts once. With the three changes, even the next plan gets close to perfect. In plain CFR it does not.

## DCFR

> The first regrets come from plans that were almost random. They teach you how to beat a player who does not play like that any more. Plain CFR keeps these old lessons for ever, and they hold it back.

> To discount is to make smaller. DCFR is short for discounted CFR. After each step, it multiplies every total by a number below 1. So a regret counts less and less as it gets older. Three settings say how fast that goes: one for totals above 0, one for debts, and one for old plans in the average.

> The other two methods are the ends of this idea. A method that never forgets is plain CFR. A method that forgets every debt at once does what CFR+ does. With the settings below, the proof still holds: the average plan goes to an equilibrium.

> Take a guess first. After 100 steps, plain CFR has a total regret of −30.17 for a fold with a King after a bet. What total does DCFR have?

The answer is about −0.4.

> A step plays the whole game twice, once for each player, as in CFR+. Then it moves every total closer to 0.

> A total below 0 is cut in half after each step, so an old debt is soon almost gone. A total above 0 loses half after step 1, but only about one part in 1,000 after step 100. In the average, later plans count more than in CFR+: the plan of step 100 counts 10,000 times as much as the plan of step 1. The players take turns, as in CFR+.

## Fictitious Play

> This is one of the oldest ideas for learning a game. George Brown described it in 1951, long before CFR. Each player thinks: the other will play as they have played so far, on average. What is my best answer to that? Then both play their answer, both averages change a little, and they ask again.

> A best answer is the plan that wins the most against a plan that you know. It is also the test for an equilibrium: there, each plan is already a best answer to the other. So if the averages settle, they have settled on an equilibrium.

> Do they settle? Julia Robinson proved it in the same year, for games where two players play and one wins what the other loses. The method needs no regrets. It only has to find best answers and count them.

> Take a guess first. P1 holds a King and faces a bet. P1 can fold, call or raise. The computer finds the best answer to how P0 has played so far. How many of the three actions does that answer use?

The answer is only one.

> In each step, each player finds the best answer to the average plan of the other. Then both add their answer to their own average.

> The answer never mixes: it takes one action at each decision, every time. So the answer alone is easy to beat. But the best answer changes from step to step, and the average of the answers does mix. That average gets close to perfect, slowly: after 1,000 steps, one more answer changes it by only about one part in 1,000.

## External-sampling MCCFR

> Plain CFR goes through the whole game in every step. For a toy game that is easy. Full-size poker has so many states that even one step is too much.

> Think of a poll. You do not ask everybody. You ask some people at random, and the result is close. Monte Carlo methods do the same with random numbers. Monte Carlo CFR, or MCCFR, plays a small random part of the game in each step, and guesses the regrets from that part.

> Which part? “External” means everything outside the player who learns: the cards and the other player. Those are picked at random. The player who learns still tries every action. Each guess is rough, but it is right on average, so the errors even out. The average plan still goes to an equilibrium, unless you are very, very unlucky.

> Take a guess first. A state is one moment of one hand. One step of plain CFR goes through all 9,451 states of the game. About how many does one step of external sampling go through?

The answer is about 40.

> In each step, the computer makes two walks through the game, one for each player. The cards are dealt at random, once in each walk.

> A step is very small, so you need many of them. Luck matters too: another seed gives another gap. But the computer never had to go through the whole game in one step. This is how it can learn a game that is too big to play in full, even once.
