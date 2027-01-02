//! The shim between the page and its kernel.
//!
//! The kernel is the study crate `pkkuhn-mental`: it makes every key, mask,
//! token and proof. [`hand`] calls its steps in order and keeps each value.
//! [`dealer`] deals a hand with a dealer, to show why a reader wants none.
//! [`key`] makes a key, and searches for its secret. [`mask`] hides three cards,
//! moves them, and has a watcher who tries to follow them. [`tokens`] masks
//! cards with a joint key, and opens one with a token from each seat. [`prove`]
//! makes a false key, and asks each seat to prove its own key. [`fair`] shuffles
//! with an honest seat or a cheater, and checks the proof in rounds.
//! This crate only hands them to JavaScript, and `www/mental` only draws them.
//!
//! The numbers are a toy. They are not safe. Never use them for real stakes.

pub mod dealer;
pub mod fair;
pub mod hand;
pub mod key;
pub mod mask;
pub mod prove;
pub mod tokens;

use pkcore::games::kuhn::KuhnAction;
use pkkuhn_mental::MentalError;
use wasm_bindgen::prelude::*;

use dealer::{Dealer, DealerWalk};
use fair::{FairWalk, Seat};
use hand::HandWalk;
use key::KeyWalk;
use mask::{MaskWalk, Order};
use prove::ProofWalk;
use tokens::TokenWalk;

/// Runs when the page loads the module: a panic in Rust then shows in the
/// browser console with its message.
#[wasm_bindgen(start)]
pub fn main() {
    console_error_panic_hook::set_once();
}

/// Facts about this build, for the page to show.
#[wasm_bindgen]
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct AppInfo;

#[wasm_bindgen]
impl AppInfo {
    /// The version in this crate's `Cargo.toml`.
    #[must_use]
    pub fn version() -> String {
        env!("CARGO_PKG_VERSION").to_string()
    }
}

/// A table of Kuhn poker with no dealer, for the page.
///
/// It keeps no state. The page sends the seed and every action so far, and
/// gets the whole hand back.
#[wasm_bindgen]
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct MentalTable;

#[wasm_bindgen]
impl MentalTable {
    /// The hand from `seed` after `actions`, as the JSON of
    /// [`hand::HandView`].
    ///
    /// `actions` is the names of the actions with commas between them, such as
    /// `Check,Bet,Call`. An empty text is the start of a hand. The names are
    /// those in the view's `betting.legal`.
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message if a name is not an action
    /// (`malformed input`), if an action is not legal (`illegal action`), or
    /// if the kernel rejects a step of the hand.
    pub fn hand(seed: u32, actions: &str) -> Result<String, JsError> {
        Self::json(seed, actions).map_err(JsError::from)
    }
}

impl MentalTable {
    /// Every action, to find one by the name pkcore gives it.
    const ACTIONS: [KuhnAction; 4] = [
        KuhnAction::Check,
        KuhnAction::Bet,
        KuhnAction::Call,
        KuhnAction::Fold,
    ];

    /// [`MentalTable::hand`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`MentalTable::actions`] and [`HandWalk::walk`]. A view that cannot
    /// be written as JSON gives [`MentalError::Malformed`].
    fn json(seed: u32, actions: &str) -> Result<String, MentalError> {
        let view = HandWalk::walk(u64::from(seed), &Self::actions(actions)?)?;
        serde_json::to_string(&view).map_err(|_| MentalError::Malformed)
    }

    /// Reads action names with commas between them. An empty text is no
    /// actions.
    ///
    /// Each name must be exactly as pkcore writes it. A space, an empty part or
    /// another case is not a name.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if a part is not the name of an action.
    fn actions(text: &str) -> Result<Vec<KuhnAction>, MentalError> {
        if text.is_empty() {
            return Ok(Vec::new());
        }
        text.split(',')
            .map(|name| {
                Self::ACTIONS
                    .into_iter()
                    .find(|action| action.to_string() == name)
                    .ok_or(MentalError::Malformed)
            })
            .collect()
    }
}

/// A table of Kuhn poker with a dealer, for the first lesson.
///
/// It keeps no state. The page sends the dealer, the hand number and every
/// action so far, and gets the whole hand back.
#[wasm_bindgen]
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct DealerTable;

