## Examples

* These examples are going to help achive full automation of some processes
* @stcmastery Extract and Expand our various Data Schemas results of the automated analysis of the examples
* @stcgoal KINSHIP.md automated upgrade on schemas changes and ways to affect downstream development such as What is the role of 'miadi-code' in the overall architecture given the context of examples is proposing data schemas versions ?

### State that is Automating Analysis of this file

* As this content would be saved during my sessions here, there would be an agent that has a watcher and as the content of this file changes, it would trigger an analysis of the changes and update the relevant data schemas accordingly or anything else implied.
* Another approach is to work in a sandbox that cloned the repository and have that process happening on git commits to the repository on the sandbox, on push or on pull on the server side.  There could be both approaches working together and storing in something like a ceremony memory such as the `mcp-medicine-wheel` is offering.

### Gist Sharing of Agent Sessions

#### Case Study: Session ID: 566f21f4-e747-4a20-a352-6415f0dae67f

\`\`\`yaml
name: 00-cxp-mia-code--566f21f4-e747-4a20-a352-6415f0dae67f--2601311627.md
gistUrl: https://gist.github.com/jgwill/b28fe83a784238ab949beb90f623ff82
host: gaia.jgwill.com
user: jgi
path: /src/mia-code

\`\`\`

* `https://gist.github.com/jgwill/b28fe83a784238ab949beb90f623ff82` is an example of a shared gist from Session ID: 566f21f4-e747-4a20-a352-6415f0dae67f Started: 2026-01-31, 4:27:41 p.m. Duration: 158m 10s Exported: 2026-01-31, 7:05:51 p.m.
* Observing that it is possible to choose a hashtag `<a name=...>` within `https://gist.github.com/jgwill/b28fe83a784238ab949beb90f623ff82#summary` that can help us navigate to specific sections of the gist.
* I manually looked at the context and imported additional files that help understand the context in which it has been ran into.  @stcmastery Session/Ceremony registration on post-processing of the session gist export -> It is possible to run arguments `copilot <...> --share-gist                        Share session to a secret GitHub gist after completion in non-interactive mode` otherwise it had to be done by the user.  Potential triggering mecanism is a monitoring of some clipboard type such as URL handler monitoring or OS level monitoring of clipboard changes to detect a gist URL copied to clipboard and then trigger the post-processing automatically and given that this runs on the terminal where the session is exported, the client computer clipboard can be accessed to get the gist URL but there probably also a way to run a monitoring agent that would run on the server side and receive client clipboard changes through some secure channel.
