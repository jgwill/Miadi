#!/bin/bash
# Ref: jgwill/Miadi#250, jgwill/Miadi#265
# Launcher for Tmuxinator vs Hermes Navigator Survey Orchestration

copilot \
  --plugin-dir /workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit \
  --plugin-dir /workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-promotion-context-kit \
  --plugin-dir /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/context-engineering \
  --plugin-dir /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/technical-spike \
  --add-dir /usr/local/src/ironsilk \
  --add-dir /usr/local/src/ironsilk/runtime/hermes-navigator \
  -p "Orchestrate a survey of Tmuxinator workspace scripting patterns vs Hermes Navigator logics. Synthesize findings into a report and recommendation for either adopting Tmuxinator patterns or advancing internal Navigator logics to spec."
