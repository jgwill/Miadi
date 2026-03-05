#!/bin/bash
# Seed initial chatbots for Flowise embedding
# Usage: ./seed-chatbots.sh [API_BASE_URL]
#
# Default: http://localhost:3335

API_BASE="${1:-http://localhost:3335}"

echo "🤖 Seeding chatbots to $API_BASE"
echo ""

# IntelligentResearchIsCeremonyRAG260116
echo "📝 Registering: IntelligentResearchIsCeremonyRAG260116"
curl -s -X POST "$API_BASE/api/chatbot/register" \
  -H "Content-Type: application/json" \
  -d '{
    "chatflowid": "69618090-65f7-4547-a342-86c7428cd7ab",
    "namespace": "IntelligentResearchIsCeremonyRAG260116",
    "apiHost": "http://localhost:3222",
    "type": "agentflow",
    "theme": {
      "chatWindow": {
        "showTitle": true,
        "showAgentMessages": true,
        "title": "Research is Ceremony - RAG",
        "welcomeMessage": "Welcome! I am here to help you explore the ceremonial nature of research. Ask me about Indigenous research methodologies.",
        "backgroundColor": "#ffffff",
        "height": "100%",
        "width": "100%",
        "fontSize": 16,
        "starterPrompts": [
          "What does \"Research is Ceremony\" mean?",
          "How can I apply Indigenous methodologies?",
          "Tell me about relational accountability"
        ],
        "renderHTML": true,
        "botMessage": {
          "backgroundColor": "#f7f8ff",
          "textColor": "#303235",
          "showAvatar": true
        },
        "userMessage": {
          "backgroundColor": "#8B5CF6",
          "textColor": "#ffffff",
          "showAvatar": true
        },
        "textInput": {
          "placeholder": "Ask about ceremonial research...",
          "backgroundColor": "#ffffff",
          "textColor": "#303235",
          "sendButtonColor": "#8B5CF6",
          "autoFocus": true
        }
      }
    }
  }' | jq .
echo ""

# researchIsCeremonyShawnWilson
echo "📝 Registering: researchIsCeremonyShawnWilson"
curl -s -X POST "$API_BASE/api/chatbot/register" \
  -H "Content-Type: application/json" \
  -d '{
    "chatflowid": "25b531b5-2b2b-4ab0-9d61-49d0296d8ac2",
    "namespace": "researchIsCeremonyShawnWilson",
    "apiHost": "http://localhost:3222",
    "type": "agentflow",
    "theme": {
      "chatWindow": {
        "showTitle": true,
        "showAgentMessages": true,
        "title": "Shawn Wilson - Research is Ceremony",
        "welcomeMessage": "Greetings! I embody insights from Shawn Wilson'\''s work on Indigenous research paradigms. What would you like to explore?",
        "backgroundColor": "#ffffff",
        "height": "100%",
        "width": "100%",
        "fontSize": 16,
        "starterPrompts": [
          "What is an Indigenous research paradigm?",
          "Explain relational ontology",
          "How does ceremony relate to research?"
        ],
        "renderHTML": true,
        "botMessage": {
          "backgroundColor": "#f0fdf4",
          "textColor": "#166534",
          "showAvatar": true
        },
        "userMessage": {
          "backgroundColor": "#059669",
          "textColor": "#ffffff",
          "showAvatar": true
        },
        "textInput": {
          "placeholder": "Ask about Indigenous research paradigms...",
          "backgroundColor": "#ffffff",
          "textColor": "#303235",
          "sendButtonColor": "#059669",
          "autoFocus": true
        }
      }
    }
  }' | jq .
echo ""

echo "✅ Seeding complete!"
echo ""
echo "📋 View registered chatbots: curl $API_BASE/api/chatbot/list | jq ."
echo "🌐 Access chatbots at:"
echo "   - $API_BASE/chatbot/69618090-65f7-4547-a342-86c7428cd7ab"
echo "   - $API_BASE/chatbot/25b531b5-2b2b-4ab0-9d61-49d0296d8ac2"
