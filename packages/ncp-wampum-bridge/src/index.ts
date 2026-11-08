// `@miadi/ncp-wampum-bridge` — the crossing between two narrative engines.
//
// This is the only package that knows both `@miadi/ncp-story-studio` and
// `@miadi/wampum-narrative-engine`. Keeping that knowledge in one place is what
// lets each engine stay itself: the story model never learns what a belt is, the
// belt model never learns what a storyform is, and everything lossy about moving
// between them is visible here rather than buried in either.
//
// Both engines are peer dependencies — the host supplies them, so a consumer
// never ends up holding two copies of a model.

export * from './crossing.js'
export * from './project.js'
export * from './read.js'
export * from './layout.js'
