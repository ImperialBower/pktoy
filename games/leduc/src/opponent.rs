//! The strategies you can play against.

use std::collections::BTreeMap;

use pkcore::games::extensive::{BestResponse, ExtensiveGame, NashGap, TabularProfile, Turn};
use pkcore::games::leduc::{LeducAction, LeducGame, LeducInfoSet};
use serde::{Deserialize, Serialize};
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

/// One row of a strategy, as text between the worker and the page.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct ProfileRow {
    card: String,
    public: String,
    history: String,
    probs: Vec<f64>,
}

impl ProfileRow {
    pub fn all(profile: &TabularProfile<LeducInfoSet>) -> Vec<ProfileRow> {
        profile
            .iter()
            .map(|(info_set, probs)| ProfileRow {
                card: info_set.rank.to_string(),
                public: info_set.public.iter().map(ToString::to_string).collect(),
                history: HandText::rounds_text(&info_set.rounds),
                probs: probs.to_vec(),
            })
            .collect()
    }
}

/// How far a strategy is from perfect play, in chips a hand.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct GapView {
    nash_conv: f64,
    exploitability: f64,
    /// The value of the game for player 0 is between these two numbers.
    value_range: [f64; 2],
}

impl From<NashGap> for GapView {
    fn from(gap: NashGap) -> Self {
        let [first, second] = gap.best_response;
        GapView {
            nash_conv: gap.nash_conv,
            exploitability: gap.exploitability,
            value_range: [-second, first],
        }
    }
}

/// What to do with one card at one betting spot.
#[derive(Debug, PartialEq, Serialize)]
struct Cell {
    card: String,
    probabilities: Vec<ActionProb>,
}

/// One betting spot: who is to act, and the betting so far in this round.
#[derive(Debug, PartialEq, Serialize)]
struct Spot {
    player: usize,
    betting: String,
    cells: Vec<Cell>,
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
    ///
    /// # Errors
    ///
    /// When `pkcore` refuses the strategy. It does not, for the rules of this game.
    pub fn random() -> Result<LeducOpponent, JsError> {
        Ok(Self::build_random()?)
    }

    /// Wins the most against [`LeducOpponent::random`]. It is easy to beat.
    ///
    /// # Errors
    ///
    /// When `pkcore` refuses the strategy. It does not, for the rules of this game.
    pub fn beats_random() -> Result<LeducOpponent, JsError> {
        Ok(Self::build_beats_random()?)
    }

    /// Loads the rows of [`LeducTrainer::snapshot`](crate::LeducTrainer::snapshot).
    ///
    /// # Errors
    ///
    /// When `rows` is not JSON of that shape, or does not cover the game.
    pub fn from_json(rows: &str) -> Result<LeducOpponent, JsError> {
        Ok(Self::build_from_json(rows)?)
    }

    /// One block of the strategy: each betting spot of a round, with each card.
    /// Round one has `public` and `round_one` empty.
    #[must_use]
    pub fn grid(&self, public: &str, round_one: &str) -> String {
        Json::of(self.block(public, round_one))
    }

    /// How far this strategy is from perfect play.
    pub fn nash_gap(&self) -> String {
        Json::of(self.gap().map(GapView::from))
    }

    /// Picks an action, and says how likely each one was. `rand` is in [0, 1).
    #[must_use]
    pub fn act(&self, private: &str, public: &str, history: &str, rand: f64) -> String {
        Json::of(self.choose(private, public, history, rand))
    }

    /// The probabilities only.
    #[must_use]
    pub fn probabilities(&self, private: &str, public: &str, history: &str) -> String {
        Json::of(
            self.row(private, public, history)
                .map(|probabilities| Probabilities { probabilities }),
        )
    }
}

impl LeducOpponent {
    /// A strategy from rows that are already known to cover the game.
    pub(crate) fn from_profile(profile: TabularProfile<LeducInfoSet>) -> Self {
        LeducOpponent {
            game: LeducGame::default(),
            profile,
        }
    }

    pub(crate) fn game(&self) -> &LeducGame {
        &self.game
    }

    pub(crate) fn profile(&self) -> &TabularProfile<LeducInfoSet> {
        &self.profile
    }

