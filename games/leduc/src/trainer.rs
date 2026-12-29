//! Trains a strategy a few iterations at a time.

use pkcore::analysis::gto::solver_config::CfrVariant;
use pkcore::analysis::tabular::TabularSolver;
use pkcore::analysis::tabular::cfr::{Cfr, CfrConfig, UpdateOrder};
use pkcore::games::extensive::BestResponse;
use pkcore::games::leduc::LeducGame;
use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::Json;
use crate::error::ShimError;
use crate::opponent::{GapView, ProfileRow};

/// Where a training run stands.
#[derive(Debug, PartialEq, Serialize)]
struct Progress {
    iteration: u64,
    gap: GapView,
}

/// A training run: `pkcore`'s CFR+, with the players taking turns to learn.
#[wasm_bindgen]
pub struct LeducTrainer {
    solver: Cfr<LeducGame>,
}

#[wasm_bindgen]
impl LeducTrainer {
    /// A trainer that has learned nothing yet.
    ///
    /// # Errors
    ///
    /// When `pkcore` refuses the solver settings. It does not, for these.
    #[wasm_bindgen(constructor)]
    pub fn new() -> Result<LeducTrainer, JsError> {
        Ok(Self::build()?)
    }

    /// Runs `iterations` more, and says how far from perfect play it is now.
    pub fn step(&mut self, iterations: u32) -> String {
        Json::of(self.advance(iterations))
    }

    /// Every row, for [`LeducOpponent::from_json`](crate::LeducOpponent::from_json).
    #[must_use]
    pub fn snapshot(&self) -> String {
        Json::of(Ok(ProfileRow::all(&self.solver.average_profile())))
    }
}

impl LeducTrainer {
    fn build() -> Result<Self, ShimError> {
        let config = CfrConfig {
            variant: CfrVariant::CfrPlus,
            order: UpdateOrder::Alternating,
        };
        Ok(LeducTrainer {
            solver: Cfr::new(LeducGame::default(), config)?,
        })
    }

    fn advance(&mut self, iterations: u32) -> Result<Progress, ShimError> {
        self.solver.run(u64::from(iterations))?;
        Ok(Progress {
            iteration: self.solver.iteration(),
            gap: BestResponse::nash_gap(self.solver.game(), &self.solver.average_profile())?.into(),
        })
    }
}

#[cfg(test)]
#[allow(non_snake_case)]
mod trainer__tests {
    use super::*;
    use crate::LeducOpponent;

    #[test]
    fn trained_opponent_survives_json() {
        let mut trainer = LeducTrainer::build().unwrap();
        let progress = trainer.advance(10).unwrap();
        let opponent = LeducOpponent::from_json(&trainer.snapshot()).ok().unwrap();
        assert_eq!(
            opponent.nash_gap(),
            serde_json::to_string(&progress.gap).unwrap()
        );
    }

    #[test]
    fn steps_add_up() {
        let (mut small, mut large) = (
            LeducTrainer::build().unwrap(),
            LeducTrainer::build().unwrap(),
        );
        small.advance(3).unwrap();
        assert_eq!(small.advance(7), large.advance(10));
    }

    /// Lanctot et al. 2017 gives -0.085606 for player 0.
    #[test]
    fn value_range_holds_the_published_value() {
        let Progress { iteration, gap } = LeducTrainer::build().unwrap().advance(100).unwrap();
        let json = serde_json::to_value(&gap).unwrap();
        let bound = |index: usize| json["value_range"][index].as_f64().unwrap();
        assert_eq!(iteration, 100);
        assert!(bound(0) <= -0.085_606 && -0.085_606 <= bound(1), "{gap:?}");
    }
}
