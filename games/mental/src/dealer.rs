//! One hand of Kuhn poker with a dealer, and what the dealer can see.
//!
//! [`DealerWalk::walk`] deals a hand with the kernel's `TrustedDealer` and runs
//! the betting with its `KuhnBetting`. There are two dealers: one shuffles with
//! care, and one stacks the deck for seat 1. A [`DealerView`] holds the whole
//! deck, because a dealer sees the whole deck. The page decides nothing about
//! the cards: it only shows each seat its own.
//!
//! Nothing is worked out here. Each card and each payoff comes from
//! `pkkuhn-mental` or pkcore. This module uses no `wasm-bindgen`, so it can be
//! tested outside a browser.
//!
//! ```text
//! let view = DealerWalk::walk(Dealer::Cheating, 0, &[KuhnAction::Bet, KuhnAction::Call])?;
//! assert_eq!(view.undealt, "Q");
//! ```

use std::fmt;

use pkcore::games::kuhn::{KuhnAction, KuhnCard};
use pkkuhn_mental::MentalError;
use pkkuhn_mental::m0_trusted_dealer::TrustedDealer;
use pkkuhn_mental::toy::ToyRng;
use serde::Serialize;

use crate::hand::{BettingView, BettingWalk, ResultView};

/// Who deals.
///
/// ```text
/// assert_eq!(Dealer::named("cheating")?, Dealer::Cheating);
/// ```
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Dealer {
    /// Shuffles each hand with care, from one stream of random numbers.
    Honest,
    /// Puts the deck in the order of [`Dealer::STACK`] for each hand.
    Cheating,
}

impl Dealer {
    /// The seed of the honest dealer's one stream. The hands share a stream
    /// because small seeds give the same first shuffle: with one seed for each
    /// hand, an honest dealer would look unfair.
    pub const SEED: u64 = 2026;

    /// The cheating dealer's deck: the King always goes to seat 1.
    pub const STACK: [KuhnCard; 3] = [KuhnCard::Jack, KuhnCard::King, KuhnCard::Queen];

    /// Every dealer, to find one by its name.
    const ALL: [Self; 2] = [Self::Honest, Self::Cheating];

    /// The dealer with this name: `honest` or `cheating`, exactly.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if no dealer has the name. A space or another
    /// case is not a name.
    pub fn named(name: &str) -> Result<Self, MentalError> {
        Self::ALL
            .into_iter()
            .find(|dealer| dealer.to_string() == name)
            .ok_or(MentalError::Malformed)
    }

    /// The kernel's dealer for hand number `deal`, counted from 0.
    ///
    /// The honest dealer shuffles `deal + 1` times, and the last shuffle is the
    /// hand. So the cost goes up with `deal`.
    fn at(self, deal: u32) -> TrustedDealer {
        match self {
            Self::Honest => {
                let mut rng = ToyRng::seeded(Self::SEED);
                for _ in 0..deal {
                    TrustedDealer::shuffled(&mut rng);
                }
                TrustedDealer::shuffled(&mut rng)
            }
            Self::Cheating => TrustedDealer::stacked(Self::STACK),
        }
    }
}

/// Writes the name that [`Dealer::named`] reads.
impl fmt::Display for Dealer {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::Honest => "honest",
            Self::Cheating => "cheating",
        })
    }
}

/// One hand with a dealer. A card is its name: `J`, `Q` or `K`.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct DealerView {
    /// The whole deck in order: seat 0's card, seat 1's card, and the card that
    /// nobody gets. Only the dealer sees all of it.
    pub deck: [String; 3],
    /// The card each seat holds.
    pub private: [String; 2],
    /// The card that nobody gets. The dealer knows it.
    pub undealt: String,
    /// Where the betting is.
    pub betting: BettingView,
    /// How the hand ended, or `None` while a seat is still to act.
    pub result: Option<ResultView>,
}

