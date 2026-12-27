//! Scores for the math page. `pkcore` does the math; this file turns a list of
//! 12 numbers into a strategy, and the answer into JSON.

use std::collections::BTreeSet;

use pkcore::PKError;
use pkcore::games::extensive::{BestResponse, ExtensiveGame, NashGap, ProfileValue, TabularProfile, Turn};
use pkcore::games::kuhn::{KuhnCard, KuhnGame, KuhnInfoSet, KuhnNode, KuhnStrategy};
use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::{err, history_to_string, parse_card, parse_history};

// ── The twelve numbers ────────────────────────────────────────────────────────

/// A strategy for both players as 12 numbers: the chance of the second action
/// (Bet or Call) at each info set. The order is the row order of
/// `full_strategy_table`.
struct Mix;

impl Mix {
    const HISTORIES: [&str; 4] = ["", "Check", "Bet", "Check,Bet"];
    const CARDS: [KuhnCard; 3] = [KuhnCard::Jack, KuhnCard::Queen, KuhnCard::King];
    const LEN: usize = Self::HISTORIES.len() * Self::CARDS.len();

    /// The 12 info sets, in the order of the numbers.
    fn info_sets() -> impl Iterator<Item = KuhnInfoSet> {
        Self::HISTORIES
            .iter()
            .filter_map(|history| parse_history(history))
            .flat_map(|history| Self::CARDS.map(|card| KuhnInfoSet::new(card, history.clone())))
    }

    fn profile(mix: &[f64]) -> Result<TabularProfile<KuhnInfoSet>, String> {
        if mix.len() != Self::LEN {
            return Err(format!("Expected {} numbers, got {}", Self::LEN, mix.len()));
        }
        let mut profile = TabularProfile::default();
        for (info_set, &chance) in Self::info_sets().zip(mix) {
            if !(0.0..=1.0).contains(&chance) {
                return Err(format!("The chance at {info_set} must be from 0 to 1, got {chance}"));
            }
            profile
                .set(info_set, vec![1.0 - chance, chance])
                .map_err(|e| e.to_string())?;
        }
        Ok(profile)
    }

    /// The numbers of `profile`. An info set with no row is `None`.
    fn of(profile: &TabularProfile<KuhnInfoSet>) -> Vec<Option<f64>> {
        Self::info_sets()
            .map(|info_set| profile.get(&info_set).and_then(|row| row.get(1)).copied())
            .collect()
    }
}

// ── JSON types ────────────────────────────────────────────────────────────────

#[derive(Serialize)]
struct Ending {
    p0_card: String,
    p1_card: String,
    history: String,
    payoff: [i32; 2],
}

#[derive(Serialize)]
struct GameResult {
    endings: Vec<Ending>,
    info_sets: usize,
    decisions: usize,
}

#[derive(Serialize)]
struct MixResult {
    mix: Vec<Option<f64>>,
}

#[derive(Serialize)]
struct ScoreResult {
    /// What P0 wins per hand, in chips.
    value: f64,
    best_response: [f64; 2],
    nash_conv: f64,
    exploitability: f64,
    /// Each player's best reply. The other player's places are `null`.
    replies: [Vec<Option<f64>>; 2],
}

#[derive(Serialize)]
struct ActionValue {
    action: String,
    value: Option<f64>,
}

#[derive(Serialize)]
struct SpotResult {
    actions: Vec<ActionValue>,
    reachable: bool,
}

// ── The tree ──────────────────────────────────────────────────────────────────

/// Walks the whole game to list it. It works out no values.
#[derive(Default)]
struct TreeWalk {
    endings: Vec<Ending>,
    info_sets: BTreeSet<KuhnInfoSet>,
    decisions: usize,
}

impl TreeWalk {
    fn visit(&mut self, node: &KuhnNode) -> Result<(), PKError> {
        match KuhnGame.turn(node) {
            Turn::Chance => {
                for (next, _) in KuhnGame.chance_outcomes(node) {
                    self.visit(&next)?;
                }
            }
            Turn::Player(player) => {
                self.decisions += 1;
                self.info_sets.insert(KuhnGame.info_set(node, player)?);
                for action in KuhnGame.legal_actions(node) {
                    self.visit(&KuhnGame.apply(node, action)?)?;
                }
            }
            Turn::Terminal => {
                if let KuhnNode::Dealt(state) = node {
                    self.endings.push(Ending {
                        p0_card: state.card(0).to_string(),
                        p1_card: state.card(1).to_string(),
                        history: history_to_string(state.history()),
                        payoff: state.payoff()?,
                    });
                }
            }
        }
        Ok(())
    }
}

