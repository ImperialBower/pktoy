//! A false key, and the question that stops it.
//!
//! Seat 1 waits for seat 0's public key, and makes a false key that cancels it.
//! [`ProofWalk::forge`] shows the result: seat 1 alone knows the secret of the
//! joint key, and opens a card with it. [`ProofWalk::ask`] then asks each seat
//! to prove that it knows the secret of its own key. Seat 1 does not.
//!
//! Nothing is worked out here. Each key, mask and proof comes from
//! `pkkuhn-mental`. This module uses no `wasm-bindgen`, so it can be tested
//! outside a browser.
//!
//! ```text
//! assert_eq!(ProofWalk::forge()?.card, "K");
//! assert_eq!(ProofWalk::ask(5)?.map(|check| check.accepted), [true, false]);
//! ```

use pkcore::games::kuhn::KuhnCard;
use pkkuhn_mental::MentalError;
use pkkuhn_mental::m1_groups::Group;
use pkkuhn_mental::m2_dh::DiffieHellman;
use pkkuhn_mental::m3_elgamal::ElGamal;
use pkkuhn_mental::m4_threshold::Threshold;
use pkkuhn_mental::m5_sigma::{RogueKey, Schnorr};
use pkkuhn_mental::toy::{Q, ToyRng};
use serde::Serialize;

use crate::key::KeyView;

/// What a false key does when nobody asks for a proof.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct ForgeView {
    /// The secret and the public key of seat 0.
    pub honest: KeyView,
    /// The number that seat 1 picks. It is the secret of the joint key.
    pub chosen: u64,
    /// The public key that seat 1 makes from `chosen` and seat 0's public key.
    pub false_key: u64,
    /// The two public keys multiplied.
    pub joint: u64,
    /// The King under the joint key: its two public numbers `[c1, c2]`.
    pub masked: [u64; 2],
    /// What seat 1 gets from `masked` with `chosen` alone.
    pub value: u64,
    /// The name of the card that `value` is.
    pub card: String,
}

/// One seat's answer to one challenge, and both sides of the check.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub struct CheckView {
    /// The number that the seat shows before it gets the challenge.
    pub commitment: u64,
    /// The seat's answer to the challenge.
    pub response: u64,
    /// The left side of the check: 4 to the power of the answer.
    pub left: u64,
    /// The right side: the first number times the public key to the power of
    /// the challenge.
    pub right: u64,
    /// Whether the kernel accepts the proof.
    pub accepted: bool,
}

/// How many challenges each seat passes.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub struct CountView {
    /// How many challenges there are.
    pub asked: u64,
    /// How many of them seat 0 passes, then seat 1.
    pub passed: [u64; 2],
}

/// Makes a false key, and asks both seats to prove their keys.
///
/// ```text
/// assert_eq!(ProofWalk::ask_all()?.passed, [232, 0]);
/// ```
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct ProofWalk;

impl ProofWalk {
    /// The secret of seat 0. It is the one of Lessons 2 to 4.
    pub const SECRET: u64 = 7;

    /// The number seat 1 picks: the secret of the joint key, not of its own key.
    pub const CHOSEN: u64 = 11;

    /// The seed of the random numbers: the mask, then the nonce of each seat.
    pub const SEED: u64 = 2026;

    /// The largest challenge. The challenges are 1 to this number.
    pub const LAST_CHALLENGE: u64 = Q - 1;

    /// Seat 1's false key, and the King that it opens alone. Always the same.
    ///
    /// # Errors
    ///
    /// [`MentalError::NotACard`] if what seat 1 opens is no card. With the
    /// numbers here it is the King.
    pub fn forge() -> Result<ForgeView, MentalError> {
        let [honest, false_key] = Self::keys();
        let joint = Threshold::joint_key(&[honest, false_key]);
        let [mask, ..] = Self::draws();
        let masked = ElGamal::mask(ElGamal::encode(KuhnCard::King), joint, mask);
        let value = ElGamal::unmask(masked, Self::CHOSEN);

        Ok(ForgeView {
            honest: KeyView {
                secret: Self::SECRET,
                public: honest,
            },
            chosen: Self::CHOSEN,
            false_key,
            joint,
            masked: [masked.c1, masked.c2],
            value,
            card: ElGamal::decode(value)?.to_string(),
        })
    }

    /// Asks both seats to prove their keys with the same `challenge`.
    ///
    /// Seat 1 answers with [`ProofWalk::CHOSEN`], the only number it has.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if `challenge` is not in
    /// `1..=`[`ProofWalk::LAST_CHALLENGE`]. The kernel accepts the false key for
    /// 0 and for 233, because they ask for no secret.
    pub fn ask(challenge: u64) -> Result<[CheckView; 2], MentalError> {
        if !(1..=Self::LAST_CHALLENGE).contains(&challenge) {
            return Err(MentalError::Malformed);
        }
        let [honest, false_key] = Self::keys();
        let [_, nonce_0, nonce_1] = Self::draws();
        Ok([
            Self::check(honest, Self::SECRET, nonce_0, challenge),
            Self::check(false_key, Self::CHOSEN, nonce_1, challenge),
        ])
    }

