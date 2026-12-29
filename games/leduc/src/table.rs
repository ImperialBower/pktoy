//! Plays one hand: deal, reveal, act.

use pkcore::games::extensive::{ExtensiveGame, Turn};
use pkcore::games::leduc::{LeducGame, LeducState};
use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::Json;
use crate::error::ShimError;
use crate::hand_text::HandText;
use crate::sampler::Sampler;

/// One legal action and the chips it costs.
#[derive(Debug, PartialEq, Serialize)]
pub struct LegalAction {
    action: String,
    cost: u32,
}

/// Everything the page needs to draw a hand.
#[derive(Debug, PartialEq, Serialize)]
pub struct HandView {
    private: String,
    public: String,
    history: String,
    /// `player0`, `player1`, `chance` or `terminal`.
    turn: String,
    chips: [u32; 2],
    legal_actions: Vec<LegalAction>,
    payoff: Option<[f64; 2]>,
}

impl HandView {
    fn new(game: &LeducGame, state: &LeducState) -> Result<Self, ShimError> {
        let text = HandText::from_state(game, state)?;
        let turn = game.turn(state);
        let mut legal_actions = vec![];
        if let Turn::Player(player) = turn {
            for action in game.legal_actions(state) {
                let next = game.apply(state, action)?;
                legal_actions.push(LegalAction {
                    action: action.to_string(),
                    cost: next.chips()[player] - state.chips()[player],
                });
            }
        }
        Ok(HandView {
            private: text.private_text(),
            public: text.public_text(),
            history: text.history_text(),
            turn: match turn {
                Turn::Player(player) => format!("player{player}"),
                Turn::Chance => "chance".to_string(),
                Turn::Terminal => "terminal".to_string(),
            },
            chips: state.chips(),
            legal_actions,
            payoff: match turn {
                Turn::Terminal => Some(game.payoff(state)?),
                _ => None,
            },
        })
    }
}

/// The chip sizes, for the rules panel.
#[derive(Serialize)]
struct RulesView {
    ante: u32,
    small_bet: u32,
    big_bet: u32,
    max_bets_per_round: u8,
}

/// The table. It keeps nothing: the page sends the hand with each call.
#[wasm_bindgen]
pub struct LeducTable;

#[wasm_bindgen]
impl LeducTable {
    /// Deals the private cards. `rand` in [0, 1) picks one of the 30 deals.
    #[must_use]
    pub fn deal(rand: f64) -> String {
        Json::of(Self::chance(&HandText::parse("", "", ""), rand))
    }

    /// Turns the public card up. `rand` in [0, 1) picks one of the 4 cards left.
    #[must_use]
    pub fn reveal(private: &str, history: &str, rand: f64) -> String {
        Json::of(Self::chance(&HandText::parse(private, "", history), rand))
    }

    /// Plays `action` for the player whose turn it is.
    #[must_use]
    pub fn apply(private: &str, public: &str, history: &str, action: &str) -> String {
        Json::of(Self::play(private, public, history, action))
    }

    /// Shows a hand as it stands. Nothing is dealt and nobody acts.
    #[must_use]
    pub fn look(private: &str, public: &str, history: &str) -> String {
        Json::of(Self::seen(private, public, history))
    }

    /// Every way round one can end with both players still in.
    #[must_use]
    pub fn round_one_lines() -> String {
        Json::of(Self::lines())
    }

    /// The chip sizes in play.
    #[must_use]
    pub fn rules() -> String {
        let rules = LeducGame::default().rules();
        Json::of(Ok(RulesView {
            ante: rules.ante,
            small_bet: rules.small_bet,
            big_bet: rules.big_bet,
            max_bets_per_round: rules.max_bets_per_round,
        }))
    }
}

impl LeducTable {
    fn chance(hand: &Result<HandText, ShimError>, rand: f64) -> Result<HandView, ShimError> {
        let game = LeducGame::default();
        let hand = hand.as_ref().map_err(Clone::clone)?;
        let outcomes = game.chance_outcomes(&hand.state(&game)?);
        let (next, _) = Sampler::pick(outcomes.iter().map(|(_, weight)| *weight), rand)
            .and_then(|index| outcomes.get(index))
            .ok_or_else(|| ShimError::History(hand.history_text()))?;
        HandView::new(&game, next)
    }

    fn lines() -> Result<Vec<String>, ShimError> {
        let game = LeducGame::default();
        let mut pending = vec![HandText::parse("QK", "", "")?.state(&game)?];
        let mut lines = vec![];
        while let Some(state) = pending.pop() {
            match game.turn(&state) {
                Turn::Chance => lines.push(HandText::from_state(&game, &state)?.history_text()),
                Turn::Player(_) => {
                    for action in game.legal_actions(&state).into_iter().rev() {
                        pending.push(game.apply(&state, action)?);
                    }
                }
                Turn::Terminal => {}
            }
        }
        Ok(lines)
    }

    fn seen(private: &str, public: &str, history: &str) -> Result<HandView, ShimError> {
        let game = LeducGame::default();
        HandView::new(
            &game,
            &HandText::parse(private, public, history)?.state(&game)?,
        )
    }

    fn play(
        private: &str,
        public: &str,
        history: &str,
        action: &str,
    ) -> Result<HandView, ShimError> {
        let game = LeducGame::default();
        let state = HandText::parse(private, public, history)?.state(&game)?;
        HandView::new(&game, &game.apply(&state, HandText::action(action)?)?)
    }
}