    pub(crate) fn build_random() -> Result<Self, ShimError> {
        let game = LeducGame::default();
        let profile = TabularProfile::uniform(&game)?;
        Ok(LeducOpponent { game, profile })
    }

    fn build_beats_random() -> Result<Self, ShimError> {
        let LeducOpponent {
            game,
            profile: random,
        } = Self::build_random()?;
        // Each reply holds one seat's rows, so the two together fill both seats.
        let mut profile = TabularProfile::default();
        for player in 0..2 {
            for (info_set, probs) in BestResponse::strategy(&game, &random, player)?.iter() {
                profile.set(info_set.clone(), probs.to_vec())?;
            }
        }
        Ok(LeducOpponent { game, profile })
    }

    /// Accepts exactly the rows that Leduc has, each with the right length.
    fn build_from_json(text: &str) -> Result<Self, ShimError> {
        let rows: Vec<ProfileRow> =
            serde_json::from_str(text).map_err(|error| ShimError::Rows(error.to_string()))?;
        let LeducOpponent {
            game,
            profile: random,
        } = Self::build_random()?;
        let mut profile = TabularProfile::default();
        for row in rows {
            let info_set = HandText::info_set(&row.card, &row.public, &row.history)?;
            if random.get(&info_set).map(<[f64]>::len) != Some(row.probs.len()) {
                return Err(ShimError::Rows(format!("bad row for {info_set}")));
            }
            profile.set(info_set, row.probs)?;
        }
        if profile.len() != random.len() {
            return Err(ShimError::Rows(format!(
                "{} rows, not {}",
                profile.len(),
                random.len()
            )));
        }
        Ok(LeducOpponent { game, profile })
    }

    fn gap(&self) -> Result<NashGap, ShimError> {
        Ok(BestResponse::nash_gap(&self.game, &self.profile)?)
    }

    fn block(&self, public: &str, round_one: &str) -> Result<Vec<Spot>, ShimError> {
        // Any card will do. Only the public card and round one matter here.
        let wanted = HandText::info_set("J", public, round_one)?;
        let round = usize::from(wanted.public.is_some());
        let mut spots: BTreeMap<(usize, usize, Vec<LeducAction>), Vec<Cell>> = BTreeMap::new();
        for (info_set, _) in self.profile.iter() {
            let same_block = info_set.public == wanted.public
                && (round == 0 || info_set.rounds[0] == wanted.rounds[0]);
            if same_block {
                let hand = HandText::example_of(&self.game, info_set)?;
                let betting = info_set.rounds[round].clone();
                spots
                    .entry((betting.len() % 2, betting.len(), betting))
                    .or_default()
                    .push(Cell {
                        card: info_set.rank.to_string(),
                        probabilities: self.row(
                            &hand.private_text(),
                            &hand.public_text(),
                            &hand.history_text(),
                        )?,
                    });
            }
        }
        if spots.is_empty() || (round == 0 && !round_one.is_empty()) {
            return Err(ShimError::History(round_one.to_string()));
        }
        Ok(spots
            .into_iter()
            .map(|((player, _, betting), cells)| Spot {
                player,
                betting: HandText::round_text(&betting),
                cells,
            })
            .collect())
    }

