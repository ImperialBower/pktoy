//! The three-card cycle: rock-paper-scissors with three cards.
//!
//! Two players each play one card face down. Paper beats rock, scissors beats
//! paper, and rock beats scissors. A win is worth 1 chip, except that rock's win
//! over scissors is worth the *prize*.
//!
//! This module is the game and nothing else. It uses pkcore only, so that it
//! can move to another crate unchanged.

use pkcore::PKError;
use pkcore::games::extensive::{ExtensiveGame, Turn};

/// A card, in the order the plans list them.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Card {
    /// Beats scissors, for the prize.
    Rock,
    /// Beats rock.
    Paper,
    /// Beats paper.
    Scissors,
}

impl Card {
    /// Every card, in order.
    pub const ALL: [Card; 3] = [Card::Rock, Card::Paper, Card::Scissors];

    /// Whether this card wins against `other`.
    #[must_use]
    pub fn beats(self, other: Card) -> bool {
        matches!(
            (self, other),
            (Card::Paper, Card::Rock)
                | (Card::Scissors, Card::Paper)
                | (Card::Rock, Card::Scissors)
        )
    }
}

impl std::fmt::Display for Card {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(match self {
            Card::Rock => "Rock",
            Card::Paper => "Paper",
            Card::Scissors => "Scissors",
        })
    }
}

/// All that a player knows when they choose: which seat they are in.
///
/// Both seats play at the same time. The trait has turns, so the second seat
/// moves later, but this is all it may know.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Seat {
    /// Player 0.
    First,
    /// Player 1.
    Second,
}

/// The cards played so far.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum CycleState {
    /// Nobody has played.
    Start,
    /// Player 0 has played, face down.
    One(Card),
    /// Both have played: player 0's card, then player 1's.
    Both(Card, Card),
}

/// The rules, with the prize for rock's win over scissors.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CycleGame {
    prize: f64,
}

impl CycleGame {
    /// A game in which rock wins `prize` from scissors. Every other win is worth 1.
    ///
    /// # Errors
    ///
    /// [`PKError::InvalidBetSize`] if `prize` is not a finite number above 0.
    pub fn new(prize: f64) -> Result<Self, PKError> {
        if prize.is_finite() && prize > 0.0 {
            Ok(CycleGame { prize })
        } else {
            Err(PKError::InvalidBetSize)
        }
    }

    /// What rock wins from scissors.
    #[must_use]
    pub fn prize(&self) -> f64 {
        self.prize
    }

    /// The one plan that no reply can beat: the shares of rock, paper and scissors.
    ///
    /// The bigger the prize, the more paper is played, because paper beats rock.
    #[must_use]
    pub fn answer(&self) -> [f64; 3] {
        let whole = 2.0 + self.prize;
        [1.0 / whole, self.prize / whole, 1.0 / whole]
    }

    /// What `mine` earns against `theirs`.
    #[must_use]
    pub fn earns(&self, mine: Card, theirs: Card) -> f64 {
        if mine.beats(theirs) {
            self.win(mine)
        } else if theirs.beats(mine) {
            -self.win(theirs)
        } else {
            0.0
        }
    }

    /// What `winner` is paid.
    fn win(self, winner: Card) -> f64 {
        if winner == Card::Rock {
            self.prize
        } else {
            1.0
        }
    }
}

impl ExtensiveGame for CycleGame {
    type State = CycleState;
    type Action = Card;
    type InfoSet = Seat;

    fn root(&self) -> CycleState {
        CycleState::Start
    }

    fn turn(&self, state: &CycleState) -> Turn {
        match state {
            CycleState::Start => Turn::Player(0),
            CycleState::One(_) => Turn::Player(1),
            CycleState::Both(..) => Turn::Terminal,
        }
    }

    /// Always empty: nothing is dealt.
    fn chance_outcomes(&self, _state: &CycleState) -> Vec<(CycleState, f64)> {
        vec![]
    }

    fn legal_actions(&self, state: &CycleState) -> Vec<Card> {
        match state {
            CycleState::Both(..) => vec![],
            CycleState::Start | CycleState::One(_) => Card::ALL.to_vec(),
        }
    }

    fn apply(&self, state: &CycleState, action: Card) -> Result<CycleState, PKError> {
        match *state {
            CycleState::Start => Ok(CycleState::One(action)),
            CycleState::One(first) => Ok(CycleState::Both(first, action)),
            CycleState::Both(..) => Err(PKError::InvalidAction),
        }
    }

    fn info_set(&self, _state: &CycleState, player: usize) -> Result<Seat, PKError> {
        match player {
            0 => Ok(Seat::First),
            1 => Ok(Seat::Second),
            _ => Err(PKError::InvalidPosition),
        }
    }

