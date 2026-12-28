//! The shim between the page and its kernel.
//!
//! The kernel holds the rules and the numbers. This crate only hands them to
//! JavaScript, and `www/` only draws them.

use wasm_bindgen::prelude::*;

pub mod cycle;
pub mod math;

/// Facts about this build, for the page to show.
#[wasm_bindgen]
pub struct AppInfo;

#[wasm_bindgen]
impl AppInfo {
    /// The version in this crate's `Cargo.toml`.
    #[must_use]
    pub fn version() -> String {
        env!("CARGO_PKG_VERSION").to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn app_info_version_is_the_crate_version() {
        assert_eq!(AppInfo::version(), env!("CARGO_PKG_VERSION"));
    }
}
