#!/bin/bash
# Miadi Terminal Server - Installation Script
# 
# This script installs the required dependencies for the terminal PTY server
# that enables real shell access from the iOS-compatible terminal component.
#
# Usage:
#   chmod +x scripts/install-terminal-deps.sh
#   ./scripts/install-terminal-deps.sh
#
# Or run directly:
#   bash scripts/install-terminal-deps.sh

set -e

echo "=========================================="
echo "Miadi Terminal Server - Dependency Setup"
echo "=========================================="
echo ""

# Detect OS
OS="unknown"
if [[ "$OSTYPE" == "darwin"* ]]; then
    OS="macos"
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    if [ -f /etc/alpine-release ]; then
        OS="alpine"
    elif [ -f /etc/debian_version ]; then
        OS="debian"
    elif [ -f /etc/redhat-release ]; then
        OS="redhat"
    else
        OS="linux"
    fi
fi

echo "Detected OS: $OS"
echo ""

# Check for Node.js
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js is not installed."
    echo "Please install Node.js 18+ first:"
    echo "  https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
echo "Node.js version: $(node -v)"

if [ "$NODE_VERSION" -lt 18 ]; then
    echo "WARNING: Node.js 18+ recommended for best compatibility"
fi

# Install build tools if needed (for node-pty native compilation)
echo ""
echo "Checking build tools..."

case $OS in
    macos)
        if ! xcode-select -p &> /dev/null; then
            echo "Installing Xcode Command Line Tools..."
            xcode-select --install
            echo "Please complete the Xcode installation prompt, then re-run this script."
            exit 0
        else
            echo "Xcode CLI tools: OK"
        fi
        ;;
    debian)
        if ! dpkg -s build-essential python3 &> /dev/null 2>&1; then
            echo "Installing build-essential and python3..."
            sudo apt-get update
            sudo apt-get install -y build-essential python3
        else
            echo "Build tools: OK"
        fi
        ;;
    alpine)
        if ! apk info python3 make g++ &> /dev/null 2>&1; then
            echo "Installing python3, make, g++..."
            apk add --no-cache python3 make g++
        else
            echo "Build tools: OK"
        fi
        ;;
    redhat)
        if ! rpm -q gcc-c++ python3 &> /dev/null 2>&1; then
            echo "Installing gcc-c++ and python3..."
            sudo yum install -y gcc-c++ python3
        else
            echo "Build tools: OK"
        fi
        ;;
    *)
        echo "Unknown OS - please ensure you have: gcc/g++, make, python3"
        ;;
esac

# Install project dependencies
echo ""
echo "Installing Node.js dependencies..."

# Check if we're in a project with package.json
if [ -f "package.json" ]; then
    echo "Installing project dependencies from package.json..."
    
    # Detect package manager
    if [ -f "pnpm-lock.yaml" ]; then
        PM="pnpm"
    elif [ -f "yarn.lock" ]; then
        PM="yarn"
    elif [ -f "bun.lockb" ]; then
        PM="bun"
    else
        PM="npm"
    fi
    
    echo "Using package manager: $PM"
    
    case $PM in
        pnpm)
            pnpm install
            ;;
        yarn)
            yarn install
            ;;
        bun)
            bun install
            ;;
        *)
            npm install
            ;;
    esac
else
    echo "ERROR: package.json not found. Run this script from the Miadi repo root."
    exit 1
fi

echo ""
echo "Verifying terminal dependencies..."
node - <<'NODE'
const required = [
  '@xterm/xterm',
  '@xterm/addon-fit',
  '@xterm/addon-web-links',
  'node-pty',
  'ws',
]

for (const name of required) {
  require.resolve(name)
  console.log(`  ${name}: OK`)
}

const pty = require('node-pty')
const proc = pty.spawn(process.env.SHELL || '/bin/bash', ['-lc', 'printf pty-ok'], {
  cols: 80,
  rows: 24,
  cwd: process.cwd(),
  env: process.env,
})

let output = ''
proc.onData((data) => {
  output += data
})
proc.onExit(({ exitCode }) => {
  if (exitCode !== 0 || !output.includes('pty-ok')) {
    console.error('  node-pty smoke test: FAILED')
    process.exit(exitCode || 1)
  }
  console.log('  node-pty smoke test: OK')
})
NODE

echo ""
echo "=========================================="
echo "Installation complete!"
echo "=========================================="
echo ""
echo "To start the terminal server:"
echo "  pnpm terminal:server"
echo ""
echo "Default bind: 127.0.0.1:3001"
echo "Custom port:  node scripts/terminal-server.js 8080"
echo "LAN/mobile demo: pnpm terminal:server:lan"
echo ""
echo "Connect from the app at:"
echo "  /docs/miadi-agent/terminal-ios/demo"
echo ""
echo "Set WebSocket URL to: ws://127.0.0.1:3001"
echo "For LAN/mobile mode, use: ws://YOUR_HOST:3001"
