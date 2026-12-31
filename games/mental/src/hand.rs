//! One hand of Kuhn poker with no dealer, with every value kept.
//!
//! [`HandWalk::walk`] calls the public steps of `pkkuhn-mental` in the order of
//! its `MentalKuhn::play_hand`: keys, the joint key, two shuffles, the private
//! deal, the bets, and the result. `play_hand` gives back only the cards and
//! the payoff. The walk gives back each number too, as a [`HandView`], so that
//! a page can show them.
//!
//! Nothing is worked out here. Each number comes from `pkkuhn-mental`, and the
//! payoff of a showdown from pkcore. A test checks that the walk and
//! `play_hand` give the same hand.
//!
//! This module uses no `wasm-bindgen`, so it can be tested outside a browser.
//!
//! ```text
//! let view = HandWalk::walk(2026, &[KuhnAction::Check, KuhnAction::Bet, KuhnAction::Call])?;
//! assert_eq!(view.joint, 163);
//! ```

use pkcore::games::kuhn::{KuhnAction, KuhnCard, KuhnState};
use pkkuhn_mental::MentalError;
use pkkuhn_mental::m3_elgamal::Ciphertext;
use pkkuhn_mental::m8_kuhn_hand::{
    Event, KuhnBetting, KuhnCrypto, MentalKuhn, Seats, ToyKuhnCrypto,
};
use pkkuhn_mental::toy::{G, P, Q, ToyRng};
use serde::Serialize;

/// The toy group every number of a hand is in.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub struct GroupView {
    /// The prime that group elements are counted modulo.
    pub p: u64,
    /// The prime order of the subgroup. Secrets are counted modulo this.
    pub q: u64,
    /// The generator of the subgroup.
    pub g: u64,
}

/// One seat's key.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub struct SeatView {
    /// The secret share. At a real table only this seat knows it.
    pub secret: u64,
    /// The public key, `g^secret`.
    pub public: u64,
}

/// The masked deck at each stage. A card is `[c1, c2]`.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct DeckView {
    /// The open deck `J Q K`, before any shuffle. Anyone can read it.
    pub open: Vec<[u64; 2]>,
    /// The deck after seat 0's shuffle, then after seat 1's. Both proofs passed.
    pub after: [Vec<[u64; 2]>; 2],
}

/// Where the betting is.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct BettingView {
    /// The actions so far, in order.
    pub history: Vec<String>,
    /// The same actions with the seat that took each, in the kernel's words:
    /// `seat 0: Check`.
    pub lines: Vec<String>,
    /// The seat to act, or `None` when the betting is over.
    pub seat: Option<usize>,
    /// The actions that seat may take. Empty when the betting is over.
    pub legal: Vec<String>,
    /// True when no seat is left to act.
    pub over: bool,
}

/// The betting after some actions: the kernel's state, and what each seat did.
///
/// The betting needs no cards, so a hand with a dealer and a hand with none
/// both use this.
///
/// ```text
/// let view = BettingWalk::walk(&[KuhnAction::Check, KuhnAction::Bet])?.view();
/// assert_eq!(view.lines, ["seat 0: Check", "seat 1: Bet"]);
/// ```
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BettingWalk {
    /// The kernel's betting state after the last action.
    pub state: KuhnBetting,
    /// One event for each action, with the seat that took it.
    pub said: Vec<Event>,
}

impl BettingWalk {
    /// Plays `actions` from the start of the betting.
    ///
    /// `actions` may stop before the betting is over.
    ///
    /// # Errors
    ///
    /// [`MentalError::IllegalAction`] if an action is not legal where it is
    /// played, or comes after the betting is over.
    pub fn walk(actions: &[KuhnAction]) -> Result<Self, MentalError> {
        let mut state = KuhnBetting::default();
        let mut said = Vec::with_capacity(actions.len());
        for &action in actions {
            let seat = state.current_seat().ok_or(MentalError::IllegalAction)?;
            state = state.apply(action)?;
            said.push(Event::Action { seat, action });
        }
        Ok(Self { state, said })
    }

    /// Where the betting is, in the kernel's words.
    #[must_use]
    pub fn view(&self) -> BettingView {
        BettingView {
            history: Self::names(self.state.history().as_slice()),
            lines: self.said.iter().map(ToString::to_string).collect(),
            seat: self.state.current_seat(),
            legal: Self::names(&self.state.legal_actions()),
            over: self.state.is_over(),
        }
    }

