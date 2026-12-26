/** The audience of the chronicle, held by a test: who asks, and the episodes they may see. */
export const requestIsSignedIn = async (request) => request.headers.get("x-test-person") !== null
export const getVisibleManifest = async () => ({ episodes: globalThis.__visibleEpisodes ?? [] })
export const getVisibleManifestFor = async () => ({ episodes: globalThis.__visibleEpisodes ?? [] })
