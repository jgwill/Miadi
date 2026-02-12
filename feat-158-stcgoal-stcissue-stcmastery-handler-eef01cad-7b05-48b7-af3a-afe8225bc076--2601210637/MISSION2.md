# Mission Iteration 2: STC Bot Monitoring & Kids Documentation

## User Input (Verbatim)

Great work so far, now you will design a page on the site that we can go in that page and view the whole sets of mentions from our bot. You will carefully analyze what we currently have, the narrative beats issue #151, commit 7efa51bca70b55d14bb33bc53b87ead5e5691614, fd7d48218d43c191e7ff1e81713f09a983b79c04, ,fdea21adcad98dae89e26c6eb9bcbc80c29aa844,b0662af1e5bef4a5ac4a87cd03cf61c616003aae and maybe d0f048a827d3c9d39a4a5ac941ad9c84154dbe0c might be going to point you right to where but not necessarely. You will also create a space for these bots in the kid's documentation (the typescript pages, not the markdown) in ./app/docs/kids and make that amazing... 

If you have not, maybe we would want probably something for the API in relation to these 3 bots and their unified 'stc' hook that can query for various changes of what was detected when trigerred (somehow, let's say we have an MCP that will call an action from the @mcp_server/ that wraps around API to process 'stc hooks' (a forms of monitoring that returns a sets of key/values or something like it. You will observe that there is something in progress with something like '''Story Beat Created: beat_1769003385825_github:w''' where the redis key created is 'ncp:beat_1769003385825_github:w' I think, that could be part of that I dont know, you will make sure to keep that simple but I know that we will want a space for them within the redis database that is well structured and relational to other data (like I think the ncp:beat_1769003385825_github:w links to another github webhook key containing the content. One of my requirements I think for the ./app/api/stc/ (or something like that) would probably be that we would want the full package of data retrieved (not to have separated keys to query which never ends).

Same pattern as before, save a verbatim of this second iteration input from my part in your working folder , plan and start acting and make sure to complete the work. You have the MCP tool : playwright to test the UI pages you create/upgrade, test them well

## Objectives

### 1. STC Bot Monitoring Page
Create a web page (`/app/stc-monitor` or similar) where users can:
- View all mentions of @stcgoal, @stcissue, @stcmastery
- See when they were triggered
- View what data was detected
- Filter/search through bot activity

### 2. Kids Documentation (TypeScript Pages)
Create interactive TypeScript pages in `./app/docs/kids/` explaining:
- What the STC bots are
- How they work
- When to mention them
- Examples of using each bot
- Make it engaging and educational

### 3. API Endpoints (`/app/api/stc/`)
Create API routes that:
- Query STC bot mentions/triggers
- Return full package of data (not separated keys)
- Link to related data (GitHub webhooks, narrative beats)
- Support filtering/searching

### 4. Redis Data Structure
Design Redis storage for STC bot data that:
- Is well-structured and relational
- Links to existing data (ncp:beat_*, github webhook keys)
- Allows efficient querying
- Stores full context per mention

### 5. MCP Server Tools
Create MCP tools in `@mcp_server/` that:
- Wrap the STC API endpoints
- Provide monitoring capabilities
- Return key/value sets for bot activity

### 6. Testing
Use Playwright to:
- Test the monitoring page UI
- Validate data display
- Test filtering/search functionality
- Ensure responsive design

## Research Required

Analyze these commits for patterns:
- 7efa51bca70b55d14bb33bc53b87ead5e5691614
- fd7d48218d43c191e7ff1e81713f09a983b79c04
- fdea21adcad98dae89e26c6eb9bcbc80c29aa844
- b0662af1e5bef4a5ac4a87cd03cf61c616003aae
- d0f048a827d3c9d39a4a5ac941ad9c84154dbe0c

Look at issue #151 for narrative beats context.

Understand:
- How `ncp:beat_*` keys are created
- How they link to GitHub webhook keys
- Current Redis schema patterns

## Constraints

- All work files in feature folder
- Follow existing UI patterns
- Integrate with existing Redis structure
- Complete testing with Playwright
- Make kids documentation engaging and educational