    /// The names of actions, as pkcore writes them.
    fn names(actions: &[KuhnAction]) -> Vec<String> {
        actions.iter().map(ToString::to_string).collect()
    }
}

/// How a finished hand ended.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct ResultView {
    /// Chips won, `[seat 0, seat 1]`.
    pub payoff: [i32; 2],
    /// What everyone saw: both cards at a showdown, `None` twice after a fold.
    pub shown: [Option<String>; 2],
}

/// Every value of one hand, in the order a table makes them.
///
/// A list of actions that does not finish the hand gives a view with no
/// `result`: the page shows it and asks for the next action.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct HandView {
    /// The toy group.
    pub group: GroupView,
    /// Each seat's key.
    pub seats: [SeatView; 2],
    /// The joint key, the product of both public keys. Nobody knows its secret.
    pub joint: u64,
    /// The masked deck at each stage.
    pub deck: DeckView,
    /// The card each seat saw in private: `J`, `Q` or `K`.
    pub private: [String; 2],
    /// Where the betting is.
    pub betting: BettingView,
    /// How the hand ended, or `None` while a seat is still to act.
    pub result: Option<ResultView>,
    /// Every public step so far, in the kernel's own words.
    pub log: Vec<String>,
}

/// Walks one hand of Kuhn poker with no dealer.
///
/// ```text
/// let view = HandWalk::walk(2026, &[])?;
/// assert_eq!(view.betting.legal, ["Check", "Bet"]);
/// ```
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct HandWalk;

impl HandWalk {
    /// The hand number of every hand. It is the value in the kernel's own
    /// example, so the same seed gives the same numbers as that example.
    pub const HAND: u64 = 1;

    /// The kernel's number for the shuffle step. Each proof is bound to its
    /// step. The kernel keeps this number private, and its example writes it by
    /// hand too. A wrong number here would still give the same cards.
    const SHUFFLE_STEP: u64 = 2;

    /// Plays a hand from `seed` through `actions`, and keeps each value.
    ///
    /// The steps and their order are those of `MentalKuhn::play_hand`. The same
    /// seed always gives the same hand. `actions` may stop before the hand is
    /// over: then the view has no result, and names the seat to act.
    ///
    /// The cost is two shuffle proofs of 40 rounds each, on three-digit numbers.
    ///
    /// # Errors
    ///
    /// - [`MentalError::IllegalAction`] if an action is not legal where it is
    ///   played, or comes after the hand is over.
    /// - [`MentalError::BadKeyProof`], [`MentalError::BadShuffle`] or
    ///   [`MentalError::BadTokenProof`] if a proof fails. The kernel makes and
    ///   checks each proof, so this means a defect in the kernel.
    /// - [`MentalError::Malformed`], [`MentalError::NotACard`] or
    ///   [`MentalError::Engine`] if the kernel or pkcore rejects a value.
    pub fn walk(seed: u64, actions: &[KuhnAction]) -> Result<HandView, MentalError> {
        let crypto = ToyKuhnCrypto;
        let mut rng = ToyRng::seeded(seed);

        let seats = MentalKuhn::make_seats(&crypto, &mut rng, Self::HAND)?;
        let mut log = vec![Event::KeyShare { seat: 0 }, Event::KeyShare { seat: 1 }];
        let joint = crypto.joint_key(&seats.publics);

        let open = crypto.open_deck();
        let mut deck = open.clone();
        let mut after = [Vec::new(), Vec::new()];
        for (seat, kept) in after.iter_mut().enumerate() {
            let context = MentalKuhn::context(Self::HAND, Self::SHUFFLE_STEP, seat, 0);
            let (shuffled, proof) = crypto.shuffle(&joint, &deck, &mut rng, context)?;
            crypto.verify_shuffle(&joint, &deck, &shuffled, &proof, context)?;
            *kept = Self::cards(&shuffled);
            deck = shuffled;
            log.push(Event::Shuffle { seat });
        }

        let private = [
            MentalKuhn::deal_private(&crypto, &mut rng, Self::HAND, &deck, 0, &seats)?,
            MentalKuhn::deal_private(&crypto, &mut rng, Self::HAND, &deck, 1, &seats)?,
        ];
        log.extend([
            Event::DealToken { from: 1, to: 0 },
            Event::DealToken { from: 0, to: 1 },
        ]);

        let betting = BettingWalk::walk(actions)?;
        log.extend(betting.said.iter().copied());

        let result = if !betting.state.is_over() {
            None
        } else if let Some(payoff) = betting.state.fold_payoff() {
            Some(ResultView {
                payoff,
                shown: [None, None],
            })
        } else {
            let cards = MentalKuhn::showdown(&crypto, &mut rng, Self::HAND, &deck, &seats)?;
            log.extend([
                Event::ShowdownToken { seat: 0 },
                Event::ShowdownToken { seat: 1 },
            ]);
            Some(ResultView {
                payoff: Self::showdown_payoff(cards, actions)?,
                shown: cards.map(|card| Some(card.to_string())),
            })
        };

        Ok(HandView {
            group: GroupView { p: P, q: Q, g: G },
            seats: Self::seats(&seats),
            joint,
            deck: DeckView {
                open: Self::cards(&open),
                after,
            },
            private: private.map(|card| card.to_string()),
            betting: betting.view(),
            result,
            log: log.iter().map(ToString::to_string).collect(),
        })
    }

