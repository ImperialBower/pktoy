//! Turns a random number from the page into a choice.

/// Picks from weighted choices. The random number always comes from outside.
pub struct Sampler;

impl Sampler {
    /// The index that `rand` in [0, 1) lands on, or `None` if nothing has weight.
    ///
    /// A `rand` that is out of range picks the last choice that has weight.
    pub fn pick(weights: impl IntoIterator<Item = f64>, rand: f64) -> Option<usize> {
        let mut sum = 0.0;
        let mut last = None;
        for (index, weight) in weights.into_iter().enumerate() {
            if weight > 0.0 {
                sum += weight;
                last = Some(index);
                if rand < sum {
                    break;
                }
            }
        }
        last
    }
}

#[cfg(test)]
#[allow(non_snake_case)]
mod sampler__tests {
    use super::*;

    #[test]
    fn pick_follows_the_weights() {
        for (rand, expected) in [(0.0, 0), (0.24, 0), (0.25, 1), (0.99, 1)] {
            assert_eq!(Sampler::pick([0.25, 0.75], rand), Some(expected), "{rand}");
        }
    }

    #[test]
    fn pick_never_lands_on_a_zero_weight() {
        for rand in [0.0, 0.5, 1.0, 7.0, f64::NAN] {
            assert_eq!(Sampler::pick([0.0, 1.0, 0.0], rand), Some(1), "{rand}");
        }
    }

    #[test]
    fn pick_from_nothing_is_none() {
        assert_eq!(Sampler::pick([], 0.5), None);
        assert_eq!(Sampler::pick([0.0], 0.5), None);
    }
}
