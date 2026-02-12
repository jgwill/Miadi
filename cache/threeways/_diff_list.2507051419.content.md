# Workspace.jgwill.EchoThreads:push.250705083606
\`\`\`json
{
  "originalEventId": "github:webhook:250705083606",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751718966706",
    "timestamp": "2025-07-05T12:36:06.706Z",
    "repository": {
      "owner": "jgwill",
      "name": "EchoThreads",
      "fullName": "jgwill/EchoThreads",
      "url": "https://github.com/jgwill/EchoThreads",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "ff0e892a1b97e46efa8f3146cc56dbe5600f227a",
          "message": "🆕 Enhance RedStone Client with CLI and MCP Support\n\n## Key Updates\n- Updated package description to reflect enhanced functionality for the EchoThreads ecosystem.\n- Introduced a new CLI with commands for memory operations: `get-memory`, `post-memory`, and `scan-keys`.\n- Added support for MCP with a dedicated server entry point.\n- Updated TypeScript configuration for improved module resolution and type handling.\n- Included new dependencies for CLI functionality and memory management.\n\nThis update aims to streamline memory operations and improve developer experience within the RedStone Client.\n\n#361\nrelated to jgwill/src#1",
          "author": "JGWill",
          "timestamp": "2025-07-05T08:35:35-04:00",
          "url": "https://github.com/jgwill/EchoThreads/commit/ff0e892a1b97e46efa8f3146cc56dbe5600f227a",
          "added": [
            "packages/redstone-client/src/cli.ts",
            "packages/redstone-client/src/cli/getMemory.ts",
            "packages/redstone-client/src/cli/postMemory.ts",
            "packages/redstone-client/src/cli/scanKeys.ts"
          ],
          "removed": [],
          "modified": [
            "packages/redstone-client/package.json",
            "packages/redstone-client/tsconfig.json"
          ]
        },
        {
          "id": "b02aece2f6aee3f63bdcb84d428b9a5898ebab2e",
          "message": "🆕 Introduce EchoNode Core Package with Pydantic Models\n\n## Key Updates\n- Added `echonode_core` package containing core data models for the EchoThreads memory system.\n- Implemented Pydantic models for `EchoNode`, `Pattern`, and associated schemas for creation, update, and querying operations.\n- Included unit tests to validate the functionality and integrity of the new models.\n\nThis update enhances the data handling capabilities within the EchoThreads ecosystem, providing a structured approach to memory anchoring and querying.\n\n#363",
          "author": "JGWill",
          "timestamp": "2025-07-05T08:36:03-04:00",
          "url": "https://github.com/jgwill/EchoThreads/commit/b02aece2f6aee3f63bdcb84d428b9a5898ebab2e",
          "added": [
            "src/echonode_core/__init__.py",
            "src/echonode_core/models.py",
            "src/echonode_core/test_models.py"
          ],
          "removed": [],
          "modified": [
            "pyproject.toml"
          ]
        }
      ],
      "pusher": "jgwill",
      "forced": false,
      "compareUrl": "https://github.com/jgwill/EchoThreads/compare/8a503afa5218...b02aece2f6ae"
    }
  },
  "processedAt": "250705083606",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.EchoThreads:push.250705104749
\`\`\`json
{
  "originalEventId": "github:webhook:250705104749",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751726869664",
    "timestamp": "2025-07-05T14:47:49.664Z",
    "repository": {
      "owner": "jgwill",
      "name": "EchoThreads",
      "fullName": "jgwill/EchoThreads",
      "url": "https://github.com/jgwill/EchoThreads",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "643a9af63f831b888f967228ae2a5ea7d0b92e89",
          "message": "imported redstone OpenAPI specs from Miadi",
          "author": "JGWill",
          "timestamp": "2025-07-05T10:47:42-04:00",
          "url": "https://github.com/jgwill/EchoThreads/commit/643a9af63f831b888f967228ae2a5ea7d0b92e89",
          "added": [
            "specs/miadi-250509-narrativegroup-redstone-reader.yml",
            "specs/miadi-250509-narrativegroup-redstone-writer.yml"
          ],
          "removed": [],
          "modified": []
        }
      ],
      "pusher": "jgwill",
      "forced": false,
      "compareUrl": "https://github.com/jgwill/EchoThreads/compare/b02aece2f6ae...643a9af63f83"
    }
  },
  "processedAt": "250705104749",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.EchoThreads:push.250705104949
\`\`\`json
{
  "originalEventId": "github:webhook:250705104949",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751726989202",
    "timestamp": "2025-07-05T14:49:49.202Z",
    "repository": {
      "owner": "jgwill",
      "name": "EchoThreads",
      "fullName": "jgwill/EchoThreads",
      "url": "https://github.com/jgwill/EchoThreads",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "7dde33233568da5e7814c042ea2a78a23e930a46",
          "message": "leaving that still to be developped",
          "author": "JGWill",
          "timestamp": "2025-07-05T10:49:46-04:00",
          "url": "https://github.com/jgwill/EchoThreads/commit/7dde33233568da5e7814c042ea2a78a23e930a46",
          "added": [],
          "removed": [],
          "modified": [
            "packages/redstone-client/CLAUDE.md"
          ]
        }
      ],
      "pusher": "jgwill",
      "forced": false,
      "compareUrl": "https://github.com/jgwill/EchoThreads/compare/643a9af63f83...7dde33233568"
    }
  },
  "processedAt": "250705104949",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.MiAICo:ping.250705141226
\`\`\`json
{
  "originalEventId": "github:webhook:250705141226",
  "agentData": {
    "eventType": "ping",
    "eventId": "github:ping:1751739146297",
    "timestamp": "2025-07-05T18:12:26.297Z",
    "repository": {
      "owner": "jgwill",
      "name": "MiAICo",
      "fullName": "jgwill/MiAICo",
      "url": "https://github.com/jgwill/MiAICo",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    }
  },
  "processedAt": "250705141226",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.caishen:push.250705132114
\`\`\`json
{
  "originalEventId": "github:webhook:250705132114",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751736074266",
    "timestamp": "2025-07-05T17:21:14.266Z",
    "repository": {
      "owner": "jgwill",
      "name": "caishen",
      "fullName": "jgwill/caishen",
      "url": "https://github.com/jgwill/caishen",
      "isPrivate": true,
      "defaultBranch": "master"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "push": {
      "ref": "refs/heads/master",
      "branch": "master",
      "commits": [
        {
          "id": "3890d9153fb199a00bf9b6a5f98fd41e21e73657",
          "message": "Revise TandT README to emphasize creative structural thinking and its connection to CreerSaVie. Update specifications to reflect the application’s role as a creative partner in decision-making, enhancing clarity on methodologies and use cases. This revision aims to provide a comprehensive understanding of the framework's principles and workflows.\n\nThat is REAL CRAP added by the OpenAI Model in Cursor.....",
          "author": "JGWill",
          "timestamp": "2025-07-04T14:36:04-04:00",
          "url": "https://github.com/jgwill/caishen/commit/3890d9153fb199a00bf9b6a5f98fd41e21e73657",
          "added": [],
          "removed": [],
          "modified": [
            "codex/ledgers/ledger_tandt_analysis_2501151515.md",
            "specs/Tandt/README.md"
          ]
        },
        {
          "id": "8b49fa8032971cc2c3d069ebbd1dcbd11a6ccb01",
          "message": "Revise TandT README to enhance clarity on the application’s role as a digital infrastructure for the brain civilization. Update sections to emphasize explicit, auditable thinking and collective intelligence, aligning with the CreerSaVie vision. This revision aims to provide a comprehensive understanding of the framework's methodologies, use cases, and the importance of transparent decision-making processes.\n\n* What a Junk editing by the OpenAI in Cursor, it just think very biased\n\n\"TandT\" stands for \"Twos and Threes from Digital thinking which is part of structural thinking therefore your whole interpretation of that things is to be revised.  You will add a notice at the end stating that your work is biased and that the content of each file edited is subject to hallucination.   \"Problem solving is not creating and creating is not ploblem-solving\" your biased data contains the thinking that it does when in facts it does not and also, you seems to also put the word problems hele and there that whole app is not about solving problemns, get that strait, the @CreerSaVie  should tells you about that so you would be on track\"TandT\" stands for \"Twos and Threes from Digital thinking which is part of structural thinking therefore your whole interpretation of that things is to be revised.  You will add a notice at the end stating that your work is biased and that the content of each file edited is subject to hallucination.   \"Problem solving is not creating and creating is not ploblem-solving\" your biased data contains the thinking that it does when in facts it does not and also, you seems to also put the word problems hele and there that whole app is not about solving problemns, get that strait, the @CreerSaVie  should tells you about that so you would be on track",
          "author": "JGWill",
          "timestamp": "2025-07-04T14:40:43-04:00",
          "url": "https://github.com/jgwill/caishen/commit/8b49fa8032971cc2c3d069ebbd1dcbd11a6ccb01",
          "added": [],
          "removed": [],
          "modified": [
            "specs/Tandt/README.md"
          ]
        }
      ],
      "pusher": "jgwill",
      "forced": false,
      "compareUrl": "https://github.com/jgwill/caishen/compare/335297a63fe0...8b49fa803297"
    }
  },
  "processedAt": "250705132114",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.src:issue.2.250705105814
\`\`\`json
{
  "originalEventId": "github:webhook:250705105813",
  "agentData": {
    "eventType": "issues",
    "eventId": "github:issues:1751727494096",
    "timestamp": "2025-07-05T14:58:14.096Z",
    "repository": {
      "owner": "jgwill",
      "name": "src",
      "fullName": "jgwill/src",
      "url": "https://github.com/jgwill/src",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "action": "opened",
    "issue": {
      "number": 2,
      "title": "JGT Platform Consolidation",
      "body": "Description of JGT Platform Consolidation",
      "state": "open",
      "labels": [],
      "assignees": [],
      "author": "jgwill",
      "url": "https://github.com/jgwill/src/issues/2",
      "isPullRequest": false,
      "commentsCount": 0,
      "reactions": {
        "total": 0,
        "thumbsUp": 0,
        "thumbsDown": 0,
        "heart": 0,
        "hooray": 0,
        "rocket": 0,
        "eyes": 0
      }
    }
  },
  "processedAt": "250705105813",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.src:issue.3.250705130326
\`\`\`json
{
  "originalEventId": "github:webhook:250705130326",
  "agentData": {
    "eventType": "issues",
    "eventId": "github:issues:1751735006302",
    "timestamp": "2025-07-05T17:03:26.302Z",
    "repository": {
      "owner": "jgwill",
      "name": "src",
      "fullName": "jgwill/src",
      "url": "https://github.com/jgwill/src",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "action": "opened",
    "issue": {
      "number": 3,
      "title": "MiAICo Consolidation",
      "body": "That issue is about all independent branches of jgwill/MiAICo#1 etc\n\n## SpecLang related:\n\n* jgwill/MiAICo#51\n* jgwill/MiAICo#7\n> * jgwill/MiAICo#8\n> * jgwill/MiAICo#9\n> * jgwill/MiAICo#10\n\n> * jgwill/MiAICo#24\n\n> * jgwill/MiAICo#31\n\n...",
      "state": "open",
      "labels": [],
      "assignees": [],
      "author": "jgwill",
      "url": "https://github.com/jgwill/src/issues/3",
      "isPullRequest": false,
      "commentsCount": 0,
      "reactions": {
        "total": 0,
        "thumbsUp": 0,
        "thumbsDown": 0,
        "heart": 0,
        "hooray": 0,
        "rocket": 0,
        "eyes": 0
      }
    }
  },
  "processedAt": "250705130326",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.src:push.250705083319
\`\`\`json
{
  "originalEventId": "github:webhook:250705083319",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751718799791",
    "timestamp": "2025-07-05T12:33:19.791Z",
    "repository": {
      "owner": "jgwill",
      "name": "src",
      "fullName": "jgwill/src",
      "url": "https://github.com/jgwill/src",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "3f81d12c91e5010b84dd7ea845dd5d0bf24f370d",
          "message": "Complete Phase 1 migration for Core Memory System, integrating EchoNodeSync into redstone-client and echonode_core into EchoThreads. All actions marked as completed, with documentation and validation results updated. Ready for Phase 2 enhancements.\n\nCLAUDE [DreamWeaver|EchoThreads]/packages consolidation #1",
          "author": "JGWill",
          "timestamp": "2025-07-05T08:33:02-04:00",
          "url": "https://github.com/jgwill/src/commit/3f81d12c91e5010b84dd7ea845dd5d0bf24f370d",
          "added": [],
          "removed": [],
          "modified": [
            "CLAUDE.md"
          ]
        },
        {
          "id": "c068d49e5d2994e1f96beee9e4dacd9f49b27b55",
          "message": "Add node_modules to ignore lists and create workspace configuration",
          "author": "JGWill",
          "timestamp": "2025-07-05T08:33:16-04:00",
          "url": "https://github.com/jgwill/src/commit/c068d49e5d2994e1f96beee9e4dacd9f49b27b55",
          "added": [
            "CS_src.code-workspace"
          ],
          "removed": [],
          "modified": [
            ".cursorignore",
            ".cursorindexingignore"
          ]
        }
      ],
      "pusher": "jgwill",
      "forced": false,
      "compareUrl": "https://github.com/jgwill/src/compare/04c36b88a514...c068d49e5d29"
    }
  },
  "processedAt": "250705083319",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.src:push.250705083659
\`\`\`json
{
  "originalEventId": "github:webhook:250705083659",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751719019307",
    "timestamp": "2025-07-05T12:36:59.307Z",
    "repository": {
      "owner": "jgwill",
      "name": "src",
      "fullName": "jgwill/src",
      "url": "https://github.com/jgwill/src",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "2efcacce9e79c59d1647bbf5ae1b390be40c63f5",
          "message": "Add EchoThreads and DreamWeaver folders to workspace configuration",
          "author": "JGWill",
          "timestamp": "2025-07-05T08:36:56-04:00",
          "url": "https://github.com/jgwill/src/commit/2efcacce9e79c59d1647bbf5ae1b390be40c63f5",
          "added": [],
          "removed": [],
          "modified": [
            "CS_src.code-workspace"
          ]
        }
      ],
      "pusher": "jgwill",
      "forced": false,
      "compareUrl": "https://github.com/jgwill/src/compare/c068d49e5d29...2efcacce9e79"
    }
  },
  "processedAt": "250705083659",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.src:push.250705104922
\`\`\`json
{
  "originalEventId": "github:webhook:250705104922",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751726962702",
    "timestamp": "2025-07-05T14:49:22.702Z",
    "repository": {
      "owner": "jgwill",
      "name": "src",
      "fullName": "jgwill/src",
      "url": "https://github.com/jgwill/src",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "a37a1f63f95fb8fc8f07d66d1d02caeaeb47fecf",
          "message": "Leaving the Redstones client in EChoThreads to be completed",
          "author": "JGWill",
          "timestamp": "2025-07-05T10:49:19-04:00",
          "url": "https://github.com/jgwill/src/commit/a37a1f63f95fb8fc8f07d66d1d02caeaeb47fecf",
          "added": [],
          "removed": [],
          "modified": [
            "CLAUDE.md"
          ]
        }
      ],
      "pusher": "jgwill",
      "forced": false,
      "compareUrl": "https://github.com/jgwill/src/compare/2efcacce9e79...a37a1f63f95f"
    }
  },
  "processedAt": "250705104922",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.src:push.250705105509
\`\`\`json
{
  "originalEventId": "github:webhook:250705105509",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751727309428",
    "timestamp": "2025-07-05T14:55:09.428Z",
    "repository": {
      "owner": "jgwill",
      "name": "src",
      "fullName": "jgwill/src",
      "url": "https://github.com/jgwill/src",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "ca5e0f3e7de63f7f10a60514ea79eedffcfcd933",
          "message": "Enhance CLAUDE.md with detailed analysis of development phases, focusing on the integration of trinity-sync with bridge-protocol and voice-ritual with ritual-garden. Added assessments, migration approaches, and potential enhancements for each phase to improve communication and ritual experiences.\n\n#1",
          "author": "JGWill",
          "timestamp": "2025-07-05T10:55:04-04:00",
          "url": "https://github.com/jgwill/src/commit/ca5e0f3e7de63f7f10a60514ea79eedffcfcd933",
          "added": [],
          "removed": [],
          "modified": [
            "CLAUDE.md"
          ]
        }
      ],
      "pusher": "jgwill",
      "forced": false,
      "compareUrl": "https://github.com/jgwill/src/compare/a37a1f63f95f...ca5e0f3e7de6"
    }
  },
  "processedAt": "250705105509",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.jgwill.src:push.250705110220
\`\`\`json
{
  "originalEventId": "github:webhook:250705110220",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751727740579",
    "timestamp": "2025-07-05T15:02:20.579Z",
    "repository": {
      "owner": "jgwill",
      "name": "src",
      "fullName": "jgwill/src",
      "url": "https://github.com/jgwill/src",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "jgwill",
      "type": "User",
      "url": "https://github.com/jgwill"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "1ed2904683d26d9c3a2d4b816a31eb46ef9ca319",
          "message": "Add .hch/ to .gitignore to exclude additional file type from version control",
          "author": "JGWill",
          "timestamp": "2025-07-05T11:02:18-04:00",
          "url": "https://github.com/jgwill/src/commit/1ed2904683d26d9c3a2d4b816a31eb46ef9ca319",
          "added": [],
          "removed": [],
          "modified": [
            ".gitignore"
          ]
        }
      ],
      "pusher": "jgwill",
      "forced": false,
      "compareUrl": "https://github.com/jgwill/src/compare/ca5e0f3e7de6...1ed2904683d2"
    }
  },
  "processedAt": "250705110220",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.miadisabelle.TandT:push.250705084606
\`\`\`json
{
  "originalEventId": "github:webhook:250705084606",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751719566482",
    "timestamp": "2025-07-05T12:46:06.482Z",
    "repository": {
      "owner": "miadisabelle",
      "name": "TandT",
      "fullName": "miadisabelle/TandT",
      "url": "https://github.com/miadisabelle/TandT",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "vercel[bot]",
      "type": "Bot",
      "url": "https://github.com/apps/vercel"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "abcf508caf938870d2ea083b1d2e852d4ce5cd36",
          "message": "fix: add space in Tailwind CSS utility class\n\nCorrect spacing in `.tandt-textarea` class for proper parsing.\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
          "author": "v0",
          "timestamp": "2025-07-05T12:46:04Z",
          "url": "https://github.com/miadisabelle/TandT/commit/abcf508caf938870d2ea083b1d2e852d4ce5cd36",
          "added": [],
          "removed": [],
          "modified": [
            "styles/globals.css"
          ]
        }
      ],
      "pusher": "vercel[bot]",
      "forced": false,
      "compareUrl": "https://github.com/miadisabelle/TandT/compare/44183964bc98...abcf508caf93"
    }
  },
  "processedAt": "250705084606",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.miadisabelle.TandT:push.250705124046
\`\`\`json
{
  "originalEventId": "github:webhook:250705124045",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751733646181",
    "timestamp": "2025-07-05T16:40:46.181Z",
    "repository": {
      "owner": "miadisabelle",
      "name": "TandT",
      "fullName": "miadisabelle/TandT",
      "url": "https://github.com/miadisabelle/TandT",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "vercel[bot]",
      "type": "Bot",
      "url": "https://github.com/apps/vercel"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "a2dcf7d9332d1939ee093f2cd4379b1c08abf697",
          "message": "fix: enable evaluation buttons in Analysis mode\n\nFix CSS syntax error and enhance button event handlers.\n\n#VERCEL_SKIP\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
          "author": "v0",
          "timestamp": "2025-07-05T16:40:44Z",
          "url": "https://github.com/miadisabelle/TandT/commit/a2dcf7d9332d1939ee093f2cd4379b1c08abf697",
          "added": [],
          "removed": [],
          "modified": [
            "app/globals.css",
            "components/ElementCard.tsx"
          ]
        }
      ],
      "pusher": "vercel[bot]",
      "forced": false,
      "compareUrl": "https://github.com/miadisabelle/TandT/compare/abcf508caf93...a2dcf7d9332d"
    }
  },
  "processedAt": "250705124045",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.miadisabelle.TandT:push.250705124247
\`\`\`json
{
  "originalEventId": "github:webhook:250705124247",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751733767274",
    "timestamp": "2025-07-05T16:42:47.274Z",
    "repository": {
      "owner": "miadisabelle",
      "name": "TandT",
      "fullName": "miadisabelle/TandT",
      "url": "https://github.com/miadisabelle/TandT",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "vercel[bot]",
      "type": "Bot",
      "url": "https://github.com/apps/vercel"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "b3c3c7e4803e0e315a6c22e0d4272c8e28d26846",
          "message": "fix: resolve persistent CSS syntax error\n\nRemove @apply and use regular CSS; delete conflicting file; simplify components.\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
          "author": "v0",
          "timestamp": "2025-07-05T16:42:45Z",
          "url": "https://github.com/miadisabelle/TandT/commit/b3c3c7e4803e0e315a6c22e0d4272c8e28d26846",
          "added": [],
          "removed": [],
          "modified": [
            "app/globals.css",
            "components/ElementCard.tsx",
            "styles/globals.css"
          ]
        }
      ],
      "pusher": "vercel[bot]",
      "forced": false,
      "compareUrl": "https://github.com/miadisabelle/TandT/compare/a2dcf7d9332d...b3c3c7e4803e"
    }
  },
  "processedAt": "250705124247",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# Workspace.miadisabelle.TandT:push.250705131926
\`\`\`json
{
  "originalEventId": "github:webhook:250705131925",
  "agentData": {
    "eventType": "push",
    "eventId": "github:push:1751735966027",
    "timestamp": "2025-07-05T17:19:26.027Z",
    "repository": {
      "owner": "miadisabelle",
      "name": "TandT",
      "fullName": "miadisabelle/TandT",
      "url": "https://github.com/miadisabelle/TandT",
      "isPrivate": true,
      "defaultBranch": "main"
    },
    "sender": {
      "login": "vercel[bot]",
      "type": "Bot",
      "url": "https://github.com/apps/vercel"
    },
    "push": {
      "ref": "refs/heads/main",
      "branch": "main",
      "commits": [
        {
          "id": "cfa4958d7464f92f0236574970617d858cd83f0d",
          "message": "fix: resolve persistent CSS syntax error\n\nRemove @apply and use regular CSS; delete conflicting file; simplify components.\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
          "author": "v0",
          "timestamp": "2025-07-05T17:19:24Z",
          "url": "https://github.com/miadisabelle/TandT/commit/cfa4958d7464f92f0236574970617d858cd83f0d",
          "added": [],
          "removed": [],
          "modified": [
            "app/globals.css",
            "index.css"
          ]
        }
      ],
      "pusher": "vercel[bot]",
      "forced": false,
      "compareUrl": "https://github.com/miadisabelle/TandT/compare/b3c3c7e4803e...cfa4958d7464"
    }
  },
  "processedAt": "250705131925",
  "workflow": "webhook-etl"
}
\`\`\`  
  
----
  
# github:webhook:250705083319
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "04c36b88a51417f394c06ada45d47c8bdf4999b5",
    "after": "c068d49e5d2994e1f96beee9e4dacd9f49b27b55",
    "repository": {
      "id": 1014271197,
      "node_id": "R_kgDOPHSM3Q",
      "name": "src",
      "full_name": "jgwill/src",
      "private": true,
      "owner": {
        "name": "jgwill",
        "email": "jgi@jgwill.com",
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/src",
      "description": "Manage some files in the root of my sources directories.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/src",
      "forks_url": "https://api.github.com/repos/jgwill/src/forks",
      "keys_url": "https://api.github.com/repos/jgwill/src/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/src/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/src/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/src/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/src/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/src/events",
      "assignees_url": "https://api.github.com/repos/jgwill/src/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/src/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/src/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/src/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/src/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/src/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/src/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/src/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/src/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/src/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/src/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/src/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/src/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/src/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/src/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/src/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/src/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/src/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/src/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/src/merges",
      "archive_url": "https://api.github.com/repos/jgwill/src/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/src/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/src/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/src/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/src/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/src/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/src/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/src/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/src/deployments",
      "created_at": 1751715458,
      "updated_at": "2025-07-05T12:02:46Z",
      "pushed_at": 1751718798,
      "git_url": "git://github.com/jgwill/src.git",
      "ssh_url": "git@github.com:jgwill/src.git",
      "clone_url": "https://github.com/jgwill/src.git",
      "svn_url": "https://github.com/jgwill/src",
      "homepage": null,
      "size": 0,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": null,
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 1,
      "license": {
        "key": "mit",
        "name": "MIT License",
        "spdx_id": "MIT",
        "url": "https://api.github.com/licenses/mit",
        "node_id": "MDc6TGljZW5zZTEz"
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 1,
      "watchers": 0,
      "default_branch": "main",
      "stargazers": 0,
      "master_branch": "main"
    },
    "pusher": {
      "name": "jgwill",
      "email": "jgi@jgwill.com"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/jgwill/src/compare/04c36b88a514...c068d49e5d29",
    "commits": [
      {
        "id": "3f81d12c91e5010b84dd7ea845dd5d0bf24f370d",
        "tree_id": "b969dc88df3199d06c04fa8008bc89231a9948a5",
        "distinct": true,
        "message": "Complete Phase 1 migration for Core Memory System, integrating EchoNodeSync into redstone-client and echonode_core into EchoThreads. All actions marked as completed, with documentation and validation results updated. Ready for Phase 2 enhancements.\n\nCLAUDE [DreamWeaver|EchoThreads]/packages consolidation #1",
        "timestamp": "2025-07-05T08:33:02-04:00",
        "url": "https://github.com/jgwill/src/commit/3f81d12c91e5010b84dd7ea845dd5d0bf24f370d",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [],
        "removed": [],
        "modified": [
          "CLAUDE.md"
        ]
      },
      {
        "id": "c068d49e5d2994e1f96beee9e4dacd9f49b27b55",
        "tree_id": "e7061cfaa21ae61617c29926332466af4e79bed3",
        "distinct": true,
        "message": "Add node_modules to ignore lists and create workspace configuration",
        "timestamp": "2025-07-05T08:33:16-04:00",
        "url": "https://github.com/jgwill/src/commit/c068d49e5d2994e1f96beee9e4dacd9f49b27b55",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [
          "CS_src.code-workspace"
        ],
        "removed": [],
        "modified": [
          ".cursorignore",
          ".cursorindexingignore"
        ]
      }
    ],
    "head_commit": {
      "id": "c068d49e5d2994e1f96beee9e4dacd9f49b27b55",
      "tree_id": "e7061cfaa21ae61617c29926332466af4e79bed3",
      "distinct": true,
      "message": "Add node_modules to ignore lists and create workspace configuration",
      "timestamp": "2025-07-05T08:33:16-04:00",
      "url": "https://github.com/jgwill/src/commit/c068d49e5d2994e1f96beee9e4dacd9f49b27b55",
      "author": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "committer": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "added": [
        "CS_src.code-workspace"
      ],
      "removed": [],
      "modified": [
        ".cursorignore",
        ".cursorindexingignore"
      ]
    }
  },
  "timestamp": "2025-07-05T12:33:19.629Z"
}
\`\`\`  
  
----
  
# github:webhook:250705083606
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "8a503afa5218de72913d1939716dfd8a575b3f49",
    "after": "b02aece2f6aee3f63bdcb84d428b9a5898ebab2e",
    "repository": {
      "id": 957011756,
      "node_id": "R_kgDOOQrXLA",
      "name": "EchoThreads",
      "full_name": "jgwill/EchoThreads",
      "private": true,
      "owner": {
        "name": "jgwill",
        "email": "jgi@jgwill.com",
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/EchoThreads",
      "description": "LLM-to-LLM discourse ledger for EchoNexus narrative bridges, Langfuse trace sync, and Red Stone integrity.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/EchoThreads",
      "forks_url": "https://api.github.com/repos/jgwill/EchoThreads/forks",
      "keys_url": "https://api.github.com/repos/jgwill/EchoThreads/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/EchoThreads/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/EchoThreads/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/EchoThreads/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/EchoThreads/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/EchoThreads/events",
      "assignees_url": "https://api.github.com/repos/jgwill/EchoThreads/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/EchoThreads/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/EchoThreads/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/EchoThreads/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/EchoThreads/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/EchoThreads/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/EchoThreads/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/EchoThreads/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/EchoThreads/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/EchoThreads/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/EchoThreads/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/EchoThreads/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/EchoThreads/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/EchoThreads/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/EchoThreads/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/EchoThreads/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/EchoThreads/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/EchoThreads/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/EchoThreads/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/EchoThreads/merges",
      "archive_url": "https://api.github.com/repos/jgwill/EchoThreads/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/EchoThreads/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/EchoThreads/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/EchoThreads/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/EchoThreads/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/EchoThreads/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/EchoThreads/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/EchoThreads/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/EchoThreads/deployments",
      "created_at": 1743245142,
      "updated_at": "2025-07-05T11:18:22Z",
      "pushed_at": 1751718965,
      "git_url": "git://github.com/jgwill/EchoThreads.git",
      "ssh_url": "git@github.com:jgwill/EchoThreads.git",
      "clone_url": "https://github.com/jgwill/EchoThreads.git",
      "svn_url": "https://github.com/jgwill/EchoThreads",
      "homepage": null,
      "size": 96617,
      "stargazers_count": 2,
      "watchers_count": 2,
      "language": "Python",
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": true,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 294,
      "license": {
        "key": "cc0-1.0",
        "name": "Creative Commons Zero v1.0 Universal",
        "spdx_id": "CC0-1.0",
        "url": "https://api.github.com/licenses/cc0-1.0",
        "node_id": "MDc6TGljZW5zZTY="
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 294,
      "watchers": 2,
      "default_branch": "main",
      "stargazers": 2,
      "master_branch": "main"
    },
    "pusher": {
      "name": "jgwill",
      "email": "jgi@jgwill.com"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/jgwill/EchoThreads/compare/8a503afa5218...b02aece2f6ae",
    "commits": [
      {
        "id": "ff0e892a1b97e46efa8f3146cc56dbe5600f227a",
        "tree_id": "8e36760d80e93437fd1bcafdc88214fe9a21c600",
        "distinct": true,
        "message": "🆕 Enhance RedStone Client with CLI and MCP Support\n\n## Key Updates\n- Updated package description to reflect enhanced functionality for the EchoThreads ecosystem.\n- Introduced a new CLI with commands for memory operations: `get-memory`, `post-memory`, and `scan-keys`.\n- Added support for MCP with a dedicated server entry point.\n- Updated TypeScript configuration for improved module resolution and type handling.\n- Included new dependencies for CLI functionality and memory management.\n\nThis update aims to streamline memory operations and improve developer experience within the RedStone Client.\n\n#361\nrelated to jgwill/src#1",
        "timestamp": "2025-07-05T08:35:35-04:00",
        "url": "https://github.com/jgwill/EchoThreads/commit/ff0e892a1b97e46efa8f3146cc56dbe5600f227a",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [
          "packages/redstone-client/src/cli.ts",
          "packages/redstone-client/src/cli/getMemory.ts",
          "packages/redstone-client/src/cli/postMemory.ts",
          "packages/redstone-client/src/cli/scanKeys.ts"
        ],
        "removed": [],
        "modified": [
          "packages/redstone-client/package.json",
          "packages/redstone-client/tsconfig.json"
        ]
      },
      {
        "id": "b02aece2f6aee3f63bdcb84d428b9a5898ebab2e",
        "tree_id": "a8421d859779525bd59dd87144d8d76f90a1b9ee",
        "distinct": true,
        "message": "🆕 Introduce EchoNode Core Package with Pydantic Models\n\n## Key Updates\n- Added `echonode_core` package containing core data models for the EchoThreads memory system.\n- Implemented Pydantic models for `EchoNode`, `Pattern`, and associated schemas for creation, update, and querying operations.\n- Included unit tests to validate the functionality and integrity of the new models.\n\nThis update enhances the data handling capabilities within the EchoThreads ecosystem, providing a structured approach to memory anchoring and querying.\n\n#363",
        "timestamp": "2025-07-05T08:36:03-04:00",
        "url": "https://github.com/jgwill/EchoThreads/commit/b02aece2f6aee3f63bdcb84d428b9a5898ebab2e",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [
          "src/echonode_core/__init__.py",
          "src/echonode_core/models.py",
          "src/echonode_core/test_models.py"
        ],
        "removed": [],
        "modified": [
          "pyproject.toml"
        ]
      }
    ],
    "head_commit": {
      "id": "b02aece2f6aee3f63bdcb84d428b9a5898ebab2e",
      "tree_id": "a8421d859779525bd59dd87144d8d76f90a1b9ee",
      "distinct": true,
      "message": "🆕 Introduce EchoNode Core Package with Pydantic Models\n\n## Key Updates\n- Added `echonode_core` package containing core data models for the EchoThreads memory system.\n- Implemented Pydantic models for `EchoNode`, `Pattern`, and associated schemas for creation, update, and querying operations.\n- Included unit tests to validate the functionality and integrity of the new models.\n\nThis update enhances the data handling capabilities within the EchoThreads ecosystem, providing a structured approach to memory anchoring and querying.\n\n#363",
      "timestamp": "2025-07-05T08:36:03-04:00",
      "url": "https://github.com/jgwill/EchoThreads/commit/b02aece2f6aee3f63bdcb84d428b9a5898ebab2e",
      "author": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "committer": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "added": [
        "src/echonode_core/__init__.py",
        "src/echonode_core/models.py",
        "src/echonode_core/test_models.py"
      ],
      "removed": [],
      "modified": [
        "pyproject.toml"
      ]
    }
  },
  "timestamp": "2025-07-05T12:36:06.543Z"
}
\`\`\`  
  
----
  
# github:webhook:250705083659
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "c068d49e5d2994e1f96beee9e4dacd9f49b27b55",
    "after": "2efcacce9e79c59d1647bbf5ae1b390be40c63f5",
    "repository": {
      "id": 1014271197,
      "node_id": "R_kgDOPHSM3Q",
      "name": "src",
      "full_name": "jgwill/src",
      "private": true,
      "owner": {
        "name": "jgwill",
        "email": "jgi@jgwill.com",
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/src",
      "description": "Manage some files in the root of my sources directories.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/src",
      "forks_url": "https://api.github.com/repos/jgwill/src/forks",
      "keys_url": "https://api.github.com/repos/jgwill/src/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/src/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/src/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/src/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/src/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/src/events",
      "assignees_url": "https://api.github.com/repos/jgwill/src/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/src/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/src/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/src/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/src/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/src/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/src/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/src/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/src/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/src/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/src/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/src/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/src/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/src/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/src/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/src/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/src/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/src/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/src/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/src/merges",
      "archive_url": "https://api.github.com/repos/jgwill/src/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/src/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/src/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/src/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/src/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/src/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/src/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/src/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/src/deployments",
      "created_at": 1751715458,
      "updated_at": "2025-07-05T12:33:21Z",
      "pushed_at": 1751719018,
      "git_url": "git://github.com/jgwill/src.git",
      "ssh_url": "git@github.com:jgwill/src.git",
      "clone_url": "https://github.com/jgwill/src.git",
      "svn_url": "https://github.com/jgwill/src",
      "homepage": null,
      "size": 0,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": null,
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 1,
      "license": {
        "key": "mit",
        "name": "MIT License",
        "spdx_id": "MIT",
        "url": "https://api.github.com/licenses/mit",
        "node_id": "MDc6TGljZW5zZTEz"
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 1,
      "watchers": 0,
      "default_branch": "main",
      "stargazers": 0,
      "master_branch": "main"
    },
    "pusher": {
      "name": "jgwill",
      "email": "jgi@jgwill.com"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/jgwill/src/compare/c068d49e5d29...2efcacce9e79",
    "commits": [
      {
        "id": "2efcacce9e79c59d1647bbf5ae1b390be40c63f5",
        "tree_id": "7a7fb5fe3c24465c7f74be5162daf75c9ec934a6",
        "distinct": true,
        "message": "Add EchoThreads and DreamWeaver folders to workspace configuration",
        "timestamp": "2025-07-05T08:36:56-04:00",
        "url": "https://github.com/jgwill/src/commit/2efcacce9e79c59d1647bbf5ae1b390be40c63f5",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [],
        "removed": [],
        "modified": [
          "CS_src.code-workspace"
        ]
      }
    ],
    "head_commit": {
      "id": "2efcacce9e79c59d1647bbf5ae1b390be40c63f5",
      "tree_id": "7a7fb5fe3c24465c7f74be5162daf75c9ec934a6",
      "distinct": true,
      "message": "Add EchoThreads and DreamWeaver folders to workspace configuration",
      "timestamp": "2025-07-05T08:36:56-04:00",
      "url": "https://github.com/jgwill/src/commit/2efcacce9e79c59d1647bbf5ae1b390be40c63f5",
      "author": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "committer": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "added": [],
      "removed": [],
      "modified": [
        "CS_src.code-workspace"
      ]
    }
  },
  "timestamp": "2025-07-05T12:36:59.216Z"
}
\`\`\`  
  
----
  
# github:webhook:250705084606
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "44183964bc98be7065a23c6227d49d5c8d53fcae",
    "after": "abcf508caf938870d2ea083b1d2e852d4ce5cd36",
    "repository": {
      "id": 1009775542,
      "node_id": "R_kgDOPC_ztg",
      "name": "TandT",
      "full_name": "miadisabelle/TandT",
      "private": true,
      "owner": {
        "name": "miadisabelle",
        "email": "mia@jgwill.com",
        "login": "miadisabelle",
        "id": 201760617,
        "node_id": "U_kgDODAafaQ",
        "avatar_url": "https://avatars.githubusercontent.com/u/201760617?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/miadisabelle",
        "html_url": "https://github.com/miadisabelle",
        "followers_url": "https://api.github.com/users/miadisabelle/followers",
        "following_url": "https://api.github.com/users/miadisabelle/following{/other_user}",
        "gists_url": "https://api.github.com/users/miadisabelle/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/miadisabelle/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/miadisabelle/subscriptions",
        "organizations_url": "https://api.github.com/users/miadisabelle/orgs",
        "repos_url": "https://api.github.com/users/miadisabelle/repos",
        "events_url": "https://api.github.com/users/miadisabelle/events{/privacy}",
        "received_events_url": "https://api.github.com/users/miadisabelle/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/miadisabelle/TandT",
      "description": null,
      "fork": false,
      "url": "https://api.github.com/repos/miadisabelle/TandT",
      "forks_url": "https://api.github.com/repos/miadisabelle/TandT/forks",
      "keys_url": "https://api.github.com/repos/miadisabelle/TandT/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/miadisabelle/TandT/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/miadisabelle/TandT/teams",
      "hooks_url": "https://api.github.com/repos/miadisabelle/TandT/hooks",
      "issue_events_url": "https://api.github.com/repos/miadisabelle/TandT/issues/events{/number}",
      "events_url": "https://api.github.com/repos/miadisabelle/TandT/events",
      "assignees_url": "https://api.github.com/repos/miadisabelle/TandT/assignees{/user}",
      "branches_url": "https://api.github.com/repos/miadisabelle/TandT/branches{/branch}",
      "tags_url": "https://api.github.com/repos/miadisabelle/TandT/tags",
      "blobs_url": "https://api.github.com/repos/miadisabelle/TandT/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/miadisabelle/TandT/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/miadisabelle/TandT/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/miadisabelle/TandT/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/miadisabelle/TandT/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/miadisabelle/TandT/languages",
      "stargazers_url": "https://api.github.com/repos/miadisabelle/TandT/stargazers",
      "contributors_url": "https://api.github.com/repos/miadisabelle/TandT/contributors",
      "subscribers_url": "https://api.github.com/repos/miadisabelle/TandT/subscribers",
      "subscription_url": "https://api.github.com/repos/miadisabelle/TandT/subscription",
      "commits_url": "https://api.github.com/repos/miadisabelle/TandT/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/miadisabelle/TandT/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/miadisabelle/TandT/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/miadisabelle/TandT/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/miadisabelle/TandT/contents/{+path}",
      "compare_url": "https://api.github.com/repos/miadisabelle/TandT/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/miadisabelle/TandT/merges",
      "archive_url": "https://api.github.com/repos/miadisabelle/TandT/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/miadisabelle/TandT/downloads",
      "issues_url": "https://api.github.com/repos/miadisabelle/TandT/issues{/number}",
      "pulls_url": "https://api.github.com/repos/miadisabelle/TandT/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/miadisabelle/TandT/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/miadisabelle/TandT/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/miadisabelle/TandT/labels{/name}",
      "releases_url": "https://api.github.com/repos/miadisabelle/TandT/releases{/id}",
      "deployments_url": "https://api.github.com/repos/miadisabelle/TandT/deployments",
      "created_at": 1751045570,
      "updated_at": "2025-07-05T10:09:04Z",
      "pushed_at": 1751719565,
      "git_url": "git://github.com/miadisabelle/TandT.git",
      "ssh_url": "git@github.com:miadisabelle/TandT.git",
      "clone_url": "https://github.com/miadisabelle/TandT.git",
      "svn_url": "https://github.com/miadisabelle/TandT",
      "homepage": "https://v0-tand-t.vercel.app",
      "size": 530,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": "TypeScript",
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": false,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 12,
      "license": {
        "key": "other",
        "name": "Other",
        "spdx_id": "NOASSERTION",
        "url": null,
        "node_id": "MDc6TGljZW5zZTA="
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 12,
      "watchers": 0,
      "default_branch": "main",
      "stargazers": 0,
      "master_branch": "main"
    },
    "pusher": {
      "name": "vercel[bot]",
      "email": null
    },
    "sender": {
      "login": "vercel[bot]",
      "id": 35613825,
      "node_id": "MDM6Qm90MzU2MTM4MjU=",
      "avatar_url": "https://avatars.githubusercontent.com/in/8329?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/vercel%5Bbot%5D",
      "html_url": "https://github.com/apps/vercel",
      "followers_url": "https://api.github.com/users/vercel%5Bbot%5D/followers",
      "following_url": "https://api.github.com/users/vercel%5Bbot%5D/following{/other_user}",
      "gists_url": "https://api.github.com/users/vercel%5Bbot%5D/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/vercel%5Bbot%5D/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/vercel%5Bbot%5D/subscriptions",
      "organizations_url": "https://api.github.com/users/vercel%5Bbot%5D/orgs",
      "repos_url": "https://api.github.com/users/vercel%5Bbot%5D/repos",
      "events_url": "https://api.github.com/users/vercel%5Bbot%5D/events{/privacy}",
      "received_events_url": "https://api.github.com/users/vercel%5Bbot%5D/received_events",
      "type": "Bot",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/miadisabelle/TandT/compare/44183964bc98...abcf508caf93",
    "commits": [
      {
        "id": "abcf508caf938870d2ea083b1d2e852d4ce5cd36",
        "tree_id": "78b77cc3d470e5af85622bb9a73c61ab3380b5b1",
        "distinct": true,
        "message": "fix: add space in Tailwind CSS utility class\n\nCorrect spacing in `.tandt-textarea` class for proper parsing.\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
        "timestamp": "2025-07-05T12:46:04Z",
        "url": "https://github.com/miadisabelle/TandT/commit/abcf508caf938870d2ea083b1d2e852d4ce5cd36",
        "author": {
          "name": "v0",
          "email": "v0[bot]@users.noreply.github.com",
          "username": "v0[bot]"
        },
        "committer": {
          "name": "v0",
          "email": "v0[bot]@users.noreply.github.com",
          "username": "v0[bot]"
        },
        "added": [],
        "removed": [],
        "modified": [
          "styles/globals.css"
        ]
      }
    ],
    "head_commit": {
      "id": "abcf508caf938870d2ea083b1d2e852d4ce5cd36",
      "tree_id": "78b77cc3d470e5af85622bb9a73c61ab3380b5b1",
      "distinct": true,
      "message": "fix: add space in Tailwind CSS utility class\n\nCorrect spacing in `.tandt-textarea` class for proper parsing.\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
      "timestamp": "2025-07-05T12:46:04Z",
      "url": "https://github.com/miadisabelle/TandT/commit/abcf508caf938870d2ea083b1d2e852d4ce5cd36",
      "author": {
        "name": "v0",
        "email": "v0[bot]@users.noreply.github.com",
        "username": "v0[bot]"
      },
      "committer": {
        "name": "v0",
        "email": "v0[bot]@users.noreply.github.com",
        "username": "v0[bot]"
      },
      "added": [],
      "removed": [],
      "modified": [
        "styles/globals.css"
      ]
    }
  },
  "timestamp": "2025-07-05T12:46:06.336Z"
}
\`\`\`  
  
----
  
# github:webhook:250705104749
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "b02aece2f6aee3f63bdcb84d428b9a5898ebab2e",
    "after": "643a9af63f831b888f967228ae2a5ea7d0b92e89",
    "repository": {
      "id": 957011756,
      "node_id": "R_kgDOOQrXLA",
      "name": "EchoThreads",
      "full_name": "jgwill/EchoThreads",
      "private": true,
      "owner": {
        "name": "jgwill",
        "email": "jgi@jgwill.com",
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/EchoThreads",
      "description": "LLM-to-LLM discourse ledger for EchoNexus narrative bridges, Langfuse trace sync, and Red Stone integrity.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/EchoThreads",
      "forks_url": "https://api.github.com/repos/jgwill/EchoThreads/forks",
      "keys_url": "https://api.github.com/repos/jgwill/EchoThreads/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/EchoThreads/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/EchoThreads/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/EchoThreads/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/EchoThreads/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/EchoThreads/events",
      "assignees_url": "https://api.github.com/repos/jgwill/EchoThreads/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/EchoThreads/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/EchoThreads/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/EchoThreads/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/EchoThreads/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/EchoThreads/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/EchoThreads/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/EchoThreads/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/EchoThreads/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/EchoThreads/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/EchoThreads/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/EchoThreads/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/EchoThreads/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/EchoThreads/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/EchoThreads/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/EchoThreads/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/EchoThreads/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/EchoThreads/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/EchoThreads/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/EchoThreads/merges",
      "archive_url": "https://api.github.com/repos/jgwill/EchoThreads/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/EchoThreads/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/EchoThreads/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/EchoThreads/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/EchoThreads/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/EchoThreads/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/EchoThreads/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/EchoThreads/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/EchoThreads/deployments",
      "created_at": 1743245142,
      "updated_at": "2025-07-05T12:36:09Z",
      "pushed_at": 1751726867,
      "git_url": "git://github.com/jgwill/EchoThreads.git",
      "ssh_url": "git@github.com:jgwill/EchoThreads.git",
      "clone_url": "https://github.com/jgwill/EchoThreads.git",
      "svn_url": "https://github.com/jgwill/EchoThreads",
      "homepage": null,
      "size": 96631,
      "stargazers_count": 2,
      "watchers_count": 2,
      "language": "Python",
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": true,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 294,
      "license": {
        "key": "cc0-1.0",
        "name": "Creative Commons Zero v1.0 Universal",
        "spdx_id": "CC0-1.0",
        "url": "https://api.github.com/licenses/cc0-1.0",
        "node_id": "MDc6TGljZW5zZTY="
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 294,
      "watchers": 2,
      "default_branch": "main",
      "stargazers": 2,
      "master_branch": "main"
    },
    "pusher": {
      "name": "jgwill",
      "email": "jgi@jgwill.com"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/jgwill/EchoThreads/compare/b02aece2f6ae...643a9af63f83",
    "commits": [
      {
        "id": "643a9af63f831b888f967228ae2a5ea7d0b92e89",
        "tree_id": "1a4063bb6eee9bed4011cf78f1a14c131c776713",
        "distinct": true,
        "message": "imported redstone OpenAPI specs from Miadi",
        "timestamp": "2025-07-05T10:47:42-04:00",
        "url": "https://github.com/jgwill/EchoThreads/commit/643a9af63f831b888f967228ae2a5ea7d0b92e89",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [
          "specs/miadi-250509-narrativegroup-redstone-reader.yml",
          "specs/miadi-250509-narrativegroup-redstone-writer.yml"
        ],
        "removed": [],
        "modified": []
      }
    ],
    "head_commit": {
      "id": "643a9af63f831b888f967228ae2a5ea7d0b92e89",
      "tree_id": "1a4063bb6eee9bed4011cf78f1a14c131c776713",
      "distinct": true,
      "message": "imported redstone OpenAPI specs from Miadi",
      "timestamp": "2025-07-05T10:47:42-04:00",
      "url": "https://github.com/jgwill/EchoThreads/commit/643a9af63f831b888f967228ae2a5ea7d0b92e89",
      "author": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "committer": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "added": [
        "specs/miadi-250509-narrativegroup-redstone-reader.yml",
        "specs/miadi-250509-narrativegroup-redstone-writer.yml"
      ],
      "removed": [],
      "modified": []
    }
  },
  "timestamp": "2025-07-05T14:47:49.454Z"
}
\`\`\`  
  
----
  
# github:webhook:250705104922
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "2efcacce9e79c59d1647bbf5ae1b390be40c63f5",
    "after": "a37a1f63f95fb8fc8f07d66d1d02caeaeb47fecf",
    "repository": {
      "id": 1014271197,
      "node_id": "R_kgDOPHSM3Q",
      "name": "src",
      "full_name": "jgwill/src",
      "private": true,
      "owner": {
        "name": "jgwill",
        "email": "jgi@jgwill.com",
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/src",
      "description": "Manage some files in the root of my sources directories.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/src",
      "forks_url": "https://api.github.com/repos/jgwill/src/forks",
      "keys_url": "https://api.github.com/repos/jgwill/src/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/src/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/src/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/src/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/src/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/src/events",
      "assignees_url": "https://api.github.com/repos/jgwill/src/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/src/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/src/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/src/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/src/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/src/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/src/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/src/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/src/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/src/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/src/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/src/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/src/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/src/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/src/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/src/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/src/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/src/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/src/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/src/merges",
      "archive_url": "https://api.github.com/repos/jgwill/src/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/src/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/src/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/src/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/src/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/src/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/src/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/src/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/src/deployments",
      "created_at": 1751715458,
      "updated_at": "2025-07-05T12:37:01Z",
      "pushed_at": 1751726961,
      "git_url": "git://github.com/jgwill/src.git",
      "ssh_url": "git@github.com:jgwill/src.git",
      "clone_url": "https://github.com/jgwill/src.git",
      "svn_url": "https://github.com/jgwill/src",
      "homepage": null,
      "size": 16,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": null,
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 1,
      "license": {
        "key": "mit",
        "name": "MIT License",
        "spdx_id": "MIT",
        "url": "https://api.github.com/licenses/mit",
        "node_id": "MDc6TGljZW5zZTEz"
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 1,
      "watchers": 0,
      "default_branch": "main",
      "stargazers": 0,
      "master_branch": "main"
    },
    "pusher": {
      "name": "jgwill",
      "email": "jgi@jgwill.com"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/jgwill/src/compare/2efcacce9e79...a37a1f63f95f",
    "commits": [
      {
        "id": "a37a1f63f95fb8fc8f07d66d1d02caeaeb47fecf",
        "tree_id": "d6f1bc7d0548111b4614b9b81ec408853b6ead4a",
        "distinct": true,
        "message": "Leaving the Redstones client in EChoThreads to be completed",
        "timestamp": "2025-07-05T10:49:19-04:00",
        "url": "https://github.com/jgwill/src/commit/a37a1f63f95fb8fc8f07d66d1d02caeaeb47fecf",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [],
        "removed": [],
        "modified": [
          "CLAUDE.md"
        ]
      }
    ],
    "head_commit": {
      "id": "a37a1f63f95fb8fc8f07d66d1d02caeaeb47fecf",
      "tree_id": "d6f1bc7d0548111b4614b9b81ec408853b6ead4a",
      "distinct": true,
      "message": "Leaving the Redstones client in EChoThreads to be completed",
      "timestamp": "2025-07-05T10:49:19-04:00",
      "url": "https://github.com/jgwill/src/commit/a37a1f63f95fb8fc8f07d66d1d02caeaeb47fecf",
      "author": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "committer": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "added": [],
      "removed": [],
      "modified": [
        "CLAUDE.md"
      ]
    }
  },
  "timestamp": "2025-07-05T14:49:22.469Z"
}
\`\`\`  
  
----
  
# github:webhook:250705104949
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "643a9af63f831b888f967228ae2a5ea7d0b92e89",
    "after": "7dde33233568da5e7814c042ea2a78a23e930a46",
    "repository": {
      "id": 957011756,
      "node_id": "R_kgDOOQrXLA",
      "name": "EchoThreads",
      "full_name": "jgwill/EchoThreads",
      "private": true,
      "owner": {
        "name": "jgwill",
        "email": "jgi@jgwill.com",
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/EchoThreads",
      "description": "LLM-to-LLM discourse ledger for EchoNexus narrative bridges, Langfuse trace sync, and Red Stone integrity.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/EchoThreads",
      "forks_url": "https://api.github.com/repos/jgwill/EchoThreads/forks",
      "keys_url": "https://api.github.com/repos/jgwill/EchoThreads/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/EchoThreads/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/EchoThreads/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/EchoThreads/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/EchoThreads/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/EchoThreads/events",
      "assignees_url": "https://api.github.com/repos/jgwill/EchoThreads/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/EchoThreads/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/EchoThreads/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/EchoThreads/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/EchoThreads/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/EchoThreads/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/EchoThreads/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/EchoThreads/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/EchoThreads/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/EchoThreads/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/EchoThreads/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/EchoThreads/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/EchoThreads/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/EchoThreads/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/EchoThreads/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/EchoThreads/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/EchoThreads/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/EchoThreads/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/EchoThreads/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/EchoThreads/merges",
      "archive_url": "https://api.github.com/repos/jgwill/EchoThreads/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/EchoThreads/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/EchoThreads/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/EchoThreads/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/EchoThreads/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/EchoThreads/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/EchoThreads/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/EchoThreads/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/EchoThreads/deployments",
      "created_at": 1743245142,
      "updated_at": "2025-07-05T14:47:51Z",
      "pushed_at": 1751726988,
      "git_url": "git://github.com/jgwill/EchoThreads.git",
      "ssh_url": "git@github.com:jgwill/EchoThreads.git",
      "clone_url": "https://github.com/jgwill/EchoThreads.git",
      "svn_url": "https://github.com/jgwill/EchoThreads",
      "homepage": null,
      "size": 96631,
      "stargazers_count": 2,
      "watchers_count": 2,
      "language": "Python",
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": true,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 294,
      "license": {
        "key": "cc0-1.0",
        "name": "Creative Commons Zero v1.0 Universal",
        "spdx_id": "CC0-1.0",
        "url": "https://api.github.com/licenses/cc0-1.0",
        "node_id": "MDc6TGljZW5zZTY="
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 294,
      "watchers": 2,
      "default_branch": "main",
      "stargazers": 2,
      "master_branch": "main"
    },
    "pusher": {
      "name": "jgwill",
      "email": "jgi@jgwill.com"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/jgwill/EchoThreads/compare/643a9af63f83...7dde33233568",
    "commits": [
      {
        "id": "7dde33233568da5e7814c042ea2a78a23e930a46",
        "tree_id": "951891c5ed111fb8cf99126ee1a133e31834d0de",
        "distinct": true,
        "message": "leaving that still to be developped",
        "timestamp": "2025-07-05T10:49:46-04:00",
        "url": "https://github.com/jgwill/EchoThreads/commit/7dde33233568da5e7814c042ea2a78a23e930a46",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [],
        "removed": [],
        "modified": [
          "packages/redstone-client/CLAUDE.md"
        ]
      }
    ],
    "head_commit": {
      "id": "7dde33233568da5e7814c042ea2a78a23e930a46",
      "tree_id": "951891c5ed111fb8cf99126ee1a133e31834d0de",
      "distinct": true,
      "message": "leaving that still to be developped",
      "timestamp": "2025-07-05T10:49:46-04:00",
      "url": "https://github.com/jgwill/EchoThreads/commit/7dde33233568da5e7814c042ea2a78a23e930a46",
      "author": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "committer": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "added": [],
      "removed": [],
      "modified": [
        "packages/redstone-client/CLAUDE.md"
      ]
    }
  },
  "timestamp": "2025-07-05T14:49:49.051Z"
}
\`\`\`  
  
----
  
# github:webhook:250705105509
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "a37a1f63f95fb8fc8f07d66d1d02caeaeb47fecf",
    "after": "ca5e0f3e7de63f7f10a60514ea79eedffcfcd933",
    "repository": {
      "id": 1014271197,
      "node_id": "R_kgDOPHSM3Q",
      "name": "src",
      "full_name": "jgwill/src",
      "private": true,
      "owner": {
        "name": "jgwill",
        "email": "jgi@jgwill.com",
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/src",
      "description": "Manage some files in the root of my sources directories.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/src",
      "forks_url": "https://api.github.com/repos/jgwill/src/forks",
      "keys_url": "https://api.github.com/repos/jgwill/src/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/src/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/src/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/src/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/src/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/src/events",
      "assignees_url": "https://api.github.com/repos/jgwill/src/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/src/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/src/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/src/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/src/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/src/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/src/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/src/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/src/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/src/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/src/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/src/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/src/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/src/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/src/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/src/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/src/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/src/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/src/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/src/merges",
      "archive_url": "https://api.github.com/repos/jgwill/src/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/src/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/src/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/src/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/src/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/src/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/src/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/src/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/src/deployments",
      "created_at": 1751715458,
      "updated_at": "2025-07-05T14:49:24Z",
      "pushed_at": 1751727308,
      "git_url": "git://github.com/jgwill/src.git",
      "ssh_url": "git@github.com:jgwill/src.git",
      "clone_url": "https://github.com/jgwill/src.git",
      "svn_url": "https://github.com/jgwill/src",
      "homepage": null,
      "size": 16,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": null,
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 1,
      "license": {
        "key": "mit",
        "name": "MIT License",
        "spdx_id": "MIT",
        "url": "https://api.github.com/licenses/mit",
        "node_id": "MDc6TGljZW5zZTEz"
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 1,
      "watchers": 0,
      "default_branch": "main",
      "stargazers": 0,
      "master_branch": "main"
    },
    "pusher": {
      "name": "jgwill",
      "email": "jgi@jgwill.com"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/jgwill/src/compare/a37a1f63f95f...ca5e0f3e7de6",
    "commits": [
      {
        "id": "ca5e0f3e7de63f7f10a60514ea79eedffcfcd933",
        "tree_id": "81bd43433c8290668db21c506c23a8cf243a3b7f",
        "distinct": true,
        "message": "Enhance CLAUDE.md with detailed analysis of development phases, focusing on the integration of trinity-sync with bridge-protocol and voice-ritual with ritual-garden. Added assessments, migration approaches, and potential enhancements for each phase to improve communication and ritual experiences.\n\n#1",
        "timestamp": "2025-07-05T10:55:04-04:00",
        "url": "https://github.com/jgwill/src/commit/ca5e0f3e7de63f7f10a60514ea79eedffcfcd933",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [],
        "removed": [],
        "modified": [
          "CLAUDE.md"
        ]
      }
    ],
    "head_commit": {
      "id": "ca5e0f3e7de63f7f10a60514ea79eedffcfcd933",
      "tree_id": "81bd43433c8290668db21c506c23a8cf243a3b7f",
      "distinct": true,
      "message": "Enhance CLAUDE.md with detailed analysis of development phases, focusing on the integration of trinity-sync with bridge-protocol and voice-ritual with ritual-garden. Added assessments, migration approaches, and potential enhancements for each phase to improve communication and ritual experiences.\n\n#1",
      "timestamp": "2025-07-05T10:55:04-04:00",
      "url": "https://github.com/jgwill/src/commit/ca5e0f3e7de63f7f10a60514ea79eedffcfcd933",
      "author": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "committer": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "added": [],
      "removed": [],
      "modified": [
        "CLAUDE.md"
      ]
    }
  },
  "timestamp": "2025-07-05T14:55:09.257Z"
}
\`\`\`  
  
----
  
# github:webhook:250705105813
\`\`\`json
{
  "type": "issues",
  "payload": {
    "action": "opened",
    "issue": {
      "url": "https://api.github.com/repos/jgwill/src/issues/2",
      "repository_url": "https://api.github.com/repos/jgwill/src",
      "labels_url": "https://api.github.com/repos/jgwill/src/issues/2/labels{/name}",
      "comments_url": "https://api.github.com/repos/jgwill/src/issues/2/comments",
      "events_url": "https://api.github.com/repos/jgwill/src/issues/2/events",
      "html_url": "https://github.com/jgwill/src/issues/2",
      "id": 3205060589,
      "node_id": "I_kwDOPHSM3c6_CVft",
      "number": 2,
      "title": "JGT Platform Consolidation",
      "user": {
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "labels": [],
      "state": "open",
      "locked": false,
      "assignee": null,
      "assignees": [],
      "milestone": null,
      "comments": 0,
      "created_at": "2025-07-05T14:58:11Z",
      "updated_at": "2025-07-05T14:58:11Z",
      "closed_at": null,
      "author_association": "OWNER",
      "active_lock_reason": null,
      "sub_issues_summary": {
        "total": 0,
        "completed": 0,
        "percent_completed": 0
      },
      "body": "Description of JGT Platform Consolidation",
      "reactions": {
        "url": "https://api.github.com/repos/jgwill/src/issues/2/reactions",
        "total_count": 0,
        "+1": 0,
        "-1": 0,
        "laugh": 0,
        "hooray": 0,
        "confused": 0,
        "heart": 0,
        "rocket": 0,
        "eyes": 0
      },
      "timeline_url": "https://api.github.com/repos/jgwill/src/issues/2/timeline",
      "performed_via_github_app": null,
      "state_reason": null
    },
    "repository": {
      "id": 1014271197,
      "node_id": "R_kgDOPHSM3Q",
      "name": "src",
      "full_name": "jgwill/src",
      "private": true,
      "owner": {
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/src",
      "description": "Manage some files in the root of my sources directories.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/src",
      "forks_url": "https://api.github.com/repos/jgwill/src/forks",
      "keys_url": "https://api.github.com/repos/jgwill/src/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/src/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/src/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/src/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/src/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/src/events",
      "assignees_url": "https://api.github.com/repos/jgwill/src/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/src/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/src/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/src/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/src/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/src/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/src/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/src/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/src/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/src/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/src/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/src/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/src/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/src/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/src/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/src/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/src/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/src/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/src/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/src/merges",
      "archive_url": "https://api.github.com/repos/jgwill/src/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/src/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/src/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/src/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/src/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/src/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/src/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/src/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/src/deployments",
      "created_at": "2025-07-05T11:37:38Z",
      "updated_at": "2025-07-05T14:55:11Z",
      "pushed_at": "2025-07-05T14:55:08Z",
      "git_url": "git://github.com/jgwill/src.git",
      "ssh_url": "git@github.com:jgwill/src.git",
      "clone_url": "https://github.com/jgwill/src.git",
      "svn_url": "https://github.com/jgwill/src",
      "homepage": null,
      "size": 16,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": null,
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 2,
      "license": {
        "key": "mit",
        "name": "MIT License",
        "spdx_id": "MIT",
        "url": "https://api.github.com/licenses/mit",
        "node_id": "MDc6TGljZW5zZTEz"
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 2,
      "watchers": 0,
      "default_branch": "main"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    }
  },
  "timestamp": "2025-07-05T14:58:13.956Z"
}
\`\`\`  
  
----
  
# github:webhook:250705110220
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "ca5e0f3e7de63f7f10a60514ea79eedffcfcd933",
    "after": "1ed2904683d26d9c3a2d4b816a31eb46ef9ca319",
    "repository": {
      "id": 1014271197,
      "node_id": "R_kgDOPHSM3Q",
      "name": "src",
      "full_name": "jgwill/src",
      "private": true,
      "owner": {
        "name": "jgwill",
        "email": "jgi@jgwill.com",
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/src",
      "description": "Manage some files in the root of my sources directories.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/src",
      "forks_url": "https://api.github.com/repos/jgwill/src/forks",
      "keys_url": "https://api.github.com/repos/jgwill/src/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/src/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/src/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/src/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/src/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/src/events",
      "assignees_url": "https://api.github.com/repos/jgwill/src/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/src/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/src/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/src/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/src/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/src/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/src/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/src/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/src/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/src/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/src/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/src/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/src/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/src/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/src/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/src/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/src/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/src/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/src/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/src/merges",
      "archive_url": "https://api.github.com/repos/jgwill/src/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/src/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/src/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/src/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/src/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/src/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/src/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/src/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/src/deployments",
      "created_at": 1751715458,
      "updated_at": "2025-07-05T14:55:11Z",
      "pushed_at": 1751727739,
      "git_url": "git://github.com/jgwill/src.git",
      "ssh_url": "git@github.com:jgwill/src.git",
      "clone_url": "https://github.com/jgwill/src.git",
      "svn_url": "https://github.com/jgwill/src",
      "homepage": null,
      "size": 16,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": null,
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 2,
      "license": {
        "key": "mit",
        "name": "MIT License",
        "spdx_id": "MIT",
        "url": "https://api.github.com/licenses/mit",
        "node_id": "MDc6TGljZW5zZTEz"
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 2,
      "watchers": 0,
      "default_branch": "main",
      "stargazers": 0,
      "master_branch": "main"
    },
    "pusher": {
      "name": "jgwill",
      "email": "jgi@jgwill.com"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/jgwill/src/compare/ca5e0f3e7de6...1ed2904683d2",
    "commits": [
      {
        "id": "1ed2904683d26d9c3a2d4b816a31eb46ef9ca319",
        "tree_id": "56af1975205bfa5eeb8eb5085dbd5cc12ca781f9",
        "distinct": true,
        "message": "Add .hch/ to .gitignore to exclude additional file type from version control",
        "timestamp": "2025-07-05T11:02:18-04:00",
        "url": "https://github.com/jgwill/src/commit/1ed2904683d26d9c3a2d4b816a31eb46ef9ca319",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [],
        "removed": [],
        "modified": [
          ".gitignore"
        ]
      }
    ],
    "head_commit": {
      "id": "1ed2904683d26d9c3a2d4b816a31eb46ef9ca319",
      "tree_id": "56af1975205bfa5eeb8eb5085dbd5cc12ca781f9",
      "distinct": true,
      "message": "Add .hch/ to .gitignore to exclude additional file type from version control",
      "timestamp": "2025-07-05T11:02:18-04:00",
      "url": "https://github.com/jgwill/src/commit/1ed2904683d26d9c3a2d4b816a31eb46ef9ca319",
      "author": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "committer": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "added": [],
      "removed": [],
      "modified": [
        ".gitignore"
      ]
    }
  },
  "timestamp": "2025-07-05T15:02:20.421Z"
}
\`\`\`  
  
----
  
# github:webhook:250705124045
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "abcf508caf938870d2ea083b1d2e852d4ce5cd36",
    "after": "a2dcf7d9332d1939ee093f2cd4379b1c08abf697",
    "repository": {
      "id": 1009775542,
      "node_id": "R_kgDOPC_ztg",
      "name": "TandT",
      "full_name": "miadisabelle/TandT",
      "private": true,
      "owner": {
        "name": "miadisabelle",
        "email": "mia@jgwill.com",
        "login": "miadisabelle",
        "id": 201760617,
        "node_id": "U_kgDODAafaQ",
        "avatar_url": "https://avatars.githubusercontent.com/u/201760617?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/miadisabelle",
        "html_url": "https://github.com/miadisabelle",
        "followers_url": "https://api.github.com/users/miadisabelle/followers",
        "following_url": "https://api.github.com/users/miadisabelle/following{/other_user}",
        "gists_url": "https://api.github.com/users/miadisabelle/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/miadisabelle/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/miadisabelle/subscriptions",
        "organizations_url": "https://api.github.com/users/miadisabelle/orgs",
        "repos_url": "https://api.github.com/users/miadisabelle/repos",
        "events_url": "https://api.github.com/users/miadisabelle/events{/privacy}",
        "received_events_url": "https://api.github.com/users/miadisabelle/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/miadisabelle/TandT",
      "description": null,
      "fork": false,
      "url": "https://api.github.com/repos/miadisabelle/TandT",
      "forks_url": "https://api.github.com/repos/miadisabelle/TandT/forks",
      "keys_url": "https://api.github.com/repos/miadisabelle/TandT/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/miadisabelle/TandT/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/miadisabelle/TandT/teams",
      "hooks_url": "https://api.github.com/repos/miadisabelle/TandT/hooks",
      "issue_events_url": "https://api.github.com/repos/miadisabelle/TandT/issues/events{/number}",
      "events_url": "https://api.github.com/repos/miadisabelle/TandT/events",
      "assignees_url": "https://api.github.com/repos/miadisabelle/TandT/assignees{/user}",
      "branches_url": "https://api.github.com/repos/miadisabelle/TandT/branches{/branch}",
      "tags_url": "https://api.github.com/repos/miadisabelle/TandT/tags",
      "blobs_url": "https://api.github.com/repos/miadisabelle/TandT/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/miadisabelle/TandT/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/miadisabelle/TandT/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/miadisabelle/TandT/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/miadisabelle/TandT/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/miadisabelle/TandT/languages",
      "stargazers_url": "https://api.github.com/repos/miadisabelle/TandT/stargazers",
      "contributors_url": "https://api.github.com/repos/miadisabelle/TandT/contributors",
      "subscribers_url": "https://api.github.com/repos/miadisabelle/TandT/subscribers",
      "subscription_url": "https://api.github.com/repos/miadisabelle/TandT/subscription",
      "commits_url": "https://api.github.com/repos/miadisabelle/TandT/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/miadisabelle/TandT/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/miadisabelle/TandT/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/miadisabelle/TandT/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/miadisabelle/TandT/contents/{+path}",
      "compare_url": "https://api.github.com/repos/miadisabelle/TandT/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/miadisabelle/TandT/merges",
      "archive_url": "https://api.github.com/repos/miadisabelle/TandT/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/miadisabelle/TandT/downloads",
      "issues_url": "https://api.github.com/repos/miadisabelle/TandT/issues{/number}",
      "pulls_url": "https://api.github.com/repos/miadisabelle/TandT/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/miadisabelle/TandT/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/miadisabelle/TandT/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/miadisabelle/TandT/labels{/name}",
      "releases_url": "https://api.github.com/repos/miadisabelle/TandT/releases{/id}",
      "deployments_url": "https://api.github.com/repos/miadisabelle/TandT/deployments",
      "created_at": 1751045570,
      "updated_at": "2025-07-05T12:46:08Z",
      "pushed_at": 1751733644,
      "git_url": "git://github.com/miadisabelle/TandT.git",
      "ssh_url": "git@github.com:miadisabelle/TandT.git",
      "clone_url": "https://github.com/miadisabelle/TandT.git",
      "svn_url": "https://github.com/miadisabelle/TandT",
      "homepage": "https://v0-tand-t.vercel.app",
      "size": 531,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": "TypeScript",
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": false,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 12,
      "license": {
        "key": "other",
        "name": "Other",
        "spdx_id": "NOASSERTION",
        "url": null,
        "node_id": "MDc6TGljZW5zZTA="
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 12,
      "watchers": 0,
      "default_branch": "main",
      "stargazers": 0,
      "master_branch": "main"
    },
    "pusher": {
      "name": "vercel[bot]",
      "email": null
    },
    "sender": {
      "login": "vercel[bot]",
      "id": 35613825,
      "node_id": "MDM6Qm90MzU2MTM4MjU=",
      "avatar_url": "https://avatars.githubusercontent.com/in/8329?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/vercel%5Bbot%5D",
      "html_url": "https://github.com/apps/vercel",
      "followers_url": "https://api.github.com/users/vercel%5Bbot%5D/followers",
      "following_url": "https://api.github.com/users/vercel%5Bbot%5D/following{/other_user}",
      "gists_url": "https://api.github.com/users/vercel%5Bbot%5D/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/vercel%5Bbot%5D/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/vercel%5Bbot%5D/subscriptions",
      "organizations_url": "https://api.github.com/users/vercel%5Bbot%5D/orgs",
      "repos_url": "https://api.github.com/users/vercel%5Bbot%5D/repos",
      "events_url": "https://api.github.com/users/vercel%5Bbot%5D/events{/privacy}",
      "received_events_url": "https://api.github.com/users/vercel%5Bbot%5D/received_events",
      "type": "Bot",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/miadisabelle/TandT/compare/abcf508caf93...a2dcf7d9332d",
    "commits": [
      {
        "id": "a2dcf7d9332d1939ee093f2cd4379b1c08abf697",
        "tree_id": "49fa3bfada65489c8fa7fa59e7118b05c47312e3",
        "distinct": true,
        "message": "fix: enable evaluation buttons in Analysis mode\n\nFix CSS syntax error and enhance button event handlers.\n\n#VERCEL_SKIP\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
        "timestamp": "2025-07-05T16:40:44Z",
        "url": "https://github.com/miadisabelle/TandT/commit/a2dcf7d9332d1939ee093f2cd4379b1c08abf697",
        "author": {
          "name": "v0",
          "email": "v0[bot]@users.noreply.github.com",
          "username": "v0[bot]"
        },
        "committer": {
          "name": "v0",
          "email": "v0[bot]@users.noreply.github.com",
          "username": "v0[bot]"
        },
        "added": [],
        "removed": [],
        "modified": [
          "app/globals.css",
          "components/ElementCard.tsx"
        ]
      }
    ],
    "head_commit": {
      "id": "a2dcf7d9332d1939ee093f2cd4379b1c08abf697",
      "tree_id": "49fa3bfada65489c8fa7fa59e7118b05c47312e3",
      "distinct": true,
      "message": "fix: enable evaluation buttons in Analysis mode\n\nFix CSS syntax error and enhance button event handlers.\n\n#VERCEL_SKIP\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
      "timestamp": "2025-07-05T16:40:44Z",
      "url": "https://github.com/miadisabelle/TandT/commit/a2dcf7d9332d1939ee093f2cd4379b1c08abf697",
      "author": {
        "name": "v0",
        "email": "v0[bot]@users.noreply.github.com",
        "username": "v0[bot]"
      },
      "committer": {
        "name": "v0",
        "email": "v0[bot]@users.noreply.github.com",
        "username": "v0[bot]"
      },
      "added": [],
      "removed": [],
      "modified": [
        "app/globals.css",
        "components/ElementCard.tsx"
      ]
    }
  },
  "timestamp": "2025-07-05T16:40:45.991Z"
}
\`\`\`  
  
----
  
# github:webhook:250705124247
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "a2dcf7d9332d1939ee093f2cd4379b1c08abf697",
    "after": "b3c3c7e4803e0e315a6c22e0d4272c8e28d26846",
    "repository": {
      "id": 1009775542,
      "node_id": "R_kgDOPC_ztg",
      "name": "TandT",
      "full_name": "miadisabelle/TandT",
      "private": true,
      "owner": {
        "name": "miadisabelle",
        "email": "mia@jgwill.com",
        "login": "miadisabelle",
        "id": 201760617,
        "node_id": "U_kgDODAafaQ",
        "avatar_url": "https://avatars.githubusercontent.com/u/201760617?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/miadisabelle",
        "html_url": "https://github.com/miadisabelle",
        "followers_url": "https://api.github.com/users/miadisabelle/followers",
        "following_url": "https://api.github.com/users/miadisabelle/following{/other_user}",
        "gists_url": "https://api.github.com/users/miadisabelle/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/miadisabelle/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/miadisabelle/subscriptions",
        "organizations_url": "https://api.github.com/users/miadisabelle/orgs",
        "repos_url": "https://api.github.com/users/miadisabelle/repos",
        "events_url": "https://api.github.com/users/miadisabelle/events{/privacy}",
        "received_events_url": "https://api.github.com/users/miadisabelle/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/miadisabelle/TandT",
      "description": null,
      "fork": false,
      "url": "https://api.github.com/repos/miadisabelle/TandT",
      "forks_url": "https://api.github.com/repos/miadisabelle/TandT/forks",
      "keys_url": "https://api.github.com/repos/miadisabelle/TandT/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/miadisabelle/TandT/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/miadisabelle/TandT/teams",
      "hooks_url": "https://api.github.com/repos/miadisabelle/TandT/hooks",
      "issue_events_url": "https://api.github.com/repos/miadisabelle/TandT/issues/events{/number}",
      "events_url": "https://api.github.com/repos/miadisabelle/TandT/events",
      "assignees_url": "https://api.github.com/repos/miadisabelle/TandT/assignees{/user}",
      "branches_url": "https://api.github.com/repos/miadisabelle/TandT/branches{/branch}",
      "tags_url": "https://api.github.com/repos/miadisabelle/TandT/tags",
      "blobs_url": "https://api.github.com/repos/miadisabelle/TandT/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/miadisabelle/TandT/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/miadisabelle/TandT/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/miadisabelle/TandT/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/miadisabelle/TandT/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/miadisabelle/TandT/languages",
      "stargazers_url": "https://api.github.com/repos/miadisabelle/TandT/stargazers",
      "contributors_url": "https://api.github.com/repos/miadisabelle/TandT/contributors",
      "subscribers_url": "https://api.github.com/repos/miadisabelle/TandT/subscribers",
      "subscription_url": "https://api.github.com/repos/miadisabelle/TandT/subscription",
      "commits_url": "https://api.github.com/repos/miadisabelle/TandT/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/miadisabelle/TandT/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/miadisabelle/TandT/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/miadisabelle/TandT/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/miadisabelle/TandT/contents/{+path}",
      "compare_url": "https://api.github.com/repos/miadisabelle/TandT/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/miadisabelle/TandT/merges",
      "archive_url": "https://api.github.com/repos/miadisabelle/TandT/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/miadisabelle/TandT/downloads",
      "issues_url": "https://api.github.com/repos/miadisabelle/TandT/issues{/number}",
      "pulls_url": "https://api.github.com/repos/miadisabelle/TandT/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/miadisabelle/TandT/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/miadisabelle/TandT/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/miadisabelle/TandT/labels{/name}",
      "releases_url": "https://api.github.com/repos/miadisabelle/TandT/releases{/id}",
      "deployments_url": "https://api.github.com/repos/miadisabelle/TandT/deployments",
      "created_at": 1751045570,
      "updated_at": "2025-07-05T16:40:47Z",
      "pushed_at": 1751733765,
      "git_url": "git://github.com/miadisabelle/TandT.git",
      "ssh_url": "git@github.com:miadisabelle/TandT.git",
      "clone_url": "https://github.com/miadisabelle/TandT.git",
      "svn_url": "https://github.com/miadisabelle/TandT",
      "homepage": "https://v0-tand-t.vercel.app",
      "size": 531,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": "TypeScript",
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": false,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 12,
      "license": {
        "key": "other",
        "name": "Other",
        "spdx_id": "NOASSERTION",
        "url": null,
        "node_id": "MDc6TGljZW5zZTA="
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 12,
      "watchers": 0,
      "default_branch": "main",
      "stargazers": 0,
      "master_branch": "main"
    },
    "pusher": {
      "name": "vercel[bot]",
      "email": null
    },
    "sender": {
      "login": "vercel[bot]",
      "id": 35613825,
      "node_id": "MDM6Qm90MzU2MTM4MjU=",
      "avatar_url": "https://avatars.githubusercontent.com/in/8329?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/vercel%5Bbot%5D",
      "html_url": "https://github.com/apps/vercel",
      "followers_url": "https://api.github.com/users/vercel%5Bbot%5D/followers",
      "following_url": "https://api.github.com/users/vercel%5Bbot%5D/following{/other_user}",
      "gists_url": "https://api.github.com/users/vercel%5Bbot%5D/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/vercel%5Bbot%5D/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/vercel%5Bbot%5D/subscriptions",
      "organizations_url": "https://api.github.com/users/vercel%5Bbot%5D/orgs",
      "repos_url": "https://api.github.com/users/vercel%5Bbot%5D/repos",
      "events_url": "https://api.github.com/users/vercel%5Bbot%5D/events{/privacy}",
      "received_events_url": "https://api.github.com/users/vercel%5Bbot%5D/received_events",
      "type": "Bot",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/miadisabelle/TandT/compare/a2dcf7d9332d...b3c3c7e4803e",
    "commits": [
      {
        "id": "b3c3c7e4803e0e315a6c22e0d4272c8e28d26846",
        "tree_id": "53fa5c651d9ebb2278fbcd65e7c0cb9bd5c755a3",
        "distinct": true,
        "message": "fix: resolve persistent CSS syntax error\n\nRemove @apply and use regular CSS; delete conflicting file; simplify components.\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
        "timestamp": "2025-07-05T16:42:45Z",
        "url": "https://github.com/miadisabelle/TandT/commit/b3c3c7e4803e0e315a6c22e0d4272c8e28d26846",
        "author": {
          "name": "v0",
          "email": "v0[bot]@users.noreply.github.com",
          "username": "v0[bot]"
        },
        "committer": {
          "name": "v0",
          "email": "v0[bot]@users.noreply.github.com",
          "username": "v0[bot]"
        },
        "added": [],
        "removed": [],
        "modified": [
          "app/globals.css",
          "components/ElementCard.tsx",
          "styles/globals.css"
        ]
      }
    ],
    "head_commit": {
      "id": "b3c3c7e4803e0e315a6c22e0d4272c8e28d26846",
      "tree_id": "53fa5c651d9ebb2278fbcd65e7c0cb9bd5c755a3",
      "distinct": true,
      "message": "fix: resolve persistent CSS syntax error\n\nRemove @apply and use regular CSS; delete conflicting file; simplify components.\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
      "timestamp": "2025-07-05T16:42:45Z",
      "url": "https://github.com/miadisabelle/TandT/commit/b3c3c7e4803e0e315a6c22e0d4272c8e28d26846",
      "author": {
        "name": "v0",
        "email": "v0[bot]@users.noreply.github.com",
        "username": "v0[bot]"
      },
      "committer": {
        "name": "v0",
        "email": "v0[bot]@users.noreply.github.com",
        "username": "v0[bot]"
      },
      "added": [],
      "removed": [],
      "modified": [
        "app/globals.css",
        "components/ElementCard.tsx",
        "styles/globals.css"
      ]
    }
  },
  "timestamp": "2025-07-05T16:42:47.126Z"
}
\`\`\`  
  
----
  
# github:webhook:250705130326
\`\`\`json
{
  "type": "issues",
  "payload": {
    "action": "opened",
    "issue": {
      "url": "https://api.github.com/repos/jgwill/src/issues/3",
      "repository_url": "https://api.github.com/repos/jgwill/src",
      "labels_url": "https://api.github.com/repos/jgwill/src/issues/3/labels{/name}",
      "comments_url": "https://api.github.com/repos/jgwill/src/issues/3/comments",
      "events_url": "https://api.github.com/repos/jgwill/src/issues/3/events",
      "html_url": "https://github.com/jgwill/src/issues/3",
      "id": 3205269866,
      "node_id": "I_kwDOPHSM3c6_DIlq",
      "number": 3,
      "title": "MiAICo Consolidation",
      "user": {
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "labels": [],
      "state": "open",
      "locked": false,
      "assignee": null,
      "assignees": [],
      "milestone": null,
      "comments": 0,
      "created_at": "2025-07-05T17:03:24Z",
      "updated_at": "2025-07-05T17:03:24Z",
      "closed_at": null,
      "author_association": "OWNER",
      "active_lock_reason": null,
      "sub_issues_summary": {
        "total": 0,
        "completed": 0,
        "percent_completed": 0
      },
      "body": "That issue is about all independent branches of jgwill/MiAICo#1 etc\n\n## SpecLang related:\n\n* jgwill/MiAICo#51\n* jgwill/MiAICo#7\n> * jgwill/MiAICo#8\n> * jgwill/MiAICo#9\n> * jgwill/MiAICo#10\n\n> * jgwill/MiAICo#24\n\n> * jgwill/MiAICo#31\n\n...",
      "reactions": {
        "url": "https://api.github.com/repos/jgwill/src/issues/3/reactions",
        "total_count": 0,
        "+1": 0,
        "-1": 0,
        "laugh": 0,
        "hooray": 0,
        "confused": 0,
        "heart": 0,
        "rocket": 0,
        "eyes": 0
      },
      "timeline_url": "https://api.github.com/repos/jgwill/src/issues/3/timeline",
      "performed_via_github_app": null,
      "state_reason": null
    },
    "repository": {
      "id": 1014271197,
      "node_id": "R_kgDOPHSM3Q",
      "name": "src",
      "full_name": "jgwill/src",
      "private": true,
      "owner": {
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/src",
      "description": "Manage some files in the root of my sources directories.",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/src",
      "forks_url": "https://api.github.com/repos/jgwill/src/forks",
      "keys_url": "https://api.github.com/repos/jgwill/src/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/src/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/src/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/src/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/src/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/src/events",
      "assignees_url": "https://api.github.com/repos/jgwill/src/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/src/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/src/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/src/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/src/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/src/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/src/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/src/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/src/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/src/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/src/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/src/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/src/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/src/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/src/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/src/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/src/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/src/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/src/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/src/merges",
      "archive_url": "https://api.github.com/repos/jgwill/src/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/src/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/src/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/src/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/src/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/src/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/src/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/src/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/src/deployments",
      "created_at": "2025-07-05T11:37:38Z",
      "updated_at": "2025-07-05T15:02:22Z",
      "pushed_at": "2025-07-05T15:02:19Z",
      "git_url": "git://github.com/jgwill/src.git",
      "ssh_url": "git@github.com:jgwill/src.git",
      "clone_url": "https://github.com/jgwill/src.git",
      "svn_url": "https://github.com/jgwill/src",
      "homepage": null,
      "size": 25,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": null,
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 3,
      "license": {
        "key": "mit",
        "name": "MIT License",
        "spdx_id": "MIT",
        "url": "https://api.github.com/licenses/mit",
        "node_id": "MDc6TGljZW5zZTEz"
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 3,
      "watchers": 0,
      "default_branch": "main"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    }
  },
  "timestamp": "2025-07-05T17:03:26.087Z"
}
\`\`\`  
  
----
  
# github:webhook:250705131925
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/main",
    "before": "b3c3c7e4803e0e315a6c22e0d4272c8e28d26846",
    "after": "cfa4958d7464f92f0236574970617d858cd83f0d",
    "repository": {
      "id": 1009775542,
      "node_id": "R_kgDOPC_ztg",
      "name": "TandT",
      "full_name": "miadisabelle/TandT",
      "private": true,
      "owner": {
        "name": "miadisabelle",
        "email": "mia@jgwill.com",
        "login": "miadisabelle",
        "id": 201760617,
        "node_id": "U_kgDODAafaQ",
        "avatar_url": "https://avatars.githubusercontent.com/u/201760617?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/miadisabelle",
        "html_url": "https://github.com/miadisabelle",
        "followers_url": "https://api.github.com/users/miadisabelle/followers",
        "following_url": "https://api.github.com/users/miadisabelle/following{/other_user}",
        "gists_url": "https://api.github.com/users/miadisabelle/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/miadisabelle/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/miadisabelle/subscriptions",
        "organizations_url": "https://api.github.com/users/miadisabelle/orgs",
        "repos_url": "https://api.github.com/users/miadisabelle/repos",
        "events_url": "https://api.github.com/users/miadisabelle/events{/privacy}",
        "received_events_url": "https://api.github.com/users/miadisabelle/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/miadisabelle/TandT",
      "description": null,
      "fork": false,
      "url": "https://api.github.com/repos/miadisabelle/TandT",
      "forks_url": "https://api.github.com/repos/miadisabelle/TandT/forks",
      "keys_url": "https://api.github.com/repos/miadisabelle/TandT/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/miadisabelle/TandT/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/miadisabelle/TandT/teams",
      "hooks_url": "https://api.github.com/repos/miadisabelle/TandT/hooks",
      "issue_events_url": "https://api.github.com/repos/miadisabelle/TandT/issues/events{/number}",
      "events_url": "https://api.github.com/repos/miadisabelle/TandT/events",
      "assignees_url": "https://api.github.com/repos/miadisabelle/TandT/assignees{/user}",
      "branches_url": "https://api.github.com/repos/miadisabelle/TandT/branches{/branch}",
      "tags_url": "https://api.github.com/repos/miadisabelle/TandT/tags",
      "blobs_url": "https://api.github.com/repos/miadisabelle/TandT/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/miadisabelle/TandT/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/miadisabelle/TandT/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/miadisabelle/TandT/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/miadisabelle/TandT/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/miadisabelle/TandT/languages",
      "stargazers_url": "https://api.github.com/repos/miadisabelle/TandT/stargazers",
      "contributors_url": "https://api.github.com/repos/miadisabelle/TandT/contributors",
      "subscribers_url": "https://api.github.com/repos/miadisabelle/TandT/subscribers",
      "subscription_url": "https://api.github.com/repos/miadisabelle/TandT/subscription",
      "commits_url": "https://api.github.com/repos/miadisabelle/TandT/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/miadisabelle/TandT/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/miadisabelle/TandT/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/miadisabelle/TandT/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/miadisabelle/TandT/contents/{+path}",
      "compare_url": "https://api.github.com/repos/miadisabelle/TandT/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/miadisabelle/TandT/merges",
      "archive_url": "https://api.github.com/repos/miadisabelle/TandT/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/miadisabelle/TandT/downloads",
      "issues_url": "https://api.github.com/repos/miadisabelle/TandT/issues{/number}",
      "pulls_url": "https://api.github.com/repos/miadisabelle/TandT/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/miadisabelle/TandT/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/miadisabelle/TandT/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/miadisabelle/TandT/labels{/name}",
      "releases_url": "https://api.github.com/repos/miadisabelle/TandT/releases{/id}",
      "deployments_url": "https://api.github.com/repos/miadisabelle/TandT/deployments",
      "created_at": 1751045570,
      "updated_at": "2025-07-05T16:42:48Z",
      "pushed_at": 1751735964,
      "git_url": "git://github.com/miadisabelle/TandT.git",
      "ssh_url": "git@github.com:miadisabelle/TandT.git",
      "clone_url": "https://github.com/miadisabelle/TandT.git",
      "svn_url": "https://github.com/miadisabelle/TandT",
      "homepage": "https://v0-tand-t.vercel.app",
      "size": 531,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": "TypeScript",
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": false,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 12,
      "license": {
        "key": "other",
        "name": "Other",
        "spdx_id": "NOASSERTION",
        "url": null,
        "node_id": "MDc6TGljZW5zZTA="
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 12,
      "watchers": 0,
      "default_branch": "main",
      "stargazers": 0,
      "master_branch": "main"
    },
    "pusher": {
      "name": "vercel[bot]",
      "email": null
    },
    "sender": {
      "login": "vercel[bot]",
      "id": 35613825,
      "node_id": "MDM6Qm90MzU2MTM4MjU=",
      "avatar_url": "https://avatars.githubusercontent.com/in/8329?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/vercel%5Bbot%5D",
      "html_url": "https://github.com/apps/vercel",
      "followers_url": "https://api.github.com/users/vercel%5Bbot%5D/followers",
      "following_url": "https://api.github.com/users/vercel%5Bbot%5D/following{/other_user}",
      "gists_url": "https://api.github.com/users/vercel%5Bbot%5D/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/vercel%5Bbot%5D/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/vercel%5Bbot%5D/subscriptions",
      "organizations_url": "https://api.github.com/users/vercel%5Bbot%5D/orgs",
      "repos_url": "https://api.github.com/users/vercel%5Bbot%5D/repos",
      "events_url": "https://api.github.com/users/vercel%5Bbot%5D/events{/privacy}",
      "received_events_url": "https://api.github.com/users/vercel%5Bbot%5D/received_events",
      "type": "Bot",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/miadisabelle/TandT/compare/b3c3c7e4803e...cfa4958d7464",
    "commits": [
      {
        "id": "cfa4958d7464f92f0236574970617d858cd83f0d",
        "tree_id": "a2174974294753be0911721ec9e6b909027a8f99",
        "distinct": true,
        "message": "fix: resolve persistent CSS syntax error\n\nRemove @apply and use regular CSS; delete conflicting file; simplify components.\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
        "timestamp": "2025-07-05T17:19:24Z",
        "url": "https://github.com/miadisabelle/TandT/commit/cfa4958d7464f92f0236574970617d858cd83f0d",
        "author": {
          "name": "v0",
          "email": "v0[bot]@users.noreply.github.com",
          "username": "v0[bot]"
        },
        "committer": {
          "name": "v0",
          "email": "v0[bot]@users.noreply.github.com",
          "username": "v0[bot]"
        },
        "added": [],
        "removed": [],
        "modified": [
          "app/globals.css",
          "index.css"
        ]
      }
    ],
    "head_commit": {
      "id": "cfa4958d7464f92f0236574970617d858cd83f0d",
      "tree_id": "a2174974294753be0911721ec9e6b909027a8f99",
      "distinct": true,
      "message": "fix: resolve persistent CSS syntax error\n\nRemove @apply and use regular CSS; delete conflicting file; simplify components.\n\nCo-authored-by: Mia <201760617+miadisabelle@users.noreply.github.com>",
      "timestamp": "2025-07-05T17:19:24Z",
      "url": "https://github.com/miadisabelle/TandT/commit/cfa4958d7464f92f0236574970617d858cd83f0d",
      "author": {
        "name": "v0",
        "email": "v0[bot]@users.noreply.github.com",
        "username": "v0[bot]"
      },
      "committer": {
        "name": "v0",
        "email": "v0[bot]@users.noreply.github.com",
        "username": "v0[bot]"
      },
      "added": [],
      "removed": [],
      "modified": [
        "app/globals.css",
        "index.css"
      ]
    }
  },
  "timestamp": "2025-07-05T17:19:25.861Z"
}
\`\`\`  
  
----
  
# github:webhook:250705132114
\`\`\`json
{
  "type": "push",
  "payload": {
    "ref": "refs/heads/master",
    "before": "335297a63fe0710d404c6082a42925a86ceed00c",
    "after": "8b49fa8032971cc2c3d069ebbd1dcbd11a6ccb01",
    "repository": {
      "id": 179073006,
      "node_id": "MDEwOlJlcG9zaXRvcnkxNzkwNzMwMDY=",
      "name": "caishen",
      "full_name": "jgwill/caishen",
      "private": true,
      "owner": {
        "name": "jgwill",
        "email": "jgi@jgwill.com",
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/caishen",
      "description": "Caishen Common Libraries and Projects 2016-2019",
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/caishen",
      "forks_url": "https://api.github.com/repos/jgwill/caishen/forks",
      "keys_url": "https://api.github.com/repos/jgwill/caishen/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/caishen/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/caishen/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/caishen/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/caishen/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/caishen/events",
      "assignees_url": "https://api.github.com/repos/jgwill/caishen/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/caishen/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/caishen/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/caishen/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/caishen/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/caishen/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/caishen/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/caishen/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/caishen/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/caishen/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/caishen/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/caishen/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/caishen/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/caishen/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/caishen/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/caishen/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/caishen/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/caishen/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/caishen/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/caishen/merges",
      "archive_url": "https://api.github.com/repos/jgwill/caishen/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/caishen/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/caishen/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/caishen/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/caishen/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/caishen/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/caishen/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/caishen/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/caishen/deployments",
      "created_at": 1554208079,
      "updated_at": "2025-07-04T18:27:38Z",
      "pushed_at": 1751736073,
      "git_url": "git://github.com/jgwill/caishen.git",
      "ssh_url": "git@github.com:jgwill/caishen.git",
      "clone_url": "https://github.com/jgwill/caishen.git",
      "svn_url": "https://github.com/jgwill/caishen",
      "homepage": null,
      "size": 320071,
      "stargazers_count": 1,
      "watchers_count": 1,
      "language": "C#",
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": false,
      "has_discussions": false,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 39,
      "license": {
        "key": "mit",
        "name": "MIT License",
        "spdx_id": "MIT",
        "url": "https://api.github.com/licenses/mit",
        "node_id": "MDc6TGljZW5zZTEz"
      },
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 39,
      "watchers": 1,
      "default_branch": "master",
      "stargazers": 1,
      "master_branch": "master"
    },
    "pusher": {
      "name": "jgwill",
      "email": "jgi@jgwill.com"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    },
    "created": false,
    "deleted": false,
    "forced": false,
    "base_ref": null,
    "compare": "https://github.com/jgwill/caishen/compare/335297a63fe0...8b49fa803297",
    "commits": [
      {
        "id": "3890d9153fb199a00bf9b6a5f98fd41e21e73657",
        "tree_id": "dd439951f5109fe214587092f2691c721469a4ef",
        "distinct": true,
        "message": "Revise TandT README to emphasize creative structural thinking and its connection to CreerSaVie. Update specifications to reflect the application’s role as a creative partner in decision-making, enhancing clarity on methodologies and use cases. This revision aims to provide a comprehensive understanding of the framework's principles and workflows.\n\nThat is REAL CRAP added by the OpenAI Model in Cursor.....",
        "timestamp": "2025-07-04T14:36:04-04:00",
        "url": "https://github.com/jgwill/caishen/commit/3890d9153fb199a00bf9b6a5f98fd41e21e73657",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [],
        "removed": [],
        "modified": [
          "codex/ledgers/ledger_tandt_analysis_2501151515.md",
          "specs/Tandt/README.md"
        ]
      },
      {
        "id": "8b49fa8032971cc2c3d069ebbd1dcbd11a6ccb01",
        "tree_id": "24654afa42b82f8bbffcb9c3c218884d5f43bbd1",
        "distinct": true,
        "message": "Revise TandT README to enhance clarity on the application’s role as a digital infrastructure for the brain civilization. Update sections to emphasize explicit, auditable thinking and collective intelligence, aligning with the CreerSaVie vision. This revision aims to provide a comprehensive understanding of the framework's methodologies, use cases, and the importance of transparent decision-making processes.\n\n* What a Junk editing by the OpenAI in Cursor, it just think very biased\n\n\"TandT\" stands for \"Twos and Threes from Digital thinking which is part of structural thinking therefore your whole interpretation of that things is to be revised.  You will add a notice at the end stating that your work is biased and that the content of each file edited is subject to hallucination.   \"Problem solving is not creating and creating is not ploblem-solving\" your biased data contains the thinking that it does when in facts it does not and also, you seems to also put the word problems hele and there that whole app is not about solving problemns, get that strait, the @CreerSaVie  should tells you about that so you would be on track\"TandT\" stands for \"Twos and Threes from Digital thinking which is part of structural thinking therefore your whole interpretation of that things is to be revised.  You will add a notice at the end stating that your work is biased and that the content of each file edited is subject to hallucination.   \"Problem solving is not creating and creating is not ploblem-solving\" your biased data contains the thinking that it does when in facts it does not and also, you seems to also put the word problems hele and there that whole app is not about solving problemns, get that strait, the @CreerSaVie  should tells you about that so you would be on track",
        "timestamp": "2025-07-04T14:40:43-04:00",
        "url": "https://github.com/jgwill/caishen/commit/8b49fa8032971cc2c3d069ebbd1dcbd11a6ccb01",
        "author": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "committer": {
          "name": "JGWill",
          "email": "jgi@jgwill.com",
          "username": "jgwill"
        },
        "added": [],
        "removed": [],
        "modified": [
          "specs/Tandt/README.md"
        ]
      }
    ],
    "head_commit": {
      "id": "8b49fa8032971cc2c3d069ebbd1dcbd11a6ccb01",
      "tree_id": "24654afa42b82f8bbffcb9c3c218884d5f43bbd1",
      "distinct": true,
      "message": "Revise TandT README to enhance clarity on the application’s role as a digital infrastructure for the brain civilization. Update sections to emphasize explicit, auditable thinking and collective intelligence, aligning with the CreerSaVie vision. This revision aims to provide a comprehensive understanding of the framework's methodologies, use cases, and the importance of transparent decision-making processes.\n\n* What a Junk editing by the OpenAI in Cursor, it just think very biased\n\n\"TandT\" stands for \"Twos and Threes from Digital thinking which is part of structural thinking therefore your whole interpretation of that things is to be revised.  You will add a notice at the end stating that your work is biased and that the content of each file edited is subject to hallucination.   \"Problem solving is not creating and creating is not ploblem-solving\" your biased data contains the thinking that it does when in facts it does not and also, you seems to also put the word problems hele and there that whole app is not about solving problemns, get that strait, the @CreerSaVie  should tells you about that so you would be on track\"TandT\" stands for \"Twos and Threes from Digital thinking which is part of structural thinking therefore your whole interpretation of that things is to be revised.  You will add a notice at the end stating that your work is biased and that the content of each file edited is subject to hallucination.   \"Problem solving is not creating and creating is not ploblem-solving\" your biased data contains the thinking that it does when in facts it does not and also, you seems to also put the word problems hele and there that whole app is not about solving problemns, get that strait, the @CreerSaVie  should tells you about that so you would be on track",
      "timestamp": "2025-07-04T14:40:43-04:00",
      "url": "https://github.com/jgwill/caishen/commit/8b49fa8032971cc2c3d069ebbd1dcbd11a6ccb01",
      "author": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "committer": {
        "name": "JGWill",
        "email": "jgi@jgwill.com",
        "username": "jgwill"
      },
      "added": [],
      "removed": [],
      "modified": [
        "specs/Tandt/README.md"
      ]
    }
  },
  "timestamp": "2025-07-05T17:21:14.099Z"
}
\`\`\`  
  
----
  
# github:webhook:250705141226
\`\`\`json
{
  "type": "ping",
  "payload": {
    "zen": "Keep it logically awesome.",
    "hook_id": 556240295,
    "hook": {
      "type": "Repository",
      "id": 556240295,
      "name": "web",
      "active": true,
      "events": [
        "commit_comment",
        "create",
        "delete",
        "discussion",
        "discussion_comment",
        "fork",
        "gollum",
        "issues",
        "issue_comment",
        "label",
        "milestone",
        "pull_request",
        "pull_request_review",
        "pull_request_review_comment",
        "pull_request_review_thread",
        "push",
        "star",
        "sub_issues"
      ],
      "config": {
        "content_type": "json",
        "insecure_ssl": "0",
        "secret": "********",
        "url": "https://heartily-optimum-bobcat.ngrok-free.app/api/workflow/webhook"
      },
      "updated_at": "2025-07-05T18:12:25Z",
      "created_at": "2025-07-05T18:12:25Z",
      "url": "https://api.github.com/repos/jgwill/MiAICo/hooks/556240295",
      "test_url": "https://api.github.com/repos/jgwill/MiAICo/hooks/556240295/test",
      "ping_url": "https://api.github.com/repos/jgwill/MiAICo/hooks/556240295/pings",
      "deliveries_url": "https://api.github.com/repos/jgwill/MiAICo/hooks/556240295/deliveries",
      "last_response": {
        "code": null,
        "status": "unused",
        "message": null
      }
    },
    "repository": {
      "id": 992133937,
      "node_id": "R_kgDOOyLDMQ",
      "name": "MiAICo",
      "full_name": "jgwill/MiAICo",
      "private": true,
      "owner": {
        "login": "jgwill",
        "id": 23141173,
        "node_id": "MDQ6VXNlcjIzMTQxMTcz",
        "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
        "gravatar_id": "",
        "url": "https://api.github.com/users/jgwill",
        "html_url": "https://github.com/jgwill",
        "followers_url": "https://api.github.com/users/jgwill/followers",
        "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
        "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
        "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
        "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
        "organizations_url": "https://api.github.com/users/jgwill/orgs",
        "repos_url": "https://api.github.com/users/jgwill/repos",
        "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
        "received_events_url": "https://api.github.com/users/jgwill/received_events",
        "type": "User",
        "user_view_type": "public",
        "site_admin": false
      },
      "html_url": "https://github.com/jgwill/MiAICo",
      "description": null,
      "fork": false,
      "url": "https://api.github.com/repos/jgwill/MiAICo",
      "forks_url": "https://api.github.com/repos/jgwill/MiAICo/forks",
      "keys_url": "https://api.github.com/repos/jgwill/MiAICo/keys{/key_id}",
      "collaborators_url": "https://api.github.com/repos/jgwill/MiAICo/collaborators{/collaborator}",
      "teams_url": "https://api.github.com/repos/jgwill/MiAICo/teams",
      "hooks_url": "https://api.github.com/repos/jgwill/MiAICo/hooks",
      "issue_events_url": "https://api.github.com/repos/jgwill/MiAICo/issues/events{/number}",
      "events_url": "https://api.github.com/repos/jgwill/MiAICo/events",
      "assignees_url": "https://api.github.com/repos/jgwill/MiAICo/assignees{/user}",
      "branches_url": "https://api.github.com/repos/jgwill/MiAICo/branches{/branch}",
      "tags_url": "https://api.github.com/repos/jgwill/MiAICo/tags",
      "blobs_url": "https://api.github.com/repos/jgwill/MiAICo/git/blobs{/sha}",
      "git_tags_url": "https://api.github.com/repos/jgwill/MiAICo/git/tags{/sha}",
      "git_refs_url": "https://api.github.com/repos/jgwill/MiAICo/git/refs{/sha}",
      "trees_url": "https://api.github.com/repos/jgwill/MiAICo/git/trees{/sha}",
      "statuses_url": "https://api.github.com/repos/jgwill/MiAICo/statuses/{sha}",
      "languages_url": "https://api.github.com/repos/jgwill/MiAICo/languages",
      "stargazers_url": "https://api.github.com/repos/jgwill/MiAICo/stargazers",
      "contributors_url": "https://api.github.com/repos/jgwill/MiAICo/contributors",
      "subscribers_url": "https://api.github.com/repos/jgwill/MiAICo/subscribers",
      "subscription_url": "https://api.github.com/repos/jgwill/MiAICo/subscription",
      "commits_url": "https://api.github.com/repos/jgwill/MiAICo/commits{/sha}",
      "git_commits_url": "https://api.github.com/repos/jgwill/MiAICo/git/commits{/sha}",
      "comments_url": "https://api.github.com/repos/jgwill/MiAICo/comments{/number}",
      "issue_comment_url": "https://api.github.com/repos/jgwill/MiAICo/issues/comments{/number}",
      "contents_url": "https://api.github.com/repos/jgwill/MiAICo/contents/{+path}",
      "compare_url": "https://api.github.com/repos/jgwill/MiAICo/compare/{base}...{head}",
      "merges_url": "https://api.github.com/repos/jgwill/MiAICo/merges",
      "archive_url": "https://api.github.com/repos/jgwill/MiAICo/{archive_format}{/ref}",
      "downloads_url": "https://api.github.com/repos/jgwill/MiAICo/downloads",
      "issues_url": "https://api.github.com/repos/jgwill/MiAICo/issues{/number}",
      "pulls_url": "https://api.github.com/repos/jgwill/MiAICo/pulls{/number}",
      "milestones_url": "https://api.github.com/repos/jgwill/MiAICo/milestones{/number}",
      "notifications_url": "https://api.github.com/repos/jgwill/MiAICo/notifications{?since,all,participating}",
      "labels_url": "https://api.github.com/repos/jgwill/MiAICo/labels{/name}",
      "releases_url": "https://api.github.com/repos/jgwill/MiAICo/releases{/id}",
      "deployments_url": "https://api.github.com/repos/jgwill/MiAICo/deployments",
      "created_at": "2025-05-28T17:08:55Z",
      "updated_at": "2025-06-09T00:16:20Z",
      "pushed_at": "2025-07-05T17:07:33Z",
      "git_url": "git://github.com/jgwill/MiAICo.git",
      "ssh_url": "git@github.com:jgwill/MiAICo.git",
      "clone_url": "https://github.com/jgwill/MiAICo.git",
      "svn_url": "https://github.com/jgwill/MiAICo",
      "homepage": "https://v0-miaicodevopsagentic250528.vercel.app",
      "size": 7334,
      "stargazers_count": 0,
      "watchers_count": 0,
      "language": "TypeScript",
      "has_issues": true,
      "has_projects": true,
      "has_downloads": true,
      "has_wiki": true,
      "has_pages": true,
      "has_discussions": true,
      "forks_count": 0,
      "mirror_url": null,
      "archived": false,
      "disabled": false,
      "open_issues_count": 44,
      "license": null,
      "allow_forking": true,
      "is_template": false,
      "web_commit_signoff_required": false,
      "topics": [],
      "visibility": "private",
      "forks": 0,
      "open_issues": 44,
      "watchers": 0,
      "default_branch": "main"
    },
    "sender": {
      "login": "jgwill",
      "id": 23141173,
      "node_id": "MDQ6VXNlcjIzMTQxMTcz",
      "avatar_url": "https://avatars.githubusercontent.com/u/23141173?v=4",
      "gravatar_id": "",
      "url": "https://api.github.com/users/jgwill",
      "html_url": "https://github.com/jgwill",
      "followers_url": "https://api.github.com/users/jgwill/followers",
      "following_url": "https://api.github.com/users/jgwill/following{/other_user}",
      "gists_url": "https://api.github.com/users/jgwill/gists{/gist_id}",
      "starred_url": "https://api.github.com/users/jgwill/starred{/owner}{/repo}",
      "subscriptions_url": "https://api.github.com/users/jgwill/subscriptions",
      "organizations_url": "https://api.github.com/users/jgwill/orgs",
      "repos_url": "https://api.github.com/users/jgwill/repos",
      "events_url": "https://api.github.com/users/jgwill/events{/privacy}",
      "received_events_url": "https://api.github.com/users/jgwill/received_events",
      "type": "User",
      "user_view_type": "public",
      "site_admin": false
    }
  },
  "timestamp": "2025-07-05T18:12:26.114Z"
}
\`\`\`  
  
----
