#!/bin/bash
# ironsilk Release Script
# Prepares distribution and publishes to PyPI

set -e  # Exit on any error

echo "🚀 Ironsilk Release Script Starting..."

# Verify we're in the right directory
if [ ! -f "pyproject.toml" ]; then
    echo "❌ pyproject.toml not found. Run this from the ironsilk directory."
    exit 1
fi

# Check for required tools
for cmd in python twine git; do
    if ! command -v $cmd &> /dev/null; then
        echo "❌ Required tool not found: $cmd"
        exit 1
    fi
done

# Clean previous builds
echo "🧹 Cleaning previous builds..."
make clean

# Determine bump type
BUMP_TYPE="${1:-patch}"
if [ "$BUMP_TYPE" != "major" ] && [ "$BUMP_TYPE" != "minor" ] && [ "$BUMP_TYPE" != "patch" ]; then
    echo "❌ Invalid bump type: $BUMP_TYPE"
    echo "Usage: ./release.sh [major|minor|patch]"
    exit 1
fi

# Bump version
echo "📈 Bumping version ($BUMP_TYPE)..."
python bump.py "$BUMP_TYPE"

# Build distribution
echo "🔨 Building distribution..."
make build

# Get current version
VERSION=$(grep -E '^\s*version\s*=\s*"' pyproject.toml | sed -E 's/.*"([^"]+)".*/\1/')

# Upload to PyPI
echo "📦 Publishing to PyPI..."
make upload

# Create git tag
echo "🏷️ Creating git tag..."
git add pyproject.toml
git commit -m "v${VERSION}" || echo "No changes to commit"
git tag "v${VERSION}"

echo "✅ Release complete!"
echo "📋 Version: v${VERSION}"
echo "📋 Next steps:"
echo "   - Push changes: git push origin main"
echo "   - Push tag: git push origin v${VERSION}"
echo "   - Verify package on PyPI: https://pypi.org/project/ironsilk/"
echo "   - Test installation: pip install ironsilk (in a scratch venv only)"
echo "   - Carry it to the daemon: bump miadi-tide in the kit, build, test, publish, apt upgrade"
echo "     (RELEASE.md). Never pip install it into a venv a daemon runs."
