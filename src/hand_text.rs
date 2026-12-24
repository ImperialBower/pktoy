//! A hand as the page holds it: three short strings.

use pkcore::games::extensive::ExtensiveGame;
use pkcore::games::leduc::{LeducAction, LeducGame, LeducRank, LeducState};

use crate::error::ShimError;

/// Deal, public card and betting, read from text.
///
/// `private` is `"QK"`, or `""` before the deal. `public` is `"J"`, or `""` in
/// round one. `history` is `"Bet,Call|Check"`, with `|` between the rounds.
#[derive(Clone, Debug, PartialEq)]
pub struct HandText {
    private: Option<[LeducRank; 2]>,
    public: Option<LeducRank>,
    rounds: [Vec<LeducAction>; 2],
}

impl HandText {
    const RANKS: [LeducRank; 3] = [LeducRank::Jack, LeducRank::Queen, LeducRank::King];
    const ACTIONS: [LeducAction; 5] = [
        LeducAction::Check,
        LeducAction::Bet,
        LeducAction::Call,
        LeducAction::Raise,
        LeducAction::Fold,
    ];

    pub fn parse(private: &str, public: &str, history: &str) -> Result<Self, ShimError> {
        let ranks = private
            .chars()
            .map(|rank| Self::rank(&rank.to_string()))
            .collect::<Result<Vec<_>, _>>()?;
        let private = match ranks[..] {
            [] => None,
            [first, second] => Some([first, second]),
            _ => return Err(ShimError::Cards(private.to_string())),
        };
        let public = if public.is_empty() {
            None
        } else {
            Some(Self::rank(public)?)
        };
        let mut parts = history.split('|');
        let rounds = [
            Self::round(parts.next().unwrap_or_default())?,
            Self::round(parts.next().unwrap_or_default())?,
        ];
        let undealt_betting = private.is_none() && !rounds[0].is_empty();
        let early_betting = public.is_none() && !rounds[1].is_empty();
        if parts.next().is_some() || undealt_betting || early_betting {
            return Err(ShimError::History(history.to_string()));
        }
        Ok(HandText {
            private,
            public,
            rounds,
        })
    }

    /// The text of a position. The opposite of [`HandText::parse`].
    pub fn from_state(game: &LeducGame, state: &LeducState) -> Result<Self, ShimError> {
        let (Some(first), Some(second)) = (state.rank(0), state.rank(1)) else {
            return Self::parse("", "", "");
        };
        Ok(HandText {
            private: Some([first, second]),
            public: state.public(),
            rounds: game.info_set(state, 0)?.rounds,
        })
    }

    /// Replays the hand through the game and returns where it stands.
    pub fn state(&self, game: &LeducGame) -> Result<LeducState, ShimError> {
        let mut state = game.root();
        if let Some(private) = self.private {
            state = Self::deal(game, &state, &self.private_text(), |next| {
                [next.rank(0), next.rank(1)] == private.map(Some)
            })?;
        }
        state = Self::replay(game, state, &self.rounds[0])?;
        if let Some(public) = self.public {
            state = Self::deal(game, &state, &self.public_text(), |next| next.public() == Some(public))?;
        }
        Self::replay(game, state, &self.rounds[1])
    }

    pub fn private_text(&self) -> String {
        self.private.iter().flatten().map(ToString::to_string).collect()
    }

    pub fn public_text(&self) -> String {
        self.public.iter().map(ToString::to_string).collect()
    }

    pub fn history_text(&self) -> String {
        let [first, second] = self.rounds.each_ref().map(|round| {
            let actions: Vec<String> = round.iter().map(ToString::to_string).collect();
            actions.join(",")
        });
        if second.is_empty() {
            first
        } else {
            format!("{first}|{second}")
        }
    }

    pub fn action(text: &str) -> Result<LeducAction, ShimError> {
        Self::ACTIONS
            .into_iter()
            .find(|action| action.to_string() == text)
            .ok_or_else(|| ShimError::Action(text.to_string()))
    }

