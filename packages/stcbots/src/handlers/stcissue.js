/**
 * @stcissue Handler
 *
 * Captures current reality observations and structural constraints.
 * When triggered via issues, comments, or commits, logs present conditions
 * and blockers into the STC as observations. Feeds the chart's understanding
 * of what-is, enabling creative tension toward desired outcomes.
 */

module.exports = {
  name: 'stcissue',
  description: 'Current reality and observation recorder for structural tension charts',
  trigger: 'mention | assignment | commit',
  action: 'update_stc_current_reality',
};
