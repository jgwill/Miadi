/**
 * Diagram for /docs/mino-ritual/wheel.
 *
 * DIAGRAM_MINO_STEERING_DAY is the miadi.mino/MinoSteeringDay machine, pulled
 * from the live stateloom definition and rendered to mermaid on 2026-08-03,
 * then committed here as a const — never a runtime MCP call. State and event
 * names are exact. The bracketed guard on each transition is SHORTENED from
 * the export so the diagram stays readable; the full conditions live in the
 * machine definition, and the MINO § each condition comes from is cited in
 * the states table beside this diagram.
 */

export const DIAGRAM_MINO_STEERING_DAY = `stateDiagram-v2
    open_gate --> closing_yesterday : HANDOFF_EXITS_1
    open_gate --> investigating_deletion : DELETION_WATCH_HIT
    open_gate --> reading_inheritance : HANDOFF_CLEAN [no uninvestigated watch hit]
    closing_yesterday --> investigating_deletion : DELETION_WATCH_HIT
    closing_yesterday --> reading_inheritance : YESTERDAY_CLOSED
    investigating_deletion --> reading_inheritance : DELETION_ACCOUNTED
    reading_inheritance --> advancing_work : INHERITANCE_READ [most confident prescription measured]
    advancing_work --> triaging_mention : MENTION_ARRIVES
    advancing_work --> advancing_work : WILLIAM_BRIEFS [charted, choice named]
    advancing_work --> checking_lane_marks : LANE_WAIT_WAKES
    advancing_work --> holding_for_william : DECISION_IS_WILLIAMS [reserved or irreversible]
    advancing_work --> recording_mmot : WILLIAM_GIVES_FEEDBACK
    advancing_work --> close_gate : SESSION_CLOSE_CALLED
    advancing_work --> greeting_the_owner : SHARED_SURFACE_NAMED
    advancing_work --> speaking_to_the_walk : VOICE_PUBLISHED [return address true]
    triaging_mention --> advancing_work : TRIAGE_KEY_WRITTEN [routed self]
    triaging_mention --> dispatching_lane : TRIAGE_KEY_WRITTEN [lane-shaped, no live twin]
    triaging_mention --> holding_for_william : TRIAGE_KEY_WRITTEN [routed human]
    dispatching_lane --> advancing_work : BRIEF_DELIVERY_CONFIRMED [four items owed, wait armed]
    checking_lane_marks --> advancing_work : LANE_MARKS_COMPLETE [claims verified by the seat]
    checking_lane_marks --> advancing_work : LANE_IDLE_NO_MARKS [seat can answer the held question]
    checking_lane_marks --> holding_for_william : LANE_IDLE_NO_MARKS [the question is William's]
    holding_for_william --> advancing_work : WILLIAM_RULES [consent names this specific act]
    holding_for_william --> advancing_work : HELD_DECISION_CHARTED [the held item is an action step]
    recording_mmot --> advancing_work : MMOT_PHASE_RECORDED
    close_gate --> day_closed : CLOSE_GATE_COMPLETE [nothing unstaged left unexplained]
    greeting_the_owner --> advancing_work : OWNER_MECHANISM_USED
    greeting_the_owner --> holding_for_william : DECISION_IS_WILLIAMS [two owners, or intent unreadable]
    speaking_to_the_walk --> advancing_work : WALK_REPLY_ARRIVES [submitted in the pane, not staged]
`
