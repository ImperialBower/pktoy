//! A thin layer between `pkcore` and the Leduc trainer and lesson pages.
//!
//! All rules, payoffs and strategies come from `pkcore`. This crate turns them
//! into text for the page, and text from the page into calls. A call that
//! fails returns `{"error": "..."}`.

mod error;
mod hand_text;
mod math;
mod opponent;
mod sampler;
mod table;
mod trainer;
mod walks;

use serde::Serialize;
use wasm_bindgen::prelude::*;

use error::ShimError;

pub use math::{LeducExternalSampling, LeducFictitiousPlay, LeducLearner, LeducMath};
pub use opponent::LeducOpponent;
pub use table::LeducTable;
pub use trainer::LeducTrainer;
pub use walks::{LeducFirstWalks, LeducWalker, WalkMath};

#[wasm_bindgen(start)]
pub fn main() {
    console_error_panic_hook::set_once();
}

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

/// Writes answers for the page.
pub(crate) struct Json;

impl Json {
    pub(crate) fn of<T: Serialize>(result: Result<T, ShimError>) -> String {
        result
            .map_err(|error| error.to_string())
            .and_then(|value| serde_json::to_string(&value).map_err(|error| error.to_string()))
            .unwrap_or_else(|error| serde_json::json!({ "error": error }).to_string())
    }
}
