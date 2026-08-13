#!/bin/bash
# .github-hooks/lib/stc-subject.sh
#
# THE SUBJECT — what carries the matter a seat was asked about.
#
# WHY THIS FILE EXISTS
#
# `@stcissue` is a SEAT NAME. "issue" there means *something at stake* — a
# matter, a concern — the way "the issue is X" means "the thing that matters is
# X". It has never meant github.com/<owner>/<repo>/issues/<N>.
#
# That misreading was fossilised into the pipeline: every hook reads
# `.issue.number` / `.issue.title`, the triage key is `…:<seat>:<issue>`, and a
# payload that is not issue-shaped renders as "Issue: #0 - No title" — a
# statement about a GitHub issue that does not exist, manufactured out of the
# absence of a field the matter never had.
#
# So the read path is generalised here, once. A seat receives a MATTER from a
# SURFACE. A GitHub issue is ONE surface. A commit is another. A comment, a pull
# request — all surfaces. Each has a KIND and an IDENTITY; none is the archetype.
#
# TWO SOURCES, IN THIS ORDER:
#
#   1. The environment. lib/stc-bot-detector.ts::getHookEnv exports
#      STC_SUBJECT_KIND / _ID / _TITLE / _BODY / _URL (and _REF / _BRANCH /
#      _AUTHOR) alongside STC_BOT_NAME when the server routes a mention. This is
#      the authoritative description, written by the layer that did the
#      detection.
#   2. The payload, via the same jq every hook used before this file existed.
#
# NO-REGRESSION CONTRACT: when the environment carries no subject — which is
# every issue, comment, PR and member event today, and every invocation from
# .github-hooks/issues — the fallback reproduces the old values byte for byte.
#
# ONE DELIBERATE EXCEPTION, taken 2026-08-13 (jgwill/Miadi#605, Track A item 1).
# The contract above previously bound STC_SUBJECT_BODY to `.comment.body` ONLY,
# never `.issue.body`, on the grounds that widening it "would silently change
# what every seat receives." That reasoning held for every field except this
# one, because an `issues.opened` payload has no `.comment` object at all: the
# preserved value was the empty string, and the thing preserved was the defect.
# Measured on jgwill/Miadi#604 the same day — a 10,810-character issue body
# reached a seat as ~191 characters of repo, number and title, inside 2,652
# characters of instructions on how to answer it. Measured again on #605.
# The widening is announced here rather than silent, and it is one-way: an
# event that HAS `.comment.body` still reads `.comment.body`, byte for byte.
#
# Sourced by the seat hooks, .github-hooks/stc and
# scripts/mino-bimaadizi-daa-stc.sh. Requires jq for the fallback path.

