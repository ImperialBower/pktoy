//! Three masked cards that move, and a watcher who tries to follow them.
//!
//! [`MaskWalk::walk`] masks J, Q and K with the kernel's `ElGamal`, puts them in
//! a new order, and, if asked, masks each one again. The [`Watcher`] sees the
//! public numbers before and after, and nothing else.
//!
//! Each mask and each card comes from `pkkuhn-mental`. The watcher is ours: the
//! kernel does the same comparison, but only in a test. This module uses no
//! `wasm-bindgen`, so it can be tested outside a browser.
//!
//! ```text
//! let view = MaskWalk::walk(Order::named("312")?, false)?;
//! assert_eq!(view.named, Some([3, 1, 2]));
//! ```

use std::fmt;

use pkkuhn_mental::MentalError;
use pkkuhn_mental::m0_trusted_dealer::KUHN_DECK;
use pkkuhn_mental::m2_dh::DiffieHellman;
use pkkuhn_mental::m3_elgamal::{Ciphertext, ElGamal};
use pkkuhn_mental::toy::ToyRng;
use serde::Serialize;

/// A new order for three cards: the old place of each card, counted from 1.
///
/// Only the six real orders can be made.
///
/// ```text
/// assert_eq!(Order::named("312")?.to_string(), "312");
/// ```
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Order([usize; 3]);

impl Order {
    /// Every order, to find one by its text.
    const ALL: [Self; 6] = [
        Self([1, 2, 3]),
        Self([1, 3, 2]),
        Self([2, 1, 3]),
        Self([2, 3, 1]),
        Self([3, 1, 2]),
        Self([3, 2, 1]),
    ];

    /// The order with this text. `312` is the old card 3, then 1, then 2.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if the text is not exactly one of the six
    /// orders.
    pub fn named(text: &str) -> Result<Self, MentalError> {
        Self::ALL
            .into_iter()
            .find(|order| order.to_string() == text)
            .ok_or(MentalError::Malformed)
    }
}

/// Writes the text that [`Order::named`] reads.
impl fmt::Display for Order {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let [first, second, third] = self.0;
        write!(f, "{first}{second}{third}")
    }
}

/// Someone who sees the public numbers, and knows no secret.
///
/// ```text
/// assert_eq!(Watcher::name(&before, &before), Some([1, 2, 3]));
/// ```
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct Watcher;

impl Watcher {
    /// The order of the cards, from equal numbers alone: the old place of each
    /// new card, counted from 1. `None` if a new card is not an old one.
    #[must_use]
    pub fn name(before: &[[u64; 2]; 3], after: &[[u64; 2]; 3]) -> Option<[usize; 3]> {
        let mut places = [0; 3];
        for (place, card) in places.iter_mut().zip(after) {
            *place = 1 + before.iter().position(|old| old == card)?;
        }
        Some(places)
    }
}

/// Three masked cards before and after they move. A masked card is its two
/// public numbers, `[c1, c2]`. A card is its name: `J`, `Q` or `K`.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct MaskView {
    /// The public key of the masks.
    pub public: u64,
    /// The cards inside `before`.
    pub cards: [String; 3],
    /// The masked cards at the start.
    pub before: [[u64; 2]; 3],
    /// The masked cards in the new order, masked again if that was asked.
    pub after: [[u64; 2]; 3],
    /// The order that the [`Watcher`] names, or `None` if it cannot tell.
    pub named: Option<[usize; 3]>,
    /// The cards inside `after`, opened with the secret key.
    pub opened: [String; 3],
}

/// Masks three cards, moves them, and opens them.
///
/// ```text
/// let view = MaskWalk::walk(Order::named("312")?, true)?;
/// assert_eq!(view.opened, ["K", "J", "Q"]);
/// ```
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct MaskWalk;

impl MaskWalk {
    /// The secret key that opens the cards: the one of Lesson 2.
    pub const SECRET: u64 = 7;

    /// The seed of the random numbers in the masks.
    pub const SEED: u64 = 2026;

