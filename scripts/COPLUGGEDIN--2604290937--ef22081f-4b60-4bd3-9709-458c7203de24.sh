
prompt="$1"
if [ "$prompt" == "" ]; then
  echo "Usage: $0 <prompt>"

else
copiidyolo "$prompt" $(for p in /workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit /workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-promotion-context-kit /workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-adversarial-review-kit /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/structured-autonomy  /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/software-engineering-team /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/project-planning  /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/frontend-web-dev  /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/copilot-sdk /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/context-engineering ;do echo -n " --plugin-dir $p ";done) $@

fi
