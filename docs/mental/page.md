# Kuhn with no dealer

The words of the Play page (`www/mental/index.html`). Each line that starts
with `>` must be on the page as it is here. A browser test checks that, so
change both together.

## The page

> Two players play one hand of Kuhn poker, and nobody deals. Each seat makes a key, shuffles the masked deck and proves its work. This page plays both seats and shows each number.

> These numbers are a toy. They are not safe. Never use them for real stakes.

## The five steps

> Each seat makes a secret and a public key, and proves that it knows the secret. The joint key is the two public keys multiplied. Nobody knows its secret.

> The deck starts open: J, Q, K. Each seat in turn shuffles it and masks each card again under the joint key, with a proof that no card was changed.

> To open your card, you need a token from each seat. The other seat sends its token with a proof, and you add your own in private. Slot 2 gets no token, so nobody ever sees that card.

> The betting is plain Kuhn poker. It needs no cards.

> After a fold, no card is shown. If nobody folds, each seat shows its own token, and then everyone can open both cards.
