#!/bin/bash
# Test all three STC bots simultaneously

FEATURE_DIR="/a/src/Miadi-18/feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🧪 Test Suite: All STC Bots"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

echo "1️⃣ Testing @stcgoal mention..."
bash "$FEATURE_DIR/simulate-stcgoal-mention.sh"
sleep 2
echo ""

echo "2️⃣ Testing @stcissue assignment..."
bash "$FEATURE_DIR/simulate-stcissue-assign.sh"
sleep 2
echo ""

echo "3️⃣ Testing @stcmastery review request..."
bash "$FEATURE_DIR/simulate-stcmastery-pr.sh"
sleep 2
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎉 All Tests Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📊 Review Results:"
echo "   Recent webhook outputs:"
tail -40 /src/logs-webhook-output.log 2>/dev/null | grep -A5 "STC"
echo ""
echo "   Recent structured logs:"
tail -10 /a/src/logs.miadi.log 2>/dev/null | grep "stc"
