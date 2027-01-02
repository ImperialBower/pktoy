//! One key, and the search that breaks it.
//!
//! [`KeyWalk::key`] makes a public key from a secret with the kernel's
//! `DiffieHellman`. [`KeyWalk::search`] goes back: it gets the public key only,
//! and the kernel tries each secret until one fits. A [`SearchView`] keeps each
//! step, so that the page can show the walk.
//!
//! Nothing is worked out here. Each power and each search comes from
//! `pkkuhn-mental`. This module uses no `wasm-bindgen`, so it can be tested
//! outside a browser.
//!
//! ```text
//! assert_eq!(KeyWalk::key(7)?.public, 39);
//! assert_eq!(KeyWalk::search(39)?.found, 7);
//! ```

use pkkuhn_mental::MentalError;
use pkkuhn_mental::m1_groups::Group;
use pkkuhn_mental::m2_dh::DiffieHellman;
use pkkuhn_mental::toy::Q;
use serde::Serialize;

/// A secret and its public key.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub struct KeyView {
    /// The number that a player keeps.
    pub secret: u64,
    /// The number that everyone sees.
    pub public: u64,
}

/// A search for the secret of one public key.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct SearchView {
    /// The public key: all that the search gets.
    pub public: u64,
    /// The secret that the search found.
    pub found: u64,
    /// Each step in order: a secret, and the public key it makes. The first is
    /// for secret 1, and the last is for [`SearchView::found`].
    pub steps: Vec<[u64; 2]>,
}

/// Makes a key, and searches for the secret of one.
///
/// ```text
/// let key = KeyWalk::key(7)?;
/// assert_eq!(KeyWalk::search(key.public)?.found, key.secret);
/// ```
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct KeyWalk;

impl KeyWalk {
    /// The largest secret. The secrets are 1 to this number.
    pub const LAST_SECRET: u64 = Q - 1;

    /// The public key of `secret`.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if `secret` is not in
    /// `1..=`[`KeyWalk::LAST_SECRET`].
    pub fn key(secret: u64) -> Result<KeyView, MentalError> {
        if !(1..=Self::LAST_SECRET).contains(&secret) {
            return Err(MentalError::Malformed);
        }
        Ok(KeyView {
            secret,
            public: DiffieHellman::public_key(secret),
        })
    }

    /// Searches for the secret of `public`, one secret at a time.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if no secret makes `public`. That includes 1:
    /// it is the power 0, and 0 is no secret.
    pub fn search(public: u64) -> Result<SearchView, MentalError> {
        let found = DiffieHellman::brute_force_log(public)
            .filter(|&secret| secret != 0)
            .ok_or(MentalError::Malformed)?;
        Ok(SearchView {
            public,
            found,
            steps: (1..=found)
                .map(|secret| [secret, Group::g_pow(secret)])
                .collect(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// What the tests share.
    struct Probe;

    impl Probe {
        /// The names of the fields in the JSON of a view, in order.
        fn fields(view: &impl Serialize) -> Vec<String> {
            let json = serde_json::to_value(view).unwrap();
            let mut keys: Vec<String> = json.as_object().unwrap().keys().cloned().collect();
            keys.sort_unstable();
            keys
        }
    }

    #[test]
    fn search_39_walks_seven_steps_to_the_secret_7() {
        assert_eq!(
            KeyWalk::key(7).unwrap(),
            KeyView {
                secret: 7,
                public: 39
            }
        );
        let view = KeyWalk::search(39).unwrap();
        assert_eq!(view.public, 39);
        assert_eq!(view.found, 7);
        assert_eq!(
            view.steps,
            [
                [1, 4],
                [2, 16],
                [3, 64],
                [4, 256],
                [5, 90],
                [6, 360],
                [7, 39]
            ]
        );
    }

    #[test]
    fn search_finds_each_secret_from_its_public_key() {
        assert_eq!(KeyWalk::LAST_SECRET, 232);
        for secret in 1..=232 {
            let public = KeyWalk::key(secret).unwrap().public;
            let view = KeyWalk::search(public).unwrap();
            assert_eq!(view.found, secret);
            assert_eq!(view.steps.len() as u64, secret);
            assert_eq!(view.steps.last(), Some(&[secret, public]));
        }
    }

    #[test]
    fn key_a_number_that_is_no_secret_is_an_error() {
        for secret in [0, 233, u64::MAX] {
            assert_eq!(
                KeyWalk::key(secret),
                Err(MentalError::Malformed),
                "{secret}"
            );
        }
        for secret in [1, 232] {
            assert!(KeyWalk::key(secret).is_ok(), "{secret}");
        }
    }

    #[test]
    fn search_a_number_that_is_no_public_key_is_an_error() {
        for public in [0, 1, 2, 467] {
            assert_eq!(
                KeyWalk::search(public),
                Err(MentalError::Malformed),
                "{public}"
            );
        }
    }

    #[test]
    fn views_serialize_each_field() {
        assert_eq!(
            Probe::fields(&KeyWalk::key(7).unwrap()),
            ["public", "secret"]
        );
        assert_eq!(
            Probe::fields(&KeyWalk::search(39).unwrap()),
            ["found", "public", "steps"]
        );
    }
}