    fn payoff(&self, state: &CycleState) -> Result<[f64; 2], PKError> {
        match *state {
            CycleState::Both(first, second) => {
                Ok([self.earns(first, second), self.earns(second, first)])
            }
            CycleState::Start | CycleState::One(_) => Err(PKError::ActionIsntFinished),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use pkcore::games::extensive::{BestResponse, ProfileValue, TabularProfile};

    const PRIZES: [f64; 3] = [1.0, 2.0, 3.0];

    /// Sets up the games that the tests play.
    struct Table;

    impl Table {
        fn game(prize: f64) -> CycleGame {
            CycleGame::new(prize).unwrap()
        }

        /// Both seats play `mix`.
        fn both_play(game: CycleGame, mix: [f64; 3]) -> TabularProfile<Seat> {
            let mut profile = TabularProfile::uniform(&game).unwrap();
            profile.set(Seat::First, mix.to_vec()).unwrap();
            profile.set(Seat::Second, mix.to_vec()).unwrap();
            profile
        }
    }

    #[test]
    fn a_bad_prize_is_an_error() {
        for prize in [0.0, -1.0, f64::NAN, f64::INFINITY] {
            assert_eq!(
                CycleGame::new(prize),
                Err(PKError::InvalidBetSize),
                "{prize}"
            );
        }
        assert!((Table::game(2.0).prize() - 2.0).abs() < f64::EPSILON);
    }

    #[test]
    fn each_pair_of_cards_pays_its_rule() {
        // Rows: what I play. Columns: rock, paper, scissors from the other player.
        let expected = [[0.0, -1.0, 2.0], [1.0, 0.0, -1.0], [-2.0, 1.0, 0.0]];
        let game = Table::game(2.0);
        for (mine, row) in Card::ALL.into_iter().zip(expected) {
            for (theirs, pay) in Card::ALL.into_iter().zip(row) {
                let after_one = game.apply(&game.root(), mine).unwrap();
                let end = game.apply(&after_one, theirs).unwrap();
                assert_eq!(game.turn(&end), Turn::Terminal);
                assert_eq!(
                    game.payoff(&end),
                    Ok([pay, -pay]),
                    "{mine} against {theirs}"
                );
            }
        }
    }

    #[test]
    fn a_round_is_one_card_each() {
        let game = Table::game(1.0);
        assert_eq!(game.turn(&CycleState::Start), Turn::Player(0));
        assert_eq!(game.turn(&CycleState::One(Card::Scissors)), Turn::Player(1));
        assert_eq!(
            game.payoff(&CycleState::Start),
            Err(PKError::ActionIsntFinished)
        );
        let end = CycleState::Both(Card::Rock, Card::Paper);
        assert_eq!(game.legal_actions(&end), []);
        assert_eq!(
            game.apply(&end, Card::Scissors),
            Err(PKError::InvalidAction)
        );
    }

    #[test]
    fn the_second_player_does_not_see_the_first_card() {
        let game = Table::game(2.0);
        for card in Card::ALL {
            assert_eq!(game.info_set(&CycleState::One(card), 1), Ok(Seat::Second));
        }
        assert_eq!(
            game.info_set(&CycleState::Start, 2),
            Err(PKError::InvalidPosition)
        );
    }

    #[test]
    fn no_reply_beats_the_answer() {
        for prize in PRIZES {
            let game = Table::game(prize);
            let profile = Table::both_play(game, game.answer());
            assert!((game.answer().iter().sum::<f64>() - 1.0).abs() < 1e-9);
            assert!(
                BestResponse::nash_gap(&game, &profile)
                    .unwrap()
                    .nash_conv
                    .abs()
                    < 1e-9
            );
            assert!(ProfileValue::of(&game, &profile).unwrap()[0].abs() < 1e-9);
        }
    }

    #[test]
    fn each_habit_has_its_price() {
        let half = [0.5, 0.25, 0.25];
        let never_scissors = [0.5, 0.5, 0.0];
        let equal = [1.0 / 3.0; 3];
        for (mix, prices) in [
            (equal, [0.0, 1.0 / 3.0, 2.0 / 3.0]),
            ([1.0, 0.0, 0.0], [1.0, 1.0, 1.0]),
            (half, [0.25, 0.25, 0.5]),
            (never_scissors, [0.5, 0.5, 0.5]),
        ] {
            for (prize, price) in PRIZES.into_iter().zip(prices) {
                let game = Table::game(prize);
                let best = BestResponse::value(&game, &Table::both_play(game, mix), 1).unwrap();
                assert!((best - price).abs() < 1e-9, "{mix:?} at {prize}: {best}");
            }
        }
    }

    #[test]
    fn the_game_knows_nothing_of_the_page() {
        let source = include_str!("cycle.rs")
            .split("#[cfg(test)]")
            .next()
            .unwrap();
        for line in source
            .lines()
            .filter(|line| line.trim_start().starts_with("use "))
        {
            assert!(line.starts_with("use pkcore::"), "{line}");
        }
        for word in ["wasm_bindgen", "crate::", "super::"] {
            assert!(!source.contains(word), "{word}");
        }
    }
}
