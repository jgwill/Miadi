#!/bin/bash
# Test audio generation functionality

set -e

echo "🧪 Testing Audio Generation Pipeline..."

# Test API endpoint
echo "📡 Testing API endpoint..."
curl -X POST "http://localhost:3000/api/narrative-performance/generate-audio" \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "test-session",
    "narrativeText": "This is a test of the audio generation system. The quick brown fox jumps over the lazy dog.",
    "voiceProfile": "default"
  }' \
  --fail-with-body || echo "❌ API test failed (is server running?)"

echo "✅ Audio generation test completed"