    fn row(
        &self,
        private: &str,
        public: &str,
        history: &str,
    ) -> Result<Vec<ActionProb>, ShimError> {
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

    fn choose(
        &self,
        private: &str,
        public: &str,
        history: &str,
        rand: f64,
    ) -> Result<Choice, ShimError> {
        let probabilities = self.row(private, public, history)?;
        let action = Sampler::pick(probabilities.iter().map(|entry| entry.prob), rand)
            .and_then(|index| probabilities.get(index))
            .ok_or_else(|| ShimError::NoStrategy(history.to_string()))?
            .action
            .clone();
        Ok(Choice {
            action,
            probabilities,
        })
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
        let random_sets: Vec<_> = random
            .profile
            .iter()
            .map(|(info_set, _)| info_set)
            .collect();
        let reply_sets: Vec<_> = beats_random
            .profile
            .iter()
            .map(|(info_set, _)| info_set)
            .collect();
        assert_eq!(random_sets, reply_sets);
    }

    #[test]
    fn random_plays_each_action_equally_often() {
        let random = LeducOpponent::build_random().unwrap();
        let row = random.row("QK", "", "Bet").unwrap();
        assert_eq!(
            row.iter()
                .map(|entry| entry.action.as_str())
                .collect::<Vec<_>>(),
            ["Fold", "Call", "Raise"]
        );
        assert!(
            row.iter()
                .all(|entry| (entry.prob - 1.0 / 3.0).abs() < 1e-12)
        );
    }

    #[test]
    fn random_follows_rand() {
        let random = LeducOpponent::build_random().unwrap();
        for (rand, expected) in [(0.1, "Fold"), (0.5, "Call"), (0.9, "Raise"), (1.0, "Raise")] {
            assert_eq!(
                random.choose("QK", "", "Bet", rand).unwrap().action,
                expected
            );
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

    /// pkcore pins the same number, and two other programs agree with it.
    #[test]
    fn random_opponent_matches_pkcore() {
        let gap = LeducOpponent::build_random().unwrap().gap().unwrap();
        assert!((gap.nash_conv - 4.747_222).abs() < 1e-6, "{gap}");
    }

    #[test]
    fn sixteen_blocks_hold_every_row_once() {
        let random = LeducOpponent::build_random().unwrap();
        let mut blocks = vec![(String::new(), String::new())];
        let lines: Vec<String> =
            serde_json::from_str(&crate::LeducTable::round_one_lines()).unwrap();
        for public in ["J", "Q", "K"] {
            blocks.extend(lines.iter().map(|line| (public.to_string(), line.clone())));
        }
        assert_eq!(blocks.len(), 16);
        for (public, line) in blocks {
            let spots = random.block(&public, &line).unwrap();
            assert_eq!(
                spots.iter().map(|spot| spot.player).collect::<Vec<_>>(),
                [0, 0, 0, 1, 1, 1]
            );
            for spot in &spots {
                assert_eq!(
                    spot.cells
                        .iter()
                        .map(|cell| cell.card.as_str())
                        .collect::<String>(),
                    "JQK"
                );
            }
        }
    }

    #[test]
    fn the_grid_and_the_table_agree() {
        let opponent = LeducOpponent::build_beats_random().unwrap();
        let spots = opponent.block("K", "Check,Check").unwrap();
        let spot = spots.iter().find(|spot| spot.betting == "Bet").unwrap();
        assert_eq!(spot.player, 1);
        assert_eq!(
            spot.cells[2].probabilities,
            opponent.row("QK", "K", "Check,Check|Bet").unwrap()
        );
    }

    #[test]
    fn a_block_that_does_not_exist_is_an_error() {
        let random = LeducOpponent::build_random().unwrap();
        for (public, line) in [("J", ""), ("J", "Bet"), ("", "Bet,Call"), ("X", "Bet,Call")] {
            assert!(random.block(public, line).is_err(), "{public} {line}");
        }
    }

    #[test]
    fn rows_that_are_not_a_leduc_strategy_are_an_error() {
        let rows = ProfileRow::all(&LeducOpponent::build_random().unwrap().profile);
        let refused = |change: fn(&mut Vec<ProfileRow>)| {
            let mut rows = rows.clone();
            change(&mut rows);
            LeducOpponent::build_from_json(&serde_json::to_string(&rows).unwrap()).is_err()
        };
        assert!(!refused(|_| {}));
        assert!(refused(|rows| rows.truncate(287)));
        assert!(refused(|rows| rows[0].probs.push(0.0)));
        assert!(refused(|rows| rows[0].probs[0] = 0.9));
        assert!(refused(|rows| rows[0].history = "Fold".to_string()));
        assert!(LeducOpponent::build_from_json("nonsense").is_err());
    }

    #[test]
    fn no_strategy_when_no_player_is_to_act() {
        let random = LeducOpponent::build_random().unwrap();
        for (private, history) in [("", ""), ("QK", "Check,Check"), ("QK", "Bet,Fold")] {
            assert_eq!(
                random.row(private, "", history),
                Err(ShimError::NotAPlayersTurn)
            );
        }
    }
}
