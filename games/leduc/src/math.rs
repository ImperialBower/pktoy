//! Scores for the math page. `pkcore` does the math. This file builds the plans
//! that the lessons ask about, and writes the answers as JSON.

use std::collections::BTreeSet;

use pkcore::analysis::gto::solver_config::CfrVariant;
use pkcore::analysis::tabular::TabularSolver;
use pkcore::analysis::tabular::cfr::{Cfr, CfrConfig, UpdateOrder};
use pkcore::analysis::tabular::external_sampling::ExternalSampling;
use pkcore::analysis::tabular::fictitious_play::{FictitiousPlay, FpConfig};
use pkcore::games::extensive::{
    BestResponse, ExtensiveGame, NashGap, ProfileValue, TabularProfile, Turn,
};
use pkcore::games::leduc::{LeducAction, LeducGame, LeducInfoSet, LeducRank, LeducState};
use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::Json;
use crate::error::ShimError;
use crate::hand_text::HandText;
use crate::opponent::LeducOpponent;

// ── One decision ──────────────────────────────────────────────────────────────

/// Who decides at an information set, and what they may do there.
pub(crate) struct Decision {
    pub(crate) player: usize,
    actions: Vec<LeducAction>,
}

impl Decision {
    pub(crate) fn at(game: &LeducGame, info_set: &LeducInfoSet) -> Result<Self, ShimError> {
        let state = HandText::example_of(game, info_set)?.state(game)?;
        let Turn::Player(player) = game.turn(&state) else {
            return Err(ShimError::NotAPlayersTurn);
        };
        Ok(Decision {
            player,
            actions: game.legal_actions(&state),
        })
    }

    pub(crate) fn names(&self) -> Vec<String> {
        self.actions.iter().map(ToString::to_string).collect()
    }
}

/// The chances of one decision, beside the actions they belong to.
struct Row<'a> {
    actions: &'a [LeducAction],
    chances: Vec<f64>,
}

impl Row<'_> {
    fn place(&self, action: LeducAction) -> Option<usize> {
        self.actions.iter().position(|legal| *legal == action)
    }

    /// Does `to` each time the plan would do `from`. Nothing changes where one
    /// of them is not legal.
    fn moved(mut self, from: LeducAction, to: LeducAction) -> Self {
        if let (Some(from), Some(to)) = (self.place(from), self.place(to)) {
            self.chances[to] += self.chances[from];
            self.chances[from] = 0.0;
        }
        self
    }

    /// Always does `action`, where it is legal.
    fn all_on(mut self, action: LeducAction) -> Self {
        if let Some(place) = self.place(action) {
            self.chances.fill(0.0);
            self.chances[place] = 1.0;
        }
        self
    }

    /// Always does the last legal action: Bet, Raise, or Call when the bets are capped.
    fn all_on_the_strongest(self) -> Self {
        match self.actions.last() {
            Some(strongest) => self.all_on(*strongest),
            None => self,
        }
    }

    #[allow(clippy::cast_precision_loss)]
    fn even(mut self) -> Self {
        let share = 1.0 / self.chances.len() as f64;
        self.chances.fill(share);
        self
    }
}

// ── Leaks ─────────────────────────────────────────────────────────────────────

/// A habit that spoils a plan.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Leak {
    /// Calls where the plan would fold.
    NeverFolds,
    /// Calls where the plan would raise.
    NeverRaises,
    /// In round one, a Jack checks where the plan would bet, and calls where
    /// it would raise.
    JackNeverBluffs,
    /// In round one, a King always bets or raises, and calls a raise.
    KingAlwaysBets,
    /// In round two, a hand with no pair folds to every bet and raise.
    FoldsWithoutAPair,
    /// Picks each legal action equally often.
    FlipsACoin,
}

impl Leak {
    const NAMES: [(&str, Leak); 6] = [
        ("never_folds", Leak::NeverFolds),
        ("never_raises", Leak::NeverRaises),
        ("jack_never_bluffs", Leak::JackNeverBluffs),
        ("king_always_bets", Leak::KingAlwaysBets),
        ("folds_without_a_pair", Leak::FoldsWithoutAPair),
        ("flips_a_coin", Leak::FlipsACoin),
    ];

    fn named(name: &str) -> Result<Self, ShimError> {
        Self::NAMES
            .iter()
            .find(|(text, _)| *text == name)
            .map(|(_, leak)| *leak)
            .ok_or_else(|| ShimError::Leak(name.to_string()))
    }

    /// What a player with this leak does at `info_set`, where the plan does `row`.
    fn spoil(self, info_set: &LeducInfoSet, row: Row) -> Vec<f64> {
        let round_one = info_set.public.is_none();
        let pair = info_set.public == Some(info_set.rank);
        let spoiled = match self {
            Leak::NeverFolds => row.moved(LeducAction::Fold, LeducAction::Call),
            Leak::NeverRaises => row.moved(LeducAction::Raise, LeducAction::Call),
            Leak::JackNeverBluffs if round_one && info_set.rank == LeducRank::Jack => row
                .moved(LeducAction::Bet, LeducAction::Check)
                .moved(LeducAction::Raise, LeducAction::Call),
            Leak::KingAlwaysBets if round_one && info_set.rank == LeducRank::King => {
                row.all_on_the_strongest()
            }
            Leak::FoldsWithoutAPair if !round_one && !pair => row.all_on(LeducAction::Fold),
            Leak::FlipsACoin => row.even(),
            Leak::JackNeverBluffs | Leak::KingAlwaysBets | Leak::FoldsWithoutAPair => row,
        };
        spoiled.chances
    }
}

// ── JSON types ────────────────────────────────────────────────────────────────

/// The size of one betting round.
#[derive(Debug, Default, PartialEq, Serialize)]
struct RoundCount {
    /// Hands that end in this round.
    endings: usize,
    /// Moments when a player must choose, if you could see both cards.
    spots: usize,
    /// Spots that a player can tell apart: the information sets.
    decisions: usize,
}

#[derive(Debug, PartialEq, Serialize)]
struct GameResult {
    deals: usize,
    endings: usize,
    spots: usize,
    decisions: usize,
    rounds: [RoundCount; 2],
}

/// One public card that can still come, and who wins if nobody bets.
#[derive(Debug, PartialEq, Serialize)]
struct Runout {
    public: String,
    prob: f64,
    payoff: [f64; 2],
}

#[derive(Debug, PartialEq, Serialize)]
struct RunoutsResult {
    runouts: Vec<Runout>,
}

#[derive(Debug, PartialEq, Serialize)]
struct ScoreResult {
    /// What P0 wins a hand, in chips, when both follow the plan.
    value: f64,
    /// What each player wins with the best answer to the other's half.
    best_response: [f64; 2],
    nash_conv: f64,
    exploitability: f64,
}

#[derive(Debug, PartialEq, Serialize)]
struct ActionValue {
    action: String,
    /// How often the plan does this.
    chance: f64,
    /// What it is worth, or `None` if the hand never gets here.
    value: Option<f64>,
}

