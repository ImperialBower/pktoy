mod math;

use pkcore::games::kuhn::{
    KuhnAction, KuhnCard, KuhnCfr, KuhnHistory, KuhnInfoSet, KuhnState, KuhnStrategy,
};
use serde::Serialize;
use wasm_bindgen::prelude::*;

#[wasm_bindgen(start)]
pub fn main() {
    console_error_panic_hook::set_once();
}

// ── App info ──────────────────────────────────────────────────────────────────

/// Facts about this build of the web app.
#[wasm_bindgen]
pub struct AppInfo;

#[wasm_bindgen]
impl AppInfo {
    /// The web app version, from `Cargo.toml`. This is not the `pkcore` version.
    #[must_use]
    pub fn version() -> String {
        env!("CARGO_PKG_VERSION").to_string()
    }
}

// ── Parsing helpers ───────────────────────────────────────────────────────────

/// Cards, actions and histories as the text the page uses.
pub(crate) struct KuhnText;

impl KuhnText {
    /// `J`, `Q` or `K`.
    pub(crate) fn card(s: &str) -> Option<KuhnCard> {
        match s {
            "J" => Some(KuhnCard::Jack),
            "Q" => Some(KuhnCard::Queen),
            "K" => Some(KuhnCard::King),
            _ => None,
        }
    }

    /// `Check`, `Bet`, `Call` or `Fold`.
    fn action(s: &str) -> Option<KuhnAction> {
        match s {
            "Check" => Some(KuhnAction::Check),
            "Bet" => Some(KuhnAction::Bet),
            "Call" => Some(KuhnAction::Call),
            "Fold" => Some(KuhnAction::Fold),
            _ => None,
        }
    }

    /// Actions with commas between them. An empty text is the start of a hand.
    pub(crate) fn history(s: &str) -> Option<KuhnHistory> {
        let mut h = KuhnHistory::new();
        if s.is_empty() {
            return Some(h);
        }
        for part in s.split(',') {
            h = h.push(Self::action(part.trim())?);
        }
        Some(h)
    }

    /// The text that [`Self::history`] reads.
    pub(crate) fn of_history(h: &KuhnHistory) -> String {
        h.as_slice()
            .iter()
            .map(std::string::ToString::to_string)
            .collect::<Vec<_>>()
            .join(",")
    }
}

// ── JSON types ────────────────────────────────────────────────────────────────

#[derive(Serialize)]
struct DealResult {
    p0_card: String,
    p1_card: String,
    legal_actions: Vec<String>,
}

#[derive(Serialize)]
struct ApplyResult {
    history: String,
    is_terminal: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    payoff: Option<[i32; 2]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    legal_actions: Option<Vec<String>>,
}

#[derive(Serialize)]
struct ProbEntry {
    action: String,
    prob: f64,
}

#[derive(Serialize)]
struct GtoResult {
    action: String,
    probabilities: Vec<ProbEntry>,
}

#[derive(Serialize)]
struct HintResult {
    probabilities: Vec<ProbEntry>,
}

#[derive(Serialize)]
struct StrategyRow {
    player: u8,
    history: String,
    card: String,
    probabilities: Vec<ProbEntry>,
}

#[derive(Serialize)]
struct StrategyTable {
    rows: Vec<StrategyRow>,
}

#[derive(Serialize)]
struct CfrRow {
    player: u8,
    history: String,
    card: String,
    learned: Vec<ProbEntry>,
    nash: Vec<ProbEntry>,
}

#[derive(Serialize)]
struct CfrResult {
    iterations: u32,
    exploitability: f64,
    /// The equilibrium in the `nash` columns: `KuhnStrategy::gto(alpha)`.
    alpha: f64,
    rows: Vec<CfrRow>,
}

#[derive(Serialize)]
struct ExploitResult {
    iterations: u32,
    exploitability: f64,
}

#[derive(Serialize)]
pub(crate) struct ErrorResult {
    error: String,
}