    fn rank(text: &str) -> Result<LeducRank, ShimError> {
        Self::RANKS
            .into_iter()
            .find(|rank| rank.to_string() == text)
            .ok_or_else(|| ShimError::Rank(text.to_string()))
    }

    fn round(text: &str) -> Result<Vec<LeducAction>, ShimError> {
        if text.is_empty() {
            return Ok(vec![]);
        }
        text.split(',').map(Self::action).collect()
    }

    /// The first chance outcome that `wanted` accepts. An impossible card has
    /// no outcome, so it needs no check of its own.
    fn deal(
        game: &LeducGame,
        state: &LeducState,
        text: &str,
        wanted: impl Fn(&LeducState) -> bool,
    ) -> Result<LeducState, ShimError> {
        game.chance_outcomes(state)
            .into_iter()
            .map(|(next, _)| next)
            .find(wanted)
            .ok_or_else(|| ShimError::Cards(text.to_string()))
    }

    fn replay(game: &LeducGame, mut state: LeducState, round: &[LeducAction]) -> Result<LeducState, ShimError> {
        for action in round {
            state = game.apply(&state, *action)?;
        }
        Ok(state)
    }
}

#[cfg(test)]
#[allow(non_snake_case)]
mod hand_text__tests {
    use super::*;
    use pkcore::games::extensive::Turn;

    struct Tree;

    impl Tree {
        fn every_state(game: &LeducGame) -> Vec<LeducState> {
            let mut states = vec![];
            let mut pending = vec![game.root()];
            while let Some(state) = pending.pop() {
                match game.turn(&state) {
                    Turn::Chance => pending.extend(game.chance_outcomes(&state).into_iter().map(|(next, _)| next)),
                    Turn::Player(_) => {
                        for action in game.legal_actions(&state) {
                            pending.push(game.apply(&state, action).unwrap());
                        }
                    }
                    Turn::Terminal => {}
                }
                states.push(state);
            }
            states
        }
    }

    #[test]
    fn every_state_survives_a_round_trip() {
        let game = LeducGame::default();
        let states = Tree::every_state(&game);
        assert_eq!(states.len(), 9_451);
        for state in states {
            let text = HandText::from_state(&game, &state).unwrap();
            let back = HandText::parse(&text.private_text(), &text.public_text(), &text.history_text()).unwrap();
            assert_eq!(back.state(&game).unwrap(), state);
        }
    }

    #[test]
    fn three_of_a_rank_is_an_error() {
        let hand = HandText::parse("JJ", "J", "Check,Check").unwrap();
        assert_eq!(
            hand.state(&LeducGame::default()),
            Err(ShimError::Cards("J".to_string()))
        );
    }

    #[test]
    fn an_illegal_history_is_an_error() {
        let game = LeducGame::default();
        for history in [
            "Call",
            "Check,Fold",
            "Bet,Raise,Raise",
            "Bet,Fold,Check",
            "Check,Check,Check",
        ] {
            let hand = HandText::parse("QK", "", history).unwrap();
            assert!(matches!(hand.state(&game), Err(ShimError::Rules(_))), "{history}");
        }
    }

    #[test]
    fn a_public_card_in_the_middle_of_round_one_is_an_error() {
        let game = LeducGame::default();
        for history in ["", "Bet", "Bet,Fold"] {
            let hand = HandText::parse("QK", "J", history).unwrap();
            assert_eq!(hand.state(&game), Err(ShimError::Cards("J".to_string())), "{history}");
        }
    }

    #[test]
    fn text_that_is_not_a_hand_is_an_error() {
        for (private, public, history) in [
            ("Q", "", ""),
            ("QKJ", "", ""),
            ("QA", "", ""),
            ("QK", "X", ""),
            ("QK", "JJ", ""),
            ("QK", "", "Shove"),
            ("QK", "", "Check,"),
            ("QK", "", "Check,Check|Check"),
            ("QK", "J", "Check,Check|Check|Check"),
            ("", "", "Check"),
        ] {
            assert!(
                HandText::parse(private, public, history).is_err(),
                "{private} {public} {history}"
            );
        }
    }
}