// ── WASM exports ──────────────────────────────────────────────────────────────

/// Scores Kuhn poker strategies for the math page.
///
/// A `mix` is 12 numbers: the chance of Bet or Call when opening, after a
/// check, after a bet, and after check-bet, with J, Q, K in each. A bad mix is
/// an error. It is never clamped, so the page cannot score a strategy that is
/// not the one on the screen.
#[wasm_bindgen]
pub struct KuhnMath;

#[wasm_bindgen]
impl KuhnMath {
    /// Every deal and betting line, with its payoff in chips.
    ///
    /// Returns JSON:
    /// `{ endings: [{ p0_card, p1_card, history, payoff }], info_sets, decisions }`
    #[must_use]
    pub fn game() -> String {
        let mut walk = TreeWalk::default();
        Self::json(walk.visit(&KuhnGame.root()).map_err(|e| e.to_string()).map(|()| GameResult {
            endings: walk.endings,
            info_sets: walk.info_sets.len(),
            decisions: walk.decisions,
        }))
    }

    /// The mix of the equilibrium at `alpha`, which must be in [0, 1/3].
    ///
    /// Returns JSON: `{ mix: [12 numbers] }`
    #[must_use]
    pub fn equilibrium(alpha: f64) -> String {
        Self::json(
            KuhnStrategy::gto(alpha)
                .map_err(|e| format!("Invalid alpha: {e}"))
                .map(|strategy| MixResult { mix: Mix::of(&TabularProfile::from(&strategy)) }),
        )
    }

    /// What `mix` is worth to P0, and what each player could earn against it.
    ///
    /// `replies` holds P0's best reply, then P1's, in mix order. The places
    /// where the other player acts are `null`.
    ///
    /// Returns JSON:
    /// `{ value, best_response: [p0, p1], nash_conv, exploitability, replies: [mix, mix] }`
    #[must_use]
    pub fn score(mix: &[f64]) -> String {
        Self::json(Mix::profile(mix).and_then(|profile| Self::scored(&profile).map_err(|e| e.to_string())))
    }

    /// The value of each action to the player who acts with `card` after
    /// `history`, when both follow `mix`.
    ///
    /// If the other player never lets the hand get there, `reachable` is false
    /// and each value is `null`.
    ///
    /// Returns JSON: `{ actions: [{ action, value }], reachable }`
    #[must_use]
    pub fn spot(mix: &[f64], card: &str, history: &str) -> String {
        Self::json(Self::valued(mix, card, history))
    }
}

impl KuhnMath {
    fn json<T: Serialize>(result: Result<T, String>) -> String {
        match result {
            Ok(value) => serde_json::to_string(&value).unwrap_or_else(|e| err(&e.to_string())),
            Err(message) => err(&message),
        }
    }

    fn scored(profile: &TabularProfile<KuhnInfoSet>) -> Result<ScoreResult, PKError> {
        let [value, _] = ProfileValue::of(&KuhnGame, profile)?;
        let NashGap { best_response, nash_conv, exploitability } = BestResponse::nash_gap(&KuhnGame, profile)?;
        Ok(ScoreResult {
            value,
            best_response,
            nash_conv,
            exploitability,
            replies: [
                Mix::of(&BestResponse::strategy(&KuhnGame, profile, 0)?),
                Mix::of(&BestResponse::strategy(&KuhnGame, profile, 1)?),
            ],
        })
    }

    fn valued(mix: &[f64], card: &str, history: &str) -> Result<SpotResult, String> {
        let profile = Mix::profile(mix)?;
        let info_set = KuhnInfoSet::new(
            parse_card(card).ok_or_else(|| format!("Invalid card '{card}'"))?,
            parse_history(history).ok_or_else(|| format!("Invalid history '{history}'"))?,
        );
        // Any equilibrium lists the actions, in the same order as the values.
        let strategy = KuhnStrategy::default();
        let names = strategy.action_probs(&info_set);
        if names.is_empty() {
            return Err(format!("No decision after '{history}'"));
        }
        let values = ProfileValue::actions(&KuhnGame, &profile, &info_set).map_err(|e| e.to_string())?;
        Ok(SpotResult {
            actions: names
                .iter()
                .enumerate()
                .map(|(place, (action, _))| ActionValue {
                    action: action.to_string(),
                    value: values.as_ref().and_then(|v| v.get(place)).copied(),
                })
                .collect(),
            reachable: values.is_some(),
        })
    }
}