impl ErrorResult {
    /// A refusal as JSON: `{ error }`.
    pub(crate) fn json(msg: &str) -> String {
        serde_json::to_string(&Self {
            error: msg.to_string(),
        })
        .unwrap_or_default()
    }
}

// ── Learned alpha ─────────────────────────────────────────────────────────────

/// Which equilibrium a learned strategy is heading for.
struct LearnedAlpha;

impl LearnedAlpha {
    /// How often P0 opens with a bet holding a Jack, held to [0, 1/3].
    fn of(strategy: &KuhnStrategy) -> f64 {
        let opening_jack = KuhnInfoSet::new(KuhnCard::Jack, KuhnHistory::new());
        strategy
            .action_probs(&opening_jack)
            .iter()
            .find(|(action, _)| *action == KuhnAction::Bet)
            .map_or(0.0, |(_, prob)| prob.clamp(0.0, 1.0 / 3.0))
    }
}

// ── WASM exports ──────────────────────────────────────────────────────────────

/// Plays a hand of Kuhn poker for the trainer page, and shows the plans behind it.
#[wasm_bindgen]
pub struct KuhnTrainer;

#[wasm_bindgen]
impl KuhnTrainer {
    /// Deal a new hand. `rand` should be in [0, 1).
    ///
    /// Returns JSON: `{ p0_card, p1_card, legal_actions }`
    #[must_use]
    pub fn deal(rand: f64) -> String {
        const DEALS: [(KuhnCard, KuhnCard); 6] = [
            (KuhnCard::Jack, KuhnCard::Queen),
            (KuhnCard::Jack, KuhnCard::King),
            (KuhnCard::Queen, KuhnCard::Jack),
            (KuhnCard::Queen, KuhnCard::King),
            (KuhnCard::King, KuhnCard::Jack),
            (KuhnCard::King, KuhnCard::Queen),
        ];
        // The floor of a number in [0, 6), held to the last deal.
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
        let idx = ((rand * 6.0).floor() as usize).min(5);
        let (p0, p1) = DEALS[idx];

        let state = match KuhnState::new(p0, p1) {
            Ok(s) => s,
            Err(e) => return ErrorResult::json(&format!("Invalid deal: {e}")),
        };
        let legal_actions = state
            .legal_actions()
            .iter()
            .map(std::string::ToString::to_string)
            .collect();

        serde_json::to_string(&DealResult {
            p0_card: p0.to_string(),
            p1_card: p1.to_string(),
            legal_actions,
        })
        .unwrap_or_default()
    }

    /// Apply an action to the current game state.
    ///
    /// Returns JSON: `{ history, is_terminal, payoff?, legal_actions? }`
    #[must_use]
    pub fn apply_action(p0_card: &str, p1_card: &str, history: &str, action: &str) -> String {
        let Some(p0) = KuhnText::card(p0_card) else {
            return ErrorResult::json(&format!("Invalid card '{p0_card}'"));
        };
        let Some(p1) = KuhnText::card(p1_card) else {
            return ErrorResult::json(&format!("Invalid card '{p1_card}'"));
        };
        let Some(hist) = KuhnText::history(history) else {
            return ErrorResult::json(&format!("Invalid history '{history}'"));
        };
        let Some(act) = KuhnText::action(action) else {
            return ErrorResult::json(&format!("Invalid action '{action}'"));
        };

        // Reconstruct state at the current history position by replaying actions.
        let mut state = match KuhnState::new(p0, p1) {
            Ok(s) => s,
            Err(e) => return ErrorResult::json(&format!("Invalid deal: {e}")),
        };
        for &a in hist.as_slice() {
            state = match state.apply(a) {
                Ok(s) => s,
                Err(e) => return ErrorResult::json(&format!("Failed to replay history: {e}")),
            };
        }

        let next = match state.apply(act) {
            Ok(s) => s,
            Err(e) => return ErrorResult::json(&format!("Illegal action '{action}': {e}")),
        };

        let new_history = KuhnText::of_history(next.history());

        if next.is_terminal() {
            let payoff = next.payoff().unwrap_or([0, 0]);
            serde_json::to_string(&ApplyResult {
                history: new_history,
                is_terminal: true,
                payoff: Some(payoff),
                legal_actions: None,
            })
            .unwrap_or_default()
        } else {
            let legal = next
                .legal_actions()
                .iter()
                .map(std::string::ToString::to_string)
                .collect();
            serde_json::to_string(&ApplyResult {
                history: new_history,
                is_terminal: false,
                payoff: None,
                legal_actions: Some(legal),
            })
            .unwrap_or_default()
        }
    }

