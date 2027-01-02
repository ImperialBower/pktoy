//! How much of the game each method plays, for the walks page.
//!
//! `pkcore` does every walk. This file turns what a walk entered into cells of
//! a map, and writes the answers as JSON. A cell is P0's card, P1's card and
//! the public card, by rank.

use std::collections::{BTreeMap, BTreeSet};

use pkcore::PKError;
use pkcore::analysis::gto::solver_config::CfrVariant;
use pkcore::analysis::tabular::cfr::{Cfr, CfrConfig, UpdateOrder};
use pkcore::analysis::tabular::chance_sampling::ChanceSampling;
use pkcore::analysis::tabular::external_sampling::ExternalSampling;
use pkcore::analysis::tabular::info_table::InfoTable;
use pkcore::analysis::tabular::outcome_sampling::OutcomeSampling;
use pkcore::analysis::tabular::public_chance_sampling::PublicChanceSampling;
use pkcore::analysis::tabular::trace::{Traced, WalkTrace};
use pkcore::deck::Deck;
use pkcore::games::extensive::{BestResponse, ExtensiveGame, GamePath};
use pkcore::games::kuhn::KuhnGame;
use pkcore::games::leduc::{LeducGame, LeducInfoSet, LeducState};
use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::Json;
use crate::error::ShimError;
use crate::hand_text::HandText;
use crate::math::{Decision, LeducMath};

// ── The five methods ──────────────────────────────────────────────────────────

/// A solver that can say what a walk entered, and show its regrets.
trait Walking: Traced<LeducGame> {
    fn regrets(&self) -> &InfoTable<LeducInfoSet>;
}

impl Walking for Cfr<LeducGame> {
    fn regrets(&self) -> &InfoTable<LeducInfoSet> {
        self.table()
    }
}

impl Walking for PublicChanceSampling<LeducGame> {
    fn regrets(&self) -> &InfoTable<LeducInfoSet> {
        self.table()
    }
}

impl Walking for ChanceSampling<LeducGame> {
    fn regrets(&self) -> &InfoTable<LeducInfoSet> {
        self.table()
    }
}

impl Walking for ExternalSampling<LeducGame> {
    fn regrets(&self) -> &InfoTable<LeducInfoSet> {
        self.table()
    }
}

impl Walking for OutcomeSampling<LeducGame> {
    fn regrets(&self) -> &InfoTable<LeducInfoSet> {
        self.table()
    }
}

/// How much of the game a walk plays, in the words of the page.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Method {
    /// Everything: plain CFR.
    Cfr,
    /// Every deal, and one public rank: public chance sampling.
    TurnCard,
    /// One deal and one public card: chance sampling.
    DealHand,
    /// One deal, and one action at each turn of the other player: external sampling.
    OneReply,
    /// One deal and one betting line: outcome sampling.
    PlayHand,
}

impl Method {
    const NAMES: [(&str, Method); 5] = [
        ("cfr", Method::Cfr),
        ("turn_card", Method::TurnCard),
        ("deal_hand", Method::DealHand),
        ("one_reply", Method::OneReply),
        ("play_hand", Method::PlayHand),
    ];

    /// Plain CFR where the players take turns, as they do in the other four.
    const TURNS: CfrConfig = CfrConfig {
        variant: CfrVariant::Vanilla,
        order: UpdateOrder::Alternating,
    };

    fn named(name: &str) -> Result<Self, ShimError> {
        Self::NAMES
            .iter()
            .find(|(text, _)| *text == name)
            .map(|(_, method)| *method)
            .ok_or_else(|| ShimError::Method(name.to_string()))
    }

    fn solver(self, seed: u32, explore: f64) -> Result<Box<dyn Walking>, PKError> {
        let game = LeducGame::default();
        let seed = u64::from(seed);
        Ok(match self {
            Method::Cfr => Box::new(Cfr::new(game, Self::TURNS)?),
            Method::TurnCard => Box::new(PublicChanceSampling::new(game, seed)?),
            Method::DealHand => Box::new(ChanceSampling::new(game, seed)?),
            Method::OneReply => Box::new(ExternalSampling::new(game, seed, false)?),
            Method::PlayHand => Box::new(OutcomeSampling::new(game, seed, explore)?),
        })
    }
}

// ── JSON types ────────────────────────────────────────────────────────────────