# Populate STC_SUBJECT_* from the environment, falling back to the payload on $1.
#
#   STC_SUBJECT_KIND          issue | pull_request | commit | comment | mention
#   STC_SUBJECT_ID            identity within the surface (issue number, short sha)
#   STC_SUBJECT_REF           canonical identity (issue number, full 40-char sha)
#   STC_SUBJECT_TITLE         one-line headline of the matter
#   STC_SUBJECT_BODY          what was said
#   STC_SUBJECT_URL           where a human goes to read it ('' when unknown)
#   STC_SUBJECT_AUTHOR        who raised it
#   STC_SUBJECT_BRANCH        branch context, when the surface has one
#   STC_SUBJECT_LABEL         human render: "issue #562", "commit 4a2e458"
#   STC_SUBJECT_ISSUE_NUMBER  the legacy numeric slot: the real issue number, or
#                             0 when this surface is not a GitHub issue. Kept so
#                             existing log lines and JSON stay well-formed — it
#                             never *describes* a non-issue subject.
stc_subject_load() {
  local payload="${1:-}"

  # ── 1. The environment, when the server described the subject for us.
  if [ -n "${STC_SUBJECT_KIND:-}" ]; then
    STC_SUBJECT_ID="${STC_SUBJECT_ID:-}"
    STC_SUBJECT_REF="${STC_SUBJECT_REF:-$STC_SUBJECT_ID}"
    STC_SUBJECT_TITLE="${STC_SUBJECT_TITLE:-No title}"
    STC_SUBJECT_BODY="${STC_SUBJECT_BODY:-}"
    STC_SUBJECT_URL="${STC_SUBJECT_URL:-}"
    STC_SUBJECT_AUTHOR="${STC_SUBJECT_AUTHOR:-unknown}"
    STC_SUBJECT_BRANCH="${STC_SUBJECT_BRANCH:-}"
    case "$STC_SUBJECT_KIND" in
      issue)
        STC_SUBJECT_ISSUE_NUMBER="$STC_SUBJECT_ID"
        STC_SUBJECT_LABEL="issue #${STC_SUBJECT_ID}"
        ;;
      pull_request|pr)
        STC_SUBJECT_ISSUE_NUMBER=0
        STC_SUBJECT_LABEL="pull request #${STC_SUBJECT_ID}"
        ;;
      *)
        STC_SUBJECT_ISSUE_NUMBER=0
        STC_SUBJECT_LABEL="${STC_SUBJECT_KIND} ${STC_SUBJECT_ID}"
        ;;
    esac
    export STC_SUBJECT_KIND STC_SUBJECT_ID STC_SUBJECT_REF STC_SUBJECT_TITLE \
           STC_SUBJECT_BODY STC_SUBJECT_URL STC_SUBJECT_AUTHOR \
           STC_SUBJECT_BRANCH STC_SUBJECT_LABEL STC_SUBJECT_ISSUE_NUMBER
    return 0
  fi

  # ── 2. The payload, exactly as the hooks always read it.
  STC_SUBJECT_KIND=$(printf '%s' "$payload" | jq -r '
    if (.issue|type) == "object" then "issue"
    elif (.pullRequest|type) == "object" then "pull_request"
    else "mention" end
  ' 2>/dev/null || echo "mention")

  case "$STC_SUBJECT_KIND" in
    issue)
      STC_SUBJECT_ID=$(printf '%s' "$payload" | jq -r '.issue.number // 0')
      STC_SUBJECT_TITLE=$(printf '%s' "$payload" | jq -r '.issue.title // "No title"')
      STC_SUBJECT_URL=$(printf '%s' "$payload" | jq -r '.issue.url // ""')
      STC_SUBJECT_AUTHOR=$(printf '%s' "$payload" | jq -r '.issue.author // "unknown"')
      STC_SUBJECT_BRANCH=""
      STC_SUBJECT_ISSUE_NUMBER="$STC_SUBJECT_ID"
      STC_SUBJECT_LABEL="issue #${STC_SUBJECT_ID}"
      ;;
    pull_request)
      STC_SUBJECT_ID=$(printf '%s' "$payload" | jq -r '.pullRequest.number // 0')
      STC_SUBJECT_TITLE=$(printf '%s' "$payload" | jq -r '.pullRequest.title // "No title"')
      STC_SUBJECT_URL=$(printf '%s' "$payload" | jq -r '.pullRequest.url // ""')
      STC_SUBJECT_AUTHOR=$(printf '%s' "$payload" | jq -r '.pullRequest.author // "unknown"')
      STC_SUBJECT_BRANCH=$(printf '%s' "$payload" | jq -r '.pullRequest.headBranch // ""')
      STC_SUBJECT_ISSUE_NUMBER=0
      STC_SUBJECT_LABEL="pull request #${STC_SUBJECT_ID}"
      ;;
    *)
      STC_SUBJECT_ID=""
      STC_SUBJECT_TITLE="No title"
      STC_SUBJECT_URL=""
      STC_SUBJECT_AUTHOR="unknown"
      STC_SUBJECT_BRANCH=""
      STC_SUBJECT_ISSUE_NUMBER=0
      STC_SUBJECT_LABEL="mention"
      ;;
  esac
  STC_SUBJECT_REF="$STC_SUBJECT_ID"
  # `.issue.body` is the deliberate widening recorded in the contract above:
  # a comment event still reads `.comment.body` first and unchanged; an
  # issues.opened event, which has no `.comment` object, stops resolving to "".
  STC_SUBJECT_BODY=$(printf '%s' "$payload" | jq -r '.comment.body // .issue.body // ""')

  export STC_SUBJECT_KIND STC_SUBJECT_ID STC_SUBJECT_REF STC_SUBJECT_TITLE \
         STC_SUBJECT_BODY STC_SUBJECT_URL STC_SUBJECT_AUTHOR \
         STC_SUBJECT_BRANCH STC_SUBJECT_LABEL STC_SUBJECT_ISSUE_NUMBER
}
