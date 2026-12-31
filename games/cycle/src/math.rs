//! What the lessons ask, answered in JSON.
//!
//! Nothing here works out a rule or a value. The game is in [`crate::cycle`],
//! the solver is pkcore's, and this module turns their answers into text for
//! JavaScript. A bad question gets `{ "error": "…" }`, never a guess.

use pkcore::PKError;
use pkcore::analysis::gto::solver_config::CfrVariant;
use pkcore::analysis::tabular::TabularSolver;
use pkcore::analysis::tabular::cfr::{Cfr, CfrConfig, UpdateOrder};
use pkcore::games::extensive::{BestResponse, ProfileValue, TabularProfile};
use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::cycle::{Card, CycleGame, Seat};

/// Two values this close are the same one, after rounding.
const SAME: f64 = 1e-9;

/// Why a question has no answer.
#[derive(Clone, Debug, PartialEq)]
enum ShimError {
    /// Not rock, paper or scissors.
    Card(String),
    /// Not three finite numbers.
    Three,
    /// pkcore or the game said no.
    Kernel(PKError),
}

impl std::fmt::Display for ShimError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ShimError::Card(text) => write!(f, "'{text}' is not rock, paper or scissors"),
            ShimError::Three => {
                f.write_str("three finite numbers are needed: rock, paper and scissors")
            }
            ShimError::Kernel(error) => write!(f, "{error:?}"),
        }
    }
}

impl std::error::Error for ShimError {}

impl From<PKError> for ShimError {
    fn from(error: PKError) -> Self {
        ShimError::Kernel(error)
    }
}

#[derive(Debug, Serialize)]
struct Failure {
    error: String,
}

/// Shares of rock, paper and scissors.
#[derive(Debug, Serialize)]
struct Plan {
    mix: [f64; 3],
}

#[derive(Debug, Serialize)]
struct Against {
    replies: [f64; 3],
    best: f64,
    cards: Vec<String>,
}

#[derive(Debug, Serialize)]
struct Round {
    earned: f64,
    regret: [f64; 3],
}

#[derive(Debug, Serialize)]
struct Report {
    iteration: u64,
    regret: [f64; 3],
    next: [f64; 3],
    average: [f64; 3],
    gap: f64,
    next_gap: f64,
}

/// Answers the lessons' questions about one round of the cycle.
///
/// Every list of three is in the order rock, paper, scissors.
#[wasm_bindgen]
pub struct CycleMath;

#[wasm_bindgen]
impl CycleMath {
    /// The plan that no reply can beat.
    ///
    /// JSON: `{ mix }`
    #[must_use]
    pub fn answer(prize: f64) -> String {
        Self::json(Self::find_answer(prize))
    }

    /// What each card earns against a player who plays `mix`, the most that any
    /// of them earns, and which cards earn that much.
    ///
    /// JSON: `{ replies, best, cards }`
    #[must_use]
    pub fn replies(prize: f64, mix: &[f64]) -> String {
        Self::json(Self::find_replies(prize, mix))
    }

    /// One round: what my card earned, and how much more each card would have.
    ///
    /// JSON: `{ earned, regret }`
    #[must_use]
    pub fn round(prize: f64, mine: &str, theirs: &str) -> String {
        Self::json(Self::find_round(prize, mine, theirs))
    }

    /// The plan that regret matching makes: each card in proportion to its
    /// regret. A regret below 0 counts as 0. If none is above 0, equal shares.
    ///
    /// JSON: `{ mix }`
    #[must_use]
    pub fn plan(regret: &[f64]) -> String {
        Self::json(Self::match_regret(regret))
    }
}

