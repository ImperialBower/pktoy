# The three-card cycle

The words of the two pages: the game (`www/cycle/index.html`), then the lessons
(`www/cycle/math.html`). Each line that starts with `>` must be on the site as it is
here. A browser test checks that, so change both together.

## The game

> Rock-paper-scissors with three cards. Play it against someone with a habit, someone who learns, or the best plan there is.

> They play one card in two of every three rounds. Find it, and play the card that beats it.

> They start with equal shares, and learn from every card you play. If you have a habit, they find it.

> They play the best plan for this prize. On average, each of your cards earns 0 against it. You can only be lucky or unlucky.

## The lessons

> Rock-paper-scissors with three cards. This small game shows why a good player must be unpredictable, and how a player can measure a mistake. Move the controls and see.

## The rules

> Each of the two players holds three cards: rock, paper and scissors.

> Both play one card face down. Then both cards are turned up.

> Paper beats rock. Scissors beats paper. Rock beats scissors.

> The loser pays the winner 1 chip. If the cards are equal, nobody pays.

> In lessons 2 to 5, one win pays more: when rock beats scissors. That is the prize.

## Lesson 1: Why be unpredictable?

> Take a guess first. You play rock in half of the rounds, and paper and scissors in a quarter each. The other player knows this. How many chips can they win from you in an average round?

The answer is 1/4.

> A plan says how often you play each card. The other player can learn your plan, but not your next card. If you have a habit, one of their cards wins from it. Only equal shares leave them nothing to use: each of their cards earns 0. Equal shares do not win chips from anybody. But nobody can win chips from them.

## Lesson 2: What if one win pays more?

> Take a guess first. When rock beats scissors, it now wins 2 chips. The other wins still pay 1. Which card should you play most?

The answer is paper.

> Rock is the card that wins the prize, so you may want to play it more. But the other player can see that coming, and paper beats rock. Scissors is now a risk, because it can lose the prize. So the best plan is to play paper more, and rock and scissors less. The bigger the prize, the more you play paper, the card that never wins it.

## Lesson 3: What is regret?

> Take a guess first. The prize is 2. You play scissors, they play rock, and you lose 2 chips. How many chips better off would you be with paper?

The answer is 3.

> Regret is what a card would have earned, minus what you did earn. The card you played always has a regret of 0. Above 0, the card would have been better. Below 0, it would have been worse. One round tells you little, because they may play another card next time. But if you add up the regrets of many rounds, they show you which card to play more. Poker programs learn this way.

## Lesson 4: How do regrets make a plan?

> Take a guess first. After some rounds, your regrets add up to 2 for rock, 3 for paper and 0 for scissors. How often should you play paper in the next rounds?

The answer is 3 rounds in 5.

> Add up the regrets of each card. The more regret a card has, the more you play it next. If its total is below 0, count it as 0 and do not play it for now. If no total is above 0, play all three equally. This rule is called regret matching. It never asks what the other player’s habit is. The regrets find the card that beats it.

## Lesson 5: Let it learn

> Take a guess first. Two copies of a computer player have learned from each other for 1,000 steps. Which plan is harder to beat?

The answer is the average of all its plans.

> When one copy plays a card more, the other copy learns to beat it, so the first copy must change again. That is why the next plan keeps swinging. The average of all the plans evens out the swings, and it moves to the best plan. Not every step helps: with a prize of 2, the average is easier to beat after step 2 than after step 1. So when a poker program has finished learning, it plays its average plan and not its last one.