/// One cell of the map, with how many of the 30 deals it holds.
#[derive(Debug, PartialEq, Serialize)]
struct MapCell {
    p0: String,
    p1: String,
    board: String,
    deals: usize,
}

#[derive(Debug, PartialEq, Serialize)]
struct MapResult {
    ranks: Vec<String>,
    cells: Vec<MapCell>,
    /// Everything there is to enter, and the decisions of one player.
    states: u64,
    public_states: u64,
    decisions: u64,
}

/// A cell that a walk reached. `board` is `None` where a hand ended before the
/// public card.
#[derive(Debug, PartialEq, Serialize)]
struct Reached {
    p0: String,
    p1: String,
    board: Option<String>,
    ends: usize,
}

#[derive(Debug, PartialEq, Serialize)]
struct WalkResult {
    /// The player whose plan the walk changed.
    player: usize,
    states: u64,
    public_states: u64,
    decisions: u64,
    /// The largest change that the walk made to one regret, without its sign.
    largest_change: f64,
    cells: Vec<Reached>,
    /// The betting, if the walk played only one line.
    #[serde(skip_serializing_if = "Option::is_none")]
    line: Option<String>,
}

#[derive(Debug, PartialEq, Serialize)]
struct StepResult {
    iteration: u64,
    walks: Vec<WalkResult>,
}

#[derive(Debug, PartialEq, Serialize)]
struct RunResult {
    iteration: u64,
    states: u64,
    public_states: u64,
    /// What a perfect opponent wins, for both seats added.
    gap: f64,
}

#[derive(Debug, PartialEq, Serialize)]
struct KuhnResult {
    turn_card: f64,
    cfr: f64,
}

#[derive(Debug, PartialEq, Serialize)]
struct MeanResult {
    actions: Vec<String>,
    walks: u32,
    /// The regrets after the first walk of plain CFR.
    full: Vec<f64>,
    /// The regrets after the last sampled first walk alone.
    last: Vec<f64>,
    /// The mean over all the sampled first walks.
    mean: Vec<f64>,
}

/// How many hands a player can hold, and how many pairs of hands two can.
#[derive(Debug, PartialEq, Serialize)]
struct Size {
    hands: usize,
    pairs: usize,
}

#[derive(Debug, PartialEq, Serialize)]
struct SizesResult {
    leduc: Size,
    holdem: Size,
}

// ── WASM exports ──────────────────────────────────────────────────────────────

/// One of five ways to walk Leduc, with its working shown.
#[wasm_bindgen]
pub struct LeducWalker {
    solver: Box<dyn Walking>,
    /// Every information set, with the player who decides there.
    deciders: Vec<(LeducInfoSet, usize)>,
}

#[wasm_bindgen]
impl LeducWalker {
    /// `method` is `cfr`, `turn_card`, `deal_hand`, `one_reply` or `play_hand`.
    ///
    /// `explore` is how often `play_hand` picks evenly; the others ignore it.
    /// Plain CFR ignores `seed`. A seed gives the same run in every browser,
    /// but another run on a 64-bit computer.
    ///
    /// # Errors
    ///
    /// When `method` is not one of these, or `play_hand` gets an `explore` that
    /// is not above 0 and at most 1.
    #[wasm_bindgen(constructor)]
    pub fn new(method: &str, seed: u32, explore: f64) -> Result<LeducWalker, JsError> {
        Ok(Self::build(method, seed, explore)?)
    }

    /// One more step, and what each of its two walks entered: first the walk
    /// for P0, then the walk for P1.
    ///
    /// Returns JSON: `{ iteration, walks: [{ player, states, public_states,
    /// decisions, largest_change, cells: [{ p0, p1, board, ends }], line }] }`.
    /// `board` is `null` for hands that ended before the public card. `line` is
    /// there only if the walk played one betting line.
    pub fn trace(&mut self) -> String {
        Json::of(self.traced())
    }

    /// Runs whole steps until `states` states have been visited in all, then
    /// measures the average plan.
    ///
    /// Returns JSON: `{ iteration, states, public_states, gap }`
    pub fn run_to(&mut self, states: u32) -> String {
        Json::of(self.ran_to(states))
    }
}