#[derive(Debug, PartialEq, Serialize)]
struct SpotResult {
    player: usize,
    actions: Vec<ActionValue>,
    reachable: bool,
}

// ── The tree ──────────────────────────────────────────────────────────────────

/// Walks the whole game to count it. It works out no values.
#[derive(Default)]
struct TreeWalk {
    endings: [usize; 2],
    spots: [usize; 2],
    info_sets: [BTreeSet<LeducInfoSet>; 2],
}

impl TreeWalk {
    fn visit(&mut self, game: &LeducGame, state: &LeducState) -> Result<(), ShimError> {
        let round = usize::from(state.public().is_some());
        match game.turn(state) {
            Turn::Chance => {
                for (next, _) in game.chance_outcomes(state) {
                    self.visit(game, &next)?;
                }
            }
            Turn::Player(player) => {
                self.spots[round] += 1;
                self.info_sets[round].insert(game.info_set(state, player)?);
                for action in game.legal_actions(state) {
                    self.visit(game, &game.apply(state, action)?)?;
                }
            }
            Turn::Terminal => self.endings[round] += 1,
        }
        Ok(())
    }

    fn round(&self, round: usize) -> RoundCount {
        RoundCount {
            endings: self.endings[round],
            spots: self.spots[round],
            decisions: self.info_sets[round].len(),
        }
    }
}

// ── WASM exports ──────────────────────────────────────────────────────────────

/// Scores Leduc strategies for the math page.
///
/// A plan is a [`LeducOpponent`]: a strategy for both seats. Every call that
/// changes a plan returns a new one. A row that is not a set of chances is an
/// error. It is never clamped, so the page cannot score a plan that is not the
/// one on the screen.
#[wasm_bindgen]
pub struct LeducMath;

#[wasm_bindgen]
impl LeducMath {
    /// The size of the game, counted by walking all of it.
    ///
    /// Returns JSON:
    /// `{ deals, endings, spots, decisions, rounds: [{ endings, spots, decisions }; 2] }`
    #[must_use]
    pub fn game() -> String {
        Json::of(Self::counted())
    }

    /// Each public card that can come for the deal `private`, such as `"JK"`,
    /// and what each player wins if nobody bets in either round.
    ///
    /// Returns JSON: `{ runouts: [{ public, prob, payoff: [p0, p1] }] }`
    #[must_use]
    pub fn runouts(private: &str) -> String {
        Json::of(Self::run_out(private))
    }

    /// The plan where nobody ever bets. Every hand goes to the showdown with
    /// only the antes in the pot.
    ///
    /// # Errors
    ///
    /// When `pkcore` refuses the plan. It does not, for the rules of this game.
    pub fn check_down() -> Result<LeducOpponent, JsError> {
        Ok(Self::checked_down()?)
    }

    /// A copy of `plan` that plays `chances` with `card` after `history` on
    /// `public`. The chances are in the order of the legal actions.
    ///
    /// # Errors
    ///
    /// When no such spot exists, or the chances do not fit its actions.
    pub fn with_row(
        plan: &LeducOpponent,
        card: &str,
        public: &str,
        history: &str,
        chances: &[f64],
    ) -> Result<LeducOpponent, JsError> {
        Ok(Self::replaced(plan, card, public, history, chances)?)
    }

    /// A copy of `plan` where the player in `seat` has the habit `leak`:
    /// `never_folds`, `never_raises`, `jack_never_bluffs`, `king_always_bets`,
    /// `folds_without_a_pair` or `flips_a_coin`. The other seat plays as before.
    ///
    /// # Errors
    ///
    /// When `leak` is not one of these habits, or `seat` is not 0 or 1.
    pub fn leak(plan: &LeducOpponent, leak: &str, seat: usize) -> Result<LeducOpponent, JsError> {
        Ok(Self::leaked(plan, leak, seat)?)
    }

    /// What `plan` is worth to P0, and what each player could win against it.
    ///
    /// Returns JSON: `{ value, best_response: [p0, p1], nash_conv, exploitability }`
    #[must_use]
    pub fn score(plan: &LeducOpponent) -> String {
        Json::of(Self::scored(plan))
    }

    /// The value of each action to the player who holds `card` after `history`
    /// on `public`, when both follow `plan`. `chance` is how often the plan
    /// takes the action.
    ///
    /// If the other player never lets the hand get there, `reachable` is false
    /// and each value is `null`.
    ///
    /// Returns JSON: `{ player, actions: [{ action, chance, value }], reachable }`
    #[must_use]
    pub fn spot(plan: &LeducOpponent, card: &str, public: &str, history: &str) -> String {
        Json::of(Self::valued(plan, card, public, history))
    }
}

impl LeducMath {
    fn counted() -> Result<GameResult, ShimError> {
        let game = LeducGame::default();
        let mut walk = TreeWalk::default();
        walk.visit(&game, &game.root())?;
        Ok(GameResult {
            deals: game.chance_outcomes(&game.root()).len(),
            endings: walk.endings.iter().sum(),
            spots: walk.spots.iter().sum(),
            decisions: walk.info_sets.iter().map(BTreeSet::len).sum(),
            rounds: [walk.round(0), walk.round(1)],
        })
    }

    /// The state after both players check.
    pub(crate) fn checked(game: &LeducGame, state: &LeducState) -> Result<LeducState, ShimError> {
        let once = game.apply(state, LeducAction::Check)?;
        Ok(game.apply(&once, LeducAction::Check)?)
    }

    fn run_out(private: &str) -> Result<RunoutsResult, ShimError> {
        let game = LeducGame::default();
        let dealt = HandText::parse(private, "", "")?.state(&game)?;
        let mut runouts = vec![];
        for (turned, prob) in game.chance_outcomes(&Self::checked(&game, &dealt)?) {
            runouts.push(Runout {
                public: turned.public().iter().map(ToString::to_string).collect(),
                prob,
                payoff: game.payoff(&Self::checked(&game, &turned)?)?,
            });
        }
        Ok(RunoutsResult { runouts })
    }

    /// A copy of `plan` with each row passed through `change`.
    fn remade(
        plan: &LeducOpponent,
        change: impl Fn(&LeducInfoSet, &Decision, Row) -> Vec<f64>,
    ) -> Result<LeducOpponent, ShimError> {
        let mut profile = TabularProfile::default();
        for (info_set, chances) in plan.profile().iter() {
            let decision = Decision::at(plan.game(), info_set)?;
            if decision.actions.len() != chances.len() {
                return Err(ShimError::NoStrategy(info_set.to_string()));
            }
            let row = Row {
                actions: &decision.actions,
                chances: chances.to_vec(),
            };
            profile.set(info_set.clone(), change(info_set, &decision, row))?;
        }
        Ok(LeducOpponent::from_profile(profile))
    }

    fn checked_down() -> Result<LeducOpponent, ShimError> {
        Self::remade(&LeducOpponent::build_random()?, |_, _, row| {
            row.all_on(LeducAction::Check)
                .all_on(LeducAction::Call)
                .chances
        })
    }