#[cfg(test)]
mod math_tests {
    use super::*;
    use serde_json::Value;

    const THIRD: f64 = 1.0 / 3.0;

    /// The JSON one `KuhnMath` call returned.
    struct Reply(Value);

    impl Reply {
        fn of(json: &str) -> Self {
            Self(serde_json::from_str(json).expect("KuhnMath returns JSON"))
        }

        fn mix(alpha: f64) -> Vec<f64> {
            Self::of(&KuhnMath::equilibrium(alpha)).numbers("mix")
        }

        fn number(&self, field: &str) -> f64 {
            self.0[field].as_f64().unwrap_or_else(|| panic!("no number {field} in {}", self.0))
        }

        fn numbers(&self, field: &str) -> Vec<f64> {
            let list = self.0[field].as_array().unwrap_or_else(|| panic!("no list {field} in {}", self.0));
            list.iter().map(|n| n.as_f64().expect("a number")).collect()
        }

        /// The action names and values of a `spot` reply.
        fn actions(&self) -> Vec<(&str, Option<f64>)> {
            let list = self.0["actions"].as_array().unwrap_or_else(|| panic!("no actions in {}", self.0));
            list.iter()
                .map(|a| (a["action"].as_str().expect("a name"), a["value"].as_f64()))
                .collect()
        }

        fn is_error(&self) -> bool {
            self.0["error"].is_string()
        }
    }

    struct Close;

    impl Close {
        fn check(actual: f64, expected: f64) {
            assert!((actual - expected).abs() < 1e-9, "got {actual}, expected {expected}");
        }
    }

    #[test]
    fn the_game_has_thirty_endings() {
        let game = Reply::of(&KuhnMath::game());
        let endings = game.0["endings"].as_array().expect("endings is a list");

        assert_eq!(endings.len(), 30);
        assert_eq!(game.0["decisions"], 24);
        assert_eq!(game.0["info_sets"], 12);
    }

    #[test]
    fn an_ending_says_who_won_what() {
        let game = Reply::of(&KuhnMath::game());
        let ending = game.0["endings"]
            .as_array()
            .expect("endings is a list")
            .iter()
            .find(|e| e["p0_card"] == "J" && e["p1_card"] == "K" && e["history"] == "Check,Bet,Call")
            .expect("the line is in the tree");

        assert_eq!(ending["payoff"], serde_json::json!([-2, 2]));
    }

    #[test]
    fn the_mix_is_in_strategy_table_order() {
        // Opening, after a check, after a bet, after check-bet; J, Q, K in each.
        let expected = [0.2, 0.0, 0.6, THIRD, 0.0, 1.0, 0.0, THIRD, 1.0, 0.0, 0.2 + THIRD, 1.0];
        let mix = Reply::mix(0.2);

        assert_eq!(mix.len(), 12);
        for (actual, expected) in mix.into_iter().zip(expected) {
            Close::check(actual, expected);
        }
    }

    #[test]
    fn every_alpha_is_an_equilibrium() {
        for alpha in [0.0, 0.1, 0.2, THIRD] {
            let score = Reply::of(&KuhnMath::score(&Reply::mix(alpha)));
            Close::check(score.number("value"), -1.0 / 18.0);
            Close::check(score.number("nash_conv"), 0.0);
        }
    }

    #[test]
    fn an_alpha_outside_the_family_is_an_error() {
        for alpha in [-0.1, 0.34, f64::NAN] {
            assert!(Reply::of(&KuhnMath::equilibrium(alpha)).is_error(), "alpha {alpha}");
        }
    }

