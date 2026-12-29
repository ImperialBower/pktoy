# Leduc hold'em

The words of the methods page (`www/leduc/methods.html`). Each line that starts
with `>` must be on the page as it is here. A browser test checks that, so change
both together. The seven lessons (`www/leduc/math.html`) have their words in their
HTML.

## How a computer solves Leduc

> A computer can learn this game from the rules alone. It plays against itself, and changes its plan after each step. Run the method, and watch its mistakes get smaller.

> The gap says how far a plan is from perfect. It is what P0 could win with the best answer to the plan, plus what P1 could win, in chips a hand. A perfect plan has a gap of 0.

## CFR

> Take a guess first. One computer runs 10 steps, and another runs 100. How much smaller is the gap after 100 steps?

The answer is about 5 times: 1.8540 after 10 steps, and 0.3461 after 100.

> In each step, the computer plays all 30 deals, every public card and every betting line. Then it changes the plan of both players at once.

> CFR is short for counterfactual regret minimization. It gives each decision its own list of regrets, one for each action. After each step it adds to the lists: how much more would this action have earned here? The next plan takes the actions with the most regret most often. That plan keeps swinging, because each player keeps answering the other. The average of all the plans evens out the swings, so the average is the plan to keep. CFR never forgets: a mistake from step 1 counts as much as a mistake from step 100. That is one reason why it needs many steps.