    fn replaced(
        plan: &LeducOpponent,
        card: &str,
        public: &str,
        history: &str,
        chances: &[f64],
    ) -> Result<LeducOpponent, ShimError> {
        let info_set = HandText::info_set(card, public, history)?;
        if plan.profile().get(&info_set).map(<[f64]>::len) != Some(chances.len()) {
            return Err(ShimError::Rows(format!("bad row for {info_set}")));
        }
        let mut profile = plan.profile().clone();
        profile.set(info_set, chances.to_vec())?;
        Ok(LeducOpponent::from_profile(profile))
    }

    fn leaked(plan: &LeducOpponent, leak: &str, seat: usize) -> Result<LeducOpponent, ShimError> {
        let leak = Leak::named(leak)?;
        if seat > 1 {
            return Err(ShimError::Seat(seat));
        }
        Self::remade(plan, |info_set, decision, row| {
            if decision.player == seat {
                leak.spoil(info_set, row)
            } else {
                row.chances
            }
        })
    }

    fn scored(plan: &LeducOpponent) -> Result<ScoreResult, ShimError> {
        let [value, _] = ProfileValue::of(plan.game(), plan.profile())?;
        let NashGap {
            best_response,
            nash_conv,
            exploitability,
        } = BestResponse::nash_gap(plan.game(), plan.profile())?;
        Ok(ScoreResult {
            value,
            best_response,
            nash_conv,
            exploitability,
        })
    }

    fn valued(
        plan: &LeducOpponent,
        card: &str,
        public: &str,
        history: &str,
    ) -> Result<SpotResult, ShimError> {
        let info_set = HandText::info_set(card, public, history)?;
        let decision = Decision::at(plan.game(), &info_set)?;
        let chances = plan
            .profile()
            .get(&info_set)
            .filter(|chances| chances.len() == decision.actions.len())
            .ok_or_else(|| ShimError::NoStrategy(info_set.to_string()))?;
        let values = ProfileValue::actions(plan.game(), plan.profile(), &info_set)?;
        Ok(SpotResult {
            player: decision.player,
            actions: decision
                .names()
                .into_iter()
                .zip(chances)
                .enumerate()
                .map(|(place, (action, chance))| ActionValue {
                    action,
                    chance: *chance,
                    value: values
                        .as_ref()
                        .and_then(|values| values.get(place))
                        .copied(),
                })
                .collect(),
            reachable: values.is_some(),
        })
    }
}

// ── The learner ───────────────────────────────────────────────────────────────

/// What the learner has written down for one decision of round one.
#[derive(Debug, PartialEq, Serialize)]
struct LearnerRow {
    player: usize,
    card: String,
    history: String,
    actions: Vec<String>,
    /// Total regret so far for each action. Empty, and not in the JSON, for a
    /// method that keeps none.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    regret: Vec<f64>,
    /// The chance of each action in the plan the next step will play. Empty, and
    /// not in the JSON, for a method that does not show it.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    current: Vec<f64>,
    /// The chance of each action in the average of all plans so far.
    average: Vec<f64>,
}

impl LearnerRow {
    /// The 18 decisions of round one. `current_at` and `regret_at` give the plan
    /// in use and the total regrets at an information set, or nothing if the
    /// method does not show them.
    fn all(
        game: &LeducGame,
        average: &TabularProfile<LeducInfoSet>,
        current_at: impl Fn(&LeducInfoSet) -> Vec<f64>,
        regret_at: impl Fn(&LeducInfoSet) -> Vec<f64>,
    ) -> Result<Vec<Self>, ShimError> {
        average
            .iter()
            .filter(|(info_set, _)| info_set.public.is_none())
            .map(|(info_set, average_row)| {
                let decision = Decision::at(game, info_set)?;
                Ok(LearnerRow {
                    player: decision.player,
                    card: info_set.rank.to_string(),
                    history: HandText::rounds_text(&info_set.rounds),
                    actions: decision.names(),
                    regret: regret_at(info_set),
                    current: current_at(info_set),
                    average: average_row.to_vec(),
                })
            })
            .collect()
    }
}

#[derive(Debug, PartialEq, Serialize)]
struct LearnerResult {
    iteration: u64,
    /// How many states of the game all the steps so far went through.
    states_visited: u64,
    /// The gap of the average plan, which is the answer each method gives.
    nash_conv: f64,
    /// The gap of the plan the next step will play.
    current_nash_conv: f64,
    /// The 18 decisions of round one.
    rows: Vec<LearnerRow>,
}

impl LearnerResult {
    /// The report of a method that shows its plan in use. `regret_at` gives the
    /// total regrets at an information set, or nothing if the method keeps none.
    fn of(
        solver: &impl TabularSolver<LeducGame>,
        average: &TabularProfile<LeducInfoSet>,
        current: &TabularProfile<LeducInfoSet>,
        regret_at: impl Fn(&LeducInfoSet) -> Vec<f64>,
    ) -> Result<Self, ShimError> {
        let game = solver.game();
        let current_at = |info_set: &LeducInfoSet| current.get(info_set).unwrap_or(&[]).to_vec();
        Ok(LearnerResult {
            iteration: solver.iteration(),
            states_visited: solver.states_visited(),
            nash_conv: BestResponse::nash_gap(game, average)?.nash_conv,
            current_nash_conv: BestResponse::nash_gap(game, current)?.nash_conv,
            rows: LearnerRow::all(game, average, current_at, regret_at)?,
        })
    }
}

/// The report of a method that shows only its average plan.
#[derive(Debug, PartialEq, Serialize)]
struct SamplerResult {
    iteration: u64,
    /// How many states of the game all the steps so far went through.
    states_visited: u64,
    /// The gap of the average plan.
    nash_conv: f64,
    /// The 18 decisions of round one.
    rows: Vec<LearnerRow>,
}

/// How fast DCFR forgets. A larger number keeps more of the regret, and counts
/// the later plans more in the average.
#[derive(Debug, PartialEq, Serialize)]
struct DiscountsResult {
    /// For a total regret above 0.
    alpha: f64,
    /// For a total regret below 0.
    beta: f64,
    /// For the average plan.
    gamma: f64,
}

/// CFR for Leduc, one step at a time, with its working shown.
///
/// [`LeducTrainer`](crate::LeducTrainer) gives only the gap. This one also
/// gives the regrets, the plan in use and the gap of that plan.
#[wasm_bindgen]
pub struct LeducLearner {
    solver: Cfr<LeducGame>,
}

#[wasm_bindgen]
impl LeducLearner {
    /// A learner that knows nothing: it picks each action equally often.
    ///
    /// `method` is `cfr`, the method that papers describe first, `cfr_plus`,
    /// the faster one that the trainer uses, or `dcfr`, which lets old steps
    /// fade.
    ///
    /// # Errors
    ///
    /// When `method` is not one of these three.
    #[wasm_bindgen(constructor)]
    pub fn new(method: &str) -> Result<LeducLearner, JsError> {
        Ok(Self::build(method)?)
    }

