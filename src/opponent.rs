//! The strategies you can play against.

use pkcore::games::extensive::{BestResponse, ExtensiveGame, TabularProfile, Turn};
use pkcore::games::leduc::{LeducGame, LeducInfoSet};
use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::Json;
use crate::error::ShimError;
use crate::hand_text::HandText;
use crate::sampler::Sampler;

/// How likely one action is.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct ActionProb {
    action: String,
    prob: f64,
}

#[derive(Debug, PartialEq, Serialize)]
struct Probabilities {
    probabilities: Vec<ActionProb>,
}

#[derive(Debug, PartialEq, Serialize)]
struct Choice {
    action: String,
    probabilities: Vec<ActionProb>,
}

/// A strategy for both seats, held in WebAssembly memory.
#[wasm_bindgen]
pub struct LeducOpponent {
    game: LeducGame,
    profile: TabularProfile<LeducInfoSet>,
}

#[wasm_bindgen]
impl LeducOpponent {
    /// Plays each legal action equally often.
    pub fn random() -> Result<LeducOpponent, JsError> {
        Ok(Self::build_random()?)
    }

    /// Wins the most against [`LeducOpponent::random`]. It is easy to beat.
    pub fn beats_random() -> Result<LeducOpponent, JsError> {
        Ok(Self::build_beats_random()?)
    }

    /// Picks an action, and says how likely each one was. `rand` is in [0, 1).
    pub fn act(&self, private: &str, public: &str, history: &str, rand: f64) -> String {
        Json::of(self.choose(private, public, history, rand))
    }

    /// The probabilities only.
    pub fn probabilities(&self, private: &str, public: &str, history: &str) -> String {
        Json::of(
            self.row(private, public, history)
                .map(|probabilities| Probabilities { probabilities }),
        )
    }
}

impl LeducOpponent {
    fn build_random() -> Result<Self, ShimError> {
        let game = LeducGame::default();
        let profile = TabularProfile::uniform(&game)?;
        Ok(LeducOpponent { game, profile })
    }

    fn build_beats_random() -> Result<Self, ShimError> {
        let LeducOpponent { game, profile: random } = Self::build_random()?;
        // Each reply holds one seat's rows, so the two together fill both seats.
        let mut profile = TabularProfile::default();
        for player in 0..2 {
            for (info_set, probs) in BestResponse::strategy(&game, &random, player)?.iter() {
                profile.set(info_set.clone(), probs.to_vec())?;
            }
        }
        Ok(LeducOpponent { game, profile })
    }

    fn row(&self, private: &str, public: &str, history: &str) -> Result<Vec<ActionProb>, ShimError> {
        let state = HandText::parse(private, public, history)?.state(&self.game)?;
        let Turn::Player(player) = self.game.turn(&state) else {
            return Err(ShimError::NotAPlayersTurn);
        };
        let info_set = self.game.info_set(&state, player)?;
        let actions = self.game.legal_actions(&state);
        let probs = self
            .profile
            .get(&info_set)
            .filter(|probs| probs.len() == actions.len())
            .ok_or_else(|| ShimError::NoStrategy(info_set.to_string()))?;
        Ok(actions
            .iter()
            .zip(probs)
            .map(|(action, prob)| ActionProb {
                action: action.to_string(),
                prob: *prob,
            })
            .collect())
    }

    fn choose(&self, private: &str, public: &str, history: &str, rand: f64) -> Result<Choice, ShimError> {
        let probabilities = self.row(private, public, history)?;
        let action = Sampler::pick(probabilities.iter().map(|entry| entry.prob), rand)
            .and_then(|index| probabilities.get(index))
            .ok_or_else(|| ShimError::NoStrategy(history.to_string()))?
            .action
            .clone();
        Ok(Choice { action, probabilities })
    }
}

#[cfg(test)]
#[allow(non_snake_case)]
mod opponent__tests {
    use super::*;

    #[test]
    fn opponent_covers_every_info_set() {
        let random = LeducOpponent::build_random().unwrap();
        let beats_random = LeducOpponent::build_beats_random().unwrap();
        assert_eq!(random.profile.len(), 288);
        let random_sets: Vec<_> = random.profile.iter().map(|(info_set, _)| info_set).collect();
        let reply_sets: Vec<_> = beats_random.profile.iter().map(|(info_set, _)| info_set).collect();
        assert_eq!(random_sets, reply_sets);
    }

    #[test]
    fn random_plays_each_action_equally_often() {
        let random = LeducOpponent::build_random().unwrap();
        let row = random.row("QK", "", "Bet").unwrap();
        assert_eq!(
            row.iter().map(|entry| entry.action.as_str()).collect::<Vec<_>>(),
            ["Fold", "Call", "Raise"]
        );
        assert!(row.iter().all(|entry| (entry.prob - 1.0 / 3.0).abs() < 1e-12));
    }

    #[test]
    fn random_follows_rand() {
        let random = LeducOpponent::build_random().unwrap();
        for (rand, expected) in [(0.1, "Fold"), (0.5, "Call"), (0.9, "Raise"), (1.0, "Raise")] {
            assert_eq!(random.choose("QK", "", "Bet", rand).unwrap().action, expected);
        }
    }

    /// Player 0 has the pair and player 1 can fold, call or raise.
    #[test]
    fn beats_random_never_folds_a_pair() {
        let opponent = LeducOpponent::build_beats_random().unwrap();
        for rand in [0.0, 0.5, 0.999] {
            let choice = opponent.choose("QK", "K", "Check,Check|Bet", rand).unwrap();
            assert_ne!(choice.action, "Fold");
        }
    }

    #[test]
    fn beats_random_is_itself_easy_to_beat() {
        let beats_random = LeducOpponent::build_beats_random().unwrap();
        let gap = BestResponse::nash_gap(&beats_random.game, &beats_random.profile).unwrap();
        assert!(gap.nash_conv > 1.0, "{gap}");
    }

    #[test]
    fn no_strategy_when_no_player_is_to_act() {
        let random = LeducOpponent::build_random().unwrap();
        for (private, history) in [("", ""), ("QK", "Check,Check"), ("QK", "Bet,Fold")] {
            assert_eq!(random.row(private, "", history), Err(ShimError::NotAPlayersTurn));
        }
    }
}
