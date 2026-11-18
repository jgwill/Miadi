// The chronicle's doors: its root is the folder the test sets, landing always lands, an episode reads its folder name.
export const chronicleRoot = () => process.env.TEST_CHRONICLE
export const chronicleGitRoot = async () => process.env.TEST_CHRONICLE
export const withChronicleLock = async (_root, fn) => fn()
export const preflightChronicle = async () => ({ ok: true })
export const landed = []
export const landPaths = async (input) => {
  landed.push(input)
  return { commit: { state: "committed", sha: "abc1234", observed: "" }, push: { state: "pushed", observed: "" }, integration: { state: "ok" } }
}
export const readEpisodeSummary = (folder) => ({ title: folder })