    /// Runs `iterations` more, then reports. `step(0)` only reports.
    ///
    /// Returns JSON:
    /// `{ iteration, states_visited, nash_conv, current_nash_conv,
    ///    rows: [{ player, card, history, actions, regret, current, average }] }`
    pub fn step(&mut self, iterations: u32) -> String {
        Json::of(self.advance(iterations))
    }

    /// The three discount settings that `dcfr` runs with: pkcore's own.
    ///
    /// Returns JSON: `{ alpha, beta, gamma }`
    #[must_use]
    pub fn discounts() -> String {
        Json::of(Self::discount_settings())
    }
}

impl LeducLearner {
    fn build(method: &str) -> Result<Self, ShimError> {
        let config = match method {
            "cfr" => CfrConfig {
                variant: CfrVariant::Vanilla,
                order: UpdateOrder::Simultaneous,
            },
            "cfr_plus" => CfrConfig {
                variant: CfrVariant::CfrPlus,
                order: UpdateOrder::Alternating,
            },
            "dcfr" => {
                let DiscountsResult { alpha, beta, gamma } = Self::discount_settings()?;
                CfrConfig {
                    variant: CfrVariant::Discounted { alpha, beta, gamma },
                    order: UpdateOrder::Alternating,
                }
            }
            _ => return Err(ShimError::Method(method.to_string())),
        };
        Ok(LeducLearner {
            solver: Cfr::new(LeducGame::default(), config)?,
        })
    }

    fn discount_settings() -> Result<DiscountsResult, ShimError> {
        match CfrVariant::default() {
            CfrVariant::Discounted { alpha, beta, gamma } => {
                Ok(DiscountsResult { alpha, beta, gamma })
            }
            _ => Err(ShimError::Method("dcfr".to_string())),
        }
    }

    fn advance(&mut self, iterations: u32) -> Result<LearnerResult, ShimError> {
        self.solver.run(u64::from(iterations))?;
        let average = self.solver.average_profile();
        let table = self.solver.table();
        let mut current = TabularProfile::default();
        for (info_set, _) in average.iter() {
            let node = table
                .node(info_set)
                .ok_or_else(|| ShimError::NoStrategy(info_set.to_string()))?;
            current.set(info_set.clone(), node.current_strategy())?;
        }
        LearnerResult::of(&self.solver, &average, &current, |info_set| {
            table
                .node(info_set)
                .map_or_default(|node| node.regret().to_vec())
        })
    }
}

/// Fictitious Play for Leduc, one step at a time, with its working shown.
///
/// It reports the same things as [`LeducLearner`], but it keeps no regrets. Its
/// plan in use is the best answer to the average plan.
#[wasm_bindgen]
pub struct LeducFictitiousPlay {
    solver: FictitiousPlay<LeducGame>,
}

#[wasm_bindgen]
impl LeducFictitiousPlay {
    /// A learner that has seen nothing: its average picks each action equally
    /// often.
    ///
    /// # Errors
    ///
    /// When `pkcore` cannot lay out the game.
    #[wasm_bindgen(constructor)]
    pub fn new() -> Result<LeducFictitiousPlay, JsError> {
        Ok(Self::build()?)
    }

    /// Runs `iterations` more, then reports. `step(0)` only reports.
    ///
    /// Returns the JSON of [`LeducLearner::step`] with no `regret`. `current` is
    /// each player's best answer to the average plan as it is now, which the
    /// next step adds to the average.
    pub fn step(&mut self, iterations: u32) -> String {
        Json::of(self.advance(iterations))
    }
}

impl LeducFictitiousPlay {
    fn build() -> Result<Self, ShimError> {
        Ok(LeducFictitiousPlay {
            solver: FictitiousPlay::new(LeducGame::default(), FpConfig::default())?,
        })
    }

    fn advance(&mut self, iterations: u32) -> Result<LearnerResult, ShimError> {
        self.solver.run(u64::from(iterations))?;
        let game = *self.solver.game();
        let average = self.solver.average_profile();
        let mut answers = TabularProfile::default();
        for player in [0, 1] {
            for (info_set, row) in BestResponse::strategy(&game, &average, player)?.iter() {
                answers.set(info_set.clone(), row.to_vec())?;
            }
        }
        LearnerResult::of(&self.solver, &average, &answers, |_| vec![])
    }
}

/// External sampling for Leduc, one step at a time. Each step plays a small
/// random part of the game.
///
/// `pkcore` shows only the average plan of this method, so the report has no
/// regrets and no plan in use.
#[wasm_bindgen]
pub struct LeducExternalSampling {
    solver: ExternalSampling<LeducGame>,
}

#[wasm_bindgen]
impl LeducExternalSampling {
    /// A learner that knows nothing. All its random choices come from `seed`.
    ///
    /// The same seed gives the same run in every browser, but another run on a
    /// 64-bit computer: `pkcore` uses a generator that depends on the machine.
    ///
    /// # Errors
    ///
    /// When `pkcore` cannot lay out the game.
    #[wasm_bindgen(constructor)]
    pub fn new(seed: u32) -> Result<LeducExternalSampling, JsError> {
        Ok(Self::build(seed)?)
    }

    /// Runs `iterations` more, then reports. `step(0)` only reports.
    ///
    /// Returns JSON: `{ iteration, states_visited, nash_conv,
    ///    rows: [{ player, card, history, actions, average }] }`
    pub fn step(&mut self, iterations: u32) -> String {
        Json::of(self.advance(iterations))
    }
}

impl LeducExternalSampling {
    fn build(seed: u32) -> Result<Self, ShimError> {
        Ok(LeducExternalSampling {
            solver: ExternalSampling::new(LeducGame::default(), u64::from(seed), false)?,
        })
    }

    fn advance(&mut self, iterations: u32) -> Result<SamplerResult, ShimError> {
        self.solver.run(u64::from(iterations))?;
        let game = self.solver.game();
        let average = self.solver.average_profile();
        Ok(SamplerResult {
            iteration: self.solver.iteration(),
            states_visited: self.solver.states_visited(),
            nash_conv: BestResponse::nash_gap(game, &average)?.nash_conv,
            rows: LearnerRow::all(game, &average, |_| vec![], |_| vec![])?,
        })
    }
}

#[cfg(test)]
#[allow(non_snake_case)]
mod math__tests {
    use super::*;
    use crate::LeducTrainer;

    struct Close;

    impl Close {
        fn check(actual: f64, expected: f64) {
            assert!(
                (actual - expected).abs() < 1e-9,
                "got {actual}, expected {expected}"
            );
        }

        /// For numbers that come out of training: four decimal places, as the page shows them.
        fn shown(actual: f64, expected: f64) {
            assert!(
                (actual - expected).abs() < 5e-5,
                "got {actual}, expected {expected}"
            );
        }
    }

    struct Plans;

    impl Plans {
        fn random() -> LeducOpponent {
            LeducOpponent::build_random().unwrap()
        }

