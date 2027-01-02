//! A shuffle, the proof that it was fair, and a cheater.
//!
//! One seat shuffles three masked cards. The cheater turns the J into a second
//! K, and the masks hide that. So the seat must answer one question for each
//! round of a proof: [`FairWalk::attempt`] shows the questions and the answers
//! of one try, and [`FairWalk::count`] makes 400 tries.
//!
//! Nothing is worked out here. Each deck, question and verdict comes from
//! `pkkuhn-mental`. This module uses no `wasm-bindgen`, so it can be tested
//! outside a browser.
//!
//! ```text
//! assert_eq!(FairWalk::count(Seat::Cheating, 1)?.passed, 210);
//! assert_eq!(FairWalk::count(Seat::Cheating, 40)?.passed, 0);
//! ```

use pkcore::games::kuhn::KuhnCard;
use pkkuhn_mental::MentalError;
use pkkuhn_mental::m2_dh::DiffieHellman;
use pkkuhn_mental::m3_elgamal::{Ciphertext, ElGamal};
use pkkuhn_mental::m4_threshold::Threshold;
use pkkuhn_mental::m7_shuffle::{Shuffle, ShuffleCheater, ShuffleProof, ShuffleWitness};
use pkkuhn_mental::toy::ToyRng;
use serde::Serialize;

use crate::tokens::TokenWalk;

/// The seat that shuffles.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Seat {
    /// It moves the cards and masks them again.
    Honest,
    /// It gives a deck with a K in place of the J.
    Cheating,
}

impl Seat {
    /// The seat with this name: `honest` or `cheating`.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] for any other text.
    pub fn named(name: &str) -> Result<Self, MentalError> {
        match name {
            "honest" => Ok(Self::Honest),
            "cheating" => Ok(Self::Cheating),
            _ => Err(MentalError::Malformed),
        }
    }
}

/// What a round asks about the extra deck.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Question {
    /// How does the extra deck come from the old deck?
    Old,
    /// How does the new deck come from the extra deck?
    New,
}

/// The deck before and after a seat shuffles it.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct DeckView {
    /// The old deck: the two public numbers `[c1, c2]` of each card.
    pub before: [[u64; 2]; 3],
    /// The new deck, in the same form.
    pub after: [[u64; 2]; 3],
    /// The cards inside the old deck. In a game, the other seat does not see
    /// them.
    pub inside_before: [String; 3],
    /// The cards inside the new deck. In a game, the other seat does not see
    /// them.
    pub inside_after: [String; 3],
}

/// One round of a proof.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub struct RoundView {
    /// What the hash asked.
    pub question: Question,
    /// Whether the kernel takes the answer.
    pub passed: bool,
}

/// One try to prove a shuffle.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct TryView {
    /// Each round, in order.
    pub rounds: Vec<RoundView>,
    /// Whether the kernel accepts the shuffle.
    pub accepted: bool,
}

/// How many tries a seat passes.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub struct TallyView {
    /// How many tries there were.
    pub tries: u64,
    /// How many of them the kernel accepted.
    pub passed: u64,
}

/// Lets an honest seat or a cheater shuffle, and checks the proof.
///
/// ```text
/// let view = FairWalk::attempt(Seat::Honest, 40, 0)?;
/// assert!(view.accepted);
/// ```
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct FairWalk;

impl FairWalk {
    /// The seed of the random numbers in the decks. Try `n` uses the seed
    /// `SEED + 1 + n`.
    pub const SEED: u64 = 2026;

    /// The largest number of rounds: as many as a real hand uses.
    pub const LAST_ROUNDS: usize = Shuffle::ROUNDS;

    /// How many tries there are. They count from 0.
    pub const TRIES: u64 = 400;

    /// The old deck.
    const OLD: [KuhnCard; 3] = [KuhnCard::Jack, KuhnCard::Queen, KuhnCard::King];

    /// What the cheater puts in its place.
    const FAKE: [KuhnCard; 3] = [KuhnCard::King, KuhnCard::Queen, KuhnCard::King];

    /// The deck before and after `seat` shuffles it. Always the same.
    ///
    /// # Errors
    ///
    /// [`MentalError::NotACard`] if a masked card holds no card. With the
    /// numbers here each one does.
    pub fn decks(seat: Seat) -> Result<DeckView, MentalError> {
        let table = Table::new(seat)?;
        Ok(DeckView {
            before: table.old.map(|card| [card.c1, card.c2]),
            after: table.new.map(|card| [card.c1, card.c2]),
            inside_before: Self::inside(table.old)?,
            inside_after: Self::inside(table.new)?,
        })
    }

    /// Try `number` of `seat` to prove its shuffle in this many rounds.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if `rounds` is not in
    /// `1..=`[`FairWalk::LAST_ROUNDS`], or if `number` is not below
    /// [`FairWalk::TRIES`].
    pub fn attempt(seat: Seat, rounds: usize, number: u64) -> Result<TryView, MentalError> {
        Self::check_range(rounds)?;
        if number >= Self::TRIES {
            return Err(MentalError::Malformed);
        }
        let table = Table::new(seat)?;
        let proof = table.prove(rounds, number)?;
        Ok(TryView {
            rounds: table.rounds(&proof, number),
            accepted: table.accepts(&proof, rounds, number),
        })
    }

