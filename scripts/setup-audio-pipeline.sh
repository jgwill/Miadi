#!/bin/bash
# Setup Audio Pipeline for Miadi-18
# This script sets up the necessary audio generation dependencies

set -e

echo "🎵 Setting up Audio Pipeline for Miadi-18..."

# Create audio directories
echo "📁 Creating audio directories..."
mkdir -p public/audio/generated
mkdir -p public/audio/temp

# Copy audio utilities from compose-for-agents if available
if [ -d "../compose-for-agents/audio-pipeline-toolkit" ]; then
    echo "📦 Copying audio pipeline toolkit..."
    cp -r ../compose-for-agents/audio-pipeline-toolkit lib/
    echo "✅ Audio pipeline toolkit copied"
else
    echo "⚠️  Audio pipeline toolkit not found at ../compose-for-agents/"
    echo "   Creating minimal audio utilities..."
    
    # Create minimal audio utilities
    mkdir -p lib/audio-pipeline-toolkit
    
    cat > lib/audio-pipeline-toolkit/audio_prep_format_n_tags.py << 'EOF'
#!/usr/bin/env python3
"""
Minimal audio preparation and tagging utility for Miadi-18
Converts WAV to MP3 with metadata tags
"""

import argparse
import sys
import os
from pathlib import Path

try:
    from pydub import AudioSegment
    from mutagen.mp3 import MP3
    from mutagen.id3 import ID3, TIT2, TPE1, TALB, TCON, TDRC
except ImportError as e:
    print(f"Error: Missing required Python library: {e}")
    print("Please install: pip install pydub mutagen")
    sys.exit(1)

def convert_and_tag_audio(input_path, output_path, metadata):
    """Convert WAV to MP3 and add metadata tags"""
    
    # Convert WAV to MP3
    print(f"Converting {input_path} to MP3...")
    audio = AudioSegment.from_wav(input_path)
    
    # Export with specified bitrate
    bitrate = metadata.get('bitrate', '320k')
    audio.export(output_path, format="mp3", bitrate=bitrate)
    
    # Add ID3 tags
    print(f"Adding metadata tags...")
    mp3file = MP3(output_path, ID3=ID3)
    
    # Add tags
    mp3file.tags.add(TIT2(encoding=3, text=metadata.get('title', 'Untitled')))
    mp3file.tags.add(TPE1(encoding=3, text=metadata.get('artist', 'Unknown Artist')))
    mp3file.tags.add(TALB(encoding=3, text=metadata.get('album', 'Unknown Album')))
    mp3file.tags.add(TCON(encoding=3, text=metadata.get('genre', 'Speech')))
    mp3file.tags.add(TDRC(encoding=3, text=metadata.get('date', '2025')))
    
    mp3file.save()
    print(f"✅ Audio file created: {output_path}")

def main():
    parser = argparse.ArgumentParser(description='Convert WAV to MP3 with metadata')
    parser.add_argument('input_file', help='Input WAV file')
    parser.add_argument('output_file', help='Output MP3 file')
    parser.add_argument('--title', default='Untitled', help='Track title')
    parser.add_argument('--artist', default='Miadi AI', help='Artist name')
    parser.add_argument('--album', default='Generated Audio', help='Album name')
    parser.add_argument('--genre', default='Speech', help='Genre')
    parser.add_argument('--date', default='2025', help='Release date')
    parser.add_argument('--bitrate', default='320k', help='MP3 bitrate')
    
    args = parser.parse_args()
    
    # Validate input file
    if not os.path.exists(args.input_file):
        print(f"Error: Input file {args.input_file} not found")
        sys.exit(1)
    
    # Create output directory if needed
    output_dir = os.path.dirname(args.output_file)
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
    
    # Prepare metadata
    metadata = {
        'title': args.title,
        'artist': args.artist,
        'album': args.album,
        'genre': args.genre,
        'date': args.date,
        'bitrate': args.bitrate
    }
    
    # Convert and tag
    convert_and_tag_audio(args.input_file, args.output_file, metadata)

if __name__ == '__main__':
    main()
EOF

    chmod +x lib/audio-pipeline-toolkit/audio_prep_format_n_tags.py
    echo "✅ Created minimal audio utilities"
fi

# Install Python dependencies if not already installed
echo "🐍 Installing Python dependencies..."
pip install mutagen pydub -q || echo "⚠️  Could not install Python dependencies automatically"

# Check gcloud installation
if command -v gcloud &> /dev/null; then
    echo "✅ Google Cloud CLI found"
    
    # Check authentication
    if gcloud auth list --filter=status:ACTIVE --format="value(account)" | grep -q .; then
        echo "✅ Google Cloud authentication active"
    else
        echo "⚠️  Google Cloud not authenticated. Run: gcloud auth login"
    fi
    
    # Check project
    PROJECT_ID=$(gcloud config list --format='value(core.project)' 2>/dev/null)
    if [ -n "$PROJECT_ID" ]; then
        echo "✅ Google Cloud project: $PROJECT_ID"
    else
        echo "⚠️  No Google Cloud project set. Run: gcloud config set project YOUR_PROJECT_ID"
    fi
else
    echo "❌ Google Cloud CLI not found"
    echo "   Install: https://cloud.google.com/sdk/docs/install"
    echo "   For development, you can use local TTS alternatives"
fi

# Create audio generation test
echo "🧪 Creating test script..."
cat > scripts/test-audio-generation.sh << 'EOF'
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
EOF

chmod +x scripts/test-audio-generation.sh

echo ""
echo "🎉 Audio Pipeline Setup Complete!"
echo ""
echo "Next steps:"
echo "1. Start the development server: npm run dev"
echo "2. Visit: http://localhost:3000/narrative-performance"
echo "3. Create a performance session and test audio generation"
echo ""
echo "Requirements:"
echo "- Google Cloud CLI (for production TTS)"
echo "- Python packages: mutagen, pydub"
echo ""
echo "🚀 Ready to generate audio!"