        /// What the page trains before it shows lessons 4 to 6.
        fn trained(iterations: u32) -> LeducOpponent {
            let mut trainer = LeducTrainer::new().ok().unwrap();
            trainer.step(iterations);
            LeducOpponent::from_json(&trainer.snapshot()).ok().unwrap()
        }

        /// Random play, but P0 opens round two on a King with a bet this often
        /// with a Jack and with a King, and never with a Queen.
        fn bettor(round_one: &str, jack: f64, king: f64) -> LeducOpponent {
            let mut plan = Self::random();
            for (card, bet) in [("J", jack), ("Q", 0.0), ("K", king)] {
                plan = LeducMath::replaced(&plan, card, "K", round_one, &[1.0 - bet, bet]).unwrap();
            }
            plan
        }

        fn values(spot: &SpotResult) -> Vec<f64> {
            spot.actions
                .iter()
                .map(|action| action.value.unwrap())
                .collect()
        }
    }

    #[test]
    fn the_game_has_5520_endings_and_288_decisions() {
        let game = LeducMath::counted().unwrap();
        assert_eq!(
            (game.deals, game.endings, game.spots, game.decisions),
            (30, 5_520, 3_780, 288)
        );
        let [one, two] = game.rounds;
        assert_eq!((one.endings, one.spots, one.decisions), (120, 180, 18));
        assert_eq!((two.endings, two.spots, two.decisions), (5_400, 3_600, 270));
    }

    #[test]
    fn a_jack_beats_a_king_one_time_in_four() {
        let RunoutsResult { runouts } = LeducMath::run_out("JK").unwrap();
        let publics: String = runouts
            .iter()
            .map(|runout| runout.public.as_str())
            .collect();
        assert_eq!(publics, "JQQK");
        assert!(
            runouts
                .iter()
                .all(|runout| (runout.prob - 0.25).abs() < 1e-12)
        );
        let payoffs: Vec<_> = runouts.iter().map(|runout| runout.payoff).collect();
        assert_eq!(
            payoffs,
            [[1.0, -1.0], [-1.0, 1.0], [-1.0, 1.0], [-1.0, 1.0]]
        );
    }

    #[test]
    fn equal_cards_always_split() {
        let RunoutsResult { runouts } = LeducMath::run_out("QQ").unwrap();
        let publics: String = runouts
            .iter()
            .map(|runout| runout.public.as_str())
            .collect();
        assert_eq!(publics, "JJKK");
        assert!(runouts.iter().all(|runout| runout.payoff == [0.0, 0.0]));
    }

    #[test]
    fn runouts_need_a_deal() {
        for private in ["", "J", "JA", "JQK"] {
            assert!(LeducMath::run_out(private).is_err(), "{private}");
        }
    }

    #[test]
    fn a_card_alone_is_worth_two_fifths_of_a_chip() {
        let nobody_bets = LeducMath::checked_down().unwrap();
        Close::check(LeducMath::scored(&nobody_bets).unwrap().value, 0.0);
        for (card, worth) in [("J", -0.4), ("Q", 0.0), ("K", 0.4)] {
            let spot = LeducMath::valued(&nobody_bets, card, "", "").unwrap();
            assert_eq!(
                (spot.actions[0].action.as_str(), spot.actions[0].chance),
                ("Check", 1.0)
            );
            Close::check(spot.actions[0].value.unwrap(), worth);
        }
    }

    /// A call of 4 wins the pot and the bet. The pot is 2, 6 or 10.
    #[test]
    fn a_bigger_pot_needs_fewer_bluffs() {
        for (round_one, pot, even) in [
            ("Check,Check", 2.0, 0.4),
            ("Bet,Call", 6.0, 2.0 / 7.0),
            ("Bet,Raise,Call", 10.0, 2.0 / 9.0),
        ] {
            // P1 holds a Queen, so P0 has one King and two Jacks to bet with.
            let facing = |share: f64| {
                let plan = Plans::bettor(round_one, share / (2.0 * (1.0 - share)), 1.0);
                LeducMath::valued(&plan, "Q", "K", &format!("{round_one}|Bet")).unwrap()
            };
            let spot = facing(even);
            let names: Vec<_> = spot
                .actions
                .iter()
                .map(|action| action.action.as_str())
                .collect();
            assert_eq!((spot.player, names), (1, vec!["Fold", "Call", "Raise"]));
            let [fold, call, _] = Plans::values(&spot)[..] else {
                panic!("three actions")
            };
            Close::check(fold, -pot / 2.0);
            Close::check(call, fold);
            Close::check(even, 4.0 / (pot + 8.0));

            let [_, no_bluffs, _] = Plans::values(&facing(0.0))[..] else {
                panic!("three actions")
            };
            Close::check(no_bluffs, -(pot / 2.0 + 4.0));
            let only_bluffs = Plans::bettor(round_one, 1.0, 0.0);
            let spot =
                LeducMath::valued(&only_bluffs, "Q", "K", &format!("{round_one}|Bet")).unwrap();
            Close::check(Plans::values(&spot)[1], pot / 2.0 + 4.0);
        }
    }

    #[test]
    fn a_spot_says_how_often_the_plan_takes_each_action() {
        let spot = LeducMath::valued(&Plans::random(), "K", "", "Bet").unwrap();
        assert!(spot.reachable);
        for action in &spot.actions {
            Close::check(action.chance, 1.0 / 3.0);
        }
        // Against a coin flipper: the numbers in "Show the rule" of lesson 7.
        let [fold, call, raise] = Plans::values(&spot)[..] else {
            panic!("three actions")
        };
        Close::check(fold, -1.0);
        Close::check(call, 191.0 / 120.0);
        Close::check(raise, 601.0 / 240.0);
    }

    #[test]
    fn an_unreachable_spot_says_so() {
        let spot = LeducMath::valued(&LeducMath::checked_down().unwrap(), "Q", "", "Bet").unwrap();
        assert!(!spot.reachable);
        assert!(spot.actions.iter().all(|action| action.value.is_none()));
        assert_eq!(spot.actions.len(), 3);
    }

    #[test]
    fn a_spot_that_is_not_a_decision_is_an_error() {
        for (card, public, history) in [
            ("A", "", ""),
            ("Q", "", "Shove"),
            ("Q", "", "Call"),
            ("Q", "", "Bet,Call"),
            ("Q", "", "Bet,Fold"),
            ("Q", "K", "Bet"),
            ("Q", "K", "Bet,Call|Check,Check"),
        ] {
            let spot = LeducMath::valued(&Plans::random(), card, public, history);
            assert!(spot.is_err(), "{card} {public} {history}");
        }
    }

