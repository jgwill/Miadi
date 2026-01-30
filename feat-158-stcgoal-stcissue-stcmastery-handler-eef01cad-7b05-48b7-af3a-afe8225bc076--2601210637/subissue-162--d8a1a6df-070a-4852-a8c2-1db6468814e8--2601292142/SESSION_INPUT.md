# Session Input (Verbatim)

> Recorded: 2026-01-30T02:59:43.129Z

---

In @.github-hooks/  we have 'stc' that I started from another instance that saved his work in  @feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637/  

I dont know if that was completed already but I would like to have a handler script that launches into the cloned path in the computer and handle 4 potential files (STC.md, STCGOAL.md, STCISSUE.md, STCMASTERY.md) that would be well related with each other and would help local agents do some work.  That would imply that we would have a simple environment file that describe the related owner/repo with a local working folder (ex. in this case, I will push code from repo `jgwill/jgtsrc` cloned in `/b/trading` so that file would be used by the Miadi platform to launch automatically  in which to associate webhook events (given that the
 mentionned git commit pushed, associated issues, mentionned in issue description and comments) 
You will work into @feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637/subissue-162--d8a1a6df-070a-4852-a8c2-1db6468814e8--2601292142

I am a little lost in what I am asking but I guess that there is a config file or ways to work and configure the server local work of where is cloned the repo and make sure that we are capable to associate what is received with mentionned 3 bots stcgoal,stcisuse,stcmastery

STCMastery is related to master a Skill and can contain what I am observing that I am not mastering yet
STCGoal is describing something that hopefully is related to @llms/llms-creative-orientation.txt  and related LLMS-txt guidance and would optimally generate narrative beats @llms/llms-narrative-beats.txt  to help integrate but also add to existing or new structural tension charts @llms/llms-structural-tension-charts.txt  (that we have an MCP tool named coaia-narrative)
STCIssue is related to describing the issue that I currently am and that should help relate to existing issue, describe potentially a new one or relate to what will exist in the STCISSUE.md of the current location where the commit was push from.   knowing that we automatically clone all repo and upgrade them into `/workspace/repos/<owner>/<repo>` that could be from these folders that new handlers for the STC Bots would be launched from...

I imported the other handlers that you can observe like in @.github-hooks/newsessionuuid  into @.github-hooks/handlers/ because they were outside this repo (they were into `/src/miette/claude-plan-insights/` and created resume scripts like you can observe in `/src/miette/claude-plan-insights/logs` and that was not so good to be outside of that).

I also imported the functions that usually are located in `/src/scripts/fn_llm.sh` into @scripts/fn_llm.sh  so we would be capable to work locally within this repo entirely (and dont depend on other repository works)....

------
Instructions for this session
------

Save a verbatim of this input into feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637/subissue-162--d8a1a6df-070a-4852-a8c2-1db6468814e8--2601292142/SESSION_INPUT.md and then write a feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637/subissue-162--d8a1a6df-070a-4852-a8c2-1db6468814e8--2601292142/MISSION.md where you will decompose what I am asking so we have a great alignment of what you will do.  You will need to read @MISSION_251231.md  and related files to make sure you are aligned well then you will start making this working and ready for what I want which is simply to have the STC bots being capable to be activated automatically and be capable to load by themselves.  That will have a relationship to a terminal agent companion to this platform being developped into @miadi-code/ (that could be what we would wrap and run todo what I am asking.  That would imply some form of simple dashboard probably in ./app/ (pages) so we can configure because this is important that we have a user interface for managing that which hopefully my feeling is that the 'miadi-code' agent would need to be capable to handle configuring all that thru an API interface....

---

## Tagged Files Reference

- `/a/src/Miadi-18/.github-hooks` (16 items)
- `/a/src/Miadi-18/feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637` (23 items)
- `/a/src/Miadi-18/feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637/subissue-162--d8a1a6df-070a-4852-a8c2-1db6468814e8--2601292142` (0 items)
- `/a/src/Miadi-18/llms/llms-creative-orientation.txt` (393 lines)
- `/a/src/Miadi-18/llms/llms-narrative-beats.txt` (188 lines)
- `/a/src/Miadi-18/llms/llms-structural-tension-charts.txt` (486 lines)
- `/a/src/Miadi-18/.github-hooks/newsessionuuid` (87 lines)
- `/a/src/Miadi-18/.github-hooks/` (16 items)
- `/a/src/Miadi-18/scripts/fn_llm.sh` (704 lines)
- `/a/src/Miadi-18/MISSION_251231.md` (886 lines)
- `/a/src/Miadi-18/miadi-code` (17 items)