    /// Makes each try that [`FairWalk::attempt`] can show, and counts the ones
    /// that the kernel accepts.
    ///
    /// # Errors
    ///
    /// [`MentalError::Malformed`] if `rounds` is not in
    /// `1..=`[`FairWalk::LAST_ROUNDS`].
    pub fn count(seat: Seat, rounds: usize) -> Result<TallyView, MentalError> {
        Self::check_range(rounds)?;
        let table = Table::new(seat)?;
        let mut passed = 0;
        for number in 0..Self::TRIES {
            let proof = table.prove(rounds, number)?;
            passed += u64::from(table.accepts(&proof, rounds, number));
        }
        Ok(TallyView {
            tries: Self::TRIES,
            passed,
        })
    }

    /// An error if this is not a number of rounds that the lesson has.
    fn check_range(rounds: usize) -> Result<(), MentalError> {
        if (1..=Self::LAST_ROUNDS).contains(&rounds) {
            Ok(())
        } else {
            Err(MentalError::Malformed)
        }
    }

    /// The names of the cards in a masked deck, opened with both tokens.
    fn inside(deck: [Ciphertext; 3]) -> Result<[String; 3], MentalError> {
        let mut names = [const { String::new() }; 3];
        for (name, card) in names.iter_mut().zip(deck) {
            let tokens = TokenWalk::SECRETS.map(|secret| Threshold::reveal_token(card, secret));
            *name = ElGamal::decode(Threshold::unmask_with(card, &tokens))?.to_string();
        }
        Ok(names)
    }
}

/// The joint key, and what one seat makes of the old deck.
struct Table {
    /// The joint key of Lesson 4.
    joint: u64,
    /// The deck before the shuffle.
    old: [Ciphertext; 3],
    /// The deck that the seat gives.
    new: [Ciphertext; 3],
    /// How the honest seat shuffled. `None` for the cheater, who has no such
    /// answer.
    witness: Option<ShuffleWitness>,
}

impl Table {
    /// Masks the old deck, and lets `seat` shuffle it.
    ///
    /// # Errors
    ///
    /// As [`Shuffle::apply`]. The shuffle here is always a good one.
    fn new(seat: Seat) -> Result<Self, MentalError> {
        let joint = Threshold::joint_key(&TokenWalk::SECRETS.map(DiffieHellman::public_key));
        let mut rng = ToyRng::seeded(FairWalk::SEED);
        // Both seats draw in the same order, so the old deck is the same.
        let old = Self::mask(FairWalk::OLD, joint, &mut rng);
        let witness = ShuffleWitness::random(old.len(), &mut rng);
        let (new, witness) = match seat {
            Seat::Honest => {
                let moved = Shuffle::apply(&old, joint, &witness)?;
                let new = moved.try_into().map_err(|_| MentalError::Malformed)?;
                (new, Some(witness))
            }
            Seat::Cheating => (Self::mask(FairWalk::FAKE, joint, &mut rng), None),
        };
        Ok(Self {
            joint,
            old,
            new,
            witness,
        })
    }

    /// Masks three cards with fresh random numbers.
    fn mask(cards: [KuhnCard; 3], joint: u64, rng: &mut ToyRng) -> [Ciphertext; 3] {
        cards.map(|card| ElGamal::mask(ElGamal::encode(card), joint, rng.scalar()))
    }

    /// The proof that the seat gives in try `number`.
    ///
    /// # Errors
    ///
    /// As [`Shuffle::prove`].
    fn prove(&self, rounds: usize, number: u64) -> Result<ShuffleProof, MentalError> {
        let (old, new, joint) = (&self.old, &self.new, self.joint);
        let mut rng = ToyRng::seeded(FairWalk::SEED + 1 + number);
        match &self.witness {
            Some(witness) => Shuffle::prove(old, new, joint, witness, rounds, number, &mut rng),
            None => Ok(ShuffleCheater::attempt(old, new, joint, rounds, &mut rng)),
        }
    }

    /// Whether the kernel accepts the whole proof.
    fn accepts(&self, proof: &ShuffleProof, rounds: usize, number: u64) -> bool {
        Shuffle::verify(&self.old, &self.new, self.joint, proof, rounds, number).is_ok()
    }

