/**
 * @miadi/stcbots
 * GitHub automation layer for Structural Tension Charts
 * Exports four reactive handlers: stcgoal, stcissue, stcmastery, stckin
 */

module.exports = {
  // Handler definitions
  handlers: {
    stcgoal: require('./handlers/stcgoal'),
    stcissue: require('./handlers/stcissue'),
    stcmastery: require('./handlers/stcmastery'),
    stckin: require('./handlers/stckin'),
  },

  // Constants
  HANDLE_TYPES: {
    GOAL: 'stcgoal',
    ISSUE: 'stcissue',
    MASTERY: 'stcmastery',
    KIN: 'stckin',
  },

  // Trigger modes
  TRIGGERS: ['mention', 'assignment', 'commit_message'],

  // Version info
  version: '1.0.0',
};