    /// Compute the AI's GTO action for any player given their card and the current history.
    ///
    /// `alpha` ∈ [0, 1/3] is the rate at which P0 bluffs a Jack. Every value in that
    /// range is a Nash equilibrium.
    /// `rand` ∈ [0, 1) is used to sample the mixed strategy.
    ///
    /// Returns JSON: `{ action, probabilities: [{action, prob}] }`
    #[must_use]
    pub fn gto_action(p1_card: &str, history: &str, alpha: f64, rand: f64) -> String {
        let alpha = alpha.clamp(0.0, 1.0 / 3.0);

        let Some(card) = KuhnText::card(p1_card) else {
            return ErrorResult::json(&format!("Invalid card '{p1_card}'"));
        };
        let Some(hist) = KuhnText::history(history) else {
            return ErrorResult::json(&format!("Invalid history '{history}'"));
        };

        let strategy = match KuhnStrategy::gto(alpha) {
            Ok(s) => s,
            Err(e) => return ErrorResult::json(&format!("Invalid alpha: {e}")),
        };

        let info_set = KuhnInfoSet::new(card, hist);
        let probs = strategy.action_probs(&info_set);

        if probs.is_empty() {
            return ErrorResult::json(&format!(
                "No strategy for history '{history}' — not a P1 decision point"
            ));
        }

        let action = Self::sample_action(probs, rand);

        serde_json::to_string(&GtoResult {
            action: action.to_string(),
            probabilities: probs
                .iter()
                .map(|(a, p)| ProbEntry {
                    action: a.to_string(),
                    prob: *p,
                })
                .collect(),
        })
        .unwrap_or_default()
    }

    /// Return P0's GTO action probabilities for the current info set, without sampling.
    ///
    /// `p0_card` is P0's card; `history` is the action sequence at the point P0 is deciding.
    /// `alpha` ∈ [0, 1/3] is the bluff-frequency parameter.
    ///
    /// Returns JSON: `{ probabilities: [{action, prob}] }`
    #[must_use]
    pub fn p0_hint(p0_card: &str, history: &str, alpha: f64) -> String {
        let alpha = alpha.clamp(0.0, 1.0 / 3.0);

        let Some(card) = KuhnText::card(p0_card) else {
            return ErrorResult::json(&format!("Invalid card '{p0_card}'"));
        };
        let Some(hist) = KuhnText::history(history) else {
            return ErrorResult::json(&format!("Invalid history '{history}'"));
        };

        let strategy = match KuhnStrategy::gto(alpha) {
            Ok(s) => s,
            Err(e) => return ErrorResult::json(&format!("Invalid alpha: {e}")),
        };

        let info_set = KuhnInfoSet::new(card, hist);
        let probs = strategy.action_probs(&info_set);

        if probs.is_empty() {
            return ErrorResult::json(&format!("No P0 strategy for history '{history}'"));
        }

        serde_json::to_string(&HintResult {
            probabilities: probs
                .iter()
                .map(|(a, p)| ProbEntry {
                    action: a.to_string(),
                    prob: *p,
                })
                .collect(),
        })
        .unwrap_or_default()
    }

