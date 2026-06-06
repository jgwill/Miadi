/**
 * @stckin Handler
 *
 * Maintains relational accountability and kinship bonds across the ecosystem.
 * When mentioned, creates or updates relationship records in KINSHIP.md and
 * related ledgers. Ensures ceremonial integrity, relational obligations, and
 * connection visibility within the development community.
 */

module.exports = {
  name: 'stckin',
  description: 'Relational accountability and kinship ledger maintenance',
  trigger: 'mention | assignment | commit',
  action: 'update_kinship_ledger',
};
