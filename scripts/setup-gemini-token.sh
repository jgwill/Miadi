#!/bin/bash

# Setup Gemini OAuth token for development
echo "🔑 Setting up Gemini OAuth token..."

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo "❌ gcloud CLI is not installed. Please install it first:"
    echo "   https://cloud.google.com/sdk/docs/install"
    exit 1
fi

# Get OAuth token
echo "📡 Getting OAuth token from gcloud..."
TOKEN=$(gcloud auth print-access-token 2>/dev/null)

if [ -z "$TOKEN" ]; then
    echo "❌ Failed to get OAuth token. Please authenticate with gcloud:"
    echo "   gcloud auth login"
    echo "   gcloud config set project top-moment-465521-v9"
    exit 1
fi

# Update .env file
ENV_FILE=".env"
if [ -f "$ENV_FILE" ]; then
    # Remove existing GOOGLE_OAUTH_TOKEN line if it exists
    grep -v "GOOGLE_OAUTH_TOKEN=" "$ENV_FILE" > "$ENV_FILE.tmp" && mv "$ENV_FILE.tmp" "$ENV_FILE"
fi

# Add new token
echo "GOOGLE_OAUTH_TOKEN=$TOKEN" >> "$ENV_FILE"

echo "✅ OAuth token updated in $ENV_FILE"
echo "🔄 Token expires in 1 hour. Re-run this script when needed."
echo "💡 Current token: ${TOKEN:0:20}..."

# Also set in current shell
export GOOGLE_OAUTH_TOKEN="$TOKEN"
echo "🌍 Token set in current shell environment"