impl LeducWalker {
    fn build(method: &str, seed: u32, explore: f64) -> Result<Self, ShimError> {
        let solver = Method::named(method)?.solver(seed, explore)?;
        let game = solver.game();
        let deciders = solver
            .average_profile()
            .iter()
            .map(|(info_set, _)| Ok((info_set.clone(), Decision::at(game, info_set)?.player)))
            .collect::<Result<_, ShimError>>()?;
        Ok(LeducWalker { solver, deciders })
    }

    /// The regrets of every decision of `player`, one after the other.
    fn regrets_of(&self, player: usize) -> Vec<f64> {
        let table = self.solver.regrets();
        self.deciders
            .iter()
            .filter(|(_, decider)| *decider == player)
            .filter_map(|(info_set, _)| table.node(info_set))
            .flat_map(|node| node.regret().to_vec())
            .collect()
    }

    fn traced(&mut self) -> Result<StepResult, ShimError> {
        let before = [self.regrets_of(0), self.regrets_of(1)];
        let traces = self.solver.trace_iteration()?;
        let mut walks = Vec::with_capacity(traces.len());
        for trace in &traces {
            let player = trace.updating.ok_or(ShimError::NotAPlayersTurn)?;
            let after = self.regrets_of(player);
            let largest_change = before
                .get(player)
                .into_iter()
                .flatten()
                .zip(&after)
                .map(|(old, new)| (new - old).abs())
                .fold(0.0, f64::max);
            walks.push(Self::told(
                self.solver.game(),
                trace,
                player,
                largest_change,
            )?);
        }
        Ok(StepResult {
            iteration: self.solver.iteration(),
            walks,
        })
    }

    /// What one walk entered, with its ends counted by cell.
    fn told(
        game: &LeducGame,
        trace: &WalkTrace,
        player: usize,
        largest_change: f64,
    ) -> Result<WalkResult, ShimError> {
        let ends = trace
            .ends
            .iter()
            .map(|end| GamePath::state(game, end))
            .collect::<Result<Vec<_>, _>>()?;
        let mut counts = BTreeMap::new();
        for end in &ends {
            let key = (end.rank(0), end.rank(1), end.public());
            *counts.entry(key).or_insert(0) += 1;
        }
        let cells = counts
            .into_iter()
            .filter_map(|((first, second, public), ends)| {
                Some(Reached {
                    p0: first?.to_string(),
                    p1: second?.to_string(),
                    board: public.map(|rank| rank.to_string()),
                    ends,
                })
            })
            .collect();
        let line = match &ends[..] {
            [only] => Some(HandText::from_state(game, only)?.history_text()),
            _ => None,
        };
        Ok(WalkResult {
            player,
            states: trace.states,
            public_states: trace.public_states,
            decisions: trace.info_sets_updated,
            largest_change,
            cells,
            line,
        })
    }

    fn ran_to(&mut self, states: u32) -> Result<RunResult, ShimError> {
        while self.solver.states_visited() < u64::from(states) {
            self.solver.run(1)?;
        }
        let average = self.solver.average_profile();
        Ok(RunResult {
            iteration: self.solver.iteration(),
            states: self.solver.states_visited(),
            public_states: self.solver.public_states_visited(),
            gap: BestResponse::nash_gap(self.solver.game(), &average)?.nash_conv,
        })
    }
}

/// Many first walks of one method, and the mean of what they say about one
/// decision of P0.
///
/// P0 walks first, against a plan that is still even. P1 walks after P0 has
/// changed, and P0 changes differently for each seed. So the mean for a decision
/// of P1 is not the number of plain CFR, and such a decision is refused.
#[wasm_bindgen]
pub struct LeducFirstWalks {
    method: Method,
    info_set: LeducInfoSet,
    actions: Vec<String>,
    full: Vec<f64>,
    last: Vec<f64>,
    total: Vec<f64>,
    walks: u32,
}

#[wasm_bindgen]
impl LeducFirstWalks {
    /// The decision is the one of the player who holds `card` after `history`,
    /// in round one.
    ///
    /// # Errors
    ///
    /// When `method` or the decision does not exist, or P1 decides there.
    #[wasm_bindgen(constructor)]
    pub fn new(method: &str, card: &str, history: &str) -> Result<LeducFirstWalks, JsError> {
        Ok(Self::build(method, card, history)?)
    }