    /// Each question of a proof, and whether the kernel takes its answer.
    fn rounds(&self, proof: &ShuffleProof, number: u64) -> Vec<RoundView> {
        let (old, new, joint) = (&self.old, &self.new, self.joint);
        Shuffle::challenge_bits(old, new, joint, &proof.intermediates, number)
            .into_iter()
            .zip(proof.intermediates.iter().zip(&proof.openings))
            .map(|(bit, (extra, opening))| RoundView {
                question: if bit { Question::New } else { Question::Old },
                passed: Shuffle::check_round(old, new, joint, extra, bit, opening),
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use Question::{New, Old};

    /// Rounds, try, then for each round: the question and whether it passed.
    type Case = (usize, u64, &'static [(Question, bool)]);

    const CASES: [Case; 3] = [
        (1, 0, &[(Old, true)]),
        (1, 1, &[(New, false)]),
        (
            5,
            0,
            &[
                (New, false),
                (New, false),
                (Old, true),
                (New, false),
                (Old, true),
            ],
        ),
    ];

    const SEATS: [Seat; 2] = [Seat::Honest, Seat::Cheating];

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
    fn decks_have_the_numbers_of_the_design() {
        let before = [[134, 305], [23, 13], [402, 430]];
        for (seat, after, inside) in [
            (
                Seat::Honest,
                [[53, 362], [158, 185], [7, 356]],
                ["K", "Q", "J"],
            ),
            (
                Seat::Cheating,
                [[249, 177], [449, 291], [459, 169]],
                ["K", "Q", "K"],
            ),
        ] {
            assert_eq!(
                FairWalk::decks(seat),
                Ok(DeckView {
                    before,
                    after,
                    inside_before: ["J", "Q", "K"].map(str::to_string),
                    inside_after: inside.map(str::to_string),
                }),
                "{seat:?}"
            );
        }
    }

    #[test]
    fn attempt_each_case_has_the_answers_of_the_design() {
        for (rounds, number, answers) in CASES {
            let view = FairWalk::attempt(Seat::Cheating, rounds, number).unwrap();
            let got: Vec<_> = view
                .rounds
                .iter()
                .map(|round| (round.question, round.passed))
                .collect();
            assert_eq!(got, answers, "{rounds} rounds, try {number}");
        }
    }

    #[test]
    fn attempt_is_accepted_only_if_each_round_passes() {
        for seat in SEATS {
            for rounds in [1, 5, 40] {
                for number in 0..50 {
                    let view = FairWalk::attempt(seat, rounds, number).unwrap();
                    let all_passed = view.rounds.iter().all(|round| round.passed);
                    assert_eq!(view.rounds.len(), rounds);
                    assert_eq!(
                        view.accepted, all_passed,
                        "{seat:?}, {rounds} rounds, try {number}"
                    );
                    assert!(seat == Seat::Cheating || all_passed);
                }
            }
        }
    }

    #[test]
    fn count_has_the_numbers_of_the_design() {
        for (rounds, cheater) in [(1, 210), (2, 90), (5, 11), (10, 0), (40, 0)] {
            for (seat, passed) in [(Seat::Cheating, cheater), (Seat::Honest, 400)] {
                assert_eq!(
                    FairWalk::count(seat, rounds),
                    Ok(TallyView { tries: 400, passed }),
                    "{seat:?}, {rounds} rounds"
                );
            }
        }
    }

    #[test]
    fn count_agrees_with_attempt() {
        for seat in SEATS {
            let accepted = (0..FairWalk::TRIES)
                .filter(|&number| FairWalk::attempt(seat, 2, number).unwrap().accepted)
                .count();
            let passed = FairWalk::count(seat, 2).unwrap().passed;
            assert_eq!(usize::try_from(passed), Ok(accepted), "{seat:?}");
        }
    }

    #[test]
    fn numbers_out_of_range_are_an_error() {
        for seat in SEATS {
            for rounds in [0, 41, usize::MAX] {
                assert_eq!(
                    FairWalk::attempt(seat, rounds, 0),
                    Err(MentalError::Malformed)
                );
                assert_eq!(FairWalk::count(seat, rounds), Err(MentalError::Malformed));
            }
            for number in [400, u64::MAX] {
                assert_eq!(
                    FairWalk::attempt(seat, 1, number),
                    Err(MentalError::Malformed)
                );
            }
        }
    }

    #[test]
    fn seat_named_reads_each_name() {
        assert_eq!(Seat::named("honest"), Ok(Seat::Honest));
        assert_eq!(Seat::named("cheating"), Ok(Seat::Cheating));
        for name in ["Honest", "", "cheating "] {
            assert_eq!(Seat::named(name), Err(MentalError::Malformed), "{name:?}");
        }
    }

    #[test]
    fn views_serialize_each_field() {
        assert_eq!(
            Probe::fields(&FairWalk::decks(Seat::Honest).unwrap()),
            ["after", "before", "inside_after", "inside_before"]
        );
        let view = FairWalk::attempt(Seat::Cheating, 5, 0).unwrap();
        assert_eq!(Probe::fields(&view), ["accepted", "rounds"]);
        assert_eq!(Probe::fields(&view.rounds[0]), ["passed", "question"]);
        assert_eq!(
            Probe::fields(&FairWalk::count(Seat::Honest, 1).unwrap()),
            ["passed", "tries"]
        );
        assert_eq!(
            serde_json::to_string(&[Old, New]).unwrap(),
            r#"["old","new"]"#
        );
    }
}