    #[test]
    fn a_bad_row_is_an_error() {
        let plan = Plans::random();
        let refused = |history: &str, chances: &[f64]| {
            LeducMath::replaced(&plan, "Q", "", history, chances).is_err()
        };
        assert!(!refused("", &[0.25, 0.75]));
        assert!(refused("", &[0.5, 0.25, 0.25]));
        assert!(refused("", &[1.0]));
        assert!(refused("", &[]));
        assert!(refused("", &[0.5, 0.6]));
        assert!(refused("", &[-0.1, 1.1]));
        assert!(refused("", &[f64::NAN, 0.5]));
        assert!(refused("Bet", &[0.5, 0.5]));
        assert!(refused("Call", &[0.5, 0.5]));
        assert!(refused("Bet,Call", &[0.5, 0.5]));
    }

    #[test]
    fn a_new_row_changes_only_that_row() {
        let plan = Plans::random();
        let changed = LeducMath::replaced(&plan, "Q", "K", "Bet,Call", &[0.25, 0.75]).unwrap();
        let different: Vec<_> = plan
            .profile()
            .iter()
            .zip(changed.profile().iter())
            .filter(|(before, after)| before != after)
            .map(|(_, (info_set, chances))| (info_set.to_string(), chances.to_vec()))
            .collect();
        assert_eq!(
            different,
            [("Q [Bet, Call] K []".to_string(), vec![0.25, 0.75])]
        );
    }

    #[test]
    fn random_play_is_far_from_perfect() {
        let score = LeducMath::scored(&Plans::random()).unwrap();
        Close::check(score.value, -5.0 / 64.0);
        Close::check(score.best_response[0], 2.0875);
        Close::check(score.best_response[1], 383.0 / 144.0);
        Close::check(
            score.nash_conv,
            score.best_response[0] + score.best_response[1],
        );
        Close::check(score.exploitability, score.nash_conv / 2.0);
    }

    /// The numbers of lesson 6, as the page shows them after 1,000 steps.
    #[test]
    fn each_leak_has_its_known_price() {
        let perfect = Plans::trained(1_000);
        let score = LeducMath::scored(&perfect).unwrap();
        Close::shown(score.value, -0.0856);
        Close::shown(score.nash_conv, 0.0005);

        // (leak, seat, P0 earns now, P0 could earn, P1 could earn)
        for (leak, seat, now, p0, p1) in [
            ("jack_never_bluffs", 0, -0.0856, -0.0855, 0.2336),
            ("jack_never_bluffs", 1, -0.0856, 0.1032, 0.0860),
            ("king_always_bets", 0, -0.0856, -0.0855, 0.3186),
            ("king_always_bets", 1, -0.0856, 0.1716, 0.0860),
            ("never_raises", 0, -0.0898, -0.0855, 0.3108),
            ("never_raises", 1, -0.0609, 0.2945, 0.0860),
            ("never_folds", 0, -0.5595, -0.0855, 1.8730),
            ("never_folds", 1, 0.2367, 1.4738, 0.0860),
            ("folds_without_a_pair", 0, -0.1393, -0.0855, 1.8292),
            ("folds_without_a_pair", 1, -0.0853, 1.9164, 0.0860),
            ("flips_a_coin", 0, -0.8229, -0.0855, 2.6597),
            ("flips_a_coin", 1, 0.5918, 2.0875, 0.0860),
        ] {
            let score =
                LeducMath::scored(&LeducMath::leaked(&perfect, leak, seat).unwrap()).unwrap();
            let got = [score.value, score.best_response[0], score.best_response[1]];
            for (actual, expected) in got.into_iter().zip([now, p0, p1]) {
                assert!(
                    (actual - expected).abs() < 5e-5,
                    "{leak} in seat {seat}: got {got:?}"
                );
            }
        }
    }

    #[test]
    fn a_leak_leaves_the_other_seat_alone() {
        let plan = Plans::random();
        for (name, _) in Leak::NAMES {
            let leaky = LeducMath::leaked(&plan, name, 1).unwrap();
            for ((info_set, before), (_, after)) in
                plan.profile().iter().zip(leaky.profile().iter())
            {
                if Decision::at(plan.game(), info_set).unwrap().player == 0 {
                    assert_eq!(before, after, "{name} at {info_set}");
                }
            }
        }
    }

    #[test]
    fn each_leak_does_what_its_name_says() {
        let plan = Plans::random();
        let row = |leak: &str, card: &str, public: &str, history: &str| {
            let info_set = HandText::info_set(card, public, history).unwrap();
            let seat = Decision::at(plan.game(), &info_set).unwrap().player;
            let leaky = LeducMath::leaked(&plan, leak, seat).unwrap();
            leaky.profile().get(&info_set).unwrap().to_vec()
        };
        let third = 1.0 / 3.0;
        assert_eq!(
            row("never_folds", "J", "", "Bet"),
            [0.0, 2.0 * third, third]
        );
        assert_eq!(row("never_folds", "J", "", "Bet,Raise"), [0.0, 1.0]);
        assert_eq!(row("never_folds", "J", "", ""), [0.5, 0.5]);
        assert_eq!(
            row("never_raises", "J", "", "Bet"),
            [third, 2.0 * third, 0.0]
        );
        assert_eq!(row("jack_never_bluffs", "J", "", ""), [1.0, 0.0]);
        assert_eq!(
            row("jack_never_bluffs", "J", "", "Check,Bet"),
            [third, 2.0 * third, 0.0]
        );
        assert_eq!(row("jack_never_bluffs", "J", "", "Bet,Raise"), [0.5, 0.5]);
        assert_eq!(row("jack_never_bluffs", "Q", "", ""), [0.5, 0.5]);
        assert_eq!(
            row("jack_never_bluffs", "J", "Q", "Check,Check"),
            [0.5, 0.5]
        );
        assert_eq!(row("king_always_bets", "K", "", "Check"), [0.0, 1.0]);
        assert_eq!(row("king_always_bets", "K", "", "Bet"), [0.0, 0.0, 1.0]);
        assert_eq!(row("king_always_bets", "K", "", "Bet,Raise"), [0.0, 1.0]);
        assert_eq!(row("king_always_bets", "K", "Q", "Check,Check"), [0.5, 0.5]);
        assert_eq!(
            row("folds_without_a_pair", "J", "Q", "Check,Check|Bet"),
            [1.0, 0.0, 0.0]
        );
        assert_eq!(
            row("folds_without_a_pair", "J", "Q", "Check,Check|Bet,Raise"),
            [1.0, 0.0]
        );
        assert_eq!(
            row("folds_without_a_pair", "Q", "Q", "Check,Check|Bet"),
            [third; 3]
        );
        assert_eq!(
            row("folds_without_a_pair", "J", "Q", "Check,Check"),
            [0.5, 0.5]
        );
        assert_eq!(row("folds_without_a_pair", "J", "", "Bet"), [third; 3]);
    }

    #[test]
    fn a_coin_flipper_with_a_coin_flip_leak_is_unchanged() {
        let plan = Plans::random();
        let leaky = LeducMath::leaked(
            &LeducMath::leaked(&plan, "flips_a_coin", 0).unwrap(),
            "flips_a_coin",
            1,
        )
        .unwrap();
        assert_eq!(LeducMath::scored(&leaky), LeducMath::scored(&plan));
    }