#[wasm_bindgen]
impl DealerTable {
    /// Hand number `deal` of `dealer` after `actions`, as the JSON of
    /// [`dealer::DealerView`].
    ///
    /// `dealer` is `honest` or `cheating`. `deal` counts from 0. `actions` is
    /// as in [`MentalTable::hand`].
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message if a name is not a dealer or an
    /// action, or if `deal` is above [`DealerWalk::LAST_DEAL`] (`malformed
    /// input`), or if an action is not legal (`illegal action`).
    pub fn hand(dealer: &str, deal: u32, actions: &str) -> Result<String, JsError> {
        Self::json(dealer, deal, actions).map_err(JsError::from)
    }
}

impl DealerTable {
    /// [`DealerTable::hand`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`Dealer::named`], [`MentalTable::actions`] and [`DealerWalk::walk`].
    /// A view that cannot be written as JSON gives [`MentalError::Malformed`].
    fn json(dealer: &str, deal: u32, actions: &str) -> Result<String, MentalError> {
        let actions = MentalTable::actions(actions)?;
        let view = DealerWalk::walk(Dealer::named(dealer)?, deal, &actions)?;
        serde_json::to_string(&view).map_err(|_| MentalError::Malformed)
    }
}

/// A key and the search for its secret, for the second lesson.
///
/// It keeps no state. The search gets the public key only.
#[wasm_bindgen]
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct KeyTable;

#[wasm_bindgen]
impl KeyTable {
    /// The public key of `secret`, as the JSON of [`key::KeyView`].
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message (`malformed input`) if `secret`
    /// is not in `1..=`[`KeyWalk::LAST_SECRET`].
    pub fn key(secret: u32) -> Result<String, JsError> {
        Self::key_json(secret).map_err(JsError::from)
    }

    /// The search for the secret of `public`, as the JSON of
    /// [`key::SearchView`].
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message (`malformed input`) if no secret
    /// makes `public`.
    pub fn search(public: u32) -> Result<String, JsError> {
        Self::search_json(public).map_err(JsError::from)
    }
}

impl KeyTable {
    /// [`KeyTable::key`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`KeyWalk::key`]. A view that cannot be written as JSON gives
    /// [`MentalError::Malformed`].
    fn key_json(secret: u32) -> Result<String, MentalError> {
        let view = KeyWalk::key(u64::from(secret))?;
        serde_json::to_string(&view).map_err(|_| MentalError::Malformed)
    }

    /// [`KeyTable::search`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`KeyWalk::search`]. A view that cannot be written as JSON gives
    /// [`MentalError::Malformed`].
    fn search_json(public: u32) -> Result<String, MentalError> {
        let view = KeyWalk::search(u64::from(public))?;
        serde_json::to_string(&view).map_err(|_| MentalError::Malformed)
    }
}

/// Three masked cards that move, for the third lesson.
///
/// It keeps no state. The page sends the new order each time.
#[wasm_bindgen]
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct MaskTable;

#[wasm_bindgen]
impl MaskTable {
    /// The cards before and after they move to `order`, as the JSON of
    /// [`mask::MaskView`].
    ///
    /// `order` is the old place of each card, such as `312`. With `again`, each
    /// card is masked again after the move.
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message (`malformed input`) if `order` is
    /// not one of the six orders of `123`.
    pub fn shuffle(order: &str, again: bool) -> Result<String, JsError> {
        Self::json(order, again).map_err(JsError::from)
    }
}

impl MaskTable {
    /// [`MaskTable::shuffle`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`Order::named`] and [`MaskWalk::walk`]. A view that cannot be written
    /// as JSON gives [`MentalError::Malformed`].
    fn json(order: &str, again: bool) -> Result<String, MentalError> {
        let view = MaskWalk::walk(Order::named(order)?, again)?;
        serde_json::to_string(&view).map_err(|_| MentalError::Malformed)
    }
}

/// Two seats, one joint key and their tokens, for the fourth lesson.
///
/// It keeps no state. The page sends which tokens are given each time.
#[wasm_bindgen]
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct TokenTable;

#[wasm_bindgen]
impl TokenTable {
    /// The seats, the joint key and the masked cards, as the JSON of
    /// [`tokens::TokenDeal`].
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message if the deal cannot be written as
    /// JSON.
    pub fn deal() -> Result<String, JsError> {
        Self::deal_json().map_err(JsError::from)
    }

