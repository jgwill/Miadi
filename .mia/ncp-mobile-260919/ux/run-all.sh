#!/usr/bin/env bash
# Runs every viewport in sequence, waiting for 3335 before each one.
cd /a/src/Miadi-18
UX=.mia/ncp-mobile-260919/ux
up() { for i in $(seq 1 40); do c=$(curl -s -o /dev/null -w "%{http_code}" --max-time 20 http://127.0.0.1:3335/ncp); [ "$c" = "200" ] && return 0; sleep 10; done; return 1; }
run() { tag=$1; vp=$2; live=${3:-0}
  up || { echo "$(date +%T) $tag: server never came up"; return; }
  rm -f $UX/walk-$tag.jsonl; find $UX/shots -name "$tag-*.png" ! -name '*-live-unauthorized.png' -delete
  echo "$(date +%T) start $tag $vp"
  VIEWPORT=$vp TAG=$tag LIVE=$live timeout 600 node $UX/walk.mjs > $UX/run-$tag.log 2>&1
  echo "$(date +%T) done $tag exit=$?  errors=$(grep -c '"error"' $UX/walk-$tag.jsonl)"
}
run p390 390x844 0
run p360 360x740 0
run p430 430x932 0
run t768 768x1024 0
run l844 844x390 0
echo "$(date +%T) all done"
