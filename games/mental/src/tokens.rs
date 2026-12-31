//! A deck under a joint key, and the tokens that open a card.
//!
//! Each seat has a secret of its own. [`TokenWalk::deal`] multiplies the two
//! public keys into the joint key, and masks three cards with it.
//! [`TokenWalk::open`] opens one card with the tokens that the seats give. It
//! takes both: with one, the kernel's answer is a number that is no card.
//!
//! Nothing is worked out here. Each key, token and card comes from
//! `pkkuhn-mental`. This module uses no `wasm-bindgen`, so it can be tested
//! outside a browser.
//!
//! ```text
//! assert_eq!(TokenWalk::open(0, [true, false])?.card, None);
//! assert_eq!(TokenWalk::open(0, [true, true])?.card, Some("K".to_string()));
//! ```

use pkcore::games::kuhn::KuhnCard;
use pkkuhn_mental::MentalError;
use pkkuhn_mental::m2_dh::DiffieHellman;
use pkkuhn_mental::m3_elgamal::{Ciphertext, ElGamal};
use pkkuhn_mental::m4_threshold::Threshold;
use pkkuhn_mental::toy::ToyRng;
use serde::Serialize;

use crate::key::KeyView;

/// Two seats, their joint key, and three masked cards.
///
/// It does not name the cards.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub struct TokenDeal {
    /// The secret and the public key of each seat.
    pub seats: [KeyView; 2],
    /// The public keys multiplied. The cards are masked with it.
    pub joint: u64,
    /// The masked cards: the two public numbers `[c1, c2]` of each slot.
    pub slots: [[u64; 2]; 3],
}

/// One slot after the seats give some tokens.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct SlotView {
    /// The token of each seat, or `None` if it was not given.
    pub tokens: [Option<u64>; 2],
    /// What the tokens leave, or `None` with no token.
    pub value: Option<u64>,
    /// The card, `J`, `Q` or `K`, or `None` if `value` is no card.
    pub card: Option<String>,
}

/// Masks three cards with a joint key, and opens them with tokens.
///
/// ```text
/// assert_eq!(TokenWalk::deal().joint, 365);
/// ```
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct TokenWalk;

impl TokenWalk {
    /// The secret of each seat. The first is the one of Lessons 2 and 3.
    pub const SECRETS: [u64; 2] = [7, 11];

    /// The seed of the random numbers in the masks. With 2026, a token would be
    /// equal to the joint key by chance, and a reader could mix them up.
    pub const SEED: u64 = 2027;

    /// How many slots the seats get. The last slot is never dealt.
    pub const DEALT: usize = 2;

    /// The card in each slot.
    const CARDS: [KuhnCard; 3] = [KuhnCard::King, KuhnCard::Jack, KuhnCard::Queen];

    /// The seats, their joint key and the masked cards. Always the same.
    #[must_use]
    pub fn deal() -> TokenDeal {
        TokenDeal {
            seats: Self::SECRETS.map(|secret| KeyView {
                secret,
                public: DiffieHellman::public_key(secret),
            }),
            joint: Self::joint(),
            slots: Self::deck().map(|card| [card.c1, card.c2]),
        }
    }

    /// Opens `slot` with the tokens of the seats that `given` names.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if `slot` is not below [`TokenWalk::DEALT`].
    /// The seats give no token for the last slot, so none can be asked for.
    pub fn open(slot: usize, given: [bool; 2]) -> Result<SlotView, MentalError> {
        let card = Self::deck()
            .into_iter()
            .take(Self::DEALT)
            .nth(slot)
            .ok_or(MentalError::Malformed)?;

        let mut tokens = [None; 2];
        for ((token, secret), given) in tokens.iter_mut().zip(Self::SECRETS).zip(given) {
            *token = given.then(|| Threshold::reveal_token(card, secret));
        }
        let sent: Vec<u64> = tokens.into_iter().flatten().collect();
        let value = (!sent.is_empty()).then(|| Threshold::unmask_with(card, &sent));

        Ok(SlotView {
            tokens,
            value,
            card: value
                .and_then(|value| ElGamal::decode(value).ok())
                .map(|card| card.to_string()),
        })
    }

    /// The joint key of the two seats.
    fn joint() -> u64 {
        Threshold::joint_key(&Self::SECRETS.map(DiffieHellman::public_key))
    }

    /// The masked cards, slot by slot.
    fn deck() -> [Ciphertext; 3] {
        let joint = Self::joint();
        let mut rng = ToyRng::seeded(Self::SEED);
        Self::CARDS.map(|card| ElGamal::mask(ElGamal::encode(card), joint, rng.scalar()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// One call of [`TokenWalk::open`] and its answer: the slot, the tokens
    /// given, then the tokens, the value and the card.
    type Case = (
        usize,
        [bool; 2],
        [Option<u64>; 2],
        Option<u64>,
        Option<&'static str>,
    );

    const CASES: [Case; 8] = [
        (0, [false, false], [None, None], None, None),
        (0, [true, false], [Some(423), None], Some(441), None),
        (0, [false, true], [None, Some(452)], Some(453), None),
        (0, [true, true], [Some(423), Some(452)], Some(64), Some("K")),
        (1, [false, false], [None, None], None, None),
        (1, [true, false], [Some(410), None], Some(430), None),
        (1, [false, true], [None, Some(341)], Some(239), None),
        (1, [true, true], [Some(410), Some(341)], Some(4), Some("J")),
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
    fn deal_has_the_numbers_of_the_design() {
        let deal = TokenWalk::deal();
        assert_eq!(
            deal.seats.map(|seat| (seat.secret, seat.public)),
            [(7, 39), (11, 177)]
        );
        assert_eq!(deal.joint, 365);
        assert_eq!(deal.slots, [[134, 210], [68, 241], [220, 331]]);
    }

    #[test]
    fn deal_json_names_no_card() {
        let text = serde_json::to_string(&TokenWalk::deal()).unwrap();
        assert!(!text.contains(['J', 'Q', 'K']), "{text}");
    }

    #[test]
    fn open_each_case_has_the_numbers_of_the_design() {
        for (slot, given, tokens, value, card) in CASES {
            assert_eq!(
                TokenWalk::open(slot, given),
                Ok(SlotView {
                    tokens,
                    value,
                    card: card.map(str::to_string),
                }),
                "slot {slot}, {given:?}"
            );
        }
    }

    #[test]
    fn open_slot_2_or_more_is_an_error() {
        for slot in [2, 3, usize::MAX] {
            for given in [[true, true], [false, false]] {
                assert_eq!(
                    TokenWalk::open(slot, given),
                    Err(MentalError::Malformed),
                    "slot {slot}, {given:?}"
                );
            }
        }
    }

    #[test]
    fn views_serialize_each_field() {
        assert_eq!(
            Probe::fields(&TokenWalk::deal()),
            ["joint", "seats", "slots"]
        );
        assert_eq!(
            Probe::fields(&TokenWalk::open(0, [true, true]).unwrap()),
            ["card", "tokens", "value"]
        );
    }
}