    /// One slot after the seats give these tokens, as the JSON of
    /// [`tokens::SlotView`].
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message (`malformed input`) if `slot` is
    /// not 0 or 1.
    pub fn open(slot: u32, seat_0: bool, seat_1: bool) -> Result<String, JsError> {
        Self::open_json(slot, seat_0, seat_1).map_err(JsError::from)
    }
}

impl TokenTable {
    /// [`TokenTable::deal`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if the deal cannot be written as JSON.
    fn deal_json() -> Result<String, MentalError> {
        serde_json::to_string(&TokenWalk::deal()).map_err(|_| MentalError::Malformed)
    }

    /// [`TokenTable::open`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`TokenWalk::open`]. A view that cannot be written as JSON gives
    /// [`MentalError::Malformed`].
    fn open_json(slot: u32, seat_0: bool, seat_1: bool) -> Result<String, MentalError> {
        let slot = usize::try_from(slot).map_err(|_| MentalError::Malformed)?;
        let view = TokenWalk::open(slot, [seat_0, seat_1])?;
        serde_json::to_string(&view).map_err(|_| MentalError::Malformed)
    }
}

/// A false key and the proofs that stop it, for the fifth lesson.
///
/// It keeps no state. The page sends one challenge each time.
#[wasm_bindgen]
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct ProofTable;

#[wasm_bindgen]
impl ProofTable {
    /// The false key, and the card that it opens, as the JSON of
    /// [`prove::ForgeView`].
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message if the opened value is no card,
    /// or if the view cannot be written as JSON.
    pub fn forge() -> Result<String, JsError> {
        Self::forge_json().map_err(JsError::from)
    }

    /// The answers of seat 0 and seat 1 to `challenge`, as the JSON of two
    /// [`prove::CheckView`].
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message (`malformed input`) if
    /// `challenge` is not in `1..=`[`ProofWalk::LAST_CHALLENGE`].
    pub fn ask(challenge: u32) -> Result<String, JsError> {
        Self::ask_json(challenge).map_err(JsError::from)
    }

    /// How many of all the challenges each seat passes, as the JSON of
    /// [`prove::CountView`].
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message if the count cannot be written as
    /// JSON.
    pub fn ask_all() -> Result<String, JsError> {
        Self::ask_all_json().map_err(JsError::from)
    }
}

impl ProofTable {
    /// [`ProofTable::forge`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`ProofWalk::forge`]. A view that cannot be written as JSON gives
    /// [`MentalError::Malformed`].
    fn forge_json() -> Result<String, MentalError> {
        serde_json::to_string(&ProofWalk::forge()?).map_err(|_| MentalError::Malformed)
    }

    /// [`ProofTable::ask`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`ProofWalk::ask`]. A view that cannot be written as JSON gives
    /// [`MentalError::Malformed`].
    fn ask_json(challenge: u32) -> Result<String, MentalError> {
        let checks = ProofWalk::ask(u64::from(challenge))?;
        serde_json::to_string(&checks).map_err(|_| MentalError::Malformed)
    }

    /// [`ProofTable::ask_all`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`ProofWalk::ask_all`]. A view that cannot be written as JSON gives
    /// [`MentalError::Malformed`].
    fn ask_all_json() -> Result<String, MentalError> {
        serde_json::to_string(&ProofWalk::ask_all()?).map_err(|_| MentalError::Malformed)
    }
}

/// A shuffle and the proof that it was fair, for the sixth lesson.
///
/// It keeps no state. The page sends the seat, the rounds and the number of the
/// try each time.
#[wasm_bindgen]
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct FairTable;

#[wasm_bindgen]
impl FairTable {
    /// The deck before and after `seat` shuffles it, as the JSON of
    /// [`fair::DeckView`]. `seat` is `honest` or `cheating`.
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message (`malformed input`) if `seat` is
    /// not one of the two names.
    pub fn decks(seat: &str) -> Result<String, JsError> {
        Self::decks_json(seat).map_err(JsError::from)
    }