impl CycleMath {
    /// The answer as JSON, or `{ "error": … }`.
    fn json<T: Serialize>(answer: Result<T, ShimError>) -> String {
        let text = match answer {
            Ok(value) => serde_json::to_string(&value),
            Err(error) => serde_json::to_string(&Failure {
                error: error.to_string(),
            }),
        };
        text.unwrap_or_else(|_| r#"{"error":"the answer could not be written"}"#.to_string())
    }

    /// Three finite numbers, in the order rock, paper, scissors.
    fn three(numbers: &[f64]) -> Result<[f64; 3], ShimError> {
        match <[f64; 3]>::try_from(numbers) {
            Ok(three) if three.iter().all(|number| number.is_finite()) => Ok(three),
            _ => Err(ShimError::Three),
        }
    }

    /// The card that `text` names.
    fn card(text: &str) -> Result<Card, ShimError> {
        Card::ALL
            .into_iter()
            .find(|card| card.to_string() == text)
            .ok_or_else(|| ShimError::Card(text.to_string()))
    }

    fn find_answer(prize: f64) -> Result<Plan, ShimError> {
        let mix = CycleGame::new(prize)?.answer();
        Ok(Plan { mix })
    }

    fn find_replies(prize: f64, mix: &[f64]) -> Result<Against, ShimError> {
        let game = CycleGame::new(prize)?;
        let mut profile = TabularProfile::uniform(&game)?;
        profile.set(Seat::First, Self::three(mix)?.to_vec())?;
        let values =
            ProfileValue::actions(&game, &profile, &Seat::Second)?.ok_or(PKError::Incomplete)?;
        let replies = Self::three(&values)?;
        let best = BestResponse::value(&game, &profile, 1)?;
        let cards = Card::ALL
            .into_iter()
            .zip(replies)
            .filter(|(_, value)| best - value < SAME)
            .map(|(card, _)| card.to_string())
            .collect();
        Ok(Against {
            replies,
            best,
            cards,
        })
    }

    fn find_round(prize: f64, mine: &str, theirs: &str) -> Result<Round, ShimError> {
        let game = CycleGame::new(prize)?;
        let theirs = Self::card(theirs)?;
        let earned = game.earns(Self::card(mine)?, theirs);
        let regret = Card::ALL.map(|other| game.earns(other, theirs) - earned);
        Ok(Round { earned, regret })
    }

    /// pkcore does this inside `InfoNode::current_strategy`, for regrets it has
    /// added up itself. It cannot be given any, so the rule is written again
    /// here. `plan_agrees_with_the_learner` holds the two together.
    fn match_regret(regret: &[f64]) -> Result<Plan, ShimError> {
        let wanted = Self::three(regret)?.map(|number| number.max(0.0));
        let total: f64 = wanted.iter().sum();
        let mix = if total > 0.0 {
            wanted.map(|number| number / total)
        } else {
            [1.0 / 3.0; 3]
        };
        Ok(Plan { mix })
    }
}

/// Two copies of a learner that play each other, one step at a time.
///
/// Each player has one decision, so pkcore's CFR is plain regret matching here.
#[wasm_bindgen]
pub struct CycleLearner {
    solver: Cfr<CycleGame>,
}

#[wasm_bindgen]
impl CycleLearner {
    /// A learner that knows nothing yet.
    ///
    /// # Errors
    ///
    /// If `prize` is not a finite number above 0.
    #[wasm_bindgen(constructor)]
    pub fn new(prize: f64) -> Result<CycleLearner, JsError> {
        Ok(Self::build(prize)?)
    }

    /// Takes `iterations` more steps, then reports on player 0. Player 1 learns
    /// the same thing. `step(0)` only reports.
    ///
    /// `gap` is what both players' best replies earn against the average, added
    /// together. `next_gap` is the same against the plan it will play next.
    ///
    /// JSON: `{ iteration, regret, next, average, gap, next_gap }`
    pub fn step(&mut self, iterations: u32) -> String {
        CycleMath::json(self.advance(iterations))
    }
}

impl CycleLearner {
    fn build(prize: f64) -> Result<Self, ShimError> {
        let config = CfrConfig {
            variant: CfrVariant::Vanilla,
            order: UpdateOrder::Simultaneous,
        };
        Ok(CycleLearner {
            solver: Cfr::new(CycleGame::new(prize)?, config)?,
        })
    }