    /// A masked deck as pairs `[c1, c2]`.
    fn cards(deck: &[Ciphertext]) -> Vec<[u64; 2]> {
        deck.iter().map(|card| [card.c1, card.c2]).collect()
    }

    /// Both seats' keys.
    fn seats(seats: &Seats<ToyKuhnCrypto>) -> [SeatView; 2] {
        [0, 1].map(|seat| SeatView {
            secret: seats.secrets[seat],
            public: seats.publics[seat],
        })
    }

    /// What pkcore pays for a showdown of `cards` after `actions`.
    fn showdown_payoff(
        cards: [KuhnCard; 2],
        actions: &[KuhnAction],
    ) -> Result<[i32; 2], MentalError> {
        let mut state = KuhnState::new(cards[0], cards[1])?;
        for &action in actions {
            state = state.apply(action)?;
        }
        Ok(state.payoff()?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use KuhnAction::{Bet, Call, Check, Fold};

    /// The five ways a hand of Kuhn poker ends.
    const ENDS: [&[KuhnAction]; 5] = [
        &[Check, Check],
        &[Check, Bet, Call],
        &[Check, Bet, Fold],
        &[Bet, Call],
        &[Bet, Fold],
    ];

    /// What the tests share.
    struct Pair;

    impl Pair {
        /// A masked deck as the view holds it.
        fn cards(deck: &[Ciphertext]) -> Vec<[u64; 2]> {
            deck.iter().map(|card| [card.c1, card.c2]).collect()
        }

        fn texts(names: &[&str]) -> Vec<String> {
            names.iter().map(ToString::to_string).collect()
        }
    }

    #[test]
    fn walk_is_equal_to_play_hand_for_each_end() {
        for seed in 0..20 {
            for actions in ENDS {
                let record = MentalKuhn::play_hand(
                    &ToyKuhnCrypto,
                    &mut ToyRng::seeded(seed),
                    HandWalk::HAND,
                    actions,
                )
                .unwrap();
                let view = HandWalk::walk(seed, actions).unwrap();
                let result = view.result.clone().unwrap();

                let log: Vec<String> = record.log.iter().map(ToString::to_string).collect();
                assert_eq!(view.log, log, "seed {seed} {actions:?}");
                assert_eq!(view.private, record.private.map(|card| card.to_string()));
                assert_eq!(
                    result.shown,
                    record
                        .public_cards
                        .map(|card| card.map(|card| card.to_string()))
                );
                assert_eq!(result.payoff, record.payoff);
                assert_eq!(view.deck.after[1], Pair::cards(&record.deck));
            }
        }
    }

    #[test]
    fn walk_seed_2026_check_bet_call_is_the_example_hand() {
        let view = HandWalk::walk(2026, &[Check, Bet, Call]).unwrap();

        assert_eq!(
            view.group,
            GroupView {
                p: 467,
                q: 233,
                g: 4
            }
        );
        assert_eq!(
            view.seats,
            [
                SeatView {
                    secret: 160,
                    public: 134
                },
                SeatView {
                    secret: 152,
                    public: 402
                }
            ]
        );
        assert_eq!(view.joint, 163);
        assert_eq!(view.deck.open, vec![[1, 4], [1, 16], [1, 64]]);
        assert_eq!(view.deck.after[0], vec![[149, 459], [129, 388], [249, 264]]);
        assert_eq!(view.deck.after[1], vec![[406, 91], [286, 381], [448, 433]]);
        assert_eq!(view.private, ["K".to_string(), "Q".to_string()]);
        assert_eq!(
            view.result,
            Some(ResultView {
                payoff: [2, -2],
                shown: [Some("K".to_string()), Some("Q".to_string())],
            })
        );
        assert_eq!(view.log.len(), 11);
        assert_eq!(view.betting.history, Pair::texts(&["Check", "Bet", "Call"]));
        assert_eq!(
            view.betting.lines,
            Pair::texts(&["seat 0: Check", "seat 1: Bet", "seat 0: Call"])
        );
        assert!(view.betting.over);
        assert_eq!(view.betting.seat, None);
        assert_eq!(view.betting.legal, Vec::<String>::new());
    }

    #[test]
    fn walk_seed_2026_bet_fold_shows_no_card() {
        let view = HandWalk::walk(2026, &[Bet, Fold]).unwrap();

        assert_eq!(
            view.result,
            Some(ResultView {
                payoff: [1, -1],
                shown: [None, None]
            })
        );
        assert_eq!(view.log.len(), 8);
        // The seats still hold their cards in private.
        assert_eq!(view.private, ["K".to_string(), "Q".to_string()]);
    }

    #[test]
    fn walk_no_actions_stops_before_the_result() {
        let view = HandWalk::walk(2026, &[]).unwrap();

        assert_eq!(view.result, None);
        assert_eq!(
            view.betting,
            BettingView {
                history: vec![],
                lines: vec![],
                seat: Some(0),
                legal: Pair::texts(&["Check", "Bet"]),
                over: false,
            }
        );
        assert_eq!(view.log.len(), 6);
        assert_eq!(view.joint, 163);
    }

    #[test]
    fn walk_after_a_bet_offers_fold_and_call() {
        let view = HandWalk::walk(2026, &[Bet]).unwrap();

        assert_eq!(view.betting.seat, Some(1));
        assert_eq!(view.betting.legal, Pair::texts(&["Fold", "Call"]));
        assert_eq!(view.betting.lines, Pair::texts(&["seat 0: Bet"]));
        assert_eq!(view.result, None);
        assert_eq!(view.log.len(), 7);
    }

    #[test]
    fn walk_an_illegal_action_is_an_error() {
        assert_eq!(HandWalk::walk(1, &[Call]), Err(MentalError::IllegalAction));
        assert_eq!(
            HandWalk::walk(1, &[Check, Check, Bet]),
            Err(MentalError::IllegalAction)
        );
    }

    #[test]
    fn walk_the_first_and_last_seed_give_a_hand() {
        for seed in [0, u64::from(u32::MAX)] {
            let view = HandWalk::walk(seed, &[Check, Check]).unwrap();
            assert!(view.result.is_some(), "seed {seed}");
        }
    }

    #[test]
    fn betting_walk_names_the_seat_of_each_action() {
        let view = BettingWalk::walk(&[Check, Bet, Call]).unwrap().view();

        assert_eq!(view.lines, ["seat 0: Check", "seat 1: Bet", "seat 0: Call"]);
        assert_eq!(view.history, ["Check", "Bet", "Call"]);
        assert!(view.over);
        assert_eq!(view.seat, None);
        assert_eq!(view.legal, Vec::<String>::new());
    }

    #[test]
    fn betting_walk_an_illegal_action_is_an_error() {
        assert_eq!(
            BettingWalk::walk(&[Call]).map(|walk| walk.view()),
            Err(MentalError::IllegalAction)
        );
    }

    #[test]
    fn hand_view_serializes_each_field() {
        let view = HandWalk::walk(2026, &[Check, Bet, Call]).unwrap();
        let json: serde_json::Value = serde_json::to_value(&view).unwrap();

        let mut keys: Vec<&str> = json
            .as_object()
            .unwrap()
            .keys()
            .map(String::as_str)
            .collect();
        keys.sort_unstable();
        assert_eq!(
            keys,
            [
                "betting", "deck", "group", "joint", "log", "private", "result", "seats"
            ]
        );
        assert_eq!(
            json["group"],
            serde_json::json!({ "p": 467, "q": 233, "g": 4 })
        );
        assert_eq!(
            json["seats"][0],
            serde_json::json!({ "secret": 160, "public": 134 })
        );
        assert_eq!(json["deck"]["after"][1][0], serde_json::json!([406, 91]));
        assert_eq!(json["betting"]["seat"], serde_json::Value::Null);
        assert_eq!(json["result"]["shown"], serde_json::json!(["K", "Q"]));
        assert_eq!(json["result"]["payoff"], serde_json::json!([2, -2]));
    }
}
