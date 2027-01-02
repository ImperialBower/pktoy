# How much must a computer play?

The words of the walks page (`www/leduc/walks.html`). Each line that starts with
`>` must be on the page as it is here. A browser test checks that, so change both
together.

> A computer learns poker by playing against itself. It can play the whole game in every step, or only a small part of it. See what each way leaves out, what that saves, and what it costs.

## Must it play every hand?

> Take a guess first. A walk is one trip through the game that changes the plan of one player. Each player has 144 decisions. How many of them does one walk of plain CFR change?

The answer: all 144.

> Plain CFR plays everything: all 30 deals, every public card and every betting line. So each walk learns something about every decision. But it also pays for every state, in every walk.

> Leduc has only 9,451 states, so a computer can do this many times in a second. Real poker has far too many. So the other methods on this page leave something out.

## Turn one card

> Take a guess first. This walk plays all 30 deals and every betting line, but it turns only one of the three public ranks. How much of the game does it play?

The answer: a bit more than a third.

> The walk picks the public card at random, and plays everything else. It is more than a third of the game, because round one comes before the public card, and the walk plays all of round one.

> Kuhn poker has no public card. So there is nothing to leave out, and the method is plain CFR.

## Deal one hand

> Take a guess first. This walk sees only one deal, so it gets each regret wrong. You do 1,000 of these walks, and take the mean. What do you get?

The answer: close to the number of the full walk.

> Each walk deals one hand and turns one card. Then it plays every betting line for both players. It is about 100 times cheaper than the full walk.

> The price is noise. In most walks P0 does not hold the card you picked, so that walk says 0. In the others, the number is too large or too small. But the errors even out: the mean of many walks goes to the number of the full walk.

## Play one hand

> Take a guess first. This walk plays one hand from start to end, and takes one action at each turn. How many states does it enter?

The answer: about 7.

> This is the smallest walk there is: one deal, one betting line, and about 2 decisions changed. If a player folds early, there is not even a public card.

> The walk must sometimes try an action that looks bad. Without that, an action that looked bad once is never tried again. So the player who learns explores. But a hand that comes up rarely must count a lot, to be right on average. So some changes are very large, and the plan jumps.

> There is one method between lesson 3 and this one. It deals one hand, and the player who learns tries every action, but the other player gives only one reply at each turn. We call it “one reply”. The papers call it external sampling.

## Which one is fastest?

> Take a guess first. All five methods may visit 10,000,000 states. Which one has the smallest gap at the end?

The answer comes from the race. It is not typed in.

> Early, the small walks lead. They have changed the plan many times before plain CFR has finished its first steps. Late, plain CFR leads, because it has no noise. So on a small game, patience wins.

> Do not take that as a rule for big games. With 13 ranks in place of 3, all three methods that deal one hand were still ahead of plain CFR after 1,000,000,000 states. We measured that outside this page.

> “Turn one card” is last when you count states. Count public states, and it moves up to second. Lesson 6 says why that way of counting matters.

## Why does real poker turn one card?

> Take a guess first. In Texas hold’em each player gets two cards. How many different pairs of hands can two players have?

The answer: about 1.6 million.

> “Turn one card” plays every pair of hands. If a computer takes the pairs one at a time, it pays for each pair. But at one public state, it can handle all the hands of a player together, as one long list. Then it pays for the hands, and not for the pairs.

> In Leduc that saves little. In hold’em it saves a lot. This is why the cost in public states is the one to watch when the game gets big. The people who made the method tested it on larger games, and there it was faster by the clock.

> So no method is the best one everywhere. Ask what a walk leaves out, what it pays for, and how big the game is.
