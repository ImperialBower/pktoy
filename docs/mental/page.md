# Kuhn with no dealer

The words of the Play page (`www/mental/index.html`) and of the lessons page
(`www/mental/math.html`). Each line that starts with `>` must be on its page as
it is here. Browser tests check that, so change both together. A test reads one
`##` section for each page.

## The Play page

> Two players play one hand of Kuhn poker, and nobody deals. Each seat makes a key, shuffles the masked deck and proves its work. This page plays both seats and shows each number.

> These numbers are a toy. They are not safe. Never use them for real stakes.

### The five steps

> Each seat makes a secret and a public key, and proves that it knows the secret. The joint key is the two public keys multiplied. Nobody knows its secret.

> The deck starts open: J, Q, K. Each seat in turn shuffles it and masks each card again under the joint key, with a proof that no card was changed.

> To open your card, you need a token from each seat. The other seat sends its token with a proof, and you add your own in private. Slot 2 gets no token, so nobody ever sees that card.

> The betting is plain Kuhn poker. It needs no cards.

> After a fold, no card is shown. If nobody folds, each seat shows its own token, and then everyone can open both cards.

## The lessons page

> Two players want to play Kuhn poker, and there is no dealer that both can trust. These lessons show how they can deal the cards anyway. Move the controls and see.

> These numbers are a toy. They are not safe. Never use them for real stakes.

### Lesson 1: Why not trust a dealer?

> Take a guess first. Who knows the card that nobody gets?

> One dealer shuffles with care. The other dealer is a friend of seat 1. Choose a dealer, deal some hands, and play them for both seats.

> A dealer sees every card, also the card that nobody gets. A dealer can put the deck in any order, and one hand does not show that: an honest shuffle can give the same cards. So with a dealer, you must trust. The Play page shows a deal with no dealer, where nobody has to trust anybody.

### Lesson 2: A lock made of numbers

> Take a guess first. You see only my public key. Can you find my secret?

> Each player keeps one number secret, and makes a public key from it. Choose a secret. Then search for it, with only the public key.

> To make the public key is easy. To go back is hard. Faster searches than this one exist, but for big numbers nobody knows one that is fast enough on today's computers. Here there are only 232 secrets, so the search always wins, and this lock is not safe. A real lock uses the same idea with much bigger numbers. Then the best search that we know would take longer than the age of the universe.

### Lesson 3: Hide a card

> Take a guess first. I only move three masked cards, and change nothing else. Can you follow them?

> Card 1 is a J, card 2 is a Q and card 3 is a K. Each one is masked with the public key 39: it is hidden in two numbers that everyone sees. Choose a new order. A watcher sees only the numbers, before and after.

> A mask hides a card, but the two numbers are a name tag. If the cards only move, the watcher finds each tag again. To mask again changes the numbers and keeps the card inside, so the tags are gone. But the person who moved the cards still knows the order. So on the Play page each player shuffles, and nobody knows the whole order. These numbers are small, so a search like the one in Lesson 2 still opens each card, and can follow it too.

### Lesson 4: Two keys, one lock

> Take a guess first. The lock needs two secrets, and I have one of them. Can I open a card alone?

> Each seat keeps a secret and shows a public key. The two public keys multiplied, divided by 467, leave the joint key as the remainder. Each card is masked with the joint key. A token is a number that a seat makes from its secret, for one card only. Turn the tokens on and off.

> One token takes off only half of the lock, and what is left looks like any other number. So no seat can open a card alone. To deal you a card in private, the other seat sends its token, and you add your own and tell nobody. The math does not keep slot 2 shut: two tokens would open it. It stays shut because each seat can refuse. Here you can open two cards, so you know the third. In a game, each seat sees only its own card. These numbers are small, so a search like the one in Lesson 2 finds the other secret. Then one seat can open every card alone.

### Lesson 5: Prove it

> Take a guess first. You show your public key. Then I show mine. Can I cheat?

> Seat 1 waits until seat 0 shows its public key. Then it picks a number, and makes a false key that cancels seat 0's key. The joint key is now a key that seat 1 made alone. Look at what seat 1 can do with no proofs. Then turn proofs on, and ask each seat a question.

> To prove a key, a seat first shows a number. Then it gets a challenge, and must answer with a number that it makes from the challenge and the secret of its key. Seat 1 knows the secret of the joint key, but not the secret of its own false key, so its answer is wrong each time. A cheater who guesses the challenge before it shows its first number can pass. Here that is 1 chance in 232. With real numbers the chance is almost nothing. In a real proof a seat answers only one challenge for each first number, because two answers give its secret away. Here the first number stays the same, so that you can compare. On the Play page nobody asks. A hash, a number made from the public numbers, is the challenge. These numbers are small, so a search like the one in Lesson 2 finds the secret of the false key. Then seat 1 can prove it.

### Lesson 6: Was the shuffle fair?

> Take a guess first. I shuffle the masked cards. Can I turn the J into a K, and hide it?

> One seat shuffles three masked cards, and must prove that it only moved them and masked them again. In each round it makes an extra deck, which is one more shuffle of the old deck. Then it gets one of two questions: how does the extra deck come from the old deck, or how does the new deck come from the extra deck? Choose a seat and the number of rounds, and try it.

> An honest seat can answer both questions. A cheater cannot: if it could, the new deck would be a fair shuffle of the old one. So it prepares for one question, and hopes. One round catches it about half of the time. Each more round halves its chance again. With 40 rounds the chance is about 1 in a trillion. An answer shows only half of the way from the old deck to the new one, so the order of the cards stays secret. On the Play page a hash asks the questions, and each shuffle has 40 rounds. With only a few rounds, a cheater could try in secret until the hash asks what it wants. With enough time, that can beat 40 rounds too, so real systems use stronger proofs. These numbers are small, so a search like the one in Lesson 2 still opens each card, and then shows the order too.