#[cfg(test)]
#[allow(non_snake_case)]
mod table__tests {
    use super::*;
    use std::collections::BTreeMap;

    struct Deals;

    impl Deals {
        /// The middle of each of `count` equal steps, so no value sits on an edge.
        fn even_steps(count: u32) -> impl Iterator<Item = f64> {
            (0..count).map(move |step| (f64::from(step) + 0.5) / f64::from(count))
        }

        fn undealt(rand: f64) -> Result<HandView, ShimError> {
            LeducTable::chance(&HandText::parse("", "", ""), rand)
        }

        fn public(private: &str, history: &str, rand: f64) -> Result<HandView, ShimError> {
            LeducTable::chance(&HandText::parse(private, "", history), rand)
        }
    }

    #[test]
    fn thirty_steps_give_the_thirty_deals() {
        let mut counts = BTreeMap::new();
        for rand in Deals::even_steps(30) {
            *counts
                .entry(Deals::undealt(rand).unwrap().private)
                .or_insert(0) += 1;
        }
        let expected = [
            ("JJ", 2),
            ("JK", 4),
            ("JQ", 4),
            ("KJ", 4),
            ("KK", 2),
            ("KQ", 4),
            ("QJ", 4),
            ("QK", 4),
            ("QQ", 2),
        ];
        assert_eq!(
            counts,
            expected
                .map(|(deal, count)| (deal.to_string(), count))
                .into()
        );
    }

    #[test]
    fn four_steps_give_the_four_cards_left() {
        let publics: String = Deals::even_steps(4)
            .map(|rand| Deals::public("QK", "Bet,Call", rand).unwrap().public)
            .collect();
        assert_eq!(publics, "JJQK");
    }

    #[test]
    fn a_rand_of_one_stays_in_range() {
        assert_eq!(Deals::undealt(1.0).unwrap().private, "KK");
        assert_eq!(Deals::public("QK", "Check,Check", 1.0).unwrap().public, "K");
    }

    #[test]
    fn a_deal_starts_with_antes_and_player_zero() {
        let hand = Deals::undealt(0.0).unwrap();
        assert_eq!(
            (hand.turn.as_str(), hand.chips, hand.payoff),
            ("player0", [1, 1], None)
        );
        let legal: Vec<_> = hand
            .legal_actions
            .iter()
            .map(|l| (l.action.as_str(), l.cost))
            .collect();
        assert_eq!(legal, [("Check", 0), ("Bet", 2)]);
    }

    #[test]
    fn action_costs_come_from_the_chips() {
        let hand = LeducTable::play("QK", "J", "Check,Check", "Bet").unwrap();
        let legal: Vec<_> = hand
            .legal_actions
            .iter()
            .map(|l| (l.action.as_str(), l.cost))
            .collect();
        assert_eq!(legal, [("Fold", 0), ("Call", 4), ("Raise", 8)]);
    }

    #[test]
    fn round_one_ends_on_chance_and_round_two_on_a_payoff() {
        let round_one = LeducTable::play("KQ", "", "Bet", "Call").unwrap();
        assert_eq!(
            (round_one.turn.as_str(), round_one.chips),
            ("chance", [3, 3])
        );
        let round_two = LeducTable::play("KQ", "Q", "Bet,Call|Check", "Check").unwrap();
        assert_eq!(round_two.turn, "terminal");
        assert_eq!(round_two.payoff, Some([-3.0, 3.0]));
    }

    #[test]
    fn a_look_changes_nothing() {
        let hand = LeducTable::seen("QK", "J", "Bet,Call|Check").unwrap();
        assert_eq!(
            (hand.turn.as_str(), hand.chips, hand.payoff),
            ("player1", [3, 3], None)
        );
        assert_eq!((hand.private.as_str(), hand.public.as_str()), ("QK", "J"));
        assert_eq!(hand.history, "Bet,Call|Check");
        assert_eq!(
            hand,
            LeducTable::play("QK", "J", "Bet,Call", "Check").unwrap()
        );
    }

    #[test]
    fn a_look_at_a_hand_that_cannot_be_is_an_error() {
        for (private, public, history) in [
            ("JJ", "J", "Check,Check"),
            ("QK", "", "Call"),
            ("QK", "J", "Bet"),
        ] {
            assert!(
                LeducTable::seen(private, public, history).is_err(),
                "{private} {public} {history}"
            );
        }
    }

    #[test]
    fn a_reveal_at_the_wrong_time_is_an_error() {
        assert!(Deals::public("QK", "Bet", 0.5).is_err());
        assert!(Deals::public("QK", "Bet,Fold", 0.5).is_err());
    }

    #[test]
    fn round_one_has_five_ways_through() {
        assert_eq!(
            LeducTable::lines().unwrap(),
            [
                "Check,Check",
                "Check,Bet,Call",
                "Check,Bet,Raise,Call",
                "Bet,Call",
                "Bet,Raise,Call"
            ]
        );
    }

    #[test]
    fn the_page_gets_json() {
        assert_eq!(
            LeducTable::apply("QK", "", "Bet", "Fold"),
            r#"{"private":"QK","public":"","history":"Bet,Fold","turn":"terminal","chips":[3,1],"legal_actions":[],"payoff":[1.0,-1.0]}"#
        );
        assert_eq!(
            LeducTable::apply("QK", "", "", "Shove"),
            r#"{"error":"'Shove' is not an action"}"#
        );
        assert_eq!(
            LeducTable::rules(),
            r#"{"ante":1,"small_bet":2,"big_bet":4,"max_bets_per_round":2}"#
        );
    }
}
