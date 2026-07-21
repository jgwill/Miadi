/**
 * @stcgoal Handler
 *
 * Tracks desired outcomes and desired states across the development ecosystem.
 * When mentioned in issues, comments, or commit messages, creates/updates goal
 * records in the Structural Tension Chart, driving intent-based architectural
 * decisions and maintaining alignment with ceremonial commitments.
 */

module.exports = {
  name: 'stcgoal',
  description: 'Goal and desired-outcome tracker for structural tension governance',
  trigger: 'mention | assignment | commit',
  action: 'update_stc_desired_outcome',
};