    /// Asks each challenge, and counts how many each seat passes.
    ///
    /// # Errors
    ///
    /// As [`ProofWalk::ask`]. Each challenge here is in its range.
    pub fn ask_all() -> Result<CountView, MentalError> {
        let mut count = CountView {
            asked: 0,
            passed: [0; 2],
        };
        for challenge in 1..=Self::LAST_CHALLENGE {
            count.asked += 1;
            for (passed, check) in count.passed.iter_mut().zip(Self::ask(challenge)?) {
                *passed += u64::from(check.accepted);
            }
        }
        Ok(count)
    }

    /// One proof for the key `public`, by a seat that answers with `secret`.
    fn check(public: u64, secret: u64, nonce: u64, challenge: u64) -> CheckView {
        let commitment = Schnorr::commit(nonce);
        let response = Schnorr::respond(secret, nonce, challenge);
        CheckView {
            commitment,
            response,
            left: Group::g_pow(response),
            right: Group::mul(commitment, Group::pow(public, challenge)),
            accepted: Schnorr::verify(public, commitment, challenge, response),
        }
    }

    /// The public key of seat 0, and the false key of seat 1.
    fn keys() -> [u64; 2] {
        let honest = DiffieHellman::public_key(Self::SECRET);
        [honest, RogueKey::forge_public_key(honest, Self::CHOSEN)]
    }

    /// The random numbers: the mask, then the nonce of each seat.
    fn draws() -> [u64; 3] {
        let mut rng = ToyRng::seeded(Self::SEED);
        [(); 3].map(|()| rng.scalar())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// What one seat shows: commitment, response, left, right, accepted.
    type Check = (u64, u64, u64, u64, bool);

    /// A challenge, then the check of each seat.
    const CASES: [(u64, [Check; 2]); 3] = [
        (1, [(23, 176, 430, 430, true), (402, 163, 170, 172, false)]),
        (5, [(23, 204, 47, 47, true), (402, 207, 206, 71, false)]),
        (232, [(23, 162, 276, 276, true), (402, 141, 121, 49, false)]),
    ];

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
    fn forge_has_the_numbers_of_the_design() {
        assert_eq!(
            ProofWalk::forge(),
            Ok(ForgeView {
                honest: KeyView {
                    secret: 7,
                    public: 39
                },
                chosen: 11,
                false_key: 256,
                joint: 177,
                masked: [134, 441],
                value: 64,
                card: "K".to_string(),
            })
        );
    }

    #[test]
    fn ask_each_case_has_the_numbers_of_the_design() {
        for (challenge, seats) in CASES {
            let want = seats.map(|(commitment, response, left, right, accepted)| CheckView {
                commitment,
                response,
                left,
                right,
                accepted,
            });
            assert_eq!(ProofWalk::ask(challenge), Ok(want), "challenge {challenge}");
        }
    }

    #[test]
    fn ask_each_challenge_accepts_only_the_honest_key() {
        for challenge in 1..=ProofWalk::LAST_CHALLENGE {
            let checks = ProofWalk::ask(challenge).unwrap();
            assert_eq!(
                checks.map(|check| check.accepted),
                [true, false],
                "challenge {challenge}"
            );
            for check in checks {
                assert_eq!(check.accepted, check.left == check.right, "{check:?}");
            }
        }
    }

    #[test]
    fn ask_a_challenge_out_of_range_is_an_error() {
        for challenge in [0, 233, u64::MAX] {
            assert_eq!(
                ProofWalk::ask(challenge),
                Err(MentalError::Malformed),
                "challenge {challenge}"
            );
        }
    }

    #[test]
    fn ask_all_counts_each_challenge() {
        assert_eq!(
            ProofWalk::ask_all(),
            Ok(CountView {
                asked: 232,
                passed: [232, 0]
            })
        );
    }

    /// The last words of the lesson say that a search makes the false key
    /// provable.
    #[test]
    fn the_real_secret_of_the_false_key_would_pass() {
        let false_key = ProofWalk::forge().unwrap().false_key;
        let secret = DiffieHellman::brute_force_log(false_key).unwrap();
        assert_eq!(secret, 4);

        for challenge in 1..=ProofWalk::LAST_CHALLENGE {
            let check = ProofWalk::check(false_key, secret, 99, challenge);
            assert!(check.accepted, "challenge {challenge}");
        }
    }

    #[test]
    fn views_serialize_each_field() {
        assert_eq!(
            Probe::fields(&ProofWalk::forge().unwrap()),
            [
                "card",
                "chosen",
                "false_key",
                "honest",
                "joint",
                "masked",
                "value"
            ]
        );
        assert_eq!(
            Probe::fields(&ProofWalk::ask(5).unwrap()[0]),
            ["accepted", "commitment", "left", "response", "right"]
        );
        assert_eq!(
            Probe::fields(&ProofWalk::ask_all().unwrap()),
            ["asked", "passed"]
        );
    }
}
