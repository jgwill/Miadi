/**
 * @stcmastery Handler
 *
 * Extracts and refines knowledge schemas from development patterns and
 * action completions. When invoked, analyzes context to identify emerging
 * mastery domains, data schemas, and relational patterns. Feeds learnings
 * back into documentation and architecture decisions.
 */

module.exports = {
  name: 'stcmastery',
  description: 'Knowledge schema extraction and mastery pattern recognition',
  trigger: 'mention | assignment | commit',
  action: 'extract_schema_patterns',
};