    /// Return the complete GTO strategy table for all 12 info sets at the given alpha.
    ///
    /// `alpha` ∈ [0, 1/3] is the bluff-frequency parameter.
    ///
    /// Returns JSON: `{ rows: [{ player, history, card, probabilities: [{action, prob}] }] }`
    #[must_use]
    pub fn full_strategy_table(alpha: f64) -> String {
        let alpha = alpha.clamp(0.0, 1.0 / 3.0);
        let strategy = match KuhnStrategy::gto(alpha) {
            Ok(s) => s,
            Err(e) => return ErrorResult::json(&format!("Invalid alpha: {e}")),
        };

        // Four info-set groups in display order.
        let groups: &[(u8, &str)] = &[(0, ""), (1, "Check"), (1, "Bet"), (0, "Check,Bet")];
        let cards = [KuhnCard::Jack, KuhnCard::Queen, KuhnCard::King];

        let mut rows = Vec::with_capacity(12);
        for &(player, hist_str) in groups {
            let Some(hist) = KuhnText::history(hist_str) else {
                return ErrorResult::json(&format!("Invalid history '{hist_str}'"));
            };
            for &card in &cards {
                let info_set = KuhnInfoSet::new(card, hist.clone());
                let probs = strategy.action_probs(&info_set);
                rows.push(StrategyRow {
                    player,
                    history: hist_str.to_string(),
                    card: card.to_string(),
                    probabilities: probs
                        .iter()
                        .map(|(a, p)| ProbEntry {
                            action: a.to_string(),
                            prob: *p,
                        })
                        .collect(),
                });
            }
        }

        serde_json::to_string(&StrategyTable { rows }).unwrap_or_default()
    }

    /// Run `iterations` of vanilla CFR and return the learned strategy compared
    /// to the exact Nash solution at the alpha it learned.
    ///
    /// Every alpha in [0, 1/3] is an equilibrium and CFR may settle on any of them,
    /// so a fixed alpha would make a good result look wrong.
    ///
    /// Returns JSON:
    /// `{ iterations, exploitability, alpha, rows: [{ player, history, card, learned, nash }] }`
    #[must_use]
    pub fn run_cfr(iterations: u32) -> String {
        let mut cfr = KuhnCfr::new();
        if let Err(e) = cfr.train(iterations) {
            return ErrorResult::json(&format!("CFR training error: {e}"));
        }
        let learned = cfr.average_strategy();
        let exploitability = cfr.exploitability();

        let alpha = LearnedAlpha::of(&learned);
        let nash = match KuhnStrategy::gto(alpha) {
            Ok(s) => s,
            Err(e) => return ErrorResult::json(&format!("Nash strategy error: {e}")),
        };

        let groups: &[(u8, &str)] = &[(0, ""), (1, "Check"), (1, "Bet"), (0, "Check,Bet")];
        let cards = [KuhnCard::Jack, KuhnCard::Queen, KuhnCard::King];

        let mut rows = Vec::with_capacity(12);
        for &(player, hist_str) in groups {
            let Some(hist) = KuhnText::history(hist_str) else {
                return ErrorResult::json(&format!("Invalid history '{hist_str}'"));
            };
            for &card in &cards {
                let info_set = KuhnInfoSet::new(card, hist.clone());
                let learned_probs = learned.action_probs(&info_set);
                let nash_probs = nash.action_probs(&info_set);
                rows.push(CfrRow {
                    player,
                    history: hist_str.to_string(),
                    card: card.to_string(),
                    learned: learned_probs
                        .iter()
                        .map(|(a, p)| ProbEntry {
                            action: a.to_string(),
                            prob: *p,
                        })
                        .collect(),
                    nash: nash_probs
                        .iter()
                        .map(|(a, p)| ProbEntry {
                            action: a.to_string(),
                            prob: *p,
                        })
                        .collect(),
                });
            }
        }

        serde_json::to_string(&CfrResult {
            iterations,
            exploitability,
            alpha,
            rows,
        })
        .unwrap_or_default()
    }