    /// Adds `walks` more first walks. Each starts from nothing, with the next
    /// seed: 1, 2, 3 and so on.
    ///
    /// Returns JSON: `{ actions, walks, full: [f64], last: [f64], mean: [f64] }`.
    /// `full` is the first walk of plain CFR. `mean` is 0 before the first walk.
    pub fn add(&mut self, walks: u32) -> String {
        Json::of(self.added(walks))
    }
}

impl LeducFirstWalks {
    fn build(method: &str, card: &str, history: &str) -> Result<Self, ShimError> {
        let method = Method::named(method)?;
        let info_set = HandText::info_set(card, "", history)?;
        let decision = Decision::at(&LeducGame::default(), &info_set)?;
        if decision.player != 0 {
            return Err(ShimError::Seat(decision.player));
        }
        let full = Self::first(Method::Cfr, 0, &info_set)?;
        Ok(LeducFirstWalks {
            method,
            info_set,
            actions: decision.names(),
            last: vec![0.0; full.len()],
            total: vec![0.0; full.len()],
            full,
            walks: 0,
        })
    }

    /// The regrets at `info_set` after the first step of a new solver.
    fn first(method: Method, seed: u32, info_set: &LeducInfoSet) -> Result<Vec<f64>, ShimError> {
        let mut solver = method.solver(seed, OutcomeSampling::<LeducGame>::EXPLORATION)?;
        solver.run(1)?;
        solver
            .regrets()
            .node(info_set)
            .map(|node| node.regret().to_vec())
            .ok_or_else(|| ShimError::NoStrategy(info_set.to_string()))
    }

    fn added(&mut self, walks: u32) -> Result<MeanResult, ShimError> {
        for _ in 0..walks {
            self.walks += 1;
            self.last = Self::first(self.method, self.walks, &self.info_set)?;
            for (total, regret) in self.total.iter_mut().zip(&self.last) {
                *total += regret;
            }
        }
        let count = f64::from(self.walks.max(1));
        Ok(MeanResult {
            actions: self.actions.clone(),
            walks: self.walks,
            full: self.full.clone(),
            last: self.last.clone(),
            mean: self.total.iter().map(|total| total / count).collect(),
        })
    }
}

/// Facts that the walks page shows beside the walks.
#[wasm_bindgen]
pub struct WalkMath;

#[wasm_bindgen]
impl WalkMath {
    /// Every cell that can be dealt, and the size of the whole game.
    ///
    /// Returns JSON: `{ ranks, cells: [{ p0, p1, board, deals }], states,
    /// public_states, decisions }`. `decisions` are those of one player.
    #[must_use]
    pub fn map() -> String {
        Json::of(Self::mapped())
    }

    /// *Turn one card* and plain CFR on Kuhn, each after `steps`.
    ///
    /// Returns JSON: `{ turn_card, cfr }`, each a gap.
    #[must_use]
    pub fn kuhn(steps: u32) -> String {
        Json::of(Self::on_kuhn(steps))
    }

    /// How many hands one player can hold, and how many pairs of hands two can.
    ///
    /// Returns JSON: `{ leduc: { hands, pairs }, holdem: { hands, pairs } }`
    #[must_use]
    pub fn sizes() -> String {
        Json::of(Self::sized())
    }
}

impl WalkMath {
    fn mapped() -> Result<MapResult, ShimError> {
        let game = LeducGame::default();
        let mut deals = BTreeMap::new();
        let mut boards = BTreeSet::new();
        for (dealt, _) in game.chance_outcomes(&game.root()) {
            let pair = (dealt.rank(0), dealt.rank(1));
            *deals.entry(pair).or_insert(0) += 1;
            for (turned, _) in game.chance_outcomes(&LeducMath::checked(&game, &dealt)?) {
                boards.insert((turned.public(), pair));
            }
        }
        let cells: Vec<MapCell> = boards
            .into_iter()
            .filter_map(|(public, pair)| {
                Some(MapCell {
                    p0: pair.0?.to_string(),
                    p1: pair.1?.to_string(),
                    board: public?.to_string(),
                    deals: *deals.get(&pair)?,
                })
            })
            .collect();
        let mut ranks: Vec<String> = cells.iter().map(|cell| cell.board.clone()).collect();
        ranks.dedup();
        // Plain CFR enters everything, so one of its walks has the size.
        let walks = Method::Cfr.solver(0, 1.0)?.trace_iteration()?;
        let whole = walks.first().ok_or(ShimError::NotAPlayersTurn)?;
        Ok(MapResult {
            ranks,
            cells,
            states: whole.states,
            public_states: whole.public_states,
            decisions: whole.info_sets_updated,
        })
    }

