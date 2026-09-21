#!/usr/bin/env bash
# Run the demo questions against the vault and print which pages answered each one.
# Usage: demo/queries.sh [vault-dir]    (default: runtime/swarmvault-miadi/test-it)
# Each answer is also saved by swarmvault under <vault>/wiki/outputs/.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
vault="${1:-$here/../test-it}"
cd "$vault"

questions=(
  "What are the knowledge layers in Miadi?"
  "How does the Karpathy LLM wiki pattern relate to Miadi knowledge layers?"
  "Should QMD be a search substrate or a routing ontology?"
  "How does the chronicle relate episodes to inquiries?"
  "What did we learn about reachable versus done?"
  "What is EURY and how does it relate to QMD?"
)

for q in "${questions[@]}"; do
  echo "=== $q"
  out="$(swarmvault query "$q")"
  printf '%s\n' "$out" | sed -n '/^Relevant pages:/,/^$/p'
done