/// Walks one hand of Kuhn poker with a dealer.
///
/// ```text
/// let view = DealerWalk::walk(Dealer::Honest, 0, &[])?;
/// assert_eq!(view.betting.legal, ["Check", "Bet"]);
/// ```
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct DealerWalk;

impl DealerWalk {
    /// The last hand number. The honest dealer shuffles once for each hand up
    /// to the one asked for, so a very large number would make the page hang.
    pub const LAST_DEAL: u32 = 9_999;

    /// Deals hand number `deal`, counted from 0, and plays `actions`.
    ///
    /// The same dealer and number always give the same cards. The cheating
    /// dealer gives the same cards for every number. `actions` may stop before
    /// the hand is over: then the view has no result, and names the seat to act.
    ///
    /// # Errors
    ///
    /// - [`MentalError::Malformed`] if `deal` is above [`DealerWalk::LAST_DEAL`].
    /// - [`MentalError::IllegalAction`] if an action is not legal where it is
    ///   played, or comes after the hand is over.
    /// - [`MentalError::Engine`] if pkcore rejects the cards or the actions.
    pub fn walk(
        dealer: Dealer,
        deal: u32,
        actions: &[KuhnAction],
    ) -> Result<DealerView, MentalError> {
        if deal > Self::LAST_DEAL {
            return Err(MentalError::Malformed);
        }
        let dealer = dealer.at(deal);
        let hand = dealer.deal()?;
        let private = [hand.card(0), hand.card(1)].map(|card| card.to_string());
        let betting = BettingWalk::walk(actions)?;

        let result = if betting.state.is_over() {
            let shown = if betting.state.fold_payoff().is_some() {
                [None, None]
            } else {
                private.clone().map(Some)
            };
            Some(ResultView {
                payoff: TrustedDealer::play(&hand, actions)?,
                shown,
            })
        } else {
            None
        };

        Ok(DealerView {
            deck: dealer.deck().map(|card| card.to_string()),
            private,
            undealt: dealer.undealt().to_string(),
            betting: betting.view(),
            result,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use KuhnAction::{Bet, Call, Check, Fold};
    use pkkuhn_mental::m0_trusted_dealer::KUHN_DECK;

    /// The five ways a hand of Kuhn poker ends.
    const ENDS: [&[KuhnAction]; 5] = [
        &[Check, Check],
        &[Bet, Fold],
        &[Bet, Call],
        &[Check, Bet, Fold],
        &[Check, Bet, Call],
    ];

    const DEALERS: [Dealer; 2] = [Dealer::Honest, Dealer::Cheating];

    /// What the tests share.
    struct Probe;

    impl Probe {
        /// The names of cards, as pkcore writes them.
        fn names(cards: &[KuhnCard]) -> Vec<String> {
            cards.iter().map(ToString::to_string).collect()
        }

        /// The card pkcore gives this name.
        fn card(name: &str) -> KuhnCard {
            KUHN_DECK
                .into_iter()
                .find(|card| card.to_string() == name)
                .unwrap()
        }
    }

    #[test]
    fn walk_cheating_bet_call_is_the_hand_of_d2() {
        let view = DealerWalk::walk(Dealer::Cheating, 0, &[Bet, Call]).unwrap();

        assert_eq!(view.deck, ["J", "K", "Q"]);
        assert_eq!(view.private, ["J", "K"]);
        assert_eq!(view.undealt, "Q");
        assert_eq!(view.betting.lines, ["seat 0: Bet", "seat 1: Call"]);
        let result = view.result.unwrap();
        assert_eq!(result.payoff, [-2, 2]);
        assert_eq!(result.shown, [Some("J".to_string()), Some("K".to_string())]);
    }

    #[test]
    fn walk_cheating_deals_the_same_cards_in_each_hand() {
        for deal in [0, 1, 9_999] {
            let view = DealerWalk::walk(Dealer::Cheating, deal, &[]).unwrap();
            assert_eq!(view.deck, ["J", "K", "Q"], "hand {deal}");
        }
    }

    #[test]
    fn walk_honest_hands_are_the_shuffles_of_one_stream() {
        let mut rng = ToyRng::seeded(2026);
        let mut decks = Vec::new();
        for deal in 0..20 {
            let expected = Probe::names(&TrustedDealer::shuffled(&mut rng).deck());
            let view = DealerWalk::walk(Dealer::Honest, deal, &[]).unwrap();
            assert_eq!(view.deck.as_slice(), expected, "hand {deal}");
            assert_eq!(view.undealt, expected[2], "hand {deal}");
            decks.push(expected.concat());
        }
        assert_eq!(decks[..4], ["QKJ", "KJQ", "JQK", "QKJ"]);
    }

    #[test]
    fn walk_honest_does_not_give_seat_1_the_king_in_each_hand() {
        assert!((0..20).any(|deal| {
            DealerWalk::walk(Dealer::Honest, deal, &[]).unwrap().private[1] != "K"
        }));
    }

    #[test]
    fn walk_each_end_pays_what_the_kernel_pays() {
        for dealer in DEALERS {
            for deal in 0..6 {
                for actions in ENDS {
                    let view = DealerWalk::walk(dealer, deal, actions).unwrap();
                    let deck = view.deck.clone().map(|name| Probe::card(&name));
                    let hand = TrustedDealer::stacked(deck).deal().unwrap();
                    let result = view.result.unwrap();

                    assert_eq!(
                        result.payoff,
                        TrustedDealer::play(&hand, actions).unwrap(),
                        "{dealer} {deal} {actions:?}"
                    );
                    let shown = if actions.last() == Some(&Fold) {
                        [None, None]
                    } else {
                        view.private.map(Some)
                    };
                    assert_eq!(result.shown, shown, "{dealer} {deal} {actions:?}");
                }
            }
        }
    }

    #[test]
    fn walk_no_actions_stops_before_the_result() {
        let view = DealerWalk::walk(Dealer::Honest, 0, &[]).unwrap();

        assert_eq!(view.result, None);
        assert_eq!(view.betting.seat, Some(0));
        assert_eq!(view.betting.legal, ["Check", "Bet"]);
        assert!(!view.betting.over);
    }

    #[test]
    fn walk_an_illegal_action_is_an_error() {
        assert_eq!(
            DealerWalk::walk(Dealer::Cheating, 0, &[Call]),
            Err(MentalError::IllegalAction)
        );
    }

    #[test]
    fn walk_a_hand_number_past_the_last_is_an_error() {
        for dealer in DEALERS {
            assert_eq!(
                DealerWalk::walk(dealer, 10_000, &[]),
                Err(MentalError::Malformed)
            );
            assert!(DealerWalk::walk(dealer, 9_999, &[]).is_ok());
        }
    }

    #[test]
    fn dealer_named_reads_both_names_and_no_other() {
        assert_eq!(Dealer::named("honest"), Ok(Dealer::Honest));
        assert_eq!(Dealer::named("cheating"), Ok(Dealer::Cheating));
        for dealer in DEALERS {
            assert_eq!(Dealer::named(&dealer.to_string()), Ok(dealer));
        }
        for name in ["Honest", "cheating ", ""] {
            assert_eq!(Dealer::named(name), Err(MentalError::Malformed), "{name:?}");
        }
    }

    #[test]
    fn dealer_view_serializes_each_field() {
        let view = DealerWalk::walk(Dealer::Cheating, 0, &[]).unwrap();
        let json = serde_json::to_value(&view).unwrap();

        let mut keys: Vec<&str> = json
            .as_object()
            .unwrap()
            .keys()
            .map(String::as_str)
            .collect();
        keys.sort_unstable();
        assert_eq!(keys, ["betting", "deck", "private", "result", "undealt"]);
    }
}
