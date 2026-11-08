<prompt>
We have a chat UI from discussing with Mia 
`/workspace/repos/jgwill/miadi-orchestration-kit/claude/mia-episode-companion`

example `/srv/miadi/episodes/miadi-chronicle/2026-07-10-episode-120-relational-film-production-media-editor` we discussed with tmux session `episode-120-mia-companion` which forked herself into sessions that she drives
"""
ep120-261009-fork-01-plot-threads:
ep120-261009-fork-02-marks:
ep120-261009-fork-03-jev:
ep120-261012-fork-01-ep339-relationship:
"""

2 quick things :

* One sure thing is that  @app/chronicle/ has a bunch of playback [Image #2] and basically we just can't navigate to the other components.  THta part of the UI was created before we had worked on the interface with the plugin mia-episode-companion which presents messages and playback interestingly.  It feels you can get from that part to consider designing a reusable companent to show the dialogue that we had with a companion in the miadi-chronicle this example is miadi-chronicle://120 
* * There might be other recording that the ones we had with the companion, they should be separated
* Your components should be reusable like @packages/episode-ui or @packages/episode-vessel/  (or a new one given the nature of a card that presents the 'companion-ui' (or something like it) the goal being that we can navigate to the conversation port to start a companion  - maybe these's a relation with @app/api/tide/companion/  @app/tide  either ways we need to be capable when we are logged in to navigate there as well as being capable to start a companion from the episode directly (instead of having to navigate to  @app/tide [Image #3] (now supporting just 'mia' more coming soon like 'ava')
</prompt>