    fn on_kuhn(steps: u32) -> Result<KuhnResult, ShimError> {
        let mut sampled = PublicChanceSampling::new(KuhnGame, 1)?;
        let mut full = Cfr::new(KuhnGame, Method::TURNS)?;
        Ok(KuhnResult {
            turn_card: Self::kuhn_gap(&mut sampled, steps)?,
            cfr: Self::kuhn_gap(&mut full, steps)?,
        })
    }

    fn kuhn_gap(solver: &mut impl Traced<KuhnGame>, steps: u32) -> Result<f64, ShimError> {
        solver.run(u64::from(steps))?;
        Ok(BestResponse::nash_gap(&KuhnGame, &solver.average_profile())?.nash_conv)
    }

    fn sized() -> Result<SizesResult, ShimError> {
        let game = LeducGame::default();
        let root: LeducState = game.root();
        let (dealt, _) = game
            .chance_outcomes(&root)
            .into_iter()
            .next()
            .ok_or_else(|| ShimError::Cards(String::new()))?;
        // The cards that can still turn up, and the two that are dealt.
        let deck = game
            .chance_outcomes(&LeducMath::checked(&game, &dealt)?)
            .len()
            + 2;
        Ok(SizesResult {
            leduc: Size::of(deck, 1),
            holdem: Size::of(Deck::len(), 2),
        })
    }
}

impl Size {
    /// Hands of `held` cards from a deck of `deck`, for one player and for two.
    fn of(deck: usize, held: usize) -> Self {
        let hands = Self::choose(deck, held);
        Size {
            hands,
            pairs: hands * Self::choose(deck - held, held),
        }
    }

    /// How many ways there are to take `held` cards out of `deck`.
    fn choose(deck: usize, held: usize) -> usize {
        (0..held).fold(1, |ways, taken| ways * (deck - taken) / (taken + 1))
    }
}

#[cfg(test)]
#[allow(non_snake_case)]
mod walks__tests {
    use super::*;

    /// What 200 steps of one method played.
    struct Seen {
        walks: Vec<WalkResult>,
    }

    impl Seen {
        fn of(method: &str) -> Self {
            let mut walker = LeducWalker::build(method, 7, 0.6).unwrap();
            let walks = (1..=200)
                .flat_map(|step| {
                    let report = walker.traced().unwrap();
                    assert_eq!(report.iteration, step);
                    assert_eq!([report.walks[0].player, report.walks[1].player], [0, 1]);
                    report.walks
                })
                .collect();
            Seen { walks }
        }

        /// Every walk enters just this much.
        fn always(&self, states: u64, public_states: u64, decisions: u64) {
            for walk in &self.walks {
                assert_eq!(
                    (walk.states, walk.public_states, walk.decisions),
                    (states, public_states, decisions)
                );
            }
        }

        /// The boards and the cells that `walk` lights.
        fn lit(walk: &WalkResult) -> (usize, usize) {
            let boards: BTreeSet<_> = walk.cells.iter().filter_map(|c| c.board.as_ref()).collect();
            let cells = walk.cells.iter().filter(|cell| cell.board.is_some());
            (boards.len(), cells.count())
        }

        fn deals(walk: &WalkResult) -> usize {
            let deals: BTreeSet<_> = walk.cells.iter().map(|c| (&c.p0, &c.p1)).collect();
            deals.len()
        }

        #[allow(clippy::cast_precision_loss)]
        fn mean(&self, count: impl Fn(&WalkResult) -> u64) -> f64 {
            self.walks.iter().map(count).sum::<u64>() as f64 / self.walks.len() as f64
        }
    }

    #[test]
    fn one_walk_of_cfr() {
        // Every walk is the same size, so a few are enough.
        let mut walker = LeducWalker::build("cfr", 7, 0.6).unwrap();
        let seen = Seen {
            walks: walker.traced().unwrap().walks,
        };
        seen.always(9_451, 241, 144);
        for walk in &seen.walks {
            assert_eq!(Seen::lit(walk), (3, 24));
            assert_eq!(
                walk.cells.iter().map(|cell| cell.ends).sum::<usize>(),
                5_520
            );
            assert_eq!(walk.line, None);
        }
    }

