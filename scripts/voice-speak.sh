#!/usr/bin/env bash
# Publish a voice message WITH its return address.
#
#   scripts/voice-speak.sh <persona> "text …"
#   scripts/voice-speak.sh --print <persona> "text …"   # show payload, send nothing
#
# A thin wrapper. The work is in voice_speak.py, and it lives in a real file
# rather than inline because the first version of this script embedded Python
# inside a "$( … )" command substitution: bash parses the inside of a command
# substitution as a command, so backticks and braces in the Python COMMENTS were
# read as shell, and it died with "syntax error near unexpected token }". Two
# files and no quoting is the correct shape for this, not a cleverer quote.
#
# /usr/bin/python3 explicitly: PATH python3 here is anaconda's, and the same
# trap already cost this project once with edge_tts.
set -euo pipefail
exec /usr/bin/python3 "$(dirname "$0")/voice_speak.py" "$@"