    fn advance(&mut self, iterations: u32) -> Result<Report, ShimError> {
        self.solver.run(u64::from(iterations))?;
        let game = *self.solver.game();
        let average = self.solver.average_profile();
        let mut next = TabularProfile::uniform(&game)?;
        for seat in [Seat::First, Seat::Second] {
            let node = self.solver.table().node(&seat).ok_or(PKError::Incomplete)?;
            next.set(seat, node.current_strategy())?;
        }
        let node = self
            .solver
            .table()
            .node(&Seat::First)
            .ok_or(PKError::Incomplete)?;
        Ok(Report {
            iteration: self.solver.iteration(),
            regret: CycleMath::three(node.regret())?,
            next: CycleMath::three(&node.current_strategy())?,
            average: CycleMath::three(&node.average_strategy())?,
            gap: BestResponse::nash_gap(&game, &average)?.nash_conv,
            next_gap: BestResponse::nash_gap(&game, &next)?.nash_conv,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    const THIRD: f64 = 1.0 / 3.0;

    /// Reads answers and compares them, for the tests.
    struct Expect;

    impl Expect {
        fn read(text: &str) -> Value {
            serde_json::from_str(text).unwrap()
        }

        #[track_caller]
        fn close(actual: f64, expected: f64) {
            assert!(
                (actual - expected).abs() < 1e-9,
                "{actual} is not {expected}"
            );
        }

        #[track_caller]
        fn all_close(actual: [f64; 3], expected: [f64; 3]) {
            for (actual, expected) in actual.into_iter().zip(expected) {
                Self::close(actual, expected);
            }
        }

        fn after(prize: f64, steps: u32) -> Report {
            CycleLearner::build(prize).unwrap().advance(steps).unwrap()
        }
    }

    #[test]
    fn the_answer_plays_paper_most_when_rock_wins_two() {
        Expect::all_close(CycleMath::find_answer(1.0).unwrap().mix, [THIRD; 3]);
        Expect::all_close(CycleMath::find_answer(2.0).unwrap().mix, [0.25, 0.5, 0.25]);
    }

    #[test]
    fn replies_name_every_card_that_is_best() {
        let always_rock = CycleMath::find_replies(2.0, &[1.0, 0.0, 0.0]).unwrap();
        Expect::all_close(always_rock.replies, [0.0, 1.0, -2.0]);
        Expect::close(always_rock.best, 1.0);
        assert_eq!(always_rock.cards, ["Paper"]);

        let half_rock = CycleMath::find_replies(2.0, &[0.5, 0.25, 0.25]).unwrap();
        Expect::all_close(half_rock.replies, [0.25, 0.25, -0.75]);
        assert_eq!(half_rock.cards, ["Rock", "Paper"]);

        let answer = CycleMath::find_replies(2.0, &[0.25, 0.5, 0.25]).unwrap();
        Expect::close(answer.best, 0.0);
        assert_eq!(answer.cards, ["Rock", "Paper", "Scissors"]);
    }

    #[test]
    fn one_round_gives_its_regrets() {
        // I play scissors, they play rock: I lose the prize. Rock would tie, and paper would win 1.
        let round = CycleMath::find_round(2.0, "Scissors", "Rock").unwrap();
        Expect::close(round.earned, -2.0);
        Expect::all_close(round.regret, [2.0, 3.0, 0.0]);

        // After the best card, nothing is above 0.
        let best = CycleMath::find_round(2.0, "Rock", "Scissors").unwrap();
        Expect::close(best.earned, 2.0);
        Expect::all_close(best.regret, [0.0, -3.0, -2.0]);
    }

    #[test]
    fn plan_shares_by_regret_above_zero() {
        Expect::all_close(
            CycleMath::match_regret(&[2.0, 3.0, 0.0]).unwrap().mix,
            [0.4, 0.6, 0.0],
        );
        Expect::all_close(
            CycleMath::match_regret(&[1.0, -5.0, 1.0]).unwrap().mix,
            [0.5, 0.0, 0.5],
        );
        for nothing_wanted in [[0.0; 3], [-1.0, -2.0, -3.0]] {
            Expect::all_close(
                CycleMath::match_regret(&nothing_wanted).unwrap().mix,
                [THIRD; 3],
            );
        }
    }

    #[test]
    fn plan_agrees_with_the_learner() {
        for prize in [1.0, 2.0, 3.0] {
            let mut learner = CycleLearner::build(prize).unwrap();
            for _ in 0..100 {
                let report = learner.advance(1).unwrap();
                Expect::all_close(
                    CycleMath::match_regret(&report.regret).unwrap().mix,
                    report.next,
                );
            }
        }
    }

    #[test]
    fn the_first_two_steps_match_the_page() {
        let one = Expect::after(2.0, 1);
        Expect::all_close(one.regret, [THIRD, 0.0, -THIRD]);
        Expect::all_close(one.next, [1.0, 0.0, 0.0]);
        Expect::all_close(one.average, [THIRD; 3]);
        Expect::close(one.gap, 2.0 / 3.0);
        Expect::close(one.next_gap, 2.0);

        let two = Expect::after(2.0, 2);
        Expect::all_close(two.regret, [THIRD, 1.0, -7.0 / 3.0]);
        Expect::all_close(two.next, [0.25, 0.75, 0.0]);
        Expect::all_close(two.average, [2.0 / 3.0, 1.0 / 6.0, 1.0 / 6.0]);
        // The second step makes the average worse. The page says so.
        Expect::close(two.gap, 1.0);
    }

    #[test]
    fn a_new_learner_plays_equal_shares() {
        let start = Expect::after(2.0, 0);
        assert_eq!(start.iteration, 0);
        Expect::all_close(start.regret, [0.0; 3]);
        Expect::all_close(start.next, [THIRD; 3]);
        Expect::all_close(start.average, [THIRD; 3]);
    }

    #[test]
    fn equal_wins_teach_it_nothing() {
        let report = Expect::after(1.0, 1_000);
        Expect::all_close(report.regret, [0.0; 3]);
        Expect::all_close(report.next, [THIRD; 3]);
        Expect::close(report.gap, 0.0);
    }

    #[test]
    fn the_average_reaches_the_answer() {
        for prize in [2.0, 3.0] {
            let report = Expect::after(prize, 10_000);
            let answer = CycleGame::new(prize).unwrap().answer();
            for (share, target) in report.average.into_iter().zip(answer) {
                assert!(
                    (share - target).abs() < 0.01,
                    "{share} is not near {target}"
                );
            }
            assert!(report.gap < 0.03, "{}", report.gap);
            // The plan it plays next does not settle.
            assert!(report.next_gap > 0.1, "{}", report.next_gap);
        }
    }

    #[test]
    fn split_steps_equal_one_long_run() {
        let mut learner = CycleLearner::build(2.0).unwrap();
        learner.step(10);
        assert_eq!(
            learner.step(90),
            CycleLearner::build(2.0).unwrap().step(100)
        );
    }

    #[test]
    fn bad_input_is_an_error() {
        let equal = [THIRD; 3];
        for text in [
            CycleMath::answer(0.0),
            CycleMath::answer(f64::NAN),
            CycleMath::replies(-1.0, &equal),
            CycleMath::replies(2.0, &[0.5, 0.5]),
            CycleMath::replies(2.0, &[0.5, 0.5, 0.5]),
            CycleMath::replies(2.0, &[1.5, -0.5, 0.0]),
            CycleMath::replies(2.0, &[f64::NAN, 0.5, 0.5]),
            CycleMath::round(2.0, "A", "Rock"),
            CycleMath::round(2.0, "Rock", ""),
            CycleMath::plan(&[1.0]),
            CycleMath::plan(&[f64::INFINITY, 0.0, 0.0]),
        ] {
            let answer = Expect::read(&text);
            assert!(answer["error"].is_string(), "{text}");
            assert_eq!(answer.as_object().unwrap().len(), 1, "{text}");
        }
        assert!(CycleLearner::build(0.0).is_err());
    }

    #[test]
    fn the_json_has_the_names_the_page_reads() {
        let names = |text: &str| -> Vec<String> {
            Expect::read(text)
                .as_object()
                .unwrap()
                .keys()
                .cloned()
                .collect()
        };
        assert_eq!(names(&CycleMath::answer(2.0)), ["mix"]);
        assert_eq!(
            names(&CycleMath::replies(2.0, &[1.0, 0.0, 0.0])),
            ["best", "cards", "replies"]
        );
        assert_eq!(
            names(&CycleMath::round(2.0, "Scissors", "Rock")),
            ["earned", "regret"]
        );
        assert_eq!(names(&CycleMath::plan(&[1.0, 0.0, 0.0])), ["mix"]);
        assert_eq!(
            names(&CycleLearner::build(2.0).unwrap().step(1)),
            ["average", "gap", "iteration", "next", "next_gap", "regret"]
        );
    }
}