    /// One try of `seat` to prove its shuffle, as the JSON of
    /// [`fair::TryView`]. `number` counts from 0.
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message (`malformed input`) if `seat` is
    /// not one of the two names, if `rounds` is not in
    /// `1..=`[`FairWalk::LAST_ROUNDS`], or if `number` is not below
    /// [`FairWalk::TRIES`].
    pub fn attempt(seat: &str, rounds: u32, number: u32) -> Result<String, JsError> {
        Self::attempt_json(seat, rounds, number).map_err(JsError::from)
    }

    /// How many of all the tries `seat` passes, as the JSON of
    /// [`fair::TallyView`].
    ///
    /// # Errors
    ///
    /// An error with the kernel's own message (`malformed input`) if `seat` is
    /// not one of the two names, or if `rounds` is not in
    /// `1..=`[`FairWalk::LAST_ROUNDS`].
    pub fn count(seat: &str, rounds: u32) -> Result<String, JsError> {
        Self::count_json(seat, rounds).map_err(JsError::from)
    }
}

impl FairTable {
    /// [`FairTable::decks`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`Seat::named`] and [`FairWalk::decks`]. A view that cannot be written
    /// as JSON gives [`MentalError::Malformed`].
    fn decks_json(seat: &str) -> Result<String, MentalError> {
        let view = FairWalk::decks(Seat::named(seat)?)?;
        serde_json::to_string(&view).map_err(|_| MentalError::Malformed)
    }

    /// [`FairTable::attempt`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`Seat::named`] and [`FairWalk::attempt`]. A view that cannot be
    /// written as JSON gives [`MentalError::Malformed`].
    fn attempt_json(seat: &str, rounds: u32, number: u32) -> Result<String, MentalError> {
        let rounds = usize::try_from(rounds).map_err(|_| MentalError::Malformed)?;
        let view = FairWalk::attempt(Seat::named(seat)?, rounds, u64::from(number))?;
        serde_json::to_string(&view).map_err(|_| MentalError::Malformed)
    }

