//! What can go wrong when the page asks for something.

use std::fmt;

use pkcore::PKError;

/// Every way a call from the page can fail.
#[derive(Clone, Debug, PartialEq)]
pub enum ShimError {
    /// Text that is not a rank: J, Q or K.
    Rank(String),
    /// Text that is not an action.
    Action(String),
    /// The betting text has more than two rounds, or a round without its card.
    History(String),
    /// These cards cannot be dealt from the Leduc deck at this point.
    Cards(String),
    /// It is not a player's turn.
    NotAPlayersTurn,
    /// The strategy has no usable row for this information set.
    NoStrategy(String),
    /// A strategy sent as text that cannot be read, or that is not for Leduc.
    Rows(String),
    /// Text that is not the name of a leak.
    Leak(String),
    /// Text that is not the name of a way to learn.
    Method(String),
    /// A seat that is not 0 or 1.
    Seat(usize),
    /// `pkcore` said no.
    Rules(PKError),
}

impl fmt::Display for ShimError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ShimError::Rank(text) => write!(f, "'{text}' is not a rank"),
            ShimError::Action(text) => write!(f, "'{text}' is not an action"),
            ShimError::History(text) => write!(f, "'{text}' is not a betting history"),
            ShimError::Cards(text) => write!(f, "'{text}' cannot be dealt here"),
            ShimError::NotAPlayersTurn => write!(f, "no player is to act"),
            ShimError::NoStrategy(info_set) => write!(f, "no strategy for {info_set}"),
            ShimError::Rows(reason) => write!(f, "not a Leduc strategy: {reason}"),
            ShimError::Leak(text) => write!(f, "'{text}' is not a leak"),
            ShimError::Method(text) => write!(f, "'{text}' is not a way to learn"),
            ShimError::Seat(seat) => write!(f, "there is no seat {seat}"),
            ShimError::Rules(error) => write!(f, "pkcore: {error}"),
        }
    }
}

impl std::error::Error for ShimError {}

impl From<PKError> for ShimError {
    fn from(error: PKError) -> Self {
        ShimError::Rules(error)
    }
}
