
# 1.

* Preparation of copilot sessions with plugins are unacceptable.
* * At least, Iris said that copilot has not really used the plugins (agents, skills etc)
* The job it itself is not completed


# 2.
* function 'pto_orchestration_plugins_recommender()' that starts gemini-cli and prepare it not sufficient in `/a/src/scripts/fn_llm.sh`
* how the input prompt `/a/src/Miadi-18/.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/prompt-wave1.txt` was written did not make copilot use subagents.
* I dont know what else to say, just that we failed at making this happen or at least, we might learn that next time, I want the fucking work to be finish and Iris (or any hermes-agent involved) should autonomously be capable to send a follow-up prompt to copilot so the job would be completed.

# 3. WHat is the plan ?


* Iris have copilot finish the job
* In `/usr/local/src/mightyeagle/rispecs` is going to be drafted what the 'miadi-agent' (runtime with hermes-agent) will be responsible of doing in terms of preparing the whole payload for copilot
* Iris tries to have copilot with the follow-up job to finish his work by sending some prompt to the tmux related to that telling copilot to fucking use subagents etc... and she ensures the job is completed.
* All her learnings are processed

----

# Resources

## `/a/src/scripts/fn_llm.sh`

* function 'pto_orchestration_plugins_recommender()' that starts gemini-cli and prepare it not sufficient
* I dont think that continuiing to prepare with gemini-cli is something I want to continue doing...



------
references
------

## Hermes session with Iris that drove the gemini-cli, the claude-code
```
⚙️  /branch
  ⑂ Branched session "branch-354-launch-gate-and-copilot-prep-miadi-issue-354 #3" (5 user messages)
  Original session: 20260523_192656_9502e9
  Branch session:   20260525_085651_a6445a

```