    /// [`FairTable::count`] with an error that works outside a browser.
    ///
    /// # Errors
    ///
    /// As [`Seat::named`] and [`FairWalk::count`]. A view that cannot be written
    /// as JSON gives [`MentalError::Malformed`].
    fn count_json(seat: &str, rounds: u32) -> Result<String, MentalError> {
        let rounds = usize::try_from(rounds).map_err(|_| MentalError::Malformed)?;
        let view = FairWalk::count(Seat::named(seat)?, rounds)?;
        serde_json::to_string(&view).map_err(|_| MentalError::Malformed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use KuhnAction::{Bet, Call, Check, Fold};

    #[test]
    fn app_info_and_mental_table_are_debug() {
        assert_eq!(format!("{AppInfo:?}"), "AppInfo");
        assert_eq!(format!("{MentalTable:?}"), "MentalTable");
    }

    #[test]
    fn app_info_version_is_the_crate_version() {
        assert_eq!(AppInfo::version(), env!("CARGO_PKG_VERSION"));
    }

    #[test]
    fn actions_empty_text_is_no_actions() {
        assert_eq!(MentalTable::actions(""), Ok(vec![]));
    }

    #[test]
    fn actions_reads_each_name() {
        assert_eq!(
            MentalTable::actions("Check,Bet,Call,Fold"),
            Ok(vec![Check, Bet, Call, Fold])
        );
        assert_eq!(MentalTable::actions("Bet"), Ok(vec![Bet]));
    }

    #[test]
    fn actions_rejects_spaces_a_last_comma_and_case() {
        for text in [
            "Check, Bet",
            " Check",
            "Check,",
            ",Check",
            ",",
            "check",
            "BET",
            "Raise",
            "Check;Bet",
        ] {
            assert_eq!(
                MentalTable::actions(text),
                Err(MentalError::Malformed),
                "{text:?}"
            );
        }
    }

    #[test]
    fn json_seed_2026_check_bet_call_has_the_example_numbers() {
        let text = MentalTable::json(2026, "Check,Bet,Call").unwrap();
        let json: serde_json::Value = serde_json::from_str(&text).unwrap();

        assert_eq!(json["joint"], 163);
        assert_eq!(json["private"], serde_json::json!(["K", "Q"]));
        assert_eq!(json["result"]["payoff"], serde_json::json!([2, -2]));
    }

    #[test]
    fn json_is_the_view_of_walk() {
        let view = HandWalk::walk(7, &[Bet, Call]).unwrap();
        assert_eq!(
            MentalTable::json(7, "Bet,Call").unwrap(),
            serde_json::to_string(&view).unwrap()
        );
    }

    #[test]
    fn json_no_actions_is_the_start_of_a_hand() {
        let json: serde_json::Value =
            serde_json::from_str(&MentalTable::json(2026, "").unwrap()).unwrap();

        assert_eq!(json["result"], serde_json::Value::Null);
        assert_eq!(
            json["betting"]["legal"],
            serde_json::json!(["Check", "Bet"])
        );
    }

    #[test]
    fn json_the_last_seed_gives_a_hand() {
        assert!(MentalTable::json(u32::MAX, "Check,Check").is_ok());
        assert!(MentalTable::json(0, "Check,Check").is_ok());
    }

    #[test]
    fn json_an_illegal_action_is_an_error() {
        assert_eq!(
            MentalTable::json(1, "Call"),
            Err(MentalError::IllegalAction)
        );
    }

    #[test]
    fn json_a_name_that_is_no_action_is_an_error() {
        assert_eq!(
            MentalTable::json(1, "Check, Bet"),
            Err(MentalError::Malformed)
        );
    }

    #[test]
    fn dealer_table_is_debug() {
        assert_eq!(format!("{DealerTable:?}"), "DealerTable");
    }

    #[test]
    fn dealer_table_json_cheating_bet_call_has_the_cards_and_the_payoff() {
        let text = DealerTable::json("cheating", 0, "Bet,Call").unwrap();
        let json: serde_json::Value = serde_json::from_str(&text).unwrap();

        assert_eq!(json["undealt"], "Q");
        assert_eq!(json["private"], serde_json::json!(["J", "K"]));
        assert_eq!(json["result"]["payoff"], serde_json::json!([-2, 2]));
    }

    #[test]
    fn dealer_table_json_honest_hand_0_is_q_k_j() {
        let text = DealerTable::json("honest", 0, "").unwrap();
        let json: serde_json::Value = serde_json::from_str(&text).unwrap();

        assert_eq!(json["deck"], serde_json::json!(["Q", "K", "J"]));
        assert_eq!(json["result"], serde_json::Value::Null);
    }

    #[test]
    fn dealer_table_json_a_wrong_dealer_name_is_malformed() {
        assert_eq!(
            DealerTable::json("Cheating", 0, ""),
            Err(MentalError::Malformed)
        );
    }

    #[test]
    fn dealer_table_json_a_wrong_action_name_is_malformed() {
        assert_eq!(
            DealerTable::json("honest", 0, "Bet, Call"),
            Err(MentalError::Malformed)
        );
    }

    #[test]
    fn key_table_is_debug() {
        assert_eq!(format!("{KeyTable:?}"), "KeyTable");
    }

    #[test]
    fn key_table_key_json_of_7_has_39() {
        let json: serde_json::Value =
            serde_json::from_str(&KeyTable::key_json(7).unwrap()).unwrap();

        assert_eq!(json, serde_json::json!({ "secret": 7, "public": 39 }));
    }

    #[test]
    fn key_table_search_json_of_39_finds_7() {
        let json: serde_json::Value =
            serde_json::from_str(&KeyTable::search_json(39).unwrap()).unwrap();

        assert_eq!(json["public"], 39);
        assert_eq!(json["found"], 7);
        assert_eq!(json["steps"][6], serde_json::json!([7, 39]));
    }

    #[test]
    fn key_table_json_bad_numbers_are_malformed() {
        assert_eq!(KeyTable::key_json(0), Err(MentalError::Malformed));
        assert_eq!(KeyTable::search_json(2), Err(MentalError::Malformed));
    }

    #[test]
    fn mask_table_is_debug() {
        assert_eq!(format!("{MaskTable:?}"), "MaskTable");
    }

    #[test]
    fn mask_table_json_of_312_has_the_named_order() {
        let json = |again| -> serde_json::Value {
            serde_json::from_str(&MaskTable::json("312", again).unwrap()).unwrap()
        };

        assert_eq!(json(false)["named"], serde_json::json!([3, 1, 2]));
        assert_eq!(json(true)["named"], serde_json::Value::Null);
    }

    #[test]
    fn mask_table_json_a_wrong_order_is_malformed() {
        assert_eq!(MaskTable::json("321 ", false), Err(MentalError::Malformed));
    }

    #[test]
    fn token_table_is_debug() {
        assert_eq!(format!("{TokenTable:?}"), "TokenTable");
    }

    #[test]
    fn token_table_deal_json_has_the_joint_key() {
        let json: serde_json::Value =
            serde_json::from_str(&TokenTable::deal_json().unwrap()).unwrap();

        assert_eq!(json["joint"], 365);
    }

    #[test]
    fn token_table_open_json_needs_both_tokens() {
        let card = |seat_0, seat_1| {
            let text = TokenTable::open_json(0, seat_0, seat_1).unwrap();
            serde_json::from_str::<serde_json::Value>(&text).unwrap()["card"].clone()
        };

        assert_eq!(card(true, false), serde_json::Value::Null);
        assert_eq!(card(false, true), serde_json::Value::Null);
        assert_eq!(card(true, true), "K");
    }

    #[test]
    fn token_table_open_json_slot_2_is_malformed() {
        assert_eq!(
            TokenTable::open_json(2, true, true),
            Err(MentalError::Malformed)
        );
    }

    #[test]
    fn proof_table_is_debug() {
        assert_eq!(format!("{ProofTable:?}"), "ProofTable");
    }

    #[test]
    fn proof_table_forge_json_opens_the_king() {
        let json: serde_json::Value =
            serde_json::from_str(&ProofTable::forge_json().unwrap()).unwrap();

        assert_eq!(json["joint"], 177);
        assert_eq!(json["card"], "K");
    }

    #[test]
    fn proof_table_ask_json_refuses_the_false_key() {
        let json: serde_json::Value =
            serde_json::from_str(&ProofTable::ask_json(5).unwrap()).unwrap();

        assert_eq!(json[0]["accepted"], true);
        assert_eq!(json[1]["accepted"], false);
    }

    #[test]
    fn proof_table_ask_json_0_is_malformed() {
        assert_eq!(ProofTable::ask_json(0), Err(MentalError::Malformed));
    }

    #[test]
    fn proof_table_ask_all_json_has_the_counts() {
        let json: serde_json::Value =
            serde_json::from_str(&ProofTable::ask_all_json().unwrap()).unwrap();

        assert_eq!(
            json,
            serde_json::json!({ "asked": 232, "passed": [232, 0] })
        );
    }

    #[test]
    fn fair_table_is_debug() {
        assert_eq!(format!("{FairTable:?}"), "FairTable");
    }

    #[test]
    fn fair_table_decks_json_shows_two_kings() {
        let json: serde_json::Value =
            serde_json::from_str(&FairTable::decks_json("cheating").unwrap()).unwrap();

        assert_eq!(json["inside_before"], serde_json::json!(["J", "Q", "K"]));
        assert_eq!(json["inside_after"], serde_json::json!(["K", "Q", "K"]));
    }

    #[test]
    fn fair_table_attempt_json_names_the_question() {
        let json: serde_json::Value =
            serde_json::from_str(&FairTable::attempt_json("cheating", 1, 1).unwrap()).unwrap();

        assert_eq!(
            json,
            serde_json::json!({
                "rounds": [{ "question": "new", "passed": false }],
                "accepted": false
            })
        );
    }

    #[test]
    fn fair_table_count_json_drops_to_0() {
        for (rounds, passed) in [(1, 210), (40, 0)] {
            let json: serde_json::Value =
                serde_json::from_str(&FairTable::count_json("cheating", rounds).unwrap()).unwrap();

            assert_eq!(json, serde_json::json!({ "tries": 400, "passed": passed }));
        }
    }

    #[test]
    fn fair_table_json_bad_input_is_malformed() {
        let malformed = Err(MentalError::Malformed);
        assert_eq!(FairTable::decks_json("Cheating"), malformed);
        assert_eq!(FairTable::attempt_json("honest", 41, 0), malformed);
        assert_eq!(FairTable::attempt_json("honest", 1, 400), malformed);
        assert_eq!(FairTable::count_json("honest", 0), malformed);
    }
}