    /// Return exploitability after `iterations` of vanilla CFR (no strategy rows).
    ///
    /// Returns JSON: `{ iterations, exploitability }`
    #[must_use]
    pub fn exploitability_at(iterations: u32) -> String {
        let mut cfr = KuhnCfr::new();
        if let Err(e) = cfr.train(iterations) {
            return ErrorResult::json(&format!("CFR training error: {e}"));
        }
        serde_json::to_string(&ExploitResult {
            iterations,
            exploitability: cfr.exploitability(),
        })
        .unwrap_or_default()
    }
}

impl KuhnTrainer {
    /// Sample an action from a probability distribution using a uniform `rand` in [0, 1).
    fn sample_action(probs: &[(KuhnAction, f64)], rand: f64) -> KuhnAction {
        let mut cumulative = 0.0;
        for (action, prob) in probs {
            cumulative += prob;
            if rand < cumulative {
                return *action;
            }
        }
        // Fallback for floating-point edge cases (e.g. rand ≈ 1.0).
        probs.last().map_or(KuhnAction::Check, |(a, _)| *a)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    /// Reads the JSON that `run_cfr` returns.
    struct Comparison(Value);

    impl Comparison {
        fn after(iterations: u32) -> Self {
            Self(
                serde_json::from_str(&KuhnTrainer::run_cfr(iterations))
                    .expect("run_cfr returns JSON"),
            )
        }

        fn alpha(&self) -> f64 {
            self.0["alpha"].as_f64().expect("alpha is a number")
        }

        /// The chance of Bet or Call in each row, as (learned, nash).
        fn pairs(&self) -> Vec<(f64, f64)> {
            let second =
                |row: &Value, column: &str| row[column][1]["prob"].as_f64().expect("a probability");
            self.0["rows"]
                .as_array()
                .expect("rows is a list")
                .iter()
                .map(|row| (second(row, "learned"), second(row, "nash")))
                .collect()
        }
    }

    #[test]
    fn cfr_is_compared_with_the_equilibrium_it_learned() {
        let comparison = Comparison::after(10_000);
        let pairs = comparison.pairs();

        assert_eq!(pairs.len(), 12);
        assert!(
            (comparison.alpha() - pairs[0].0).abs() < 1e-12,
            "alpha is the learned Jack bet"
        );
        for (learned, nash) in pairs {
            assert!(
                (learned - nash).abs() < 0.05,
                "learned {learned}, nash {nash}"
            );
        }
    }

    #[test]
    fn an_untrained_alpha_is_held_to_one_third() {
        // Untrained play bets the Jack half the time. No equilibrium does.
        let comparison = Comparison::after(0);
        assert!((comparison.alpha() - 1.0 / 3.0).abs() < 1e-12);
    }

    /// Reads one JSON answer.
    struct Answer;

    impl Answer {
        fn read(text: &str) -> Value {
            serde_json::from_str(text).expect("the answer is JSON")
        }

        #[track_caller]
        fn is_error(text: &str) {
            assert!(Self::read(text)["error"].is_string(), "{text}");
        }
    }

    #[test]
    fn text_reads_cards_and_actions() {
        assert_eq!(KuhnText::card("J"), Some(KuhnCard::Jack));
        assert_eq!(KuhnText::card("Q"), Some(KuhnCard::Queen));
        assert_eq!(KuhnText::card("K"), Some(KuhnCard::King));
        assert_eq!(KuhnText::card("A"), None);
        assert_eq!(KuhnText::action("Call"), Some(KuhnAction::Call));
        assert_eq!(KuhnText::action("call"), None);
    }

    #[test]
    fn text_history_survives_the_round_trip() {
        for text in ["", "Check", "Bet", "Check,Bet"] {
            let history = KuhnText::history(text).expect("a history");
            assert_eq!(KuhnText::of_history(&history), text);
        }
        assert!(KuhnText::history("Check,Raise").is_none());
    }

    #[test]
    fn deal_covers_all_six_hands_and_holds_the_edge() {
        let hand = |rand: f64| {
            let dealt = Answer::read(&KuhnTrainer::deal(rand));
            assert_eq!(dealt["legal_actions"], serde_json::json!(["Check", "Bet"]));
            format!(
                "{}{}",
                dealt["p0_card"].as_str().expect("a card"),
                dealt["p1_card"].as_str().expect("a card")
            )
        };
        let hands: Vec<String> = (0..6).map(|i| hand((f64::from(i) + 0.5) / 6.0)).collect();
        assert_eq!(hands, ["JQ", "JK", "QJ", "QK", "KJ", "KQ"]);
        assert_eq!(hand(1.0), "KQ");
    }

    #[test]
    fn apply_action_plays_on_then_pays() {
        let open = Answer::read(&KuhnTrainer::apply_action("J", "K", "", "Check"));
        assert_eq!(open["history"], "Check");
        assert_eq!(open["is_terminal"], false);

        let end = Answer::read(&KuhnTrainer::apply_action("J", "K", "Check,Bet", "Fold"));
        assert_eq!(end["is_terminal"], true);
        assert_eq!(end["payoff"], serde_json::json!([-1, 1]));
    }

    #[test]
    fn apply_action_refuses_bad_input() {
        for [p0, p1, history, action] in [
            ["A", "K", "", "Check"],
            ["J", "A", "", "Check"],
            ["J", "J", "", "Check"],
            ["J", "K", "Raise", "Check"],
            ["J", "K", "", "Raise"],
            ["J", "K", "", "Fold"],
        ] {
            Answer::is_error(&KuhnTrainer::apply_action(p0, p1, history, action));
        }
    }

    #[test]
    fn gto_action_samples_by_its_odds() {
        // A third of the time the Jack bluffs after a check. "Check" comes first.
        let action = |rand: f64| {
            let answer = KuhnTrainer::gto_action("J", "Check", 0.2, rand);
            Answer::read(&answer)["action"].clone()
        };
        assert_eq!(action(0.6), "Check");
        assert_eq!(action(0.7), "Bet");
        assert_eq!(action(1.0), "Bet");
        Answer::is_error(&KuhnTrainer::gto_action("A", "Check", 0.2, 0.5));
        Answer::is_error(&KuhnTrainer::gto_action("J", "Bet,Call", 0.2, 0.5));
    }

    #[test]
    fn p0_hint_bluffs_the_jack_at_alpha() {
        let bet = |alpha: f64| {
            let hint = Answer::read(&KuhnTrainer::p0_hint("J", "", alpha));
            hint["probabilities"][1]["prob"].as_f64().expect("a number")
        };
        assert!((bet(0.2) - 0.2).abs() < 1e-12);
        assert!((bet(0.9) - 1.0 / 3.0).abs() < 1e-12, "alpha is held to 1/3");
        Answer::is_error(&KuhnTrainer::p0_hint("A", "", 0.2));
    }

    #[test]
    fn full_strategy_table_has_all_twelve_rows() {
        let table = Answer::read(&KuhnTrainer::full_strategy_table(0.2));
        let rows = table["rows"].as_array().expect("rows is a list");
        assert_eq!(rows.len(), 12);
        assert_eq!(rows[0]["card"], "J");
        assert_eq!(rows[11]["history"], "Check,Bet");
    }

    #[test]
    fn exploitability_at_agrees_with_run_cfr() {
        let short = Answer::read(&KuhnTrainer::exploitability_at(1_000));
        let full = Answer::read(&KuhnTrainer::run_cfr(1_000));
        assert_eq!(short["iterations"], 1_000);
        assert_eq!(short["exploitability"], full["exploitability"]);
    }
}