    #[test]
    fn one_walk_of_turn_card() {
        let mut walker = LeducWalker::build("turn_card", 7, 0.6).unwrap();
        let seen = Seen {
            walks: (0..10)
                .flat_map(|_| walker.traced().unwrap().walks)
                .collect(),
        };
        seen.always(3_451, 91, 54);
        for walk in &seen.walks {
            assert_eq!((Seen::lit(walk), Seen::deals(walk)), ((1, 8), 9));
        }
    }

    #[test]
    fn one_walk_of_deal_hand() {
        let seen = Seen::of("deal_hand");
        seen.always(91, 91, 18);
        for walk in &seen.walks {
            assert_eq!((Seen::lit(walk), Seen::deals(walk)), ((1, 1), 1));
        }
    }

    /// `pkcore` draws a public card for each betting line that gets to one, so
    /// one walk can light more than one board.
    #[test]
    fn one_walk_of_one_reply() {
        let seen = Seen::of("one_reply");
        for walk in &seen.walks {
            let (boards, cells) = Seen::lit(walk);
            assert!((1..=3).contains(&boards) && boards == cells, "{walk:?}");
            assert_eq!(Seen::deals(walk), 1);
            assert!(walk.states < 91 && walk.states == walk.public_states);
        }
        assert!(seen.walks.iter().any(|walk| Seen::lit(walk).0 > 1));
        let states = seen.mean(|walk| walk.states);
        assert!((19.0..24.0).contains(&states), "{states}");
    }

    /// A fold in round one ends the hand before the public card.
    #[test]
    fn one_walk_of_play_hand() {
        let seen = Seen::of("play_hand");
        for walk in &seen.walks {
            assert_eq!((walk.cells.len(), walk.cells[0].ends), (1, 1));
            let line = walk.line.as_ref().unwrap();
            assert_eq!(walk.cells[0].board.is_some(), line.contains('|'), "{line}");
        }
        assert!(seen.walks.iter().any(|walk| Seen::lit(walk) == (0, 0)));
        let (states, decisions) = (seen.mean(|w| w.states), seen.mean(|w| w.decisions));
        assert!((6.0..8.5).contains(&states), "{states}");
        assert!((1.7..2.7).contains(&decisions), "{decisions}");
    }

    /// The fewer hands a walk plays, the more each one has to count.
    #[test]
    fn a_rare_hand_makes_a_large_change() {
        let largest = |method| {
            Seen::of(method)
                .walks
                .iter()
                .fold(0.0, |most: f64, walk| most.max(walk.largest_change))
        };
        let (deal, play) = (largest("deal_hand"), largest("play_hand"));
        assert!(deal > 1.0 && play > 3.0 * deal, "{deal} {play}");
    }

    #[test]
    fn an_unknown_method_is_an_error() {
        let refused = Some(ShimError::Method("magic".to_string()));
        assert_eq!(LeducWalker::build("magic", 1, 0.6).err(), refused);
        assert_eq!(LeducFirstWalks::build("magic", "K", "").err(), refused);
    }

    #[test]
    fn playing_one_hand_must_explore() {
        for explore in [0.0, -0.1, 1.1, f64::NAN] {
            assert_eq!(
                LeducWalker::build("play_hand", 1, explore).err(),
                Some(ShimError::Rules(PKError::InvalidFrequency))
            );
        }
        assert!(LeducWalker::build("deal_hand", 1, 0.0).is_ok());
    }

    #[test]
    fn it_stops_at_the_budget() {
        for (method, step) in [("cfr", 18_902), ("turn_card", 6_902), ("deal_hand", 182)] {
            let mut walker = LeducWalker::build(method, 1, 0.6).unwrap();
            let report = walker.ran_to(50_000).unwrap();
            assert!((50_000..50_000 + step).contains(&report.states));
            assert_eq!(report.states, report.iteration * step);
            assert_eq!(walker.ran_to(50_000).unwrap(), report);
        }
    }

    #[test]
    fn the_same_seed_gives_the_same_gap() {
        for (method, _) in Method::NAMES {
            let gap = |seed| {
                let mut walker = LeducWalker::build(method, seed, 0.6).unwrap();
                walker.ran_to(20_000).unwrap().gap
            };
            assert_eq!(gap(1).to_bits(), gap(1).to_bits());
            assert_eq!(gap(1).to_bits() == gap(2).to_bits(), method == "cfr");
        }
    }