    #[test]
    fn uniform_play_is_far_from_equilibrium() {
        let score = Reply::of(&KuhnMath::score(&[0.5; 12]));
        let best = score.numbers("best_response");

        Close::check(score.number("value"), 1.0 / 8.0);
        Close::check(best[0], 1.0 / 2.0);
        Close::check(best[1], 5.0 / 12.0);
        Close::check(score.number("nash_conv"), 11.0 / 12.0);
        Close::check(score.number("exploitability"), 11.0 / 24.0);
    }

    #[test]
    fn each_preset_leak_has_its_known_price() {
        // (place in the mix, leak, who profits, what the best reply earns, nash_conv)
        let leaks = [
            (3, 0.0, 0, 1.0 / 18.0, 1.0 / 9.0), // P1's Jack never bluffs
            (7, 1.0, 0, 1.0 / 18.0, 1.0 / 9.0), // P1's Queen always calls
            (7, 0.0, 0, 1.0 / 9.0, 1.0 / 6.0),  // P1's Queen never calls
            (0, 0.0, 1, 1.0 / 9.0, 1.0 / 18.0), // P0's Jack never bluffs, King always bets
        ];
        for (place, leak, winner, earns, nash_conv) in leaks {
            let mut mix = Reply::mix(THIRD);
            mix[place] = leak;
            let score = Reply::of(&KuhnMath::score(&mix));
            Close::check(score.numbers("best_response")[winner], earns);
            Close::check(score.number("nash_conv"), nash_conv);
        }
    }

    #[test]
    fn playing_the_best_reply_earns_what_it_promises() {
        let mix = [0.5; 12];
        let score = Reply::of(&KuhnMath::score(&mix));
        let best = score.numbers("best_response");

        for (player, own) in [(0, [0, 1, 2, 9, 10, 11]), (1, [3, 4, 5, 6, 7, 8])] {
            let mut played = mix;
            for place in own {
                played[place] = score.0["replies"][player][place].as_f64().expect("a chance");
            }
            let value = Reply::of(&KuhnMath::score(&played)).number("value");
            Close::check(if player == 0 { value } else { -value }, best[player]);
        }
    }

    #[test]
    fn a_bad_mix_is_an_error() {
        let mut bad = vec![vec![0.5; 11], vec![0.5; 13], vec![]];
        for wrong in [f64::NAN, -0.1, 1.1] {
            let mut mix = vec![0.5; 12];
            mix[4] = wrong;
            bad.push(mix);
        }
        for mix in bad {
            assert!(Reply::of(&KuhnMath::score(&mix)).is_error(), "score {mix:?}");
            assert!(Reply::of(&KuhnMath::spot(&mix, "Q", "Bet")).is_error(), "spot {mix:?}");
        }
    }

    #[test]
    fn a_mixed_spot_is_indifferent() {
        let mix = Reply::mix(0.2);
        for (card, history) in [("J", ""), ("J", "Check"), ("Q", "Bet"), ("Q", "Check,Bet")] {
            let spot = Reply::of(&KuhnMath::spot(&mix, card, history));
            let actions = spot.actions();
            assert_eq!(spot.0["reachable"], true);
            assert_eq!(actions.len(), 2);
            Close::check(actions[0].1.expect("a value"), actions[1].1.expect("a value"));
        }
    }

    #[test]
    fn a_spot_names_its_actions() {
        // One bluff for each value bet: a call wins 2 half the time and loses 2 half the time.
        let mix = [1.0, 0.0, 1.0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
        let spot = Reply::of(&KuhnMath::spot(&mix, "Q", "Bet"));
        let actions = spot.actions();

        assert_eq!([actions[0].0, actions[1].0], ["Fold", "Call"]);
        Close::check(actions[0].1.expect("a value"), -1.0);
        Close::check(actions[1].1.expect("a value"), 0.0);
    }

    #[test]
    fn an_unreachable_spot_says_so() {
        let spot = Reply::of(&KuhnMath::spot(&Reply::mix(0.0), "Q", "Bet"));

        assert_eq!(spot.0["reachable"], false);
        assert_eq!(spot.actions(), [("Fold", None), ("Call", None)]);
    }

    #[test]
    fn a_spot_that_is_not_a_decision_is_an_error() {
        for (card, history) in [("A", ""), ("Q", "Raise"), ("Q", "Bet,Call"), ("Q", "Call")] {
            assert!(Reply::of(&KuhnMath::spot(&[0.5; 12], card, history)).is_error(), "{card} {history}");
        }
    }
}