    #[test]
    fn a_leak_or_a_seat_that_does_not_exist_is_an_error() {
        let plan = Plans::random();
        assert_eq!(
            LeducMath::leaked(&plan, "tilts", 0).err(),
            Some(ShimError::Leak("tilts".to_string()))
        );
        assert_eq!(
            LeducMath::leaked(&plan, "never_folds", 2).err(),
            Some(ShimError::Seat(2))
        );
    }

    /// Lesson 4: where a trained plan mixes in round one, the actions are worth the same.
    #[test]
    fn a_trained_plan_mixes_only_between_equal_actions() {
        let worst = |plan: &LeducOpponent| {
            let mut worst: f64 = 0.0;
            for card in ["J", "Q", "K"] {
                for history in [
                    "",
                    "Check",
                    "Bet",
                    "Check,Bet",
                    "Bet,Raise",
                    "Check,Bet,Raise",
                ] {
                    let spot = LeducMath::valued(plan, card, "", history).unwrap();
                    let used: Vec<f64> = spot
                        .actions
                        .iter()
                        .filter(|action| action.chance >= 0.005)
                        .map(|action| action.value.unwrap())
                        .collect();
                    let best = spot
                        .actions
                        .iter()
                        .map(|action| action.value.unwrap())
                        .fold(f64::MIN, f64::max);
                    worst = used
                        .into_iter()
                        .fold(worst, |worst, value| worst.max(best - value));
                }
            }
            worst
        };
        assert!(worst(&Plans::trained(1_000)) < 0.005);
        assert!(worst(&Plans::trained(10)) > 0.1);
    }

    #[test]
    fn the_page_gets_json() {
        assert_eq!(
            LeducMath::game(),
            concat!(
                r#"{"deals":30,"endings":5520,"spots":3780,"decisions":288,"#,
                r#""rounds":[{"endings":120,"spots":180,"decisions":18},{"endings":5400,"spots":3600,"decisions":270}]}"#
            )
        );
        assert_eq!(
            LeducMath::runouts("J"),
            r#"{"error":"'J' cannot be dealt here"}"#
        );
        assert_eq!(
            LeducMath::spot(&LeducMath::checked_down().unwrap(), "Q", "", "Bet,Raise"),
            concat!(
                r#"{"player":0,"actions":[{"action":"Fold","chance":0.0,"value":null},"#,
                r#"{"action":"Call","chance":1.0,"value":null}],"reachable":false}"#
            )
        );
    }
}

#[cfg(test)]
#[allow(non_snake_case)]
mod learner__tests {
    use super::*;

    struct Run;

    impl Run {
        /// The report after each of `steps`, from one learner.
        fn reports(method: &str, steps: &[u32]) -> Vec<LearnerResult> {
            let mut learner = LeducLearner::build(method).unwrap();
            steps
                .iter()
                .map(|&count| learner.advance(count).unwrap())
                .collect()
        }

        fn last(method: &str, steps: &[u32]) -> LearnerResult {
            Self::reports(method, steps).pop().unwrap()
        }

        /// The chance of each action when all of `actions` are equally likely.
        fn even<T>(actions: &[T]) -> f64 {
            1.0 / f64::from(u32::try_from(actions.len()).unwrap())
        }