    /// Masks J, Q and K, and puts them in `order`. With `again`, masks each one
    /// again after the move.
    ///
    /// The same `order` and `again` always give the same numbers.
    ///
    /// # Errors
    ///
    /// [`MentalError::NotACard`] if a card does not open. That would be a fault
    /// in the kernel.
    pub fn walk(order: Order, again: bool) -> Result<MaskView, MentalError> {
        let public = DiffieHellman::public_key(Self::SECRET);
        let mut rng = ToyRng::seeded(Self::SEED);
        let before =
            KUHN_DECK.map(|card| ElGamal::mask(ElGamal::encode(card), public, rng.scalar()));

        let mut after = order.0.map(|place| before[place - 1]);
        if again {
            after = after.map(|card| ElGamal::remask(card, public, rng.scalar()));
        }

        let numbers = |card: Ciphertext| [card.c1, card.c2];
        let (before_numbers, after_numbers) = (before.map(numbers), after.map(numbers));
        let [first, second, third] =
            after.map(|card| ElGamal::decode(ElGamal::unmask(card, Self::SECRET)));

        Ok(MaskView {
            public,
            cards: KUHN_DECK.map(|card| card.to_string()),
            before: before_numbers,
            after: after_numbers,
            named: Watcher::name(&before_numbers, &after_numbers),
            opened: [first?, second?, third?].map(|card| card.to_string()),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The six orders, as the page writes them.
    const ORDERS: [&str; 6] = ["123", "132", "213", "231", "312", "321"];

    /// What the tests share.
    struct Probe;

    impl Probe {
        /// The places in the text of an order.
        fn places(text: &str) -> [usize; 3] {
            let digits: Vec<usize> = text
                .chars()
                .map(|digit| digit.to_digit(10).unwrap() as usize)
                .collect();
            digits.try_into().unwrap()
        }

        /// The cards J, Q, K in this order.
        fn cards(text: &str) -> [&'static str; 3] {
            Self::places(text).map(|place| ["J", "Q", "K"][place - 1])
        }

        fn walk(text: &str, again: bool) -> MaskView {
            MaskWalk::walk(Order::named(text).unwrap(), again).unwrap()
        }
    }

    #[test]
    fn walk_312_has_the_numbers_of_the_design() {
        let off = Probe::walk("312", false);
        assert_eq!(off.public, 39);
        assert_eq!(off.cards, ["J", "Q", "K"]);
        assert_eq!(off.before, [[134, 291], [23, 236], [402, 204]]);
        assert_eq!(off.after, [[402, 204], [134, 291], [23, 236]]);
        assert_eq!(off.named, Some([3, 1, 2]));
        assert_eq!(off.opened, ["K", "J", "Q"]);

        let on = Probe::walk("312", true);
        assert_eq!(on.before, off.before);
        assert_eq!(on.after, [[365, 452], [331, 230], [283, 129]]);
        assert_eq!(on.named, None);
        assert_eq!(on.opened, ["K", "J", "Q"]);
    }

    #[test]
    fn walk_with_no_new_mask_the_watcher_names_each_order() {
        for text in ORDERS {
            let view = Probe::walk(text, false);
            assert_eq!(view.named, Some(Probe::places(text)), "{text}");
            assert_eq!(view.opened, Probe::cards(text), "{text}");
        }
    }

    #[test]
    fn walk_with_a_new_mask_no_card_is_an_old_one() {
        for text in ORDERS {
            let view = Probe::walk(text, true);
            assert!(
                view.after.iter().all(|card| !view.before.contains(card)),
                "{text}"
            );
            assert_eq!(view.named, None, "{text}");
            assert_eq!(view.opened, Probe::cards(text), "{text}");
        }
    }

    #[test]
    fn watcher_name_one_changed_card_is_none() {
        let before = [[134, 291], [23, 236], [402, 204]];
        assert_eq!(Watcher::name(&before, &before), Some([1, 2, 3]));
        let after = [[402, 204], [134, 292], [23, 236]];
        assert_eq!(Watcher::name(&before, &after), None);
    }

    #[test]
    fn order_named_reads_the_six_orders_and_no_other() {
        for text in ORDERS {
            assert_eq!(Order::named(text).unwrap().to_string(), text);
        }
        for text in ["", "123 ", "112", "012", "1234"] {
            assert_eq!(Order::named(text), Err(MentalError::Malformed), "{text:?}");
        }
    }

    #[test]
    fn mask_view_serializes_each_field() {
        let json = serde_json::to_value(Probe::walk("123", false)).unwrap();
        let mut keys: Vec<&str> = json
            .as_object()
            .unwrap()
            .keys()
            .map(String::as_str)
            .collect();
        keys.sort_unstable();
        assert_eq!(
            keys,
            ["after", "before", "cards", "named", "opened", "public"]
        );
    }
}