    #[test]
    fn every_method_learns() {
        for (method, _) in Method::NAMES {
            let mut walker = LeducWalker::build(method, 1, 0.6).unwrap();
            let start = walker.ran_to(0).unwrap().gap;
            let end = walker.ran_to(300_000).unwrap().gap;
            assert!(
                (start - 4.747_222).abs() < 1e-6 && end < start / 2.0,
                "{method} {end}"
            );
        }
    }

    #[test]
    fn on_kuhn_turning_a_card_is_plain_cfr() {
        let result = WalkMath::on_kuhn(50).unwrap();
        assert_eq!(result.turn_card.to_bits(), result.cfr.to_bits());
        assert!((result.cfr - 2.0 * 0.015_176_602).abs() < 1e-8);
    }

    #[test]
    fn the_mean_of_many_walks_nears_the_full_walk() {
        let mut walks = LeducFirstWalks::build("deal_hand", "K", "").unwrap();
        let none = walks.added(0).unwrap();
        assert_eq!((none.walks, &none.mean[..]), (0, &[0.0, 0.0][..]));
        let off = |result: &MeanResult| (result.mean[0] - result.full[0]).abs();
        let one = walks.added(1).unwrap();
        assert_eq!(one.mean, one.last);
        let many = walks.added(299).unwrap();
        assert_eq!(
            (many.walks, &many.actions[..]),
            (300, &["Check".to_string(), "Bet".to_string()][..])
        );
        assert!(many.full[0] > 0.04 && off(&many) < 0.02, "{many:?}");
        assert!(off(&many) < off(&one));
    }

    #[test]
    fn a_decision_of_p1_is_refused() {
        assert_eq!(
            LeducFirstWalks::build("deal_hand", "K", "Bet").err(),
            Some(ShimError::Seat(1))
        );
    }

    #[test]
    fn the_map_has_24_real_cells() {
        let map = WalkMath::mapped().unwrap();
        assert_eq!(map.ranks, ["J", "Q", "K"]);
        assert_eq!(map.cells.len(), 24);
        for cell in &map.cells {
            assert!(
                !(cell.p0 == cell.board && cell.p1 == cell.board),
                "{cell:?}"
            );
        }
    }

    #[test]
    fn the_cells_hold_30_deals() {
        let map = WalkMath::mapped().unwrap();
        let deals: BTreeMap<_, _> = map
            .cells
            .iter()
            .map(|cell| ((&cell.p0, &cell.p1), cell.deals))
            .collect();
        assert_eq!((deals.len(), deals.values().sum::<usize>()), (9, 30));
        for ((first, second), count) in deals {
            assert_eq!(count, if first == second { 2 } else { 4 });
        }
    }

    #[test]
    fn the_game_has_9451_states_and_241_public_states() {
        let map = WalkMath::mapped().unwrap();
        assert_eq!(
            (map.states, map.public_states, map.decisions),
            (9_451, 241, 144)
        );
    }

    #[test]
    fn holdem_has_1326_hands_and_1624350_pairs() {
        let sizes = WalkMath::sized().unwrap();
        assert_eq!((sizes.leduc.hands, sizes.leduc.pairs), (6, 30));
        assert_eq!((sizes.holdem.hands, sizes.holdem.pairs), (1_326, 1_624_350));
    }

    #[test]
    fn the_page_gets_json() {
        let mut walker = LeducWalker::build("play_hand", 1, 0.6).unwrap();
        let report: serde_json::Value = serde_json::from_str(&walker.trace()).unwrap();
        assert!(report["walks"][1]["line"].is_string());
        let run: serde_json::Value = serde_json::from_str(&walker.run_to(100)).unwrap();
        assert!(run["states"].as_u64() >= Some(100) && run["gap"].is_f64());
        let mut walks = LeducFirstWalks::build("deal_hand", "K", "").unwrap();
        let mean: serde_json::Value = serde_json::from_str(&walks.add(2)).unwrap();
        assert_eq!(mean["walks"], 2);
        for text in [WalkMath::map(), WalkMath::kuhn(1), WalkMath::sizes()] {
            assert!(!text.contains("error"), "{text}");
        }
    }
}