        fn row<'a>(report: &'a LearnerResult, card: &str, history: &str) -> &'a LearnerRow {
            report
                .rows
                .iter()
                .find(|row| row.card == card && row.history == history)
                .unwrap()
        }
    }

    #[test]
    fn a_new_learner_picks_each_action_equally_often() {
        for method in ["cfr", "cfr_plus", "dcfr"] {
            let report = Run::last(method, &[0]);
            assert_eq!(report.iteration, 0);
            assert_eq!(report.rows.len(), 18);
            for row in &report.rows {
                let even = vec![Run::even(&row.actions); row.actions.len()];
                assert_eq!((&row.current, &row.average), (&even, &even));
                assert!(row.regret.iter().all(|regret| *regret == 0.0));
            }
            assert!((report.nash_conv - 4.747_222).abs() < 1e-6);
            assert_eq!(report.current_nash_conv, report.nash_conv);
        }
    }

    #[test]
    fn the_rows_are_the_decisions_of_round_one() {
        let report = Run::last("cfr", &[0]);
        let named: Vec<_> = report
            .rows
            .iter()
            .filter(|row| row.card == "Q")
            .map(|row| format!("P{} {}: {}", row.player, row.history, row.actions.join("/")))
            .collect();
        assert_eq!(
            named,
            [
                "P0 : Check/Bet",
                "P1 Check: Check/Bet",
                "P0 Check,Bet: Fold/Call/Raise",
                "P1 Check,Bet,Raise: Fold/Call",
                "P1 Bet: Fold/Call/Raise",
                "P0 Bet,Raise: Fold/Call",
            ]
        );
    }

    #[test]
    fn split_steps_equal_one_long_run() {
        for method in ["cfr", "cfr_plus", "dcfr"] {
            assert_eq!(Run::last(method, &[3, 7]), Run::last(method, &[10]));
        }
        assert_eq!(Run::last("cfr", &[10]).iteration, 10);
    }

    /// The numbers in "Show the rule" of lesson 7. P1 has a King 1 time in 3,
    /// and P0 bets half the time: 1/6 of what each action gains on the plan.
    #[test]
    fn the_first_step_regrets_folding_the_king() {
        let report = Run::last("cfr", &[1]);
        let king = Run::row(&report, "K", "Bet");
        let values = [-1.0, 191.0 / 120.0, 601.0 / 240.0];
        let plan: f64 = values.iter().sum::<f64>() / 3.0;
        for (regret, value) in king.regret.iter().zip(values) {
            assert!(
                (regret - (value - plan) / 6.0).abs() < 1e-9,
                "{:?}",
                king.regret
            );
        }
        assert_eq!(king.current[0], 0.0);
        assert!(king.current[2] > king.current[1]);
    }

    #[test]
    fn the_next_play_follows_the_regrets() {
        let report = Run::last("cfr", &[7]);
        for row in &report.rows {
            let above: Vec<f64> = row.regret.iter().map(|regret| regret.max(0.0)).collect();
            let total: f64 = above.iter().sum();
            for (current, regret) in row.current.iter().zip(above) {
                let expected = if total > 0.0 {
                    regret / total
                } else {
                    Run::even(&row.actions)
                };
                assert!((current - expected).abs() < 1e-9, "{row:?}");
            }
        }
    }

    #[test]
    fn the_average_settles_and_the_last_play_does_not() {
        let report = Run::last("cfr", &[100]);
        assert!(
            (report.nash_conv - 0.3461).abs() < 5e-5,
            "{}",
            report.nash_conv
        );
        assert!(
            report.current_nash_conv > 2.0,
            "{}",
            report.current_nash_conv
        );
    }

    #[test]
    fn cfr_plus_learns_faster_and_keeps_no_regret_below_zero() {
        let report = Run::last("cfr_plus", &[100]);
        assert!(
            (report.nash_conv - 0.0268).abs() < 5e-5,
            "{}",
            report.nash_conv
        );
        assert!(
            report
                .rows
                .iter()
                .flat_map(|row| &row.regret)
                .all(|regret| *regret >= 0.0)
        );
        let plain = Run::last("cfr", &[100]);
        assert!(
            plain
                .rows
                .iter()
                .flat_map(|row| &row.regret)
                .any(|regret| *regret < 0.0)
        );
    }

    #[test]
    fn dcfr_learns_faster_than_cfr_plus_and_lets_old_debts_fade() {
        let report = Run::last("dcfr", &[100]);
        assert!(
            (report.nash_conv - 0.0155).abs() < 5e-5,
            "{}",
            report.nash_conv
        );
        assert!(report.nash_conv < Run::last("cfr_plus", &[100]).nash_conv);
        // It keeps debts, unlike CFR+, but small ones, unlike plain CFR.
        let fold = Run::row(&report, "K", "Bet").regret[0];
        let plain = Run::row(&Run::last("cfr", &[100]), "K", "Bet").regret[0];
        assert!(plain < -30.0 && fold < 0.0 && fold > -1.0, "{plain} {fold}");
    }

    /// The numbers in the DCFR section of the methods page.
    #[test]
    fn the_discounts_are_the_ones_the_paper_recommends() {
        let discounts: serde_json::Value =
            serde_json::from_str(&LeducLearner::discounts()).unwrap();
        assert_eq!(
            discounts,
            serde_json::json!({ "alpha": 1.5, "beta": 0.0, "gamma": 2.0 })
        );
    }

    #[test]
    fn cfr_plus_is_the_method_of_the_trainer() {
        let mut trainer = crate::LeducTrainer::new().ok().unwrap();
        let progress: serde_json::Value = serde_json::from_str(&trainer.step(25)).unwrap();
        let report = Run::last("cfr_plus", &[25]);
        assert_eq!(
            progress["gap"]["nash_conv"].as_f64(),
            Some(report.nash_conv)
        );
    }

    #[test]
    fn fictitious_play_starts_even_and_learns() {
        let mut player = LeducFictitiousPlay::build().unwrap();
        let start = player.advance(0).unwrap();
        assert_eq!((start.iteration, start.rows.len()), (0, 18));
        assert!((start.nash_conv - 4.747_222).abs() < 1e-6);
        let report = player.advance(100).unwrap();
        assert_eq!(report.iteration, 100);
        assert!(
            (report.nash_conv - 0.5850).abs() < 5e-5,
            "{}",
            report.nash_conv
        );
    }

    #[test]
    fn a_best_answer_never_mixes_but_the_average_does() {
        let report = LeducFictitiousPlay::build().unwrap().advance(100).unwrap();
        for row in &report.rows {
            assert_eq!(row.regret, [] as [f64; 0]);
            assert!((row.average.iter().sum::<f64>() - 1.0).abs() < 1e-9);
            let taken = row.current.iter().filter(|chance| **chance > 0.0);
            assert_eq!(taken.count(), 1, "{row:?}");
            assert!((row.current.iter().sum::<f64>() - 1.0).abs() < 1e-9);
        }
        let king = Run::row(&report, "K", "Bet");
        assert!(king.average[1] > 0.1 && king.average[2] > 0.1, "{king:?}");
    }

    /// The answer on show is the one that the next step adds.
    #[test]
    fn the_first_step_adds_the_answer_on_show_before_it() {
        let mut player = LeducFictitiousPlay::build().unwrap();
        let before = player.advance(0).unwrap();
        let after = player.advance(1).unwrap();
        for (card, history) in [("J", ""), ("Q", "Check"), ("K", "Bet")] {
            assert_eq!(
                Run::row(&after, card, history).average,
                Run::row(&before, card, history).current
            );
        }
    }

    #[test]
    fn fictitious_play_gives_json_with_no_regret() {
        let mut player = LeducFictitiousPlay::build().unwrap();
        let report: serde_json::Value = serde_json::from_str(&player.step(1)).unwrap();
        assert_eq!(report["iteration"], 1);
        assert!(report["rows"][0].get("regret").is_none());
        assert!(report["rows"][0].get("average").is_some());
    }

    #[test]
    fn one_step_of_cfr_visits_every_state() {
        assert_eq!(Run::last("cfr", &[1]).states_visited, 9_451);
    }

    /// No exact gap here: `pkcore` draws other random numbers in the browser
    /// than on a 64-bit computer. The browser tests have the browser's numbers.
    #[test]
    fn external_sampling_learns_from_small_steps() {
        for seed in [7, 8, 9] {
            let mut sampler = LeducExternalSampling::build(seed).unwrap();
            let start = sampler.advance(0).unwrap();
            assert_eq!((start.states_visited, start.rows.len()), (0, 18));
            assert!((start.nash_conv - 4.747_222).abs() < 1e-6);
            let report = sampler.advance(10_000).unwrap();
            assert_eq!(report.iteration, 10_000);
            assert!(report.nash_conv < 0.5, "{}", report.nash_conv);
            let each = report.states_visited / report.iteration;
            assert!((30..=55).contains(&each), "{each}");
        }
    }

    #[test]
    fn a_seed_gives_the_same_run_however_it_is_split() {
        let whole = LeducExternalSampling::build(7)
            .unwrap()
            .advance(500)
            .unwrap();
        let mut parts = LeducExternalSampling::build(7).unwrap();
        parts.advance(200).unwrap();
        assert_eq!(parts.advance(300).unwrap(), whole);
        let other = LeducExternalSampling::build(8)
            .unwrap()
            .advance(500)
            .unwrap();
        assert!((other.nash_conv - whole.nash_conv).abs() > 1e-9);
    }

    #[test]
    fn external_sampling_gives_json_with_only_the_average() {
        let mut sampler = LeducExternalSampling::build(7).unwrap();
        let report: serde_json::Value = serde_json::from_str(&sampler.step(1)).unwrap();
        assert_eq!(report["iteration"], 1);
        assert!(report["states_visited"].as_u64().unwrap() < 200);
        assert!(report.get("current_nash_conv").is_none());
        let row = &report["rows"][0];
        assert!(row.get("regret").is_none() && row.get("current").is_none());
        assert!(row.get("average").is_some());
    }

    #[test]
    fn a_method_that_does_not_exist_is_an_error() {
        assert_eq!(
            LeducLearner::build("magic").err(),
            Some(ShimError::Method("magic".to_string()))
        );
    }

    #[test]
    fn the_page_gets_json() {
        let mut learner = LeducLearner::build("cfr").unwrap();
        let report: serde_json::Value = serde_json::from_str(&learner.step(1)).unwrap();
        assert_eq!(report["iteration"], 1);
        assert_eq!(report["rows"].as_array().map(Vec::len), Some(18));
        assert_eq!(
            report["rows"][0]["actions"],
            serde_json::json!(["Check", "Bet"])
        );
    }
}
