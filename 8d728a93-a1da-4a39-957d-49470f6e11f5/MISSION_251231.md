# Mission: Issue-Specific Session Tracking (Fork Session 8d728a93-a1da-4a39-957d-49470f6e11f5)

**Parent Session**: 84ad8cf1-54a7-445c-ac7f-a27475105c68
**Fork Session**: 8d728a93-a1da-4a39-957d-49470f6e11f5
**Related Issue**: jgwill/Miadi#156
**Date**: 2026-01-20

---

## Verbatim User Input

we are in a fork of the panent_session_id: 84ad8cf1-54a7-445c-ac7f-a27475105c68 and your fork session_id is: 8d728a93-a1da-4a39-957d-49470f6e11f5  , you will save context and files that are not implementation in ./Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/

read @mcp-medicine-wheel/MISSION_251231.md  @coaia-planning/MISSION_251231.md  @Miadi-18/MISSION_251231.md

What I will want is in relation to many other things but in the first iteration cycle of what I want, I will have an ability to set a "STATE" variable probably in the "Miadi-18/.env" and that will affect how the server will handle receiving webhook from github.  You really seems to have crafted something interesting for what we have so far, I think that what I would want is a way to watch for:

* specific <owner>/<repository> for new issue and then (if that STATE variable is set to '1'(true), the server will act differently and will trigger 1. A new session if no session handler for that state exist and will initialize a new session like the milestone handler does or resume the session with a simple prompt that relate to , here are changes to the existing issue, we will want to do this.  You will have to think of creating a folder from where these session would be launched (ex.  now, /src/_sessiondata/<session_id> receives JSONL hooks from @scripts/claude_hooks/   creating a new UUID in that folder for this new type of session , save all the metadata and create the bash scripts and environment to initialize the session could be the first step then the agent would launch or resume the work.

As first step, I think you can save a verbatim of this input message in ./Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/MISSION_251231.md and make sure to document the relationship simply with other path you observe.  You might need acces to other path, you will tell me simply todo that if that is the case.  Also in a new folder ./Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/issue_156_sample_launch_workspace/ you will scaffold an example of all files you envision we would have with a README.md that explains how, when the variable 'STATE' whatever choosen in set to 1, a folder like ./Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/issue_156_sample_launch_workspace/ gets created for a session and would be launched.  for the sake if this purpose, you will have carefully scaffolded the required files probably in @Miadi/.github-hook/ (or something like it) to support the preparation of the jgwill/Miadi#156 issue which has the session_id: 8d728a93-a1da-4a39-957d-49470f6e11f5 and your work for this request here related to Miadi will be in `/src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/` and if you need to leave instructions for future instance on what is going on, a memory file `Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/CLAUDE.md` was created for you to write on it.

---

## Relationships to Other Mission Files

### `/src/mcp-medicine-wheel/MISSION_251231.md`
- Lists future relations with various mission files
- Empty template awaiting definition

### `/src/coaia-planning/MISSION_251231.md`
- Lists future relations with various mission files
- References coordination document: `/src/coaia-planning/COORDINATION_MerryPoppingParasol.md`
- Empty template awaiting definition

### `/src/Miadi-18/MISSION_251231.md`
- **Complete Mission Document** - Primary reference for this work
- Defines Miadi-46 as "Event-Driven Narrative Platform"
- Role: Ultimate Consumer + Event Source for Narrative Intelligence Stack
- Already implements:
  - GitHub webhook receiver (`/app/api/hooks/`)
  - Event transformation to agent-friendly JSON
  - Redis storage with structured keys
  - Queue-based processing
  - Local hook system (`.github-hooks/`)
  - Live Story Monitor
  - Multiverse 3-Act Framework
- **Gap this mission addresses**: "Webhook hooks don't invoke narrative analysis automatically for watched repos"

### Related to Parent Session Work

**Parent Session**: 84ad8cf1-54a7-445c-ac7f-a27475105c68
- Implemented milestone session tracking
- Created deduplication system
- Built continuation-aware prompts
- Session registry at `/a/src/_sessiondata/milestone_sessions/`

**This Fork Session**: 8d728a93-a1da-4a39-957d-49470f6e11f5
- Extends milestone pattern to issue-specific tracking
- Adds STATE variable feature flag
- Watches specific owner/repo combinations
- Creates issue session workspaces in `/src/_sessiondata/<session_id>/`

---

## Mission Objective

Create a STATE-driven webhook handler that:

1. **Watches Specific Repos**: When `STATE=1` in `Miadi-18/.env`
2. **Tracks Issues**: Monitor `<owner>/<repository>` for new/updated issues
3. **Session Management**:
   - Create new session if none exists for that issue
   - Resume existing session with update context
4. **Workspace Creation**: Generate session workspace with:
   - Metadata files
   - Bash launch scripts
   - Environment configuration
   - JSONL hooks integration

---

## Architecture Overview

\`\`\`
GitHub Issue Event (watched repo)
    ↓
Miadi-18 Webhook Receiver (/app/api/hooks/)
    ↓
Check STATE variable (.env)
    ↓ (if STATE=1)
Issue Session Handler (.github-hooks/issue_session_handler)
    ↓
Session Registry Check (/a/src/_sessiondata/issue_sessions/)
    ├─ Session exists? → Resume with update prompt
    └─ No session? → Create new session workspace
    ↓
Launch/Resume Claude Session
    ↓
Update Session Metadata
\`\`\`

---

## Workspace Structure Pattern

\`\`\`
/src/_sessiondata/<session_id>/
├── metadata.json              # Issue, repo, owner, timestamps
├── LAUNCH.sh                  # Session launch script
├── RESUME.sh                  # Session resume script
├── _env.sh                    # Environment variables
├── _claude_*.jsonl            # Hook outputs (from scripts/claude_hooks/)
├── context/                   # Context files generated
│   └── issue-<number>-context.md
└── proposed/                  # Proposed changes/plans
\`\`\`

---

## Next Steps

1. ✅ Document mission and relationships
2. 📋 Scaffold example workspace (issue_156_sample_launch_workspace/)
3. 📋 Create README explaining STATE=1 flow
4. 📋 Design webhook handler logic
5. 📋 Create CLAUDE.md for future instances

---

## Access Requirements

Based on mission analysis, will need access to:
- `/a/src/Miadi-18/.env` (to add STATE variable)
- `/a/src/Miadi-18/app/api/hooks/` (webhook receiver integration)
- `/a/src/Miadi/.github-hooks/` (create issue_session_handler)
- `/a/src/scripts/claude_hooks/` (understand JSONL hook outputs)
- `/a/src/_sessiondata/` (session registry location)
