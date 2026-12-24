/**
 * @miadi/companion-ui — an episode's companion seat, as React.
 *
 * - The conversation: `buildCompanionThread` joins the person's takes, the seat's
 *   replies, the voices cut from them and the marks on the episode's drawings with
 *   their threads; `CompanionDialogue` shows it with each turn's playback;
 *   `CompanionCard` is the short form an episode room shows.
 * - The seat: `CompanionOpener` plans and opens a seat for an episode through a
 *   transport the host gives it (`httpCompanionTransport`). `CompanionGlyphBar`
 *   draws one glyph per agent with a seat, and the host shows the opener of the
 *   one pressed.
 *
 * Data and a transport in, intent out. No component holds a URL, a token or a
 * chronicle root, and none decides who may hear a take or open a seat: the host
 * decides, and passes or withholds. `@miadi/companion-ui/node` reads the files.
 *
 * The React modules are client modules. A server component imports the data from
 * `@miadi/companion-ui/thread` and `@miadi/companion-ui/seat`, which hold no React.
 */

export {
  COMPANION_VOICE_SOURCE,
  buildCompanionThread,
  drawingLabel,
  exchangeForReaders,
  isCompanionVoice,
  latestExchange,
  markAnswerer,
  markElementNames,
  markOf,
  markState,
  personaLabel,
  sayMarks,
  seatOfSession,
  speakable,
  stampOf,
  takeOf,
  type CompanionExchange,
  type CompanionExchangeSeat,
  type CompanionFeedback,
  type CompanionMark,
  type CompanionMarkAuthor,
  type CompanionMarkCount,
  type CompanionMarkRef,
  type CompanionMarkReply,
  type CompanionMarkTurn,
  type CompanionRelated,
  type CompanionReply,
  type CompanionReplyTurn,
  type CompanionStep,
  type CompanionTake,
  type CompanionTakeTurn,
  type CompanionThread,
  type CompanionTurn,
  type CompanionVoice,
} from "./thread.js"
export {
  COMPANION_SEATS,
  LISTENING,
  NOTHING_TO_RUN,
  NO_ROOT_CEREMONY,
  companionSessionName,
  httpCompanionTransport,
  sayFault,
  sayLaunch,
  sayParticipation,
  sayPlace,
  sayPlan,
  seatLabel,
  type CompanionAnswer,
  type CompanionCeremony,
  type CompanionModel,
  type CompanionOpenRequest,
  type CompanionPlaces,
  type CompanionPlan,
  type CompanionTransport,
} from "./seat.js"
export {
  COMPANION_THEME,
  CompanionCard,
  CompanionDialogue,
  CompanionTurnView,
  type CompanionCardProps,
  type CompanionDialogueProps,
  type CompanionLink,
  type CompanionTheme,
  type CompanionTurnOptions,
  type CompanionTurnViewProps,
} from "./dialogue.js"
export { CompanionOpener, OPENER_THEME, type CompanionOpenerProps, type CompanionOpenerTheme } from "./opener.js"
export { CompanionGlyphBar, seatAgents, type CompanionAgent, type CompanionGlyphBarProps } from "./glyphs.js"